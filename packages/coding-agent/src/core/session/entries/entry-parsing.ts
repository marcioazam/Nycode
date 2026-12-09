import { CURRENT_SESSION_VERSION, type FileEntry, type SessionHeader } from "./entry-types.ts";

/**
 * Refuse a header whose format version this build cannot read: only the current version loads. A header without
 * `version` is the v1 format. No header at all is a new session file and passes.
 */
export function validateSessionHeaderVersion(header: SessionHeader | undefined, source?: string): void {
	if (!header) return;
	const raw = header.version === undefined ? 1 : header.version;
	const target = source ?? header.id;
	if (typeof raw !== "number" || !Number.isInteger(raw) || raw < 1) {
		throw new Error(`Invalid session format version ${String(raw)} in ${target}`);
	}
	if (raw < CURRENT_SESSION_VERSION) {
		throw new Error(
			`Unsupported old session format v${raw} (min supported: v${CURRENT_SESSION_VERSION}) in ${target}`,
		);
	}
	if (raw > CURRENT_SESSION_VERSION) {
		throw new Error(
			`Unsupported future session format v${raw} (max supported: v${CURRENT_SESSION_VERSION}) in ${target}`,
		);
	}
}

/**
 * Parse one JSONL line. Null for blank or malformed text and for any JSON value that is not an object with a string
 * `type`: a bare `123`, `"x"` or `[]` is not an entry and must never reach the entry index.
 */
export function parseSessionEntryLine(line: string): FileEntry | null {
	if (!line.trim()) return null;
	try {
		// Trust boundary: `JSON.parse` yields `any`; the shape is checked before the value is used as an entry.
		const parsed = JSON.parse(line);
		if (typeof parsed !== "object" || parsed === null || typeof parsed.type !== "string") return null;
		// A message entry without a usable message object crashes `hasConversation` and the usage totals
		// on `entry.message.role` later, so it is dropped here.
		if (parsed.type === "message") {
			const message = parsed.message;
			if (typeof message !== "object" || message === null || typeof message.role !== "string") return null;
		}
		return parsed;
	} catch {
		return null;
	}
}

/** Exported for compaction.test.ts and the file store. */
export function parseSessionEntries(content: string): FileEntry[] {
	const entries: FileEntry[] = [];
	for (const line of content.split("\n")) {
		const entry = parseSessionEntryLine(line);
		if (entry) entries.push(entry);
	}
	return entries;
}

/**
 * Drop entries without a string `id`: an entry without one would index under `undefined` and become the leaf of the
 * tree. The header never has an id.
 */
export function retainIdentifiedEntries(entries: FileEntry[]): FileEntry[] {
	return entries.filter((entry) => entry.type === "session" || typeof entry.id === "string");
}
