/**
 * Per-session file read/write state for read-before-edit and external modification (staleness) checks.
 */

import { realpathSync } from "node:fs";
import { resolve } from "node:path";

export type ReadBeforeEditMode = "strict" | "mtime-only" | "off";

export type ValidateBeforeEditResult = { ok: true } | { ok: false; reason: "unread" | "stale"; message: string };

interface FileReadRecord {
	mtimeMs: number;
	fullRead: boolean;
	updatedAt: number;
}

const MTIME_TOLERANCE_MS = 0.001;

function canonicalKey(absolutePath: string): string {
	const resolved = resolve(absolutePath);
	try {
		return realpathSync(resolved);
	} catch {
		return resolved;
	}
}

export class FileReadState {
	private readonly records = new Map<string, FileReadRecord>();

	recordRead(absolutePath: string, mtimeMs: number, fullRead: boolean): void {
		const key = canonicalKey(absolutePath);
		const existing = this.records.get(key);
		const preserveFull = Boolean(existing?.fullRead && Math.abs(existing.mtimeMs - mtimeMs) <= MTIME_TOLERANCE_MS);
		this.records.set(key, {
			mtimeMs,
			fullRead: fullRead || preserveFull,
			updatedAt: Date.now(),
		});
	}

	recordWrite(absolutePath: string, mtimeMs: number): void {
		const key = canonicalKey(absolutePath);
		this.records.set(key, {
			mtimeMs,
			fullRead: true,
			updatedAt: Date.now(),
		});
	}

	has(absolutePath: string): boolean {
		return this.records.has(canonicalKey(absolutePath));
	}

	clear(): void {
		this.records.clear();
	}

	validateBeforeEdit(
		absolutePath: string,
		currentMtimeMs: number,
		mode: ReadBeforeEditMode,
	): ValidateBeforeEditResult {
		if (mode === "off") {
			return { ok: true };
		}

		const key = canonicalKey(absolutePath);
		const record = this.records.get(key);
		if (!record) {
			if (mode === "strict") {
				return {
					ok: false,
					reason: "unread",
					message: `File has not been read yet: ${absolutePath}. Read it with the read tool before editing.`,
				};
			}
			return { ok: true };
		}

		if (Math.abs(currentMtimeMs - record.mtimeMs) > MTIME_TOLERANCE_MS) {
			return {
				ok: false,
				reason: "stale",
				message: `File was modified externally since last read: ${absolutePath}. Read it again before editing.`,
			};
		}

		return { ok: true };
	}
}
