// Crash-safe file replacement: small config files (auth.json, settings.json) through `writeFileAtomicSync`, and
// tool writes (edit, write, notebook) through `atomicWriteFile` / `atomicWriteFileSync`.

import { randomBytes } from "node:crypto";
import * as fs from "node:fs";
import {
	closeSync,
	constants,
	copyFileSync,
	existsSync,
	fchmodSync,
	fsyncSync,
	openSync,
	realpathSync,
	renameSync,
	statSync,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import * as fsPromises from "node:fs/promises";
import { basename, dirname, join } from "node:path";

/**
 * Write `data` to `path` through a same-directory temp file, `fsync` and `rename`, so a crash or a full disk
 * leaves either the old or the new content, never a truncated file. A symlinked `path` is resolved first so the
 * link survives and its target is replaced. An existing file keeps its mode; a new one gets `newFileMode` minus the
 * umask, as `writeFileSync` does.
 */
export function writeFileAtomicSync(path: string, data: string, newFileMode = 0o666): void {
	const target = resolveTarget(path);
	const keepMode = existingMode(target);
	const tmp = join(dirname(target), `.${basename(target)}.${randomBytes(6).toString("hex")}.tmp`);
	let fd: number | undefined;
	try {
		fd = openSync(tmp, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL, keepMode ?? newFileMode);
		// The umask must not change the mode of a file that already exists.
		if (keepMode !== undefined) fchmodSync(fd, keepMode);
		writeFileSync(fd, data, "utf-8");
		fsyncSync(fd);
		closeSync(fd);
		fd = undefined;
		renameSync(tmp, target);
	} catch (error) {
		if (fd !== undefined) closeSync(fd);
		try {
			unlinkSync(tmp);
		} catch {
			// The temp file was never created or is already renamed.
		}
		throw error;
	}
}

function resolveTarget(path: string): string {
	try {
		return realpathSync(path);
	} catch {
		// New file or dangling link: write the path itself.
		return path;
	}
}

function existingMode(path: string): number | undefined {
	try {
		return statSync(path).mode & 0o777;
	} catch {
		return undefined;
	}
}

const backedUpCorruptPaths = new Set<string>();

/**
 * Save a one-time `.corrupt-<timestamp>` copy when a JSON store fails to parse, preserving the
 * corrupt payload for user recovery even if the store is later repaired or overwritten.
 */
export function backupCorruptFileOnceSync(filePath: string): string | undefined {
	if (backedUpCorruptPaths.has(filePath) || !existsSync(filePath)) return undefined;
	backedUpCorruptPaths.add(filePath);
	const backupPath = `${filePath}.corrupt-${Date.now()}`;
	try {
		copyFileSync(filePath, backupPath);
		return backupPath;
	} catch {
		return undefined;
	}
}

async function resolveTargetAsync(filePath: string): Promise<string> {
	try {
		return await fsPromises.realpath(filePath);
	} catch {
		return filePath;
	}
}

async function existingModeAsync(filePath: string): Promise<number | undefined> {
	try {
		return (await fsPromises.stat(filePath)).mode & 0o777;
	} catch {
		return undefined;
	}
}

function makeTempPath(target: string): string {
	const suffix = `${process.pid}-${randomBytes(6).toString("hex")}`;
	return join(dirname(target), `.${basename(target)}.nycode-tmp-${suffix}`);
}

function isIgnorableSyncError(error: unknown): boolean {
	if (!(error instanceof Error) || !("code" in error)) return false;
	const code = (error as NodeJS.ErrnoException).code;
	return code === "EINVAL" || code === "ENOTSUP" || code === "EPERM" || code === "EROFS";
}

/**
 * Atomically replace `filePath` with `data` asynchronously:
 * - Resolves existing symlinks so the symlink target is updated in place.
 * - Preserves existing mode bits (or applies `options.mode` when specified).
 * - Creates a unique sibling temp file exclusively, flushes via `datasync`, renames into place,
 *   and removes the temp file on failure.
 */
export async function atomicWriteFile(
	filePath: string,
	data: string | Uint8Array,
	options?: { mode?: number },
): Promise<void> {
	const target = await resolveTargetAsync(filePath);
	const mode = options?.mode ?? (await existingModeAsync(target));
	const tmpPath = makeTempPath(target);
	const flags = fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL;
	let handle: fsPromises.FileHandle | undefined;
	try {
		handle = await fsPromises.open(tmpPath, flags, mode ?? 0o666);
		await handle.writeFile(data);
		try {
			await handle.datasync();
		} catch (syncError: unknown) {
			if (!isIgnorableSyncError(syncError)) throw syncError;
		}
		await handle.close();
		handle = undefined;
		if (mode !== undefined) {
			await fsPromises.chmod(tmpPath, mode);
		}
		await fsPromises.rename(tmpPath, target);
	} catch (error) {
		if (handle !== undefined) {
			await handle.close().catch(() => {});
		}
		await fsPromises.unlink(tmpPath).catch(() => {});
		throw error;
	}
}

/**
 * Synchronous counterpart to {@link atomicWriteFile}.
 */
export function atomicWriteFileSync(filePath: string, data: string | Uint8Array, options?: { mode?: number }): void {
	const target = resolveTarget(filePath);
	const mode = options?.mode ?? existingMode(target);
	const tmpPath = makeTempPath(target);
	const flags = fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL;
	let fd: number | undefined;
	try {
		fd = fs.openSync(tmpPath, flags, mode ?? 0o666);
		fs.writeFileSync(fd, data);
		try {
			fs.fdatasyncSync(fd);
		} catch (syncError: unknown) {
			if (!isIgnorableSyncError(syncError)) throw syncError;
		}
		fs.closeSync(fd);
		fd = undefined;
		if (mode !== undefined) {
			fs.chmodSync(tmpPath, mode);
		}
		fs.renameSync(tmpPath, target);
	} catch (error) {
		if (fd !== undefined) {
			try {
				fs.closeSync(fd);
			} catch {
				// Already closed or invalid: the original write error is what matters.
			}
		}
		try {
			fs.rmSync(tmpPath, { force: true });
		} catch {
			// Best-effort removal of the temp file; the original write error is what matters.
		}
		throw error;
	}
}
