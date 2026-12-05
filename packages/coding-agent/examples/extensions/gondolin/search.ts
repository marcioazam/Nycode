import path from "node:path";
import { StringDecoder } from "node:string_decoder";
import type { VM } from "@earendil-works/gondolin";
import {
	DEFAULT_MAX_BYTES,
	type FindOperations,
	formatSize,
	type GrepToolDetails,
	type GrepToolInput,
	truncateHead,
	truncateLine,
} from "@nycode/coding-agent";

export const GUEST_WORKSPACE = "/workspace";
const DEFAULT_GREP_LIMIT = 100;
const ENTRY_CLASSIFY_BATCH_SIZE = 500;
const MAX_SCAN_LINE_CHARS = 1024 * 1024;
const IGNORE_FILES = [".gitignore", ".ignore"] as const;

export type TextToolResult<TDetails> = {
	content: Array<{ type: "text"; text: string }>;
	details: TDetails | undefined;
};

export type GuestPathResolver = (localCwd: string, inputPath: string) => string;

type EntryKind = "symlink" | "dir" | "file" | "other";

function signalOptions(signal: AbortSignal | undefined): { signal?: AbortSignal } {
	return signal === undefined ? {} : { signal };
}

type IgnoreRule = {
	baseDir: string;
	regex: RegExp;
	anchored: boolean;
	dirOnly: boolean;
	negated: boolean;
};

const ENTRY_CLASSIFIER_SCRIPT = [
	'for name in "$@"; do',
	'  p="./$name"',
	'  if [ -L "$p" ]; then',
	"    printf 'l\\n'",
	'  elif [ -d "$p" ]; then',
	"    printf 'd\\n'",
	'  elif [ -f "$p" ]; then',
	"    printf 'f\\n'",
	"  else",
	"    printf 'o\\n'",
	"  fi",
	"done",
].join("\n");

function escapeRegexChar(ch: string): string {
	return /[.+^$(){}|[\]\\]/.test(ch) ? `\\${ch}` : ch;
}

function stripTrailingUnescapedSpaces(line: string): string {
	let end = line.length;
	while (end > 0 && line[end - 1] === " ") {
		let backslashes = 0;
		for (let i = end - 2; i >= 0 && line[i] === "\\"; i--) backslashes++;
		if (backslashes % 2 === 1) break;
		end--;
	}
	return line.slice(0, end);
}

function globSegmentToRegex(pattern: string): string {
	let out = "";
	let i = 0;
	while (i < pattern.length) {
		const ch = pattern[i]!;
		if (ch === "\\" && i + 1 < pattern.length) {
			out += escapeRegexChar(pattern[i + 1]!);
			i += 2;
			continue;
		}
		if (ch === "*") {
			if (pattern[i + 1] === "*") {
				const prevIsSlash = i === 0 || pattern[i - 1] === "/";
				const nextIsSlash = pattern[i + 2] === "/";
				const atEnd = i + 2 === pattern.length;
				if (prevIsSlash && nextIsSlash) {
					out += "(?:.*/)?";
					i += 3;
					continue;
				}
				if (prevIsSlash && atEnd) {
					out += ".*";
					i += 2;
					continue;
				}
				out += ".*";
				i += 2;
				continue;
			}
			out += "[^/]*";
			i++;
			continue;
		}
		if (ch === "?") {
			out += "[^/]";
			i++;
			continue;
		}
		if (ch === "[") {
			let j = i + 1;
			if (j < pattern.length && (pattern[j] === "!" || pattern[j] === "^")) j++;
			if (j < pattern.length && pattern[j] === "]") j++;
			while (j < pattern.length && pattern[j] !== "]") j++;
			if (j < pattern.length) {
				const body = pattern.slice(i + 1, j);
				const negatedClass = body.startsWith("!") || body.startsWith("^");
				const classChars = negatedClass ? body.slice(1) : body;
				out += `[${negatedClass ? "^" : ""}${classChars.replace(/\\/g, "\\\\")}]`;
				i = j + 1;
				continue;
			}
			out += "\\[";
			i++;
			continue;
		}
		out += escapeRegexChar(ch);
		i++;
	}
	return out;
}

function parseIgnoreRules(content: string, baseDir: string): IgnoreRule[] {
	const rules: IgnoreRule[] = [];
	const rawLines = content.split(/\r?\n/);
	for (const rawLine of rawLines) {
		const line = stripTrailingUnescapedSpaces(rawLine);
		if (!line || line.startsWith("#")) continue;

		let negated = false;
		let pattern = line;
		if (pattern.startsWith("!")) {
			negated = true;
			pattern = pattern.slice(1);
		} else if (pattern.startsWith("\\#") || pattern.startsWith("\\!")) {
			pattern = pattern.slice(1);
		}
		if (!pattern) continue;

		let dirOnly = false;
		if (pattern.endsWith("/")) {
			dirOnly = true;
			while (pattern.endsWith("/")) pattern = pattern.slice(0, -1);
		}
		if (!pattern) continue;

		let anchored = false;
		if (pattern.startsWith("/")) {
			anchored = true;
			pattern = pattern.slice(1);
		} else if (pattern.includes("/")) {
			anchored = true;
		}
		if (!pattern) continue;

		const regexBody = globSegmentToRegex(pattern);
		rules.push({
			baseDir,
			// nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp -- globSegmentToRegex escapes every literal glob character; only glob wildcards become regex syntax
			regex: new RegExp(`^${regexBody}$`),
			anchored,
			dirOnly,
			negated,
		});
	}
	return rules;
}

function isIgnoredPath(guestPath: string, isDirectory: boolean, rules: readonly IgnoreRule[]): boolean {
	let ignored = false;
	for (const rule of rules) {
		const rel = path.posix.relative(rule.baseDir, guestPath);
		if (!rel || rel.startsWith("..")) continue;
		if (rule.dirOnly && !isDirectory) continue;
		const target = rule.anchored ? rel : path.posix.basename(rel);
		if (rule.regex.test(target)) {
			ignored = !rule.negated;
		}
	}
	return ignored;
}

async function readIgnoreRulesInDir(
	vm: VM,
	dir: string,
	presentEntries: ReadonlySet<string> | undefined,
	signal?: AbortSignal,
): Promise<IgnoreRule[]> {
	const rules: IgnoreRule[] = [];
	for (const filename of IGNORE_FILES) {
		if (presentEntries && !presentEntries.has(filename)) continue;
		if (signal?.aborted) throw new Error("Operation aborted");
		try {
			const content = await vm.fs.readFile(path.posix.join(dir, filename), {
				encoding: "utf8",
				...signalOptions(signal),
			});
			rules.push(...parseIgnoreRules(content, dir));
		} catch (error) {
			if (signal?.aborted) throw new Error("Operation aborted");
			void error;
		}
	}
	return rules;
}

function isInsideGuestWorkspace(guestPath: string): boolean {
	const rel = path.posix.relative(GUEST_WORKSPACE, guestPath);
	return rel === "" || (!rel.startsWith("..") && !path.posix.isAbsolute(rel));
}

async function hasGitEntry(vm: VM, dir: string, signal?: AbortSignal): Promise<boolean> {
	try {
		await vm.fs.access(path.posix.join(dir, ".git"), { ...signalOptions(signal) });
		return true;
	} catch {
		if (signal?.aborted) throw new Error("Operation aborted");
		return false;
	}
}

async function loadAncestorIgnoreRules(vm: VM, root: string, signal?: AbortSignal): Promise<IgnoreRule[]> {
	if (await hasGitEntry(vm, root, signal)) return [];
	if (!isInsideGuestWorkspace(root) || root === GUEST_WORKSPACE) return [];

	const ancestors: string[] = [];
	let current = path.posix.dirname(root);
	while (isInsideGuestWorkspace(current)) {
		ancestors.push(current);
		if (await hasGitEntry(vm, current, signal)) break;
		if (current === GUEST_WORKSPACE) break;
		const parent = path.posix.dirname(current);
		if (parent === current) break;
		current = parent;
	}

	ancestors.reverse();
	const rules: IgnoreRule[] = [];
	for (const dir of ancestors) {
		rules.push(...(await readIgnoreRulesInDir(vm, dir, undefined, signal)));
	}
	return rules;
}

async function classifyGuestEntries(
	vm: VM,
	dir: string,
	entries: readonly string[],
	signal?: AbortSignal,
): Promise<EntryKind[] | undefined> {
	const kinds: EntryKind[] = [];
	for (let offset = 0; offset < entries.length; offset += ENTRY_CLASSIFY_BATCH_SIZE) {
		if (signal?.aborted) throw new Error("Operation aborted");
		const batch = entries.slice(offset, offset + ENTRY_CLASSIFY_BATCH_SIZE);
		try {
			const result = await vm.exec(["/bin/sh", "-c", ENTRY_CLASSIFIER_SCRIPT, "_", ...batch], {
				cwd: dir,
				...signalOptions(signal),
			});
			if (signal?.aborted) throw new Error("Operation aborted");
			if (result.exitCode !== 0) return undefined;
			const lines = result.stdout.endsWith("\n")
				? result.stdout.slice(0, -1).split("\n")
				: result.stdout.split("\n");
			if (lines.length !== batch.length) return undefined;
			for (const code of lines) {
				if (code === "l") kinds.push("symlink");
				else if (code === "d") kinds.push("dir");
				else if (code === "f") kinds.push("file");
				else kinds.push("other");
			}
		} catch {
			if (signal?.aborted) throw new Error("Operation aborted");
			return undefined;
		}
	}
	return kinds;
}

export async function walkGuestFiles(
	vm: VM,
	root: string,
	visit: (guestPath: string, relativePath: string) => Promise<boolean>,
	signal?: AbortSignal,
): Promise<boolean> {
	if (signal?.aborted) throw new Error("Operation aborted");
	const rootStat = await vm.fs.stat(root, { ...signalOptions(signal) });
	if (!rootStat.isDirectory()) return visit(root, path.posix.basename(root));

	const visitedDirs = new Set<string>();
	if (rootStat.ino !== 0) visitedDirs.add(`${rootStat.dev}:${rootStat.ino}`);

	const ancestorRules = await loadAncestorIgnoreRules(vm, root, signal);

	const walkDirectory = async (
		dir: string,
		relativeDir: string,
		inheritedRules: readonly IgnoreRule[],
	): Promise<boolean> => {
		if (signal?.aborted) throw new Error("Operation aborted");
		const entries = await vm.fs.listDir(dir, { ...signalOptions(signal) });
		const entrySet = new Set(entries);
		const localRules = await readIgnoreRulesInDir(vm, dir, entrySet, signal);
		const dirRules = localRules.length > 0 ? [...inheritedRules, ...localRules] : inheritedRules;

		const candidates = entries.filter((entry) => entry !== ".git" && entry !== "node_modules");
		if (candidates.length === 0) return true;

		const kinds = await classifyGuestEntries(vm, dir, candidates, signal);
		for (let i = 0; i < candidates.length; i++) {
			if (signal?.aborted) throw new Error("Operation aborted");
			const entry = candidates[i]!;
			const guestPath = path.posix.join(dir, entry);
			const relativePath = relativeDir ? path.posix.join(relativeDir, entry) : entry;

			let kind: EntryKind;
			let dirIdentity: string | undefined;
			if (kinds) {
				kind = kinds[i]!;
			} else {
				try {
					const entryStat = await vm.fs.stat(guestPath, { ...signalOptions(signal) });
					if (entryStat.isDirectory()) {
						kind = "dir";
						if (entryStat.ino !== 0) dirIdentity = `${entryStat.dev}:${entryStat.ino}`;
					} else if (entryStat.isFile()) {
						kind = "file";
					} else {
						kind = "other";
					}
				} catch {
					if (signal?.aborted) throw new Error("Operation aborted");
					continue;
				}
			}

			// Match built-in fd/rg defaults: never descend into symlinked directories or follow symlink cycles.
			if (kind === "symlink" || kind === "other") continue;

			if (kind === "dir") {
				if (isIgnoredPath(guestPath, true, dirRules)) continue;
				if (dirIdentity === undefined) {
					try {
						const dirStat = await vm.fs.stat(guestPath, { ...signalOptions(signal) });
						if (dirStat.ino !== 0) dirIdentity = `${dirStat.dev}:${dirStat.ino}`;
					} catch {
						if (signal?.aborted) throw new Error("Operation aborted");
						continue;
					}
				}
				if (dirIdentity !== undefined) {
					if (visitedDirs.has(dirIdentity)) continue;
					visitedDirs.add(dirIdentity);
				}
				if (!(await walkDirectory(guestPath, relativePath, dirRules))) return false;
			} else {
				if (isIgnoredPath(guestPath, false, dirRules)) continue;
				if (!(await visit(guestPath, relativePath))) return false;
			}
		}
		return true;
	};

	return walkDirectory(root, "", ancestorRules);
}

// Like the built-in find and grep: a pattern with '/' is relative to the search root, one without
// '/' matches file names at any depth.
function matchesToolGlob(relativePath: string, pattern: string): boolean {
	const normalizedPattern = pattern
		.split(path.sep)
		.join(path.posix.sep)
		.replace(/^(?:\.\/)+/, "");
	if (normalizedPattern.includes("/")) return path.posix.matchesGlob(relativePath, normalizedPattern);
	return path.posix.matchesGlob(path.posix.basename(relativePath), normalizedPattern);
}

export function createGondolinFindOps(
	vm: VM,
	localCwd: string,
	toGuestPath: GuestPathResolver,
	signal?: AbortSignal,
): FindOperations {
	return {
		exists: async (filePath) => {
			try {
				await vm.fs.access(toGuestPath(localCwd, filePath), { ...signalOptions(signal) });
				return true;
			} catch {
				if (signal?.aborted) throw new Error("Operation aborted");
				return false;
			}
		},
		glob: async (pattern, cwd, options) => {
			const root = toGuestPath(localCwd, cwd);
			const results: string[] = [];
			await walkGuestFiles(
				vm,
				root,
				async (_guestPath, relativePath) => {
					if (results.length >= options.limit) return false;
					if (matchesToolGlob(relativePath, pattern)) results.push(relativePath);
					return results.length < options.limit;
				},
				signal,
			);
			return results;
		},
	};
}

function createLineMatcher(pattern: string, literal: boolean | undefined, ignoreCase: boolean | undefined) {
	if (literal) {
		const needle = ignoreCase ? pattern.toLowerCase() : pattern;
		return (line: string) => (ignoreCase ? line.toLowerCase() : line).includes(needle);
	}
	// nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp -- grep tool pattern is a regex by contract, matched line-by-line against bounded lines
	const regex = new RegExp(pattern, ignoreCase ? "i" : undefined);
	return (line: string) => regex.test(line);
}

type GrepStreamState = {
	matcher: (line: string) => boolean;
	contextLines: number;
	effectiveLimit: number;
	outputLines: string[];
	outputBytes: number;
	matchCount: number;
	matchLimitReached: boolean;
	linesTruncated: boolean;
};

function pushGrepLine(
	state: GrepStreamState,
	displayPath: string,
	lineNumber: number,
	rawLine: string,
	isMatch: boolean,
): void {
	const { text, wasTruncated } = truncateLine(rawLine);
	if (wasTruncated) state.linesTruncated = true;
	const separator = isMatch ? ":" : "-";
	const formatted = `${displayPath}${separator}${lineNumber}${separator} ${text}`;
	if (state.outputBytes - 1 <= DEFAULT_MAX_BYTES) {
		state.outputLines.push(formatted);
	}
	state.outputBytes += Buffer.byteLength(formatted, "utf8") + 1;
}

async function scanGuestFileStream(
	vm: VM,
	guestPath: string,
	displayPath: string,
	state: GrepStreamState,
	signal?: AbortSignal,
): Promise<boolean> {
	let stream: Awaited<ReturnType<VM["fs"]["readFileStream"]>>;
	try {
		stream = await vm.fs.readFileStream(guestPath, { ...signalOptions(signal) });
	} catch {
		if (signal?.aborted) throw new Error("Operation aborted");
		return true;
	}

	const decoder = new StringDecoder("utf8");
	const beforeBuffer: Array<{ lineNumber: number; text: string; wasTruncated: boolean }> = [];
	let pending = "";
	let pendingTruncated = false;
	let lineNumber = 0;
	let afterRemaining = 0;
	let lastEmittedLine = 0;

	const processLine = (line: string): boolean => {
		if (signal?.aborted) throw new Error("Operation aborted");
		lineNumber++;
		if (state.matchCount >= state.effectiveLimit) {
			if (afterRemaining > 0) {
				pushGrepLine(state, displayPath, lineNumber, line, false);
				lastEmittedLine = lineNumber;
				afterRemaining--;
			}
			if (!state.matchLimitReached && state.matcher(line)) {
				state.matchLimitReached = true;
			}
			return afterRemaining > 0 || !state.matchLimitReached;
		}

		if (state.matcher(line)) {
			for (const ctxEntry of beforeBuffer) {
				if (ctxEntry.lineNumber > lastEmittedLine) {
					if (ctxEntry.wasTruncated) state.linesTruncated = true;
					pushGrepLine(state, displayPath, ctxEntry.lineNumber, ctxEntry.text, false);
					lastEmittedLine = ctxEntry.lineNumber;
				}
			}
			beforeBuffer.length = 0;
			pushGrepLine(state, displayPath, lineNumber, line, true);
			lastEmittedLine = lineNumber;
			state.matchCount++;
			afterRemaining = state.contextLines;
			return true;
		}

		if (afterRemaining > 0) {
			pushGrepLine(state, displayPath, lineNumber, line, false);
			lastEmittedLine = lineNumber;
			afterRemaining--;
			return true;
		}

		if (state.contextLines > 0) {
			const { text, wasTruncated } = truncateLine(line);
			beforeBuffer.push({ lineNumber, text, wasTruncated });
			if (beforeBuffer.length > state.contextLines) beforeBuffer.shift();
		}
		return true;
	};

	try {
		for await (const rawChunk of stream) {
			if (signal?.aborted) throw new Error("Operation aborted");
			const buf = Buffer.isBuffer(rawChunk) ? rawChunk : Buffer.from(String(rawChunk));
			// Skip binary files (including sparse files filled with NUL bytes) without buffering.
			if (buf.includes(0)) return true;

			const text = decoder.write(buf);
			let offset = 0;
			let newlineIndex = text.indexOf("\n", offset);
			while (newlineIndex !== -1) {
				let line: string;
				if (!pendingTruncated) {
					const piece = text.slice(offset, newlineIndex);
					const available = MAX_SCAN_LINE_CHARS - pending.length;
					line = available > 0 ? pending + piece.slice(0, available) : pending;
				} else {
					line = pending;
				}
				if (line.endsWith("\r")) line = line.slice(0, -1);
				pending = "";
				pendingTruncated = false;
				offset = newlineIndex + 1;
				if (!processLine(line)) return false;
				newlineIndex = text.indexOf("\n", offset);
			}

			if (!pendingTruncated && offset < text.length) {
				const remainder = text.slice(offset);
				const available = MAX_SCAN_LINE_CHARS - pending.length;
				if (remainder.length > available) {
					pending += remainder.slice(0, available);
					pendingTruncated = true;
				} else {
					pending += remainder;
				}
			}
		}

		const tail = decoder.end();
		if (!pendingTruncated && tail.length > 0) {
			const available = MAX_SCAN_LINE_CHARS - pending.length;
			if (available > 0) pending += tail.slice(0, available);
		}
		if (pending.length > 0) {
			const finalLine = pending.endsWith("\r") ? pending.slice(0, -1) : pending;
			if (!processLine(finalLine)) return false;
		}
		return !state.matchLimitReached;
	} catch (error) {
		if (signal?.aborted) throw new Error("Operation aborted");
		void error;
		return true;
	} finally {
		stream.destroy();
	}
}

export async function executeGondolinGrep(
	vm: VM,
	localCwd: string,
	toGuestPath: GuestPathResolver,
	params: GrepToolInput,
	signal?: AbortSignal,
): Promise<TextToolResult<GrepToolDetails>> {
	const root = toGuestPath(localCwd, params.path ?? ".");
	const rootStat = await vm.fs.stat(root, { ...signalOptions(signal) });
	const rootIsDirectory = rootStat.isDirectory();
	const contextLines =
		params.context !== undefined && Number.isFinite(params.context) && params.context > 0
			? Math.min(Math.floor(params.context), Number.MAX_SAFE_INTEGER)
			: 0;
	const effectiveLimit =
		params.limit !== undefined && Number.isFinite(params.limit)
			? Math.max(1, Math.floor(params.limit))
			: DEFAULT_GREP_LIMIT;
	const state: GrepStreamState = {
		matcher: createLineMatcher(params.pattern, params.literal, params.ignoreCase),
		contextLines,
		effectiveLimit,
		outputLines: [],
		outputBytes: 0,
		matchCount: 0,
		matchLimitReached: false,
		linesTruncated: false,
	};

	await walkGuestFiles(
		vm,
		root,
		async (guestPath, relativePath) => {
			if (state.matchLimitReached) return false;
			if (params.glob && !matchesToolGlob(relativePath, params.glob)) return true;
			const displayPath = rootIsDirectory ? relativePath : path.posix.basename(guestPath);
			return scanGuestFileStream(vm, guestPath, displayPath, state, signal);
		},
		signal,
	);

	if (state.matchCount === 0) return { content: [{ type: "text", text: "No matches found" }], details: undefined };

	const rawOutput = state.outputLines.join("\n");
	const truncation = truncateHead(rawOutput, { maxLines: Number.MAX_SAFE_INTEGER });
	const details: GrepToolDetails = {};
	const notices: string[] = [];
	let output = truncation.content;

	if (state.matchLimitReached) {
		details.matchLimitReached = state.effectiveLimit;
		notices.push(`${state.effectiveLimit} matches limit reached`);
	}
	if (state.linesTruncated) {
		details.linesTruncated = true;
		notices.push("long lines truncated");
	}
	if (truncation.truncated) {
		details.truncation = truncation;
		notices.push(`${formatSize(DEFAULT_MAX_BYTES)} limit reached`);
	}
	if (notices.length > 0) output += `\n\n[${notices.join(". ")}]`;

	return {
		content: [{ type: "text", text: output }],
		details: Object.keys(details).length > 0 ? details : undefined,
	};
}
