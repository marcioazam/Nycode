import { randomUUID } from "node:crypto";
import { closeSync, openSync, renameSync, rmSync, writeFileSync } from "node:fs";
import type { OAuthCredential } from "../types.ts";

export function saveAuthFile(file: string, auth: Record<string, OAuthCredential>): void {
	// OAuth tokens: written to a new owner-only file, then renamed over the old one, so no reader sees a partial file and
	// a file an older version created with wider permissions is replaced.
	const temporaryFile = `${file}.${randomUUID()}.tmp`;
	// O_CREAT|O_EXCL: a file or symlink already at this path fails with EEXIST and, not being ours, is left alone.
	const fd = openSync(temporaryFile, "wx", 0o600);
	try {
		try {
			writeFileSync(fd, JSON.stringify(auth, null, 2), "utf-8");
		} finally {
			closeSync(fd);
		}
		renameSync(temporaryFile, file);
	} catch (error) {
		rmSync(temporaryFile, { force: true });
		throw error;
	}
}
