import { stat as fsStat } from "node:fs/promises";
import { createInterface } from "node:readline";
import { spawn } from "child_process";
import path from "path";
import { type Static, Type } from "typebox";
import { ensureTool } from "../../utils/tools-manager.ts";
import type { ExtensionContext, ToolDefinition } from "../extensions/types.ts";
import { GREP_DENY_GLOBS, isReadDenied } from "../permissions/guard/rules/read.ts";
import { resolveToCwd } from "./path-utils.ts";
import { grepRenderers } from "./renderers/grep.ts";
import {
	checkGrepPattern,
	computeSearchQueryHash,
	decodeSearchCursor,
	encodeSearchCursor,
	formatGroupedGrepMatches,
	type GrepMatchItem,
	getGitModifiedFiles,
} from "./search-format.ts";
import { type TypeBoxAgentTool, wrapToolDefinition } from "./tool-definition-wrapper.ts";
import {
	DEFAULT_MAX_BYTES,
	formatSize,
	GREP_MAX_LINE_LENGTH,
	type TruncationResult,
	truncateHead,
	truncateLine,
} from "./truncate.ts";

const grepSchema = Type.Object({
	pattern: Type.String({ description: "Search pattern (regex or literal string)" }),
	path: Type.Optional(Type.String({ description: "Directory or file to search (default: current directory)" })),
	glob: Type.Optional(
		Type.String({
			description:
				"Filter files by glob pattern relative to path, e.g. 'src/**/*.ts'. Without '/', e.g. '*.ts', it matches file names at any depth",
		}),
	),
	exclude: Type.Optional(
		Type.Array(Type.String(), {
			description: "Glob patterns to exclude from search (e.g. ['dist/**', '*.snap'])",
		}),
	),
	ignoreCase: Type.Optional(
		Type.Boolean({ description: "Case-insensitive search (default: smart-case when omitted)" }),
	),
	literal: Type.Optional(
		Type.Boolean({ description: "Treat pattern as literal string instead of regex (default: false)" }),
	),
	context: Type.Optional(
		Type.Number({ description: "Number of lines to show before and after each match (default: 0)" }),
	),
	limit: Type.Optional(Type.Number({ description: "Maximum number of matches to return (default: 100)" })),
	cursor: Type.Optional(
		Type.String({ description: "Opaque pagination cursor returned by a previous truncated grep call" }),
	),
	groupByFile: Type.Optional(
		Type.Boolean({
			description: "Group matches under file headers with [modified in git] tags (default: false)",
		}),
	),
});

export const grepToolSystemPromptContribution = {
	snippet: "Search file contents for patterns (respects .gitignore)",
	guidelines: [],
} as const;

export type GrepToolInput = Static<typeof grepSchema>;
const DEFAULT_LIMIT = 100;
const FALLBACK_MAX_MATCHES = 20;
const IDENTIFIER_PATTERN_RE = /^[A-Za-z_][A-Za-z0-9_-]{2,}$/;

export interface GrepToolDetails {
	truncation?: TruncationResult;
	matchLimitReached?: number;
	linesTruncated?: boolean;
	nextCursor?: string;
	fallbackUsed?: boolean;
	grouped?: boolean;
}

/**
 * Pluggable operations for the grep tool.
 * The search itself always runs the local ripgrep; to search a remote system, override the tool's execute().
 */
export interface GrepOperations {
	/** Check if path is a directory. Throws if path does not exist. */
	isDirectory: (absolutePath: string) => Promise<boolean> | boolean;
	/**
	 * @deprecated Ignored. Context lines come directly from ripgrep. Override the tool's execute() for remote search.
	 */
	readFile?: (absolutePath: string) => Promise<string> | string;
}

const defaultGrepOperations: GrepOperations = {
	isDirectory: async (p) => (await fsStat(p)).isDirectory(),
};

/** Decode a ripgrep JSON text field (path or line). Non-UTF-8 data arrives base64-encoded in `bytes`. */
function decodeRgText(data: { text?: string; bytes?: string } | undefined): string {
	if (typeof data?.text === "string") return data.text;
	if (typeof data?.bytes === "string") return Buffer.from(data.bytes, "base64").toString("utf-8");
	return "";
}

/** Fail-closed secret check for paths searched or emitted by ripgrep. */
function isDeniedPath(absPath: string): boolean {
	try {
		return isReadDenied(absPath);
	} catch {
		return true;
	}
}

function normalizeExcludeGlob(raw: string): string {
	const withoutNegation = raw.replace(/^!+/, "");
	return withoutNegation.replace(/^(?:\.\/)+/, "");
}

function buildIdentifierFallbackPattern(identifier: string): string {
	const rawTokens = identifier
		.replace(/([a-z0-9])([A-Z])/g, "$1_$2")
		.split(/[_-]+/)
		.filter(Boolean);
	if (rawTokens.length <= 1) {
		return identifier;
	}
	return rawTokens.join("[_-]?");
}

interface RgRunOptions {
	readonly rgPath: string;
	readonly searchPath: string;
	readonly isDirectory: boolean;
	readonly pattern: string;
	readonly glob?: string;
	readonly exclude?: readonly string[];
	readonly caseMode: "ignore" | "smart" | "sensitive";
	readonly literal: boolean;
	readonly contextValue: number;
	readonly startOffset: number;
	readonly effectiveLimit: number;
	readonly signal?: AbortSignal;
	readonly formatPath: (filePath: string) => string;
}

interface RgRunResult {
	readonly matchCount: number;
	readonly matchLimitReached: boolean;
	readonly linesTruncated: boolean;
	readonly outputLines: string[];
	readonly outputBytes: number;
	readonly outputLineCount: number;
	readonly items: GrepMatchItem[];
}

function runRipgrepPass(opts: RgRunOptions): Promise<RgRunResult> {
	return new Promise((resolve, reject) => {
		if (opts.signal?.aborted) {
			reject(new Error("Operation aborted"));
			return;
		}
		let settled = false;
		const settle = (fn: () => void) => {
			if (!settled) {
				settled = true;
				fn();
			}
		};

		// --no-config: the tool contract (literal, glob, limit, ...) must not depend on
		// ambient user config like RIPGREP_CONFIG_PATH. Users can customize via bash or extensions.
		const args: string[] = ["--no-config", "--json", "--line-number", "--color=never", "--hidden"];
		if (opts.caseMode === "ignore") args.push("--ignore-case");
		else if (opts.caseMode === "smart") args.push("--smart-case");
		if (opts.literal) args.push("--fixed-strings");
		// rg never matches a leading "./" ("./src/*.ts" finds nothing), so drop it; "!" negates.
		if (opts.glob) args.push("--glob", opts.glob.replace(/^(!?)(?:\.\/)+/, "$1"));
		if (opts.exclude) {
			for (const entry of opts.exclude) {
				const normalized = normalizeExcludeGlob(entry);
				if (normalized) {
					// Single --glob=!... arg ensures exclude patterns starting with '-' can never inject flags.
					args.push(`--glob=!${normalized}`);
				}
			}
		}
		// Exclude universally denied secret filenames after any user glob so later rules override it.
		for (const denyGlob of GREP_DENY_GLOBS) args.push("--glob", denyGlob);
		// rg emits the surrounding lines as `context` events, so no matched file is ever read here (#9276).
		if (opts.contextValue > 0) args.push("--context", String(opts.contextValue));
		// rg roots --glob at its own cwd, so a directory search runs inside searchPath (#11807).
		// It searches "." because rg canonicalizes its cwd: with an absolute path, a symlinked
		// searchPath (macOS /tmp) would no longer lie under the glob root.
		args.push("--", opts.pattern, opts.isDirectory ? "." : opts.searchPath);

		// nosemgrep: javascript.lang.security.detect-child-process.detect-child-process -- rgPath is resolved by ensureTool("rg") (never user input), shell is disabled, and "--" precedes pattern/path
		const child = spawn(opts.rgPath, args, {
			cwd: opts.isDirectory ? opts.searchPath : undefined,
			stdio: ["ignore", "pipe", "pipe"],
		});
		const rl = createInterface({ input: child.stdout });
		let stderr = "";
		let seenMatches = 0;
		let matchCount = 0;
		let matchLimitReached = false;
		let linesTruncated = false;
		let aborted = false;
		let killedDueToLimit = false;
		const outputLines: string[] = [];
		const items: GrepMatchItem[] = [];

		const cleanup = () => {
			rl.close();
			opts.signal?.removeEventListener("abort", onAbort);
		};
		const stopChild = (dueToLimit = false) => {
			if (!child.killed) {
				killedDueToLimit = dueToLimit;
				child.kill();
			}
		};
		const onAbort = () => {
			aborted = true;
			stopChild();
		};
		opts.signal?.addEventListener("abort", onAbort, { once: true });
		child.stderr?.on("data", (chunk) => {
			stderr += chunk.toString();
		});

		let outputBytes = 0;
		let outputLineCount = 0;
		let lastFile: string | undefined;
		let limitHit = false;
		let trailingContextEnd = 0;
		let done = false;
		const finish = () => {
			done = true;
			stopChild(true);
		};
		const deniedMatches = new Map<string, boolean>();
		const isDeniedMatch = (filePath: string): boolean => {
			const cached = deniedMatches.get(filePath);
			if (cached !== undefined) return cached;
			// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal -- resolves ripgrep's emitted path solely to evaluate the fail-closed isDeniedPath check; no file I/O occurs
			const denied = isDeniedPath(opts.isDirectory ? path.resolve(opts.searchPath, filePath) : opts.searchPath);
			deniedMatches.set(filePath, denied);
			return denied;
		};
		const pushLine = (filePath: string, lineNumber: number, lineText: string, isMatch: boolean) => {
			lastFile = filePath;
			const relativePath = opts.formatPath(filePath);
			// Strip only the line terminator: a lone CR inside a line is content, as in the read tool.
			const sanitized = lineText.replace(/\r?\n?$/, "");
			const { text: truncatedText, wasTruncated } = truncateLine(sanitized);
			if (wasTruncated) linesTruncated = true;
			const line = isMatch
				? `${relativePath}:${lineNumber}: ${truncatedText}`
				: `${relativePath}-${lineNumber}- ${truncatedText}`;
			if (outputBytes - 1 <= DEFAULT_MAX_BYTES) {
				outputLines.push(line);
				items.push({ file: relativePath, lineNumber, text: sanitized, isMatch });
			}
			outputBytes += Buffer.byteLength(line, "utf-8") + 1;
			outputLineCount++;
		};

		rl.on("line", (line) => {
			if (done || !line.trim()) return;
			let event: {
				type?: unknown;
				data?: {
					path?: { text?: string; bytes?: string };
					line_number?: unknown;
					lines?: { text?: string; bytes?: string };
				};
			};
			try {
				event = JSON.parse(line) as typeof event;
			} catch {
				return;
			}
			const isMatch = event.type === "match";
			if (!isMatch && event.type !== "context") return;
			const filePath = decodeRgText(event.data?.path);
			const lineNumber = event.data?.line_number;
			if (!filePath || typeof lineNumber !== "number") return;
			if (isDeniedMatch(filePath)) return;
			const lineText = decodeRgText(event.data?.lines);

			if (opts.startOffset > 0 && seenMatches < opts.startOffset) {
				if (isMatch) seenMatches++;
				return;
			}

			if (!limitHit) {
				pushLine(filePath, lineNumber, lineText, isMatch);
				if (!isMatch) return;
				seenMatches++;
				matchCount++;
				if (matchCount >= opts.effectiveLimit) {
					limitHit = true;
					trailingContextEnd = lineNumber + opts.contextValue;
				}
				return;
			}
			const inWindow = filePath === lastFile && lineNumber <= trailingContextEnd;
			// A match inside the last match's trailing context is shown as context.
			if (inWindow) pushLine(filePath, lineNumber, lineText, false);
			// Only another match proves that the limit cut results off.
			if (isMatch) matchLimitReached = true;
			if (matchLimitReached && !(inWindow && lineNumber < trailingContextEnd)) finish();
		});

		child.on("error", (error) => {
			cleanup();
			settle(() => reject(new Error(`Failed to run ripgrep: ${error.message}`)));
		});
		child.on("close", (code) => {
			cleanup();
			if (aborted) {
				settle(() => reject(new Error("Operation aborted")));
				return;
			}
			if (!killedDueToLimit && code !== 0 && code !== 1) {
				const errorMsg = stderr.trim() || `ripgrep exited with code ${code}`;
				settle(() => reject(new Error(errorMsg)));
				return;
			}
			settle(() =>
				resolve({
					matchCount,
					matchLimitReached,
					linesTruncated,
					outputLines,
					outputBytes,
					outputLineCount,
					items,
				}),
			);
		});
	});
}

export interface GrepToolOptions {
	/** Custom operations for grep. Default: local filesystem plus ripgrep */
	operations?: GrepOperations;
}

export function createGrepToolDefinition(
	cwd: string,
	options?: GrepToolOptions,
): ToolDefinition<typeof grepSchema, GrepToolDetails | undefined> {
	const customOps = options?.operations;
	return {
		name: "grep",
		label: "grep",
		description: `Search file contents for a pattern. Returns matching lines with file paths and line numbers. Respects .gitignore. Output is truncated to ${DEFAULT_LIMIT} matches or ${DEFAULT_MAX_BYTES / 1024}KB (whichever is hit first). Long lines are truncated to ${GREP_MAX_LINE_LENGTH} chars.`,
		promptSnippet: grepToolSystemPromptContribution.snippet,
		parameters: grepSchema,
		async execute(
			_toolCallId,
			{
				pattern,
				path: searchDir,
				glob,
				exclude,
				ignoreCase,
				literal,
				context,
				limit,
				cursor,
				groupByFile,
			}: GrepToolInput,
			signal?: AbortSignal,
			_onUpdate?,
			ctx?: ExtensionContext,
		) {
			if (signal?.aborted) {
				throw new Error("Operation aborted");
			}

			const patternCheck = checkGrepPattern(pattern, literal);
			if (patternCheck.kind === "rejected_wildcard") {
				throw new Error(patternCheck.message);
			}

			const rgPath = await ensureTool("rg");
			if (!rgPath) {
				throw new Error("ripgrep (rg) is not available and could not be downloaded");
			}

			const searchPath = resolveToCwd(searchDir || ".", ctx?.cwd || cwd);
			const ops = customOps ?? defaultGrepOperations;
			let isDirectory: boolean;
			try {
				isDirectory = await ops.isDirectory(searchPath);
			} catch {
				throw new Error(`Path not found: ${searchPath}`);
			}
			if (isDeniedPath(searchPath)) {
				return { content: [{ type: "text", text: "No matches found" }], details: undefined };
			}

			// Clamp so String() never yields exponent notation, which rg rejects.
			const contextValue = context && context > 0 ? Math.min(Math.floor(context), Number.MAX_SAFE_INTEGER) : 0;
			const effectiveLimit = Math.max(1, Math.floor(limit ?? DEFAULT_LIMIT));
			const queryHash = computeSearchQueryHash({
				tool: "grep",
				searchPath,
				pattern,
				glob: glob ?? null,
				exclude: exclude ?? null,
				ignoreCase: ignoreCase ?? null,
				literal: literal ?? false,
				context: contextValue,
				groupByFile: groupByFile ?? false,
			});

			let startOffset = 0;
			if (cursor !== undefined && cursor !== "") {
				const decoded = decodeSearchCursor(cursor, queryHash);
				if (decoded.kind === "invalid") {
					throw new Error(`Invalid grep cursor: ${decoded.reason}`);
				}
				startOffset = decoded.payload.offset;
			}

			const formatPath = (filePath: string): string => {
				if (isDirectory) {
					const relative = path.relative(searchPath, path.resolve(searchPath, filePath));
					if (relative && !relative.startsWith("..")) {
						return relative.replace(/\\/g, "/");
					}
				}
				return path.basename(filePath);
			};

			const caseMode = ignoreCase === true ? "ignore" : ignoreCase === false ? "sensitive" : "smart";
			let runResult = await runRipgrepPass({
				rgPath,
				searchPath,
				isDirectory,
				pattern,
				glob,
				exclude,
				caseMode,
				literal: literal === true,
				contextValue,
				startOffset,
				effectiveLimit,
				signal,
				formatPath,
			});

			let fallbackUsed = false;
			if (
				runResult.matchCount === 0 &&
				startOffset === 0 &&
				literal !== true &&
				ignoreCase === undefined &&
				IDENTIFIER_PATTERN_RE.test(pattern)
			) {
				const fallbackPattern = buildIdentifierFallbackPattern(pattern);
				const fallbackResult = await runRipgrepPass({
					rgPath,
					searchPath,
					isDirectory,
					pattern: fallbackPattern,
					glob,
					exclude,
					caseMode: "ignore",
					literal: false,
					contextValue,
					startOffset: 0,
					effectiveLimit: Math.min(effectiveLimit, FALLBACK_MAX_MATCHES),
					signal,
					formatPath,
				});
				if (fallbackResult.matchCount > 0) {
					runResult = fallbackResult;
					fallbackUsed = true;
				}
			}

			if (runResult.matchCount === 0) {
				return { content: [{ type: "text", text: "No matches found" }], details: undefined };
			}

			let rawOutput: string;
			let linesTruncated = runResult.linesTruncated;
			let totalLines = runResult.outputLineCount;
			let totalBytes = runResult.outputBytes - 1;

			if (groupByFile === true) {
				const gitCwd = isDirectory ? searchPath : path.dirname(searchPath);
				const modifiedSet = customOps ? new Set<string>() : await getGitModifiedFiles(gitCwd, signal);
				const grouped = formatGroupedGrepMatches(runResult.items, modifiedSet);
				rawOutput = grouped.text;
				linesTruncated = linesTruncated || grouped.linesTruncated;
				totalLines = rawOutput.split("\n").length;
				totalBytes = Buffer.byteLength(rawOutput, "utf-8");
			} else {
				rawOutput = runResult.outputLines.join("\n");
			}

			// Apply byte truncation. There is no line limit here because the match limit already capped rows.
			const truncation = truncateHead(rawOutput, { maxLines: Number.MAX_SAFE_INTEGER });
			truncation.totalLines = totalLines;
			truncation.totalBytes = totalBytes;
			let output = truncation.content;
			if (fallbackUsed) {
				output = `[fallback: case-insensitive/fuzzy matches — 0 exact hits]\n${output}`;
			}

			const details: GrepToolDetails = {};
			if (fallbackUsed) details.fallbackUsed = true;
			if (groupByFile === true) details.grouped = true;

			const notices: string[] = [];
			let nextCursor: string | undefined;
			if (runResult.matchLimitReached && !fallbackUsed) {
				notices.push(
					`${effectiveLimit} matches limit reached. Use limit=${effectiveLimit * 2} for more, or refine pattern`,
				);
				details.matchLimitReached = effectiveLimit;
				nextCursor = encodeSearchCursor({
					v: 1,
					queryHash,
					offset: startOffset + effectiveLimit,
					limit: effectiveLimit,
				});
				details.nextCursor = nextCursor;
			}
			if (truncation.truncated) {
				notices.push(`${formatSize(DEFAULT_MAX_BYTES)} limit reached`);
				details.truncation = truncation;
			}
			if (linesTruncated) {
				notices.push(`Some lines truncated to ${GREP_MAX_LINE_LENGTH} chars. Use read tool to see full lines`);
				details.linesTruncated = true;
			}
			if (notices.length > 0) output += `\n\n[${notices.join(". ")}]`;
			if (nextCursor) output += `\n[next_cursor: ${nextCursor}]`;

			return {
				content: [{ type: "text", text: output }],
				details: Object.keys(details).length > 0 ? details : undefined,
			};
		},
		...grepRenderers,
	};
}

export function createGrepTool(cwd: string, options?: GrepToolOptions): TypeBoxAgentTool<typeof grepSchema> {
	return wrapToolDefinition(createGrepToolDefinition(cwd, options));
}
