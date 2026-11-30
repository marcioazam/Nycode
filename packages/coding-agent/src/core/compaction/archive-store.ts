/**
 * Immutable append-only NDJSON archive store for layered compaction folds (clean-room).
 *
 * Original turn ranges are archived to `<sessionDir>/<sessionId>.archive.ndjson` (0o600,
 * symlink-checked, SHA-256 verified) and can be searched or materialized to a read-only
 * temp file without re-injecting messages into the cached conversation prefix.
 */

import { createHash } from "node:crypto";
import {
	chmodSync,
	closeSync,
	constants,
	lstatSync,
	mkdirSync,
	mkdtempSync,
	openSync,
	readFileSync,
	statSync,
	writeFileSync,
	writeSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { AgentMessage } from "@nycode/agent-core";
import { convertToLlm } from "../messages.ts";
import { serializeConversation } from "./utils.ts";

export interface FoldBlockRecord {
	foldId: string;
	tier: 1;
	startEntryId: string;
	endEntryId: string;
	originalTokens: number;
	summaryTokens: number;
	summary: string;
	openObjectives: readonly string[];
	archiveOffset: number;
	archiveBytes: number;
	sha256: string;
}

export interface ArchiveBlockPayload {
	foldId: string;
	turnRange: {
		startEntryId: string;
		endEntryId: string;
	};
	tokenEstimate: number;
	sha256: string;
	createdAt: string;
	messages: readonly AgentMessage[];
}

export interface ArchiveSearchMatch {
	foldId: string;
	startEntryId: string;
	endEntryId: string;
	matchCount: number;
	excerpt: string;
	sha256: string;
}

export interface MaterializedArchiveFile {
	foldId: string;
	filePath: string;
	sha256: string;
	bytes: number;
}

const MAX_EXCERPT_CHARS = 800;

function sanitizeSessionId(sessionId: string): string {
	const cleaned = sessionId.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);
	return cleaned || "session";
}

function assertNotSymlink(filePath: string): void {
	const stat = lstatSync(filePath, { throwIfNoEntry: false });
	if (stat?.isSymbolicLink()) {
		throw new Error(`Refusing symlink archive path: ${filePath}`);
	}
}

/** Resolve `<sessionDir>/<sessionId>.archive.ndjson`. */
export function archivePathForSession(sessionDir: string, sessionId: string): string {
	return join(sessionDir, `${sanitizeSessionId(sessionId)}.archive.ndjson`);
}

/** Deterministic SHA-256 hash of a fold block's immutable payload fields. */
export function computeArchiveBlockHash(input: {
	foldId: string;
	turnRange: { startEntryId: string; endEntryId: string };
	tokenEstimate: number;
	messages: readonly AgentMessage[];
}): string {
	const canonical = JSON.stringify({
		foldId: input.foldId,
		turnRange: input.turnRange,
		tokenEstimate: input.tokenEstimate,
		messages: input.messages,
	});
	return createHash("sha256").update(canonical, "utf-8").digest("hex");
}

/** Verify the integrity SHA-256 digest of a deserialized archive block. */
export function verifyArchiveBlock(payload: ArchiveBlockPayload): boolean {
	const expected = computeArchiveBlockHash({
		foldId: payload.foldId,
		turnRange: payload.turnRange,
		tokenEstimate: payload.tokenEstimate,
		messages: payload.messages,
	});
	return expected === payload.sha256;
}

/**
 * Append a fold block to the session's NDJSON archive file (`0o600`, append-only, symlink-checked).
 * Returns the written payload alongside its exact byte offset, length, and SHA-256 hash.
 */
export function appendArchiveBlock(
	archivePath: string,
	input: {
		foldId: string;
		startEntryId: string;
		endEntryId: string;
		tokenEstimate: number;
		messages: readonly AgentMessage[];
		createdAt?: string;
	},
): { payload: ArchiveBlockPayload; archiveOffset: number; archiveBytes: number } {
	const dir = dirname(archivePath);
	assertNotSymlink(dir);
	mkdirSync(dir, { recursive: true, mode: 0o700 });
	assertNotSymlink(archivePath);

	const turnRange = { startEntryId: input.startEntryId, endEntryId: input.endEntryId };
	const sha256 = computeArchiveBlockHash({
		foldId: input.foldId,
		turnRange,
		tokenEstimate: input.tokenEstimate,
		messages: input.messages,
	});
	const payload: ArchiveBlockPayload = {
		foldId: input.foldId,
		turnRange,
		tokenEstimate: input.tokenEstimate,
		sha256,
		createdAt: input.createdAt ?? new Date().toISOString(),
		messages: input.messages,
	};

	const lineBuffer = Buffer.from(`${JSON.stringify(payload)}\n`, "utf-8");
	const flags = constants.O_WRONLY | constants.O_APPEND | constants.O_CREAT | (constants.O_NOFOLLOW ?? 0);
	const fd = openSync(archivePath, flags, 0o600);
	let archiveOffset = 0;
	try {
		const beforeStat = statSync(archivePath);
		archiveOffset = beforeStat.size;
		let written = 0;
		while (written < lineBuffer.length) {
			written += writeSync(fd, lineBuffer, written, lineBuffer.length - written);
		}
	} finally {
		closeSync(fd);
	}
	chmodSync(archivePath, 0o600);

	return { payload, archiveOffset, archiveBytes: lineBuffer.length };
}

function readAllArchiveBlocks(archivePath: string): ArchiveBlockPayload[] {
	assertNotSymlink(archivePath);
	const stat = lstatSync(archivePath, { throwIfNoEntry: false });
	if (!stat) return [];
	if (!stat.isFile()) {
		throw new Error(`Archive path is not a regular file: ${archivePath}`);
	}
	const raw = readFileSync(archivePath, "utf-8");
	const blocks: ArchiveBlockPayload[] = [];
	for (const line of raw.split("\n")) {
		const trimmed = line.trim();
		if (!trimmed) continue;
		const parsed = JSON.parse(trimmed) as ArchiveBlockPayload;
		if (!verifyArchiveBlock(parsed)) {
			throw new Error(`Archive integrity check failed for fold ${parsed.foldId}`);
		}
		blocks.push(parsed);
	}
	return blocks;
}

/** Read and integrity-verify a single archived fold block by `foldId`. */
export function readArchiveBlock(archivePath: string, foldId: string): ArchiveBlockPayload | undefined {
	const blocks = readAllArchiveBlocks(archivePath);
	return blocks.find((block) => block.foldId === foldId);
}

/** Search archived fold blocks for matching terms without mutating the live conversation. */
export function searchArchive(
	archivePath: string,
	query: string,
	options: { limit?: number } = {},
): ArchiveSearchMatch[] {
	const terms = query
		.trim()
		.toLowerCase()
		.split(/\s+/)
		.filter((term) => term.length > 0);
	if (terms.length === 0) return [];
	const limit = Math.max(1, options.limit ?? 10);

	const matches: ArchiveSearchMatch[] = [];
	for (const block of readAllArchiveBlocks(archivePath)) {
		const serialized = serializeConversation(convertToLlm([...block.messages]));
		const lower = serialized.toLowerCase();
		let matchCount = 0;
		let firstIdx = -1;
		for (const term of terms) {
			let pos = 0;
			while (true) {
				const found = lower.indexOf(term, pos);
				if (found < 0) break;
				if (firstIdx < 0 || found < firstIdx) firstIdx = found;
				matchCount++;
				pos = found + term.length;
			}
		}
		if (matchCount === 0) continue;

		const start = Math.max(0, firstIdx - 120);
		const excerpt = serialized.slice(start, start + MAX_EXCERPT_CHARS);
		matches.push({
			foldId: block.foldId,
			startEntryId: block.turnRange.startEntryId,
			endEntryId: block.turnRange.endEntryId,
			matchCount,
			excerpt,
			sha256: block.sha256,
		});
	}

	return matches.sort((a, b) => b.matchCount - a.matchCount).slice(0, limit);
}

/**
 * Materialize an archived fold block into a read-only (`0o400`) temp file on disk
 * so the model can inspect original details via `read` without altering the message prefix.
 */
export function materializeToTempFile(
	archivePath: string,
	foldId: string,
	options: { tempDir?: string } = {},
): MaterializedArchiveFile {
	const block = readArchiveBlock(archivePath, foldId);
	if (!block) {
		throw new Error(`Archive fold not found: ${foldId}`);
	}

	let targetDir: string;
	if (options.tempDir) {
		assertNotSymlink(options.tempDir);
		mkdirSync(options.tempDir, { recursive: true, mode: 0o700 });
		chmodSync(options.tempDir, 0o700);
		targetDir = options.tempDir;
	} else {
		targetDir = mkdtempSync(join(tmpdir(), "nycode-archive-view-"));
		chmodSync(targetDir, 0o700);
	}

	const safeFold = sanitizeSessionId(foldId);
	const filePath = join(targetDir, `${safeFold}.txt`);
	assertNotSymlink(filePath);

	const serialized = serializeConversation(convertToLlm([...block.messages]));
	const content = [
		`# Archived Fold ${block.foldId}`,
		`Range: ${block.turnRange.startEntryId} .. ${block.turnRange.endEntryId}`,
		`SHA-256: ${block.sha256}`,
		`Created: ${block.createdAt}`,
		"",
		serialized,
		"",
	].join("\n");

	writeFileSync(filePath, content, { encoding: "utf-8", mode: 0o400 });
	chmodSync(filePath, 0o400);

	return {
		foldId: block.foldId,
		filePath,
		sha256: block.sha256,
		bytes: Buffer.byteLength(content, "utf-8"),
	};
}
