import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { promisify } from "node:util";
import { truncateLine } from "./truncate.ts";

const execFileAsync = promisify(execFile);

export const FIND_WEAK_SAMPLE_SIZE = 5;

const GIT_STATUS_TIMEOUT_MS = 150;
const GIT_STATUS_CACHE_TTL_MS = 2_000;

export type GrepPatternCheck =
	| { readonly kind: "valid" }
	| { readonly kind: "rejected_wildcard"; readonly message: string };

export interface SearchCursorPayload {
	readonly v: 1;
	readonly queryHash: string;
	readonly offset: number;
	readonly limit: number;
}

export type DecodedCursor =
	| { readonly kind: "valid"; readonly payload: SearchCursorPayload }
	| { readonly kind: "invalid"; readonly reason: "malformed" | "query_mismatch" };

export interface GrepMatchItem {
	readonly file: string;
	readonly lineNumber: number;
	readonly text: string;
	readonly isMatch: boolean;
}

const WILDCARD_ATOMS = [
	"[\\s\\S]",
	"[\\S\\s]",
	"[\\w\\W]",
	"[\\W\\w]",
	"[\\d\\D]",
	"[\\D\\d]",
	"[ \\S]",
	".*",
	".+",
	"\\s",
	"*",
] as const;

function isAsciiDigit(code: number): boolean {
	return code >= 48 && code <= 57;
}

/** Linear-time scanner matching sequences of universal wildcard atoms with optional quantifiers. */
function isUniversalWildcardSequence(core: string): boolean {
	if (core.length === 0) return false;
	let i = 0;
	while (i < core.length) {
		let matchedAtomLen = 0;
		for (const atom of WILDCARD_ATOMS) {
			if (core.startsWith(atom, i)) {
				matchedAtomLen = atom.length;
				break;
			}
		}
		if (matchedAtomLen === 0) return false;
		i += matchedAtomLen;

		if (i >= core.length) break;
		const ch = core[i];
		if (ch === "*" || ch === "+") {
			i++;
			if (i < core.length && core[i] === "?") i++;
		} else if (ch === "?") {
			i++;
		} else if (ch === "{") {
			let p = i + 1;
			while (p < core.length && isAsciiDigit(core.charCodeAt(p))) p++;
			if (p < core.length && core[p] === ",") {
				p++;
				while (p < core.length && isAsciiDigit(core.charCodeAt(p))) p++;
			}
			if (p < core.length && core[p] === "}") {
				i = p + 1;
			} else {
				return false;
			}
		}
	}
	return true;
}

function stripOuterAnchorsAndGroups(raw: string): string {
	let current = raw.trim();
	let prev = "";
	while (current !== prev) {
		prev = current;
		let start = 0;
		while (start < current.length && current[start] === "^") start++;
		let end = current.length;
		while (end > start && current[end - 1] === "$") end--;
		current = current.slice(start, end);
		if (current.startsWith("(?:") && current.endsWith(")")) {
			current = current.slice(3, -1);
		} else if (current.startsWith("(") && current.endsWith(")")) {
			current = current.slice(1, -1);
		}
	}
	return current;
}

/**
 * Detect pure universal wildcard patterns (`*`, `.*`, `.+`, `^.*$`, `^.+$`, `\s*`, `[\s\S]*`, etc.)
 * that match every line in every file and waste context.
 */
export function isWildcardOnlyPattern(pattern: string): boolean {
	if (pattern.length === 0 || pattern.length > 128) return false;
	const core = stripOuterAnchorsAndGroups(pattern);
	if (core.length === 0) return false;
	if (core === "*" || core === ".*" || core === ".+" || core === ".*?" || core === ".+?") {
		return true;
	}
	return isUniversalWildcardSequence(core);
}

export function checkGrepPattern(pattern: string, literal?: boolean): GrepPatternCheck {
	if (literal === true) return { kind: "valid" };
	if (isWildcardOnlyPattern(pattern)) {
		return {
			kind: "rejected_wildcard",
			message: `Pattern "${pattern}" is a wildcard-only pattern that matches every line. Use the find tool to list files, or provide a concrete search pattern.`,
		};
	}
	return { kind: "valid" };
}

/**
 * Group grep match/context lines by file path with an optional `[modified in git]` annotation
 * on each file header, truncating long lines via `truncateLine`.
 */
export function formatGroupedGrepMatches(
	matches: readonly GrepMatchItem[],
	modifiedSet: ReadonlySet<string>,
): { text: string; linesTruncated: boolean } {
	if (matches.length === 0) return { text: "", linesTruncated: false };

	const grouped = new Map<string, GrepMatchItem[]>();
	for (const item of matches) {
		let bucket = grouped.get(item.file);
		if (!bucket) {
			bucket = [];
			grouped.set(item.file, bucket);
		}
		bucket.push(item);
	}

	let linesTruncated = false;
	const sections: string[] = [];

	for (const [file, items] of grouped) {
		const header = modifiedSet.has(file) ? `${file} [modified in git]` : file;
		const lines: string[] = [header];
		for (const item of items) {
			const sanitized = item.text.replace(/\r?\n?$/, "");
			const { text: truncatedText, wasTruncated } = truncateLine(sanitized);
			if (wasTruncated) linesTruncated = true;
			lines.push(item.isMatch ? `  ${item.lineNumber}: ${truncatedText}` : `  ${item.lineNumber}- ${truncatedText}`);
		}
		sections.push(lines.join("\n"));
	}

	return { text: sections.join("\n"), linesTruncated };
}

interface GitStatusCacheEntry {
	readonly expiresAt: number;
	readonly files: ReadonlySet<string>;
}

const gitModifiedCache = new Map<string, GitStatusCacheEntry>();

export function clearGitModifiedFilesCache(): void {
	gitModifiedCache.clear();
}

function parsePorcelainPaths(stdout: string): Set<string> {
	const files = new Set<string>();
	for (const rawLine of stdout.split("\n")) {
		if (rawLine.length < 4) continue;
		let entry = rawLine.slice(3).trim();
		if (!entry) continue;
		const arrowIdx = entry.indexOf(" -> ");
		if (arrowIdx !== -1) {
			entry = entry.slice(arrowIdx + 4).trim();
		}
		if (entry.startsWith('"') && entry.endsWith('"') && entry.length >= 2) {
			entry = entry.slice(1, -1);
		}
		files.add(entry.replace(/\\/g, "/"));
	}
	return files;
}

/**
 * Collect git-modified relative file paths for `cwd` using `GIT_OPTIONAL_LOCKS=0`,
 * a 150ms timeout, and a 2s per-cwd cache. Fails open to an empty Set.
 */
export async function getGitModifiedFiles(cwd: string, signal?: AbortSignal): Promise<ReadonlySet<string>> {
	const now = Date.now();
	const cached = gitModifiedCache.get(cwd);
	if (cached && cached.expiresAt > now) {
		return cached.files;
	}
	if (signal?.aborted) {
		return new Set<string>();
	}

	try {
		const { stdout } = await execFileAsync("git", ["--no-optional-locks", "status", "--porcelain"], {
			cwd,
			timeout: GIT_STATUS_TIMEOUT_MS,
			signal,
			env: { ...process.env, GIT_OPTIONAL_LOCKS: "0" },
			maxBuffer: 2 * 1024 * 1024,
		});
		const files = parsePorcelainPaths(stdout);
		gitModifiedCache.set(cwd, { expiresAt: Date.now() + GIT_STATUS_CACHE_TTL_MS, files });
		return files;
	} catch {
		const empty = new Set<string>();
		gitModifiedCache.set(cwd, { expiresAt: Date.now() + GIT_STATUS_CACHE_TTL_MS, files: empty });
		return empty;
	}
}

export function computeSearchQueryHash(parts: Record<string, unknown>): string {
	const sortedKeys = Object.keys(parts).sort();
	const normalized: Record<string, unknown> = {};
	for (const key of sortedKeys) {
		normalized[key] = parts[key];
	}
	return createHash("sha256").update(JSON.stringify(normalized)).digest("hex").slice(0, 16);
}

export function encodeSearchCursor(payload: SearchCursorPayload): string {
	return Buffer.from(JSON.stringify(payload), "utf-8").toString("base64url");
}

export function decodeSearchCursor(cursor: string, expectedQueryHash: string): DecodedCursor {
	try {
		const decoded = Buffer.from(cursor, "base64url").toString("utf-8");
		const parsed = JSON.parse(decoded) as unknown;
		if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
			return { kind: "invalid", reason: "malformed" };
		}
		const obj = parsed as Record<string, unknown>;
		if (
			obj.v !== 1 ||
			typeof obj.queryHash !== "string" ||
			typeof obj.offset !== "number" ||
			!Number.isInteger(obj.offset) ||
			obj.offset < 0 ||
			typeof obj.limit !== "number" ||
			!Number.isInteger(obj.limit) ||
			obj.limit < 1
		) {
			return { kind: "invalid", reason: "malformed" };
		}
		if (obj.queryHash !== expectedQueryHash) {
			return { kind: "invalid", reason: "query_mismatch" };
		}
		return {
			kind: "valid",
			payload: {
				v: 1,
				queryHash: obj.queryHash,
				offset: obj.offset,
				limit: obj.limit,
			},
		};
	} catch {
		return { kind: "invalid", reason: "malformed" };
	}
}

const WEAK_DIR_SEGMENTS = new Set([
	"dist",
	"build",
	"out",
	"coverage",
	"__snapshots__",
	"snapshots",
	"fixtures",
	"vendor",
	"generated",
	".cache",
]);

/**
 * Classify whether a `find` result path is a weak/low-signal match (e.g., deep or generated
 * path not specifically targeted by the pattern).
 */
export function isWeakFindMatch(relativePath: string, pattern: string): boolean {
	const normalized = relativePath.replace(/\\/g, "/");
	const segments = normalized.split("/").filter(Boolean);
	const lowerPattern = pattern.toLowerCase();

	for (const segment of segments.slice(0, -1)) {
		const lowerSeg = segment.toLowerCase();
		if (WEAK_DIR_SEGMENTS.has(lowerSeg) && !lowerPattern.includes(lowerSeg)) {
			return true;
		}
	}

	const patternDepth = pattern.split("/").filter(Boolean).length;
	return segments.length >= Math.max(5, patternDepth + 3);
}

/**
 * When a `find` result list is dominated by weak matches, sample at most `FIND_WEAK_SAMPLE_SIZE`
 * entries and return the omitted count so context is not flooded.
 */
export function sampleWeakFindResults(
	results: readonly string[],
	pattern: string,
	sampleSize: number = FIND_WEAK_SAMPLE_SIZE,
): { readonly sampled: readonly string[]; readonly omittedCount: number; readonly weakSampled: boolean } {
	if (results.length <= sampleSize) {
		return { sampled: results, omittedCount: 0, weakSampled: false };
	}
	const weakCount = results.filter((entry) => isWeakFindMatch(entry, pattern)).length;
	if (weakCount < results.length) {
		return { sampled: results, omittedCount: 0, weakSampled: false };
	}
	return {
		sampled: results.slice(0, sampleSize),
		omittedCount: results.length - sampleSize,
		weakSampled: true,
	};
}
