/**
 * Hardened disk cache for `web_fetch` under `<agentDir>/cache/web/`.
 *
 * Security & durability properties:
 * - Directory created with mode `0o700` and validated fail-closed via `lstatSync` + `O_NOFOLLOW`
 *   (symlinks are refused).
 * - Atomic writes via `O_CREAT | O_EXCL | O_WRONLY | O_NOFOLLOW` (`0o600`), `fsyncSync`,
 *   `dev`/`ino` verification against TOCTOU, and `renameSync`.
 * - Hardened reads via `O_RDONLY | O_NOFOLLOW` with `lstatSync`/`fstatSync` `dev`/`ino` check.
 * - TTL honoring `CLAUDE_CODE_WEBFETCH_CACHE_TTL_MS` (default 15 minutes) and eviction caps of
 *   128 entries / 64 MiB.
 * - On-demand pagination (`offset`, `limit`, `find`) over the full cached body.
 */

import { createHash, randomBytes } from "node:crypto";
import {
	closeSync,
	constants,
	fstatSync,
	fsyncSync,
	lstatSync,
	mkdirSync,
	openSync,
	readdirSync,
	readFileSync,
	renameSync,
	unlinkSync,
	writeSync,
} from "node:fs";
import { join } from "node:path";
import { getAgentDir } from "../../config.ts";
import { parseNumericEnv } from "../_shared/util/values.ts";

export const DEFAULT_WEBFETCH_CACHE_TTL_MS = 15 * 60 * 1000;
export const DEFAULT_WEBFETCH_CACHE_MAX_ENTRIES = 128;
export const DEFAULT_WEBFETCH_CACHE_MAX_BYTES = 64 * 1024 * 1024;
export const DEFAULT_SLICE_LIMIT = 30_000;

const DIR_MODE = 0o700;
const FILE_MODE = 0o600;

export interface WebCacheSliceOptions {
	readonly offset?: number;
	readonly limit?: number;
	readonly find?: string;
}

export type CacheReadResult =
	| {
			readonly kind: "hit";
			readonly slice: string;
			readonly totalChars: number;
			readonly startOffset: number;
			readonly endOffset: number;
			readonly nextOffset?: number;
			readonly findMatched?: boolean;
	  }
	| { readonly kind: "miss" };

interface StoredCacheEntry {
	readonly version: 1;
	readonly url: string;
	readonly storedAt: number;
	readonly expiresAt: number;
	readonly contentType: string;
	readonly text: string;
}

export interface WebCacheStoreOptions {
	/** Directory where cache entries are stored. Defaults to `<agentDir>/cache/web`. */
	readonly cacheDir?: string;
	/** Override TTL in milliseconds (otherwise reads `CLAUDE_CODE_WEBFETCH_CACHE_TTL_MS`, default 15m). */
	readonly ttlMs?: number;
	/** Maximum number of cached files before oldest-first eviction. Default: 128. */
	readonly maxEntries?: number;
	/** Maximum total bytes across cached files before oldest-first eviction. Default: 64 MiB. */
	readonly maxBytes?: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getErrnoCode(error: unknown): string | undefined {
	return error instanceof Error && "code" in error && typeof error.code === "string" ? error.code : undefined;
}

export function resolveWebFetchCacheTtlMs(): number {
	const parsed = parseNumericEnv(process.env.CLAUDE_CODE_WEBFETCH_CACHE_TTL_MS);
	return parsed !== undefined && parsed >= 0 ? parsed : DEFAULT_WEBFETCH_CACHE_TTL_MS;
}

/** Slice a full document body using `offset`, `limit`, and optional case-insensitive `find`. */
export function sliceCachedBody(
	text: string,
	options: WebCacheSliceOptions = {},
): Extract<CacheReadResult, { kind: "hit" }> {
	const totalChars = text.length;
	const maxLen =
		options.limit !== undefined && Number.isFinite(options.limit) && options.limit > 0
			? Math.floor(options.limit)
			: DEFAULT_SLICE_LIMIT;
	const rawOffset =
		options.offset !== undefined && Number.isFinite(options.offset) && options.offset >= 0
			? Math.floor(options.offset)
			: 0;

	if (options.find && options.find.length > 0) {
		const searchFrom = Math.min(rawOffset, totalChars);
		const matchIdx = text.toLowerCase().indexOf(options.find.toLowerCase(), searchFrom);
		if (matchIdx === -1) {
			return {
				kind: "hit",
				slice: "",
				totalChars,
				startOffset: searchFrom,
				endOffset: searchFrom,
				findMatched: false,
			};
		}
		// Start on the line containing the match (up to 120 chars before match) for clean context.
		const lineStart = text.lastIndexOf("\n", matchIdx) + 1;
		const startOffset = Math.max(searchFrom, Math.max(lineStart, matchIdx - 120));
		const endOffset = Math.min(totalChars, startOffset + maxLen);
		const nextOffset = endOffset < totalChars ? endOffset : undefined;
		return {
			kind: "hit",
			slice: text.slice(startOffset, endOffset),
			totalChars,
			startOffset,
			endOffset,
			...(nextOffset !== undefined ? { nextOffset } : {}),
			findMatched: true,
		};
	}

	const startOffset = Math.min(rawOffset, totalChars);
	const endOffset = Math.min(totalChars, startOffset + maxLen);
	const nextOffset = endOffset < totalChars ? endOffset : undefined;
	return {
		kind: "hit",
		slice: text.slice(startOffset, endOffset),
		totalChars,
		startOffset,
		endOffset,
		...(nextOffset !== undefined ? { nextOffset } : {}),
	};
}

/**
 * Hardened disk-backed cache for `web_fetch` responses. Refuses symlinks fail-closed via
 * `O_NOFOLLOW` and `dev`/`ino` validation.
 */
export class WebCacheStore {
	readonly cacheDir: string;
	private readonly explicitTtlMs: number | undefined;
	private readonly maxEntries: number;
	private readonly maxBytes: number;

	constructor(options: WebCacheStoreOptions = {}) {
		this.cacheDir = options.cacheDir ?? join(getAgentDir(), "cache", "web");
		this.explicitTtlMs = options.ttlMs;
		this.maxEntries = options.maxEntries ?? DEFAULT_WEBFETCH_CACHE_MAX_ENTRIES;
		this.maxBytes = options.maxBytes ?? DEFAULT_WEBFETCH_CACHE_MAX_BYTES;
	}

	private ttlMs(): number {
		return this.explicitTtlMs ?? resolveWebFetchCacheTtlMs();
	}

	/** Deterministic hex cache filename for `url` (never contains path separators). */
	entryPath(url: string): string {
		const hash = createHash("sha256").update(url, "utf8").digest("hex");
		return join(this.cacheDir, `${hash}.json`);
	}

	/** Verify `cacheDir` exists (creating with `0o700` if absent) and is a safe, non-symlink dir. */
	private ensureHardenedDir(createIfMissing: boolean): boolean {
		let dirStats: ReturnType<typeof lstatSync> | undefined;
		try {
			dirStats = lstatSync(this.cacheDir);
		} catch (error) {
			if (getErrnoCode(error) === "ENOENT") {
				if (!createIfMissing) return false;
				mkdirSync(this.cacheDir, { recursive: true, mode: DIR_MODE });
				dirStats = lstatSync(this.cacheDir);
			} else {
				throw error;
			}
		}

		if (dirStats.isSymbolicLink() || !dirStats.isDirectory()) {
			throw new Error(`Refusing web cache directory "${this.cacheDir}": must be a real directory, not a symlink`);
		}

		if (process.platform !== "win32") {
			const uid = process.getuid?.();
			if (uid !== undefined && dirStats.uid !== uid) {
				throw new Error(`Refusing web cache directory "${this.cacheDir}": unexpected owner uid ${dirStats.uid}`);
			}
			// Open with O_DIRECTORY | O_NOFOLLOW to close TOCTOU window and verify dev/ino match.
			const dirFlags = constants.O_RDONLY | (constants.O_DIRECTORY ?? 0) | (constants.O_NOFOLLOW ?? 0);
			const fd = openSync(this.cacheDir, dirFlags);
			try {
				const fdStats = fstatSync(fd);
				if (fdStats.dev !== dirStats.dev || fdStats.ino !== dirStats.ino) {
					throw new Error(`Refusing web cache directory "${this.cacheDir}": dev/ino mismatch`);
				}
			} finally {
				closeSync(fd);
			}
		}

		return true;
	}

	private readEntryRaw(filePath: string): StoredCacheEntry | undefined {
		let pathStats: ReturnType<typeof lstatSync>;
		try {
			pathStats = lstatSync(filePath);
		} catch (error) {
			if (getErrnoCode(error) === "ENOENT") return undefined;
			throw error;
		}
		if (pathStats.isSymbolicLink() || !pathStats.isFile()) {
			throw new Error(`Refusing web cache entry "${filePath}": symlink or non-regular file`);
		}

		const openFlags = constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0);
		const fd = openSync(filePath, openFlags);
		let raw: string;
		try {
			const fdStats = fstatSync(fd);
			if (!fdStats.isFile() || fdStats.dev !== pathStats.dev || fdStats.ino !== pathStats.ino) {
				throw new Error(`Refusing web cache entry "${filePath}": dev/ino mismatch`);
			}
			raw = readFileSync(fd, "utf8");
		} finally {
			closeSync(fd);
		}

		const parsed: unknown = JSON.parse(raw);
		if (
			!isRecord(parsed) ||
			parsed.version !== 1 ||
			typeof parsed.url !== "string" ||
			typeof parsed.storedAt !== "number" ||
			typeof parsed.expiresAt !== "number" ||
			typeof parsed.contentType !== "string" ||
			typeof parsed.text !== "string"
		) {
			return undefined;
		}
		return parsed as unknown as StoredCacheEntry;
	}

	/** Read full cached text for `url` if present and unexpired, else undefined. Throws on symlink tamper. */
	readFull(url: string, now: number = Date.now()): string | undefined {
		if (!this.ensureHardenedDir(false)) return undefined;
		const filePath = this.entryPath(url);
		const entry = this.readEntryRaw(filePath);
		if (!entry) return undefined;
		if (entry.url !== url || entry.expiresAt <= now) {
			try {
				unlinkSync(filePath);
			} catch {}
			return undefined;
		}
		return entry.text;
	}

	/** Read a paginated slice (`offset`, `limit`, `find`) for `url`. Throws fail-closed on symlink tamper. */
	read(url: string, options: WebCacheSliceOptions = {}, now: number = Date.now()): CacheReadResult {
		const full = this.readFull(url, now);
		if (full === undefined) return { kind: "miss" };
		return sliceCachedBody(full, options);
	}

	/** Store `text` for `url` atomically (`0o600`, `O_NOFOLLOW`, `fsyncSync`, `renameSync`) and enforce caps. */
	write(url: string, text: string, contentType: string, now: number = Date.now()): void {
		const ttl = this.ttlMs();
		if (ttl <= 0) return;

		this.ensureHardenedDir(true);
		const finalPath = this.entryPath(url);
		// Refuse overwriting a planted symlink at the target path.
		try {
			const existing = lstatSync(finalPath);
			if (existing.isSymbolicLink() || !existing.isFile()) {
				throw new Error(`Refusing to overwrite non-regular web cache target "${finalPath}"`);
			}
		} catch (error) {
			if (getErrnoCode(error) !== "ENOENT") throw error;
		}

		const payload: StoredCacheEntry = {
			version: 1,
			url,
			storedAt: now,
			expiresAt: now + ttl,
			contentType,
			text,
		};
		const serialized = JSON.stringify(payload);
		const tmpPath = join(this.cacheDir, `.tmp-${process.pid}-${randomBytes(8).toString("hex")}`);
		const writeFlags = constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY | (constants.O_NOFOLLOW ?? 0);

		let fd: number | undefined;
		let expectedDev = 0;
		let expectedIno = 0;
		try {
			fd = openSync(tmpPath, writeFlags, FILE_MODE);
			const fdStats = fstatSync(fd);
			if (!fdStats.isFile()) {
				throw new Error(`Refusing web cache temp file "${tmpPath}": not a regular file`);
			}
			expectedDev = fdStats.dev;
			expectedIno = fdStats.ino;
			writeSync(fd, serialized, 0, "utf8");
			fsyncSync(fd);
			closeSync(fd);
			fd = undefined;

			const preRenameStats = lstatSync(tmpPath);
			if (
				preRenameStats.isSymbolicLink() ||
				!preRenameStats.isFile() ||
				preRenameStats.dev !== expectedDev ||
				preRenameStats.ino !== expectedIno
			) {
				throw new Error(`Refusing web cache rename "${tmpPath}": dev/ino changed before rename`);
			}
			renameSync(tmpPath, finalPath);
		} catch (error) {
			if (fd !== undefined) {
				try {
					closeSync(fd);
				} catch {}
			}
			try {
				unlinkSync(tmpPath);
			} catch {}
			throw error;
		}

		this.evict(now);
	}

	/** Remove expired entries, then evict oldest entries until entry count and byte size fit within caps. */
	evict(now: number = Date.now()): void {
		if (!this.ensureHardenedDir(false)) return;
		const files = readdirSync(this.cacheDir).filter((name) => name.endsWith(".json"));
		const live: Array<{ path: string; size: number; storedAt: number }> = [];

		for (const name of files) {
			const filePath = join(this.cacheDir, name);
			try {
				const stats = lstatSync(filePath);
				if (stats.isSymbolicLink() || !stats.isFile()) continue;
				const entry = this.readEntryRaw(filePath);
				if (!entry || entry.expiresAt <= now) {
					unlinkSync(filePath);
					continue;
				}
				live.push({ path: filePath, size: stats.size, storedAt: entry.storedAt });
			} catch {
				// Ignore unreadable/raced entries during best-effort eviction.
			}
		}

		live.sort((a, b) => a.storedAt - b.storedAt);
		let totalBytes = live.reduce((sum, item) => sum + item.size, 0);
		while (live.length > this.maxEntries || totalBytes > this.maxBytes) {
			const oldest = live.shift();
			if (!oldest) break;
			try {
				unlinkSync(oldest.path);
			} catch {}
			totalBytes -= oldest.size;
		}
	}
}
