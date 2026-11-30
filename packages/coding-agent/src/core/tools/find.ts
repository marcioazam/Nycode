import { createInterface } from "node:readline";
import { spawn } from "child_process";
import { Minimatch } from "minimatch";
import path from "path";
import { type Static, Type } from "typebox";
import { ensureTool } from "../../utils/tools-manager.ts";
import type { ExtensionContext, ToolDefinition } from "../extensions/types.ts";
import { pathExists, resolveToCwd } from "./path-utils.ts";
import { findRenderers } from "./renderers/find.ts";
import {
	computeSearchQueryHash,
	decodeSearchCursor,
	encodeSearchCursor,
	FIND_WEAK_SAMPLE_SIZE,
	sampleWeakFindResults,
} from "./search-format.ts";
import { type TypeBoxAgentTool, wrapToolDefinition } from "./tool-definition-wrapper.ts";
import { DEFAULT_MAX_BYTES, formatSize, type TruncationResult, truncateHead } from "./truncate.ts";

export { FIND_WEAK_SAMPLE_SIZE };

/** Relativize a find result against the search root and normalize it to posix separators. */
export function relativizeFindResultPath(
	resultPath: string,
	searchPath: string,
	pathModule: path.PlatformPath = path,
): string {
	const hadTrailingSeparator =
		resultPath.endsWith(pathModule.sep) || (pathModule.sep === "\\" && resultPath.endsWith("/"));
	const relativePath = pathModule.isAbsolute(resultPath) ? pathModule.relative(searchPath, resultPath) : resultPath;
	const posixPath = relativePath.split(pathModule.sep).join("/");
	return hadTrailingSeparator && !posixPath.endsWith("/") ? `${posixPath}/` : posixPath;
}

const findSchema = Type.Object({
	pattern: Type.String({
		description:
			"Glob pattern relative to the search directory, e.g. 'src/**/*.ts'. Without '/', e.g. '*.ts', it matches file names at any depth",
	}),
	path: Type.Optional(Type.String({ description: "Directory to search in (default: current directory)" })),
	exclude: Type.Optional(
		Type.Array(Type.String(), {
			description: "Glob patterns to exclude from search results (e.g. ['dist/**', '*.snap'])",
		}),
	),
	limit: Type.Optional(Type.Number({ description: "Maximum number of results (default: 1000)" })),
	cursor: Type.Optional(
		Type.String({
			description:
				"Opaque pagination cursor from a previous truncated find call (pass empty string to enable cursor pagination on page 1)",
		}),
	),
	sampleWeak: Type.Optional(
		Type.Boolean({
			description: `Sample results dominated by weak/deep paths down to ${FIND_WEAK_SAMPLE_SIZE} entries (default: false)`,
		}),
	),
});

export const findToolSystemPromptContribution = {
	snippet: "Find files by glob pattern (respects .gitignore)",
	guidelines: [],
} as const;

export type FindToolInput = Static<typeof findSchema>;

const DEFAULT_LIMIT = 1000;

export interface FindToolDetails {
	truncation?: TruncationResult;
	resultLimitReached?: number;
	nextCursor?: string;
	weakSampled?: boolean;
	omittedWeakCount?: number;
}

/**
 * Pluggable operations for the find tool.
 * Override these to delegate file search to remote systems (for example SSH).
 */
export interface FindOperations {
	/** Check if path exists */
	exists: (absolutePath: string) => Promise<boolean> | boolean;
	/** Find files matching glob pattern. Returns relative or absolute paths. */
	glob: (pattern: string, cwd: string, options: { ignore: string[]; limit: number }) => Promise<string[]> | string[];
}

const defaultFindOperations: FindOperations = {
	exists: pathExists,
	// This is a placeholder. Actual fd execution happens in execute() when no custom glob is provided.
	glob: () => [],
};

export interface FindToolOptions {
	/** Custom operations for find. Default: local filesystem plus fd */
	operations?: FindOperations;
}

export function createFindToolDefinition(
	cwd: string,
	options?: FindToolOptions,
): ToolDefinition<typeof findSchema, FindToolDetails | undefined> {
	const customOps = options?.operations;
	return {
		name: "find",
		label: "find",
		description: `Search for files by glob pattern. Returns matching file paths relative to the search directory. Respects .gitignore. Output is truncated to ${DEFAULT_LIMIT} results or ${DEFAULT_MAX_BYTES / 1024}KB (whichever is hit first).`,
		promptSnippet: findToolSystemPromptContribution.snippet,
		parameters: findSchema,
		async execute(
			_toolCallId,
			{ pattern, path: searchDir, exclude, limit, cursor, sampleWeak }: FindToolInput,
			signal?: AbortSignal,
			_onUpdate?,
			ctx?: ExtensionContext,
		) {
			return new Promise((resolve, reject) => {
				if (signal?.aborted) {
					reject(new Error("Operation aborted"));
					return;
				}

				let settled = false;
				let stopChild: (() => void) | undefined;
				const settle = (fn: () => void) => {
					if (settled) return;
					settled = true;
					signal?.removeEventListener("abort", onAbort);
					stopChild = undefined;
					fn();
				};
				const onAbort = () => {
					stopChild?.();
					settle(() => reject(new Error("Operation aborted")));
				};
				signal?.addEventListener("abort", onAbort, { once: true });

				(async () => {
					try {
						const searchPath = resolveToCwd(searchDir || ".", ctx?.cwd || cwd);
						// fd treats --max-results 0 as unlimited, so a limit below 1 means 1.
						const effectiveLimit = Math.max(1, Math.floor(limit ?? DEFAULT_LIMIT));
						const paginateRequested = cursor !== undefined;
						const queryHash = computeSearchQueryHash({
							tool: "find",
							searchPath,
							pattern,
							exclude: exclude ?? null,
						});

						let startOffset = 0;
						if (cursor !== undefined && cursor !== "") {
							const decoded = decodeSearchCursor(cursor, queryHash);
							if (decoded.kind === "invalid") {
								settle(() => reject(new Error(`Invalid find cursor: ${decoded.reason}`)));
								return;
							}
							startOffset = decoded.payload.offset;
						}

						const ops = customOps ?? defaultFindOperations;

						// If custom operations provide glob(), use that instead of fd.
						if (customOps?.glob) {
							if (!(await ops.exists(searchPath))) {
								settle(() => reject(new Error(`Path not found: ${searchPath}`)));
								return;
							}
							if (signal?.aborted) {
								settle(() => reject(new Error("Operation aborted")));
								return;
							}
							const ignoreList = ["**/node_modules/**", "**/.git/**", ...(exclude ?? [])];
							// One result past the limit tells "exactly N matches" apart from "more than N".
							const results = await ops.glob(pattern, searchPath, {
								ignore: ignoreList,
								limit: startOffset + effectiveLimit + 1,
							});
							if (signal?.aborted) {
								settle(() => reject(new Error("Operation aborted")));
								return;
							}
							const pageSlice = results.slice(startOffset);
							if (pageSlice.length === 0) {
								settle(() =>
									resolve({
										content: [{ type: "text", text: "No files found matching pattern" }],
										details: undefined,
									}),
								);
								return;
							}

							const resultLimitReached = pageSlice.length > effectiveLimit;
							// Relativize paths against the search root for stable output.
							let relativized = pageSlice
								.slice(0, effectiveLimit)
								.map((p) => relativizeFindResultPath(p, searchPath));

							const details: FindToolDetails = {};
							const notices: string[] = [];
							if (sampleWeak === true) {
								const sampled = sampleWeakFindResults(relativized, pattern, FIND_WEAK_SAMPLE_SIZE);
								if (sampled.weakSampled) {
									relativized = [...sampled.sampled];
									details.weakSampled = true;
									details.omittedWeakCount = sampled.omittedCount;
									notices.push(
										`Showing ${FIND_WEAK_SAMPLE_SIZE} weak-match samples (${sampled.omittedCount} omitted). Refine pattern or set sampleWeak=false for all results`,
									);
								}
							}

							const rawOutput = relativized.join("\n");
							const truncation = truncateHead(rawOutput, { maxLines: Number.MAX_SAFE_INTEGER });
							let resultOutput = truncation.content;
							if (resultLimitReached) {
								notices.push(`${effectiveLimit} results limit reached`);
								details.resultLimitReached = effectiveLimit;
								if (paginateRequested) {
									const nextCursor = encodeSearchCursor({
										v: 1,
										queryHash,
										offset: startOffset + effectiveLimit,
										limit: effectiveLimit,
									});
									details.nextCursor = nextCursor;
									notices.push(`Use cursor=${nextCursor} for next page`);
								}
							}
							if (truncation.truncated) {
								notices.push(`${formatSize(DEFAULT_MAX_BYTES)} limit reached`);
								details.truncation = truncation;
							}
							if (notices.length > 0) {
								resultOutput += `\n\n[${notices.join(". ")}]`;
							}
							settle(() =>
								resolve({
									content: [{ type: "text", text: resultOutput }],
									details: Object.keys(details).length > 0 ? details : undefined,
								}),
							);
							return;
						}

						// Default implementation uses fd.
						const fdPath = await ensureTool("fd");
						if (signal?.aborted) {
							settle(() => reject(new Error("Operation aborted")));
							return;
						}
						if (!fdPath) {
							settle(() => reject(new Error("fd is not available and could not be downloaded")));
							return;
						}

						const args: string[] = ["--color=never", "--hidden"];

						// fd normally ignores .gitignore outside git repos, so keep --no-require-git
						// there. Inside repos, use fd's default git-aware behavior so parent
						// .gitignore rules stop at nested repo boundaries:
						// https://github.com/earendil-works/pi/issues/5960
						let insideGitRepo = false;
						for (let current = searchPath; ; ) {
							if (await pathExists(path.join(current, ".git"))) {
								insideGitRepo = true;
								break;
							}
							const parent = path.dirname(current);
							if (parent === current) break;
							current = parent;
						}
						if (!insideGitRepo) args.push("--no-require-git");

						if (exclude) {
							for (const ex of exclude) {
								const cleaned = ex.replace(/^(?:\.\/)+/, "");
								if (cleaned) {
									// Single --exclude=... arg prevents flag injection for patterns starting with '-'.
									args.push(`--exclude=${cleaned}`);
								}
							}
						}

						// fd --glob matches against the basename unless --full-path is set; in --full-path
						// mode it matches against the absolute candidate path.
						// On Windows `\` is a path separator, so native patterns like 'src\**\*.ts' are
						// normalized to '/' (#9262). On POSIX `\` stays a glob escape character.
						let effectivePattern = process.platform === "win32" ? pattern.replaceAll("\\", "/") : pattern;
						// fd's full paths never contain "/./", so "./src/*.ts" would find nothing; drop the "./".
						effectivePattern = effectivePattern.replace(/^(?:\.\/)+/, "");
						const isPathPattern = effectivePattern.includes("/");
						// fd's smart case: an all-lowercase pattern matches case-insensitively.
						const ignoreCase = effectivePattern === effectivePattern.toLowerCase();
						// A relative path pattern is anchored at the search path, like grep's glob (#12066):
						// 'src/*.ts' finds 'src/a.ts' but not 'pkg/src/b.ts'; '**/src/*.ts' finds both.
						// Absolute patterns are matched as given.
						const isRelativePathPattern = isPathPattern && !path.isAbsolute(effectivePattern);
						const windowsPathMatcher =
							process.platform === "win32" && isPathPattern
								? new Minimatch(effectivePattern.replace(/\/\*\*$/, "/**/*"), {
										dot: true,
										noext: true,
										nocase: ignoreCase,
									})
								: undefined;
						if (windowsPathMatcher) {
							args.push("--", "", searchPath);
						} else {
							// When cursor pagination is requested, fd must list all matches so we can sort
							// deterministically across pages (fd walks directories in parallel).
							args.push("--glob");
							if (!paginateRequested) {
								// One result past the limit tells "exactly N matches" apart from "more than N" (#7121).
								args.push("--max-results", String(effectiveLimit + 1));
							}
							if (isPathPattern) args.push("--full-path");
							if (isRelativePathPattern) {
								const escapedRoot = searchPath.replace(/\/+$/, "").replace(/[\\*?[\]{}]/g, "\\$&");
								effectivePattern = `${escapedRoot}/${effectivePattern}`;
								if (ignoreCase) args.push("--ignore-case");
							}
							args.push("--", effectivePattern, searchPath);
						}

						// An abort during the .git lookup above already rejected the call, but there was no
						// child to stop yet. Do not start fd.
						if (signal?.aborted) return;
						const child = spawn(fdPath, args, { stdio: ["ignore", "pipe", "pipe"] });
						const rl = createInterface({ input: child.stdout });
						let stderr = "";
						let storedResults: string[] = [];
						const allPaginatedResults: string[] = [];
						let resultCount = 0;
						let outputBytes = 0;
						let resultLimitReached = false;

						stopChild = () => {
							if (!child.killed) {
								child.kill();
							}
						};

						const cleanup = () => {
							rl.close();
						};

						child.stderr?.on("data", (chunk) => {
							stderr += chunk.toString();
						});

						rl.on("line", (rawLine) => {
							const line = rawLine.replace(/\r$/, "").trim();
							if (!line) return;
							const result = relativizeFindResultPath(line, searchPath);
							if (windowsPathMatcher && !windowsPathMatcher.match(isRelativePathPattern ? result : line)) return;
							if (paginateRequested) {
								allPaginatedResults.push(result);
								return;
							}
							if (resultCount === effectiveLimit) {
								resultLimitReached = true;
								// Without --max-results, fd keeps listing after the limit.
								if (windowsPathMatcher) stopChild?.();
								return;
							}
							resultCount++;
							if (outputBytes - 1 <= DEFAULT_MAX_BYTES) storedResults.push(result);
							outputBytes += Buffer.byteLength(result, "utf-8") + 1;
						});

						child.on("error", (error) => {
							cleanup();
							settle(() => reject(new Error(`Failed to run fd: ${error.message}`)));
						});

						child.on("close", (code) => {
							cleanup();
							if (signal?.aborted) {
								settle(() => reject(new Error("Operation aborted")));
								return;
							}
							if (paginateRequested) {
								allPaginatedResults.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
								const pageSlice = allPaginatedResults.slice(startOffset);
								resultLimitReached = pageSlice.length > effectiveLimit;
								const pageItems = pageSlice.slice(0, effectiveLimit);
								resultCount = pageItems.length;
								storedResults = [];
								outputBytes = 0;
								for (const item of pageItems) {
									if (outputBytes - 1 <= DEFAULT_MAX_BYTES) storedResults.push(item);
									outputBytes += Buffer.byteLength(item, "utf-8") + 1;
								}
							}
							if (code !== 0 && resultCount === 0) {
								const errorMsg = stderr.trim() || `fd exited with code ${code}`;
								settle(() => reject(new Error(errorMsg)));
								return;
							}
							if (resultCount === 0) {
								settle(() =>
									resolve({
										content: [{ type: "text", text: "No files found matching pattern" }],
										details: undefined,
									}),
								);
								return;
							}

							const details: FindToolDetails = {};
							const notices: string[] = [];
							let totalLines = resultCount;
							let totalBytes = outputBytes - 1;

							if (sampleWeak === true) {
								const sampled = sampleWeakFindResults(storedResults, pattern, FIND_WEAK_SAMPLE_SIZE);
								if (sampled.weakSampled) {
									storedResults = [...sampled.sampled];
									totalLines = storedResults.length;
									totalBytes = Buffer.byteLength(storedResults.join("\n"), "utf-8");
									details.weakSampled = true;
									details.omittedWeakCount = sampled.omittedCount;
									notices.push(
										`Showing ${FIND_WEAK_SAMPLE_SIZE} weak-match samples (${sampled.omittedCount} omitted). Refine pattern or set sampleWeak=false for all results`,
									);
								}
							}

							const truncation = {
								...truncateHead(storedResults.join("\n"), { maxLines: Number.MAX_SAFE_INTEGER }),
								totalLines,
								totalBytes,
							};
							let resultOutput = truncation.content;
							if (resultLimitReached) {
								notices.push(
									`${effectiveLimit} results limit reached. Use limit=${effectiveLimit * 2} for more, or refine pattern`,
								);
								details.resultLimitReached = effectiveLimit;
								if (paginateRequested) {
									const nextCursor = encodeSearchCursor({
										v: 1,
										queryHash,
										offset: startOffset + effectiveLimit,
										limit: effectiveLimit,
									});
									details.nextCursor = nextCursor;
									notices.push(`Use cursor=${nextCursor} for next page`);
								}
							}
							if (truncation.truncated) {
								notices.push(`${formatSize(DEFAULT_MAX_BYTES)} limit reached`);
								details.truncation = truncation;
							}
							if (notices.length > 0) {
								resultOutput += `\n\n[${notices.join(". ")}]`;
							}
							settle(() =>
								resolve({
									content: [{ type: "text", text: resultOutput }],
									details: Object.keys(details).length > 0 ? details : undefined,
								}),
							);
						});
					} catch (e) {
						if (signal?.aborted) {
							settle(() => reject(new Error("Operation aborted")));
							return;
						}
						const error = e instanceof Error ? e : new Error(String(e));
						settle(() => reject(error));
					}
				})();
			});
		},
		...findRenderers,
	};
}

export function createFindTool(cwd: string, options?: FindToolOptions): TypeBoxAgentTool<typeof findSchema> {
	return wrapToolDefinition(createFindToolDefinition(cwd, options));
}
