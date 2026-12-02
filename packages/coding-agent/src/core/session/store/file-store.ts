/**
 * Local filesystem `SessionStore` implementation with JSONL transcripts and
 * atomic `.summary.json` sidecars for O(1) session listing.
 */

import * as crypto from "node:crypto";
import { appendFile, mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { foldSessionSummary } from "./summary.ts";
import type { SessionKey, SessionListItem, SessionStore, SessionStoreEntry, SessionSummaryRecord } from "./types.ts";

const JSONL_SUFFIX = ".jsonl";
const SUMMARY_SUFFIX = ".summary.json";
const SUBKEYS_SUFFIX = ".subkeys";

/**
 * Bijective, filesystem-safe key segment encoding.
 * Encodes `.` as `%2E` and `/` as `%2F` so path traversal (`..`, `/`, `\`) is impossible.
 */
function encodeSegment(segment: string): string {
	if (!segment) {
		throw new Error("SessionStore key segment must not be empty");
	}
	return encodeURIComponent(segment).replaceAll(".", "%2E");
}

function decodeSegment(encoded: string): string | undefined {
	try {
		return decodeURIComponent(encoded);
	} catch {
		return undefined;
	}
}

function isErrnoCode(error: unknown, code: string): boolean {
	return typeof error === "object" && error !== null && "code" in error && (error as { code?: unknown }).code === code;
}

function parseJsonlEntries(raw: string): SessionStoreEntry[] {
	const entries: SessionStoreEntry[] = [];
	for (const line of raw.split("\n")) {
		const trimmed = line.trim();
		if (!trimmed) continue;
		entries.push(JSON.parse(trimmed) as SessionStoreEntry);
	}
	return entries;
}

function serializeJsonlEntries(entries: readonly SessionStoreEntry[]): string {
	let output = "";
	for (const entry of entries) {
		output += `${JSON.stringify(entry)}\n`;
	}
	return output;
}

async function atomicWriteJson(filePath: string, value: unknown): Promise<void> {
	const tmpPath = `${filePath}.tmp.${process.pid}.${crypto.randomBytes(6).toString("hex")}`;
	const payload = JSON.stringify(value);
	try {
		await writeFile(tmpPath, payload, { encoding: "utf8", mode: 0o600 });
		await rename(tmpPath, filePath);
	} catch (error) {
		await rm(tmpPath, { force: true }).catch(() => {});
		throw error;
	}
}

async function readSummarySidecar(filePath: string): Promise<SessionSummaryRecord | undefined> {
	try {
		const raw = await readFile(filePath, "utf8");
		const parsed = JSON.parse(raw) as unknown;
		if (
			typeof parsed === "object" &&
			parsed !== null &&
			"sessionId" in parsed &&
			"projectKey" in parsed &&
			"mtime" in parsed &&
			"data" in parsed
		) {
			return parsed as SessionSummaryRecord;
		}
		return undefined;
	} catch (error) {
		if (isErrnoCode(error, "ENOENT")) {
			return undefined;
		}
		return undefined;
	}
}

export interface LocalFileSessionStoreOptions {
	/** Root directory under which `<projectKey>/` directories are stored. */
	readonly baseDir: string;
}

export class LocalFileSessionStore implements Required<SessionStore> {
	private readonly baseDir: string;

	constructor(options: LocalFileSessionStoreOptions) {
		this.baseDir = options.baseDir;
	}

	private projectDir(projectKey: string): string {
		return join(this.baseDir, encodeSegment(projectKey));
	}

	private mainTranscriptPath(projectKey: string, sessionId: string): string {
		return join(this.projectDir(projectKey), `${encodeSegment(sessionId)}${JSONL_SUFFIX}`);
	}

	private summaryPath(projectKey: string, sessionId: string): string {
		return join(this.projectDir(projectKey), `${encodeSegment(sessionId)}${SUMMARY_SUFFIX}`);
	}

	private subkeysDir(projectKey: string, sessionId: string): string {
		return join(this.projectDir(projectKey), `${encodeSegment(sessionId)}${SUBKEYS_SUFFIX}`);
	}

	private subkeyTranscriptPath(projectKey: string, sessionId: string, subpath: string): string {
		return join(this.subkeysDir(projectKey, sessionId), `${encodeSegment(subpath)}${JSONL_SUFFIX}`);
	}

	async append(key: SessionKey, entries: readonly SessionStoreEntry[]): Promise<void> {
		if (entries.length === 0) {
			return;
		}
		const serialized = serializeJsonlEntries(entries);

		if (key.subpath !== undefined) {
			const dir = this.subkeysDir(key.projectKey, key.sessionId);
			await mkdir(dir, { recursive: true, mode: 0o700 });
			const filePath = this.subkeyTranscriptPath(key.projectKey, key.sessionId, key.subpath);
			await appendFile(filePath, serialized, { encoding: "utf8", mode: 0o600 });
			return;
		}

		const dir = this.projectDir(key.projectKey);
		await mkdir(dir, { recursive: true, mode: 0o700 });
		const transcriptPath = this.mainTranscriptPath(key.projectKey, key.sessionId);
		await appendFile(transcriptPath, serialized, { encoding: "utf8", mode: 0o600 });

		// Use the transcript file's filesystem mtime so summary.mtime stays on the exact same clock as listSessions().
		const fileStats = await stat(transcriptPath);
		const mtimeMs = Math.floor(fileStats.mtimeMs);
		const sidecarPath = this.summaryPath(key.projectKey, key.sessionId);
		const prev = await readSummarySidecar(sidecarPath);
		const summaryMtime = Math.max(mtimeMs, prev?.mtime ?? 0);
		const nextSummary = foldSessionSummary(prev, key, entries, summaryMtime);
		await atomicWriteJson(sidecarPath, nextSummary);
	}

	async load(key: SessionKey): Promise<SessionStoreEntry[] | null> {
		const filePath =
			key.subpath !== undefined
				? this.subkeyTranscriptPath(key.projectKey, key.sessionId, key.subpath)
				: this.mainTranscriptPath(key.projectKey, key.sessionId);
		try {
			const raw = await readFile(filePath, "utf8");
			return parseJsonlEntries(raw);
		} catch (error) {
			if (isErrnoCode(error, "ENOENT")) {
				return null;
			}
			throw error;
		}
	}

	async listSessions(projectKey: string): Promise<SessionListItem[]> {
		const dir = this.projectDir(projectKey);
		let names: string[];
		try {
			names = await readdir(dir);
		} catch (error) {
			if (isErrnoCode(error, "ENOENT")) {
				return [];
			}
			throw error;
		}

		const items: SessionListItem[] = [];
		for (const name of names) {
			if (!name.endsWith(JSONL_SUFFIX)) continue;
			const encodedId = name.slice(0, -JSONL_SUFFIX.length);
			const sessionId = decodeSegment(encodedId);
			if (!sessionId) continue;
			try {
				const fileStats = await stat(join(dir, name));
				items.push({ sessionId, mtime: Math.floor(fileStats.mtimeMs) });
			} catch (error) {
				if (isErrnoCode(error, "ENOENT")) continue;
				throw error;
			}
		}
		return items;
	}

	async listSessionSummaries(projectKey: string): Promise<SessionSummaryRecord[]> {
		const dir = this.projectDir(projectKey);
		let names: string[];
		try {
			names = await readdir(dir);
		} catch (error) {
			if (isErrnoCode(error, "ENOENT")) {
				return [];
			}
			throw error;
		}

		const summariesById = new Map<string, SessionSummaryRecord>();
		for (const name of names) {
			if (!name.endsWith(SUMMARY_SUFFIX)) continue;
			const encodedId = name.slice(0, -SUMMARY_SUFFIX.length);
			const sessionId = decodeSegment(encodedId);
			if (!sessionId) continue;
			const sidecar = await readSummarySidecar(join(dir, name));
			if (sidecar) {
				summariesById.set(sessionId, sidecar);
			}
		}

		// Backfill any JSONL transcript that does not yet have a summary sidecar.
		for (const name of names) {
			if (!name.endsWith(JSONL_SUFFIX)) continue;
			const encodedId = name.slice(0, -JSONL_SUFFIX.length);
			const sessionId = decodeSegment(encodedId);
			if (!sessionId || summariesById.has(sessionId)) continue;
			const transcriptPath = join(dir, name);
			try {
				const [raw, fileStats] = await Promise.all([readFile(transcriptPath, "utf8"), stat(transcriptPath)]);
				const entries = parseJsonlEntries(raw);
				const summary = foldSessionSummary(
					undefined,
					{ projectKey, sessionId },
					entries,
					Math.floor(fileStats.mtimeMs),
				);
				await atomicWriteJson(this.summaryPath(projectKey, sessionId), summary);
				summariesById.set(sessionId, summary);
			} catch (error) {
				if (isErrnoCode(error, "ENOENT")) continue;
				throw error;
			}
		}

		return [...summariesById.values()];
	}

	async delete(key: SessionKey): Promise<void> {
		if (key.subpath !== undefined) {
			const subkeyPath = this.subkeyTranscriptPath(key.projectKey, key.sessionId, key.subpath);
			await rm(subkeyPath, { force: true });
			return;
		}
		await Promise.all([
			rm(this.mainTranscriptPath(key.projectKey, key.sessionId), { force: true }),
			rm(this.summaryPath(key.projectKey, key.sessionId), { force: true }),
			rm(this.subkeysDir(key.projectKey, key.sessionId), { recursive: true, force: true }),
		]);
	}

	async listSubkeys(key: SessionKey): Promise<string[]> {
		const dir = this.subkeysDir(key.projectKey, key.sessionId);
		let names: string[];
		try {
			names = await readdir(dir);
		} catch (error) {
			if (isErrnoCode(error, "ENOENT")) {
				return [];
			}
			throw error;
		}
		const subkeys: string[] = [];
		for (const name of names) {
			if (!name.endsWith(JSONL_SUFFIX)) continue;
			const decoded = decodeSegment(name.slice(0, -JSONL_SUFFIX.length));
			if (decoded) {
				subkeys.push(decoded);
			}
		}
		return subkeys;
	}
}
