import { randomBytes } from "node:crypto";
import { constants as fsConstants } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";

/** Upper bound on symlink resolution steps to prevent infinite symlink loops (matches Linux SYMLOOP_MAX). */
export const MAX_SYMLINK_DEPTH = 40;

/**
 * Snapshot of a file's on-disk identity used to detect cross-process concurrent modifications
 * (TOCTOU) between read and commit, and to preserve permissions and hardlinks.
 */
export interface FileIdentity {
	readonly dev: number;
	readonly ino: number;
	readonly mtimeMs: number;
	readonly size: number;
	readonly mode: number;
	readonly nlink: number;
	readonly resolvedPath: string;
}

export interface AtomicWriteOptions {
	/** When supplied, reject the write if the on-disk file identity diverged before commit. */
	readonly expectedIdentity?: FileIdentity;
	/** Explicit permission mode to set on the target file (defaults to preserving existing file mode). */
	readonly mode?: number;
	/** Platform override for deterministic tests (defaults to `process.platform`). */
	readonly platform?: NodeJS.Platform;
	/** Optional hook invoked right before the final commit step (useful for deterministic concurrency tests). */
	readonly beforeRename?: (tmpPath: string) => Promise<void> | void;
}

function getErrnoCode(error: unknown): string | undefined {
	if (typeof error === "object" && error !== null && "code" in error && typeof error.code === "string") {
		return error.code;
	}
	return undefined;
}

/**
 * Follow symlinks on `filePath` up to `MAX_SYMLINK_DEPTH` so writes update the symlink target
 * instead of replacing the symlink entry itself, while failing closed on symlink loops.
 */
export async function resolveSymlinkTarget(filePath: string): Promise<string> {
	let current = path.resolve(filePath);
	for (let depth = 0; depth <= MAX_SYMLINK_DEPTH; depth++) {
		let stat: Awaited<ReturnType<typeof fs.lstat>>;
		try {
			stat = await fs.lstat(current);
		} catch (error: unknown) {
			if (getErrnoCode(error) === "ENOENT") return current;
			throw error;
		}
		if (!stat.isSymbolicLink()) return current;
		if (depth === MAX_SYMLINK_DEPTH) {
			const err = new Error(
				`Too many levels of symbolic links while resolving ${filePath}`,
			) as NodeJS.ErrnoException;
			err.code = "ELOOP";
			throw err;
		}
		const linkTarget = await fs.readlink(current);
		current = path.resolve(path.dirname(current), linkTarget);
	}
	return current;
}

/** Capture a file's current identity snapshot, or `undefined` if it does not exist yet. */
export async function captureFileIdentity(filePath: string): Promise<FileIdentity | undefined> {
	const resolvedPath = await resolveSymlinkTarget(filePath);
	try {
		const stat = await fs.lstat(resolvedPath);
		return {
			dev: stat.dev,
			ino: stat.ino,
			mtimeMs: stat.mtimeMs,
			size: stat.size,
			mode: stat.mode & 0o7777,
			nlink: stat.nlink,
			resolvedPath,
		};
	} catch (error: unknown) {
		if (getErrnoCode(error) === "ENOENT") return undefined;
		throw error;
	}
}

export const snapshotFileIdentity = captureFileIdentity;

/** Return `true` when two identity snapshots describe the exact same file revision on disk. */
export function sameFileIdentity(a: FileIdentity, b: FileIdentity): boolean {
	return a.dev === b.dev && a.ino === b.ino && a.mtimeMs === b.mtimeMs && a.size === b.size;
}

export function buildSiblingTempPath(targetPath: string): string {
	const dir = path.dirname(targetPath);
	const base = path.basename(targetPath);
	const nonce = randomBytes(6).toString("hex");
	return path.join(dir, `.${base}.nycode-${process.pid}-${nonce}.tmp`);
}

function assertIdentityMatches(
	filePath: string,
	expected: FileIdentity | undefined,
	actual: FileIdentity | undefined,
): void {
	if (!expected) return;
	if (!actual || !sameFileIdentity(expected, actual)) {
		throw new Error(`File modified concurrently on disk before commit: ${filePath}. Re-read and retry.`);
	}
}

async function writeInPlaceNoFollow(targetPath: string, data: Buffer): Promise<void> {
	const flags = fsConstants.O_WRONLY | fsConstants.O_TRUNC | (fsConstants.O_NOFOLLOW ?? 0);
	const handle = await fs.open(targetPath, flags);
	try {
		await handle.writeFile(data);
	} finally {
		await handle.close();
	}
}

/**
 * Atomically write UTF-8 content (or raw Buffer) to `filePath`:
 * - verifies optional `expectedIdentity` before and right prior to commit to block cross-process TOCTOU;
 * - preserves shared hardlinks (`nlink > 1`) via `O_NOFOLLOW` in-place write instead of breaking the link;
 * - otherwise stages into a sibling `0o600` temp file opened with `O_CREAT | O_EXCL` (`flag: "wx"`),
 *   preserves original permissions, commits via atomic `rename` (with controlled `win32` `EPERM`/`EACCES`
 *   fallback), and removes the temp file on any error.
 */
export async function atomicWriteUtf8(
	filePath: string,
	content: string | Buffer,
	options?: AtomicWriteOptions,
): Promise<void> {
	const targetPath = await resolveSymlinkTarget(filePath);
	const data = typeof content === "string" ? Buffer.from(content, "utf-8") : content;
	const current = await captureFileIdentity(targetPath);
	assertIdentityMatches(filePath, options?.expectedIdentity, current);

	if (current && current.nlink > 1) {
		await options?.beforeRename?.(targetPath);
		if (options?.expectedIdentity) {
			assertIdentityMatches(filePath, options.expectedIdentity, await captureFileIdentity(targetPath));
		}
		await writeInPlaceNoFollow(targetPath, data);
		return;
	}

	const tmpPath = buildSiblingTempPath(targetPath);
	const openFlags = fsConstants.O_WRONLY | fsConstants.O_CREAT | fsConstants.O_EXCL;
	let created = false;
	try {
		const handle = await fs.open(tmpPath, openFlags, 0o600);
		created = true;
		try {
			await handle.writeFile(data);
		} finally {
			await handle.close();
		}

		const targetMode = options?.mode ?? current?.mode;
		if (targetMode !== undefined) {
			await fs.chmod(tmpPath, targetMode);
		}

		await options?.beforeRename?.(tmpPath);
		if (options?.expectedIdentity) {
			assertIdentityMatches(filePath, options.expectedIdentity, await captureFileIdentity(targetPath));
		}

		try {
			await fs.rename(tmpPath, targetPath);
			created = false;
		} catch (renameErr: unknown) {
			const code = getErrnoCode(renameErr);
			const platform = options?.platform ?? process.platform;
			if (platform === "win32" && (code === "EPERM" || code === "EACCES")) {
				await fs.writeFile(targetPath, data);
				await fs.unlink(tmpPath).catch(() => {});
				created = false;
			} else {
				throw renameErr;
			}
		}
	} catch (error) {
		if (created) {
			await fs.unlink(tmpPath).catch(() => {});
		}
		throw error;
	}
}

export const atomicWriteFile = atomicWriteUtf8;
