import {
	chmodSync,
	copyFileSync,
	existsSync,
	mkdirSync,
	realpathSync,
	renameSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";

let tempCounter = 0;
const backedUpCorruptPaths = new Set<string>();

export interface AtomicWriteOptions {
	/** Mode applied when creating a new file (preserved from existing target when already present). */
	mode?: number;
}

/**
 * Write UTF-8 text atomically via a sibling temporary file and `renameSync`.
 * Resolves existing symlinks first so symlinked config files (`auth.json`, `settings.json`) stay
 * symlinks and the temporary file always resides on the target's filesystem.
 */
export function writeFileAtomicSync(targetPath: string, content: string, options?: AtomicWriteOptions): void {
	const resolvedPath = existsSync(targetPath) ? realpathSync(targetPath) : targetPath;
	const dir = dirname(resolvedPath);
	mkdirSync(dir, { recursive: true });

	let mode = options?.mode;
	try {
		if (existsSync(resolvedPath)) {
			mode = statSync(resolvedPath).mode & 0o777;
		}
	} catch {
		// Fall back to requested mode or umask default.
	}

	const tempPath = join(dir, `.${basename(resolvedPath)}.tmp.${process.pid}.${++tempCounter}`);
	try {
		writeFileSync(tempPath, content, mode === undefined ? { encoding: "utf-8" } : { encoding: "utf-8", mode });
		// writeFileSync's mode is masked by the umask; chmod sets the preserved or requested mode exactly.
		if (mode !== undefined) chmodSync(tempPath, mode);
		renameSync(tempPath, resolvedPath);
	} catch (error) {
		try {
			rmSync(tempPath, { force: true });
		} catch {
			// Best-effort cleanup of temp file.
		}
		throw error;
	}
}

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
