import { randomBytes } from "node:crypto";
import { chmod, lstat, open, realpath, rename, stat, unlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const TEMP_WRITE_MODE = 0o600;
const FALLBACK_DIR_ERROR_CODES = new Set(["EACCES", "EPERM", "EROFS", "EXDEV", "ENOSYS"]);

/**
 * Atomically write `content` to `filePath`:
 * 1. If `filePath` is an existing symbolic link, resolve its target via `realpath` so the link
 *    itself is preserved rather than replaced.
 * 2. Write to an exclusive sibling `.nycode-tmp-*` file (`0o600`), `sync()` its descriptor,
 *    restore the existing file's permissions if one existed, and `rename()` into place.
 * 3. If the parent directory forbids creating a sibling temp file (e.g. a bind-mounted single
 *    file inside a read-only directory) and the target already exists, fall back to direct write.
 */
export async function atomicWriteFile(filePath: string, content: string | Uint8Array): Promise<void> {
	let targetPath = filePath;
	let existingMode: number | undefined;

	try {
		const linkStat = await lstat(filePath);
		if (linkStat.isSymbolicLink()) {
			targetPath = await realpath(filePath);
			const targetStat = await stat(targetPath);
			existingMode = targetStat.mode & 0o777;
		} else {
			existingMode = linkStat.mode & 0o777;
		}
	} catch (err) {
		if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
			throw err;
		}
	}

	const parentDir = dirname(targetPath);
	const tempPath = join(parentDir, `.nycode-tmp-${process.pid}-${randomBytes(6).toString("hex")}`);

	let handle: Awaited<ReturnType<typeof open>> | undefined;
	try {
		handle = await open(tempPath, "wx", TEMP_WRITE_MODE);
	} catch (openErr) {
		const code = (openErr as NodeJS.ErrnoException).code;
		if (existingMode !== undefined && code !== undefined && FALLBACK_DIR_ERROR_CODES.has(code)) {
			if (typeof content === "string") {
				await writeFile(targetPath, content, "utf-8");
			} else {
				await writeFile(targetPath, content);
			}
			return;
		}
		throw openErr;
	}

	try {
		if (typeof content === "string") {
			await handle.writeFile(content, "utf-8");
		} else {
			await handle.writeFile(content);
		}
		await handle.sync();
		await handle.close();
		handle = undefined;

		if (existingMode !== undefined) {
			await chmod(tempPath, existingMode);
		}
		await rename(tempPath, targetPath);
	} catch (err) {
		if (handle) {
			await handle.close().catch(() => {});
		}
		await unlink(tempPath).catch(() => {});
		throw err;
	}
}
