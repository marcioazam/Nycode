/**
 * Atomic file writes through a sibling temporary file and rename, preserving symlinks
 * and original file permissions while preventing truncated files on crash or error.
 */

import { randomBytes } from "node:crypto";
import * as fs from "node:fs";
import * as fsPromises from "node:fs/promises";
import { basename, dirname, join } from "node:path";

async function resolveTargetAsync(filePath: string): Promise<string> {
	try {
		return await fsPromises.realpath(filePath);
	} catch {
		return filePath;
	}
}

function resolveTargetSync(filePath: string): string {
	try {
		return fs.realpathSync(filePath);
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

function existingModeSync(filePath: string): number | undefined {
	try {
		return fs.statSync(filePath).mode & 0o777;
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
	const target = resolveTargetSync(filePath);
	const mode = options?.mode ?? existingModeSync(target);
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
			} catch {}
		}
		try {
			fs.rmSync(tmpPath, { force: true });
		} catch {}
		throw error;
	}
}
