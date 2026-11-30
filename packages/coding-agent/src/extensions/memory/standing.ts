// User-only standing instructions store (`STANDING.md`): physically separated from agent-writable
// memories, bounded to 20 entries / 2,000 chars, cached by `statToken`, and written atomically at 0o600.
import * as fs from "node:fs";
import * as path from "node:path";
import { atomicWriteFile } from "../_shared/util/atomic-write.ts";
import { statToken } from "../_shared/util/stat-token.ts";
import { scanMemoryContent } from "./content-scanner.ts";

export const STANDING_FILE = "STANDING.md";
export const STANDING_MAX_ENTRIES = 20;
export const STANDING_MAX_CHARS = 2_000;

export interface StandingEntry {
	readonly index: number;
	readonly text: string;
}

export type StandingMutationResult =
	| { readonly kind: "ok"; readonly entries: readonly StandingEntry[] }
	| { readonly kind: "error"; readonly reason: string };

const STANDING_HEADER = "# Standing Instructions";

export function standingFilePath(dir: string): string {
	return path.join(dir, STANDING_FILE);
}

/** Parses bullet entries (`- text`) from `STANDING.md` into 1-based indexed entries. */
export function parseStandingEntries(raw: string): StandingEntry[] {
	const entries: StandingEntry[] = [];
	for (const line of raw.split(/\r?\n/)) {
		const trimmed = line.trim();
		if (!trimmed.startsWith("- ")) continue;
		const text = trimmed.slice(2).trim();
		if (text.length === 0) continue;
		entries.push({ index: entries.length + 1, text });
	}
	return entries;
}

function serializeStanding(texts: readonly string[]): string {
	return `${STANDING_HEADER}\n\n${texts.map((text) => `- ${text}`).join("\n")}\n`;
}

function readStandingRaw(dir: string): string {
	try {
		return fs.readFileSync(standingFilePath(dir), "utf-8");
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") return "";
		return "";
	}
}

/** Lists all pinned standing instructions in `dir` (empty when `STANDING.md` is absent). */
export function listStanding(dir: string): StandingEntry[] {
	return parseStandingEntries(readStandingRaw(dir));
}

function formatScanBlockReason(block: ReturnType<typeof scanMemoryContent>): string {
	switch (block.kind) {
		case "ok":
			return "";
		case "blocked-invisible-unicode":
			return `Standing instruction rejected: contains invisible Unicode character ${block.codePoint}.`;
		case "blocked-injection":
			return `Standing instruction rejected: matched prompt-injection rule (${block.ruleId}).`;
		case "blocked-secret":
			return `Standing instruction rejected: appears to contain a secret/credential (${block.ruleId}).`;
	}
}

/** Appends a user-pinned standing instruction to `STANDING.md` with atomic `0o600` write. */
export function addStanding(dir: string, rawText: string): StandingMutationResult {
	const text = rawText.replace(/\s+/g, " ").trim();
	if (text.length === 0) {
		return { kind: "error", reason: "Standing instruction cannot be empty." };
	}

	const scan = scanMemoryContent(text);
	if (scan.kind !== "ok") {
		return { kind: "error", reason: formatScanBlockReason(scan) };
	}

	const existing = listStanding(dir);
	if (existing.some((entry) => entry.text === text)) {
		return { kind: "error", reason: "This standing instruction is already pinned." };
	}
	if (existing.length >= STANDING_MAX_ENTRIES) {
		return {
			kind: "error",
			reason: `Standing instructions limit reached (${STANDING_MAX_ENTRIES} entries max). Unpin one first with /memory unpin <index>.`,
		};
	}

	const nextTexts = [...existing.map((entry) => entry.text), text];
	const serialized = serializeStanding(nextTexts);
	if (serialized.length > STANDING_MAX_CHARS) {
		return {
			kind: "error",
			reason: `Standing instructions exceed the ${STANDING_MAX_CHARS}-character cap (${serialized.length} chars). Shorten the text or unpin existing entries.`,
		};
	}

	fs.mkdirSync(dir, { recursive: true });
	atomicWriteFile(standingFilePath(dir), serialized, { mode: 0o600 });
	return { kind: "ok", entries: parseStandingEntries(serialized) };
}

/** Removes the 1-based standing instruction at `index`; removes `STANDING.md` when no entries remain. */
export function removeStanding(dir: string, index: number): StandingMutationResult {
	const existing = listStanding(dir);
	if (!Number.isInteger(index) || index < 1 || index > existing.length) {
		return {
			kind: "error",
			reason:
				existing.length === 0
					? "No standing instructions are pinned."
					: `Invalid standing index ${index}. Choose a number between 1 and ${existing.length}.`,
		};
	}

	const nextTexts = existing.filter((entry) => entry.index !== index).map((entry) => entry.text);
	const file = standingFilePath(dir);
	if (nextTexts.length === 0) {
		fs.rmSync(file, { force: true });
		return { kind: "ok", entries: [] };
	}

	const serialized = serializeStanding(nextTexts);
	atomicWriteFile(file, serialized, { mode: 0o600 });
	return { kind: "ok", entries: parseStandingEntries(serialized) };
}

/** Formats raw `STANDING.md` content for prompt injection, or undefined if empty/absent. */
export function formatStandingForPrompt(raw: string): string | undefined {
	const entries = parseStandingEntries(raw);
	if (entries.length === 0) return undefined;
	const body = entries.map((entry) => `- ${entry.text}`).join("\n");
	const bounded = body.length > STANDING_MAX_CHARS ? body.slice(0, STANDING_MAX_CHARS) : body;
	return `User-pinned standing instructions (immutable by tools):\n${bounded}`;
}

export interface StandingReader {
	readPromptText(): string | undefined;
	invalidate(): void;
}

/** `statToken`-cached reader for `STANDING.md`, matching `MEMORY.md` caching cost (1 stat per turn). */
export function createStandingReader(getDir: () => string): StandingReader {
	let cache: { dir: string; token: string; promptText: string | undefined } | null = null;

	return {
		readPromptText(): string | undefined {
			const dir = getDir();
			const file = standingFilePath(dir);
			let token: string;
			try {
				token = statToken(file);
			} catch {
				token = "missing";
			}
			if (cache && cache.dir === dir && cache.token === token) {
				return cache.promptText;
			}
			const promptText = token === "missing" ? undefined : formatStandingForPrompt(readStandingRaw(dir));
			cache = { dir, token, promptText };
			return promptText;
		},
		invalidate(): void {
			cache = null;
		},
	};
}
