// The compaction archive (experimental.layeredCompaction): before a compaction summarizes messages, their full text
// (tool output uncut, images as a marker) is appended to <session>.archive.ndjson, one block per compaction with its
// sha256. The summary stays short; a stack trace it dropped is found again with compaction_archive instead of rerunning
// the command, and nothing is put back into the conversation, so the cached prefix stays as it is.
import { createHash, randomUUID } from "node:crypto";
import * as fs from "node:fs";
import path from "node:path";
import type { Message } from "@nycode/ai";

export interface ArchivedMessage {
	role: "user" | "assistant" | "toolResult";
	toolName?: string;
	text: string;
}

export interface ArchiveRecord {
	foldId: string;
	at: number;
	tokensBefore: number;
	sha256: string;
	messages: ArchivedMessage[];
}

export interface ArchiveHit {
	foldId: string;
	index: number;
	role: ArchivedMessage["role"];
	snippet: string;
}

/** The archive file beside a session file. */
export function archivePath(sessionFile: string): string {
	return `${sessionFile.replace(/\.jsonl$/, "")}.archive.ndjson`;
}

/** Appends one block; returns its id. The file is created 0600 and never followed through a symlink. */
export function appendArchive(
	file: string,
	messages: readonly Message[],
	tokensBefore: number,
	at = Date.now(),
): string {
	const archived = messages.flatMap(archiveMessage);
	const foldId = `b${at.toString(36)}-${randomUUID().slice(0, 6)}`;
	const sha256 = createHash("sha256").update(JSON.stringify(archived)).digest("hex");
	const line = `${JSON.stringify({ foldId, at, tokensBefore, sha256, messages: archived } satisfies ArchiveRecord)}\n`;
	const flags = fs.constants.O_WRONLY | fs.constants.O_APPEND | fs.constants.O_CREAT | fs.constants.O_NOFOLLOW;
	const fd = fs.openSync(file, flags, 0o600);
	try {
		fs.writeSync(fd, line);
	} finally {
		fs.closeSync(fd);
	}
	return foldId;
}

function archiveMessage(message: Message): ArchivedMessage[] {
	if (message.role === "user") {
		const text = typeof message.content === "string" ? message.content : blocksText(message.content);
		return text ? [{ role: "user", text }] : [];
	}
	if (message.role === "assistant") {
		const parts = message.content.flatMap((block) =>
			block.type === "text"
				? [block.text]
				: block.type === "toolCall"
					? [`${block.name}(${JSON.stringify(block.arguments)})`]
					: [],
		);
		return parts.length ? [{ role: "assistant", text: parts.join("\n") }] : [];
	}
	if (message.role !== "toolResult") return []; // system messages are rebuilt every turn, not history
	const text = blocksText(message.content);
	return text ? [{ role: "toolResult", toolName: message.toolName, text }] : [];
}

const blocksText = (blocks: readonly { type: string; text?: string }[]): string =>
	blocks.map((block) => (block.type === "text" ? (block.text ?? "") : `[${block.type}]`)).join("\n");

/** The archive's intact blocks: a line that does not parse or whose sha256 does not match is skipped. */
export function readArchive(file: string): ArchiveRecord[] {
	let text: string;
	try {
		if (fs.lstatSync(file).isSymbolicLink()) return [];
		text = fs.readFileSync(file, "utf8");
	} catch {
		return [];
	}
	return text.split("\n").flatMap((line) => {
		if (!line) return [];
		try {
			const record = JSON.parse(line) as ArchiveRecord;
			const sum = createHash("sha256").update(JSON.stringify(record.messages)).digest("hex");
			return sum === record.sha256 ? [record] : [];
		} catch {
			return [];
		}
	});
}

/** Messages containing every word of `query` (case-insensitive), newest block first, with a snippet at the match. */
export function searchArchive(records: readonly ArchiveRecord[], query: string, limit = 10): ArchiveHit[] {
	const words = query.toLowerCase().split(/\s+/).filter(Boolean);
	if (words.length === 0) return [];
	const hits: ArchiveHit[] = [];
	for (const record of [...records].reverse()) {
		record.messages.forEach((message, index) => {
			const lower = message.text.toLowerCase();
			if (hits.length >= limit || !words.every((word) => lower.includes(word))) return;
			const at = lower.indexOf(words[0] as string);
			const snippet = message.text.slice(Math.max(0, at - 120), at + 280).replace(/\s+/g, " ");
			hits.push({ foldId: record.foldId, index, role: message.role, snippet });
		});
	}
	return hits;
}

/** Writes one block as readable text to a 0600 file under `dir` and returns its path. */
export function materializeBlock(record: ArchiveRecord, dir: string): string {
	fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
	const file = path.join(dir, `${record.foldId}.md`);
	const body = record.messages
		.map((m, i) => `## ${i} ${m.role}${m.toolName ? ` (${m.toolName})` : ""}\n\n${m.text}`)
		.join("\n\n");
	fs.writeFileSync(file, `# Archived block ${record.foldId} (${new Date(record.at).toISOString()})\n\n${body}\n`, {
		mode: 0o600,
	});
	return file;
}
