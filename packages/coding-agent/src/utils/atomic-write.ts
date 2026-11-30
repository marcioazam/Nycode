// Crash-safe replacement of small config files (auth.json, settings.json).

import { randomBytes } from "node:crypto";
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
