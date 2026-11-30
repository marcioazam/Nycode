/**
 * Per-session SQLite FTS5 store for context-index (clean-room implementation).
 *
 * Uses Node's built-in `node:sqlite` loaded lazily via `createRequire` so startup
 * does not emit Node's ExperimentalWarning when the feature is disabled.
 * Dual FTS5 indices (`porter unicode61 remove_diacritics 2` + `trigram`) are
 * combined via Reciprocal Rank Fusion (`1 / (60 + rank)`).
 */

import { chmodSync, lstatSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { capForContext, sliceBytes } from "../_shared/web/output-guard.ts";

export type ContextSearchHit = {
	handleId: string;
	sourceTool: string;
	lineStart: number;
	lineEnd: number;
	snippet: string;
	rrfScore: number;
};

export type SnapshotEntryKind = "open_error" | "edited_file" | "user_goal" | "recent_command";

export interface SnapshotCandidate {
	seq: number;
	kind: SnapshotEntryKind;
	summary: string;
	score: number;
	bytes: number;
}

export interface IndexedSourceMeta {
	handleId: string;
	sourceTool: string;
	totalBytes: number;
	totalLines: number;
	rawPath?: string;
}

export interface ContextIndexStoreOptions {
	/** Directory for the session SQLite DB (created 0o700 if absent). Defaults to a fresh 0o700 temp dir. */
	dir?: string;
	/** Session identifier used to name the database file. */
	sessionId?: string;
	/** Maximum UTF-8 bytes per indexed chunk (default: 4096). */
	chunkMaxBytes?: number;
	/** Optional override to inject a failing or custom SQLite opener in tests. */
	openDatabase?: (dbPath: string) => DatabaseSync;
}

export const DEFAULT_CHUNK_MAX_BYTES = 4096;
const RRF_K = 60;
const MAX_SNIPPET_BYTES = 1200;

interface TextChunk {
	lineStart: number;
	lineEnd: number;
	content: string;
}

interface RankedRow {
	chunkId: number;
	handleId: string;
	sourceTool: string;
	lineStart: number;
	lineEnd: number;
	content: string;
	rank: number;
}

/** Reject any existing symlink at `targetPath` before reading or writing it. */
export function assertNoSymlink(targetPath: string): void {
	const stat = lstatSync(targetPath, { throwIfNoEntry: false });
	if (stat?.isSymbolicLink()) {
		throw new Error(`Refusing symlink path: ${targetPath}`);
	}
}

function sanitizeId(raw: string): string {
	const cleaned = raw.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 64);
	return cleaned || "session";
}

// Deliberate lazy load matching extensions/devin/auth/desktop-auth.ts:54-59 so importing
// this module does not trigger Node's ExperimentalWarning for `node:sqlite` at startup.
function defaultOpenDatabase(dbPath: string): DatabaseSync {
	const sqlite = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: typeof DatabaseSync };
	return new sqlite.DatabaseSync(dbPath);
}

function enforceMode0600(filePath: string): void {
	const stat = lstatSync(filePath, { throwIfNoEntry: false });
	if (!stat) return;
	if (stat.isSymbolicLink()) {
		throw new Error(`Refusing symlink file: ${filePath}`);
	}
	chmodSync(filePath, 0o600);
}

/** Split text into UTF-8 byte-bounded chunks preserving 1-based line ranges. */
export function splitIntoChunks(text: string, maxChunkBytes = DEFAULT_CHUNK_MAX_BYTES): TextChunk[] {
	const budget = Math.max(256, maxChunkBytes);
	const lines = text.split("\n");
	const chunks: TextChunk[] = [];
	let currentLines: string[] = [];
	let currentBytes = 0;
	let startLine = 1;

	const flush = (endLine: number): void => {
		if (currentLines.length === 0) return;
		chunks.push({ lineStart: startLine, lineEnd: endLine, content: currentLines.join("\n") });
		currentLines = [];
		currentBytes = 0;
	};

	for (let i = 0; i < lines.length; i++) {
		const lineNo = i + 1;
		const line = lines[i];
		const lineBytes = Buffer.byteLength(line, "utf-8");

		if (lineBytes > budget) {
			flush(lineNo - 1);
			let remaining = line;
			while (remaining.length > 0) {
				const piece = sliceBytes(remaining, budget);
				if (piece.length === 0) break;
				chunks.push({ lineStart: lineNo, lineEnd: lineNo, content: piece });
				remaining = remaining.slice(piece.length);
			}
			startLine = lineNo + 1;
			continue;
		}

		const sepBytes = currentLines.length > 0 ? 1 : 0;
		if (currentLines.length > 0 && currentBytes + sepBytes + lineBytes > budget) {
			flush(lineNo - 1);
			startLine = lineNo;
		}
		if (currentLines.length === 0) startLine = lineNo;
		currentLines.push(line);
		currentBytes += sepBytes + lineBytes;
	}
	flush(lines.length);
	return chunks;
}

/** Break identifiers like `parseUserConfig` or `user_config` into searchable terms. */
function extractSearchTokens(query: string): string[] {
	const raw = query.match(/[A-Za-z0-9_]+/g) ?? [];
	const terms = new Set<string>();
	for (const token of raw) {
		const lower = token.toLowerCase();
		if (lower.length >= 2) terms.add(lower);
		const splitCamel = token
			.replace(/([a-z0-9])([A-Z])/g, "$1 $2")
			.replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
			.split(/[_\s]+/);
		for (const part of splitCamel) {
			const clean = part.toLowerCase();
			if (clean.length >= 2) terms.add(clean);
		}
	}
	return [...terms].slice(0, 24);
}

function quoteFtsTerm(term: string): string {
	return `"${term.replace(/"/g, '""')}"`;
}

function buildPorterQuery(query: string): string | undefined {
	const tokens = extractSearchTokens(query);
	if (tokens.length === 0) return undefined;
	return tokens.map(quoteFtsTerm).join(" OR ");
}

function buildExactTrigramQuery(query: string): string | undefined {
	const parts = (query.match(/[A-Za-z0-9_./:-]+/g) ?? []).filter((part) => part.length >= 3);
	const unique = [...new Set(parts.map((part) => part.toLowerCase()))].slice(0, 12);
	if (unique.length === 0) return undefined;
	return unique.map(quoteFtsTerm).join(" OR ");
}

function buildFuzzyTrigramQuery(query: string): string | undefined {
	const words = (query.match(/[A-Za-z0-9_]+/g) ?? []).filter((word) => word.length >= 4);
	const grams = new Set<string>();
	for (const word of words) {
		const lower = word.toLowerCase();
		for (let i = 0; i <= lower.length - 3 && grams.size < 24; i++) {
			grams.add(lower.slice(i, i + 3));
		}
	}
	if (grams.size === 0) return undefined;
	return [...grams].map(quoteFtsTerm).join(" OR ");
}

function extractSnippet(content: string, query: string): string {
	const terms = extractSearchTokens(query);
	const lines = content.split("\n");
	let bestIdx = 0;
	let bestHits = -1;
	for (let i = 0; i < lines.length; i++) {
		const lower = lines[i].toLowerCase();
		let hits = 0;
		for (const term of terms) {
			if (lower.includes(term)) hits++;
		}
		if (hits > bestHits) {
			bestHits = hits;
			bestIdx = i;
		}
	}
	const from = Math.max(0, bestIdx - 2);
	const to = Math.min(lines.length, bestIdx + 6);
	const slice = lines.slice(from, to).join("\n");
	const bounded = Buffer.byteLength(slice, "utf-8") > MAX_SNIPPET_BYTES ? sliceBytes(slice, MAX_SNIPPET_BYTES) : slice;
	return capForContext(bounded);
}

export class ContextIndexStore {
	readonly dbPath: string;
	readonly dirPath: string;
	private readonly ownsDir: boolean;
	private readonly chunkMaxBytes: number;
	private db: DatabaseSync | undefined;
	private closed = false;
	private readonly rawFiles = new Set<string>();
	private readonly pendingJobs = new Set<Promise<void>>();

	constructor(options: ContextIndexStoreOptions = {}) {
		this.chunkMaxBytes = options.chunkMaxBytes ?? DEFAULT_CHUNK_MAX_BYTES;
		if (options.dir) {
			assertNoSymlink(options.dir);
			mkdirSync(options.dir, { recursive: true, mode: 0o700 });
			chmodSync(options.dir, 0o700);
			this.dirPath = options.dir;
			this.ownsDir = false;
		} else {
			this.dirPath = mkdtempSync(join(tmpdir(), "nycode-ctx-index-"));
			chmodSync(this.dirPath, 0o700);
			this.ownsDir = true;
		}

		const baseName = sanitizeId(options.sessionId ?? "session");
		this.dbPath = join(this.dirPath, `${baseName}.sqlite`);
		assertNoSymlink(this.dbPath);
		assertNoSymlink(`${this.dbPath}-wal`);
		assertNoSymlink(`${this.dbPath}-shm`);

		const opener = options.openDatabase ?? defaultOpenDatabase;
		const db = opener(this.dbPath);
		this.db = db;

		try {
			db.exec("PRAGMA journal_mode = WAL;");
			db.exec("PRAGMA busy_timeout = 3000;");
			db.exec("PRAGMA synchronous = NORMAL;");
			db.exec(`
				CREATE TABLE IF NOT EXISTS sources (
					handle_id TEXT PRIMARY KEY,
					source_tool TEXT NOT NULL,
					total_bytes INTEGER NOT NULL,
					total_lines INTEGER NOT NULL,
					created_at INTEGER NOT NULL,
					raw_path TEXT
				);
				CREATE TABLE IF NOT EXISTS chunk_meta (
					id INTEGER PRIMARY KEY AUTOINCREMENT,
					handle_id TEXT NOT NULL,
					source_tool TEXT NOT NULL,
					line_start INTEGER NOT NULL,
					line_end INTEGER NOT NULL,
					content TEXT NOT NULL
				);
				CREATE INDEX IF NOT EXISTS idx_chunk_meta_handle ON chunk_meta(handle_id);
				CREATE VIRTUAL TABLE IF NOT EXISTS chunks USING fts5(
					content,
					content='chunk_meta',
					content_rowid='id',
					tokenize='porter unicode61 remove_diacritics 2'
				);
				CREATE VIRTUAL TABLE IF NOT EXISTS chunks_tri USING fts5(
					content,
					content='chunk_meta',
					content_rowid='id',
					tokenize='trigram'
				);
				CREATE TABLE IF NOT EXISTS events (
					seq INTEGER PRIMARY KEY AUTOINCREMENT,
					kind TEXT NOT NULL,
					summary TEXT NOT NULL,
					score REAL NOT NULL,
					bytes INTEGER NOT NULL,
					created_at INTEGER NOT NULL
				);
			`);
			enforceMode0600(this.dbPath);
			enforceMode0600(`${this.dbPath}-wal`);
			enforceMode0600(`${this.dbPath}-shm`);
		} catch (error) {
			this.closeAndCleanup();
			throw error;
		}
	}

	private activeDb(): DatabaseSync {
		if (this.closed || !this.db) {
			throw new Error("ContextIndexStore is closed");
		}
		return this.db;
	}

	/** Number of indexed source handles currently stored. */
	sourceCount(): number {
		if (this.closed || !this.db) return 0;
		const row = this.db.prepare("SELECT COUNT(*) AS count FROM sources").get() as { count: number } | undefined;
		return row?.count ?? 0;
	}

	/** Register source metadata and write chunks synchronously into both FTS5 indices. */
	indexText(handleId: string, sourceTool: string, text: string, rawPath?: string): IndexedSourceMeta {
		const db = this.activeDb();
		const totalBytes = Buffer.byteLength(text, "utf-8");
		const totalLines = text.length === 0 ? 0 : text.split("\n").length;
		const chunks = splitIntoChunks(text, this.chunkMaxBytes);

		const upsertSource = db.prepare(
			"INSERT OR REPLACE INTO sources (handle_id, source_tool, total_bytes, total_lines, created_at, raw_path) VALUES (?, ?, ?, ?, ?, ?)",
		);
		const insertMeta = db.prepare(
			"INSERT INTO chunk_meta (handle_id, source_tool, line_start, line_end, content) VALUES (?, ?, ?, ?, ?)",
		);
		const insertPorter = db.prepare("INSERT INTO chunks (rowid, content) VALUES (?, ?)");
		const insertTrigram = db.prepare("INSERT INTO chunks_tri (rowid, content) VALUES (?, ?)");

		db.exec("BEGIN");
		try {
			upsertSource.run(handleId, sourceTool, totalBytes, totalLines, Date.now(), rawPath ?? null);
			for (const chunk of chunks) {
				const result = insertMeta.run(handleId, sourceTool, chunk.lineStart, chunk.lineEnd, chunk.content);
				const rowid = Number(result.lastInsertRowid);
				insertPorter.run(rowid, chunk.content);
				insertTrigram.run(rowid, chunk.content);
			}
			db.exec("COMMIT");
		} catch (error) {
			db.exec("ROLLBACK");
			throw error;
		}

		return { handleId, sourceTool, totalBytes, totalLines, rawPath };
	}

	/** Spill large raw payloads to a 0o600 file and schedule asynchronous FTS5 indexing. */
	indexTextAsync(handleId: string, sourceTool: string, text: string): IndexedSourceMeta {
		const db = this.activeDb();
		const totalBytes = Buffer.byteLength(text, "utf-8");
		const totalLines = text.length === 0 ? 0 : text.split("\n").length;
		const rawPath = join(this.dirPath, `${sanitizeId(handleId)}.raw.txt`);
		assertNoSymlink(dirname(rawPath));
		assertNoSymlink(rawPath);
		writeFileSync(rawPath, text, { encoding: "utf-8", mode: 0o600 });
		enforceMode0600(rawPath);
		this.rawFiles.add(rawPath);

		db.prepare(
			"INSERT OR REPLACE INTO sources (handle_id, source_tool, total_bytes, total_lines, created_at, raw_path) VALUES (?, ?, ?, ?, ?, ?)",
		).run(handleId, sourceTool, totalBytes, totalLines, Date.now(), rawPath);

		const job = new Promise<void>((resolve) => {
			setImmediate(() => {
				try {
					if (!this.closed && this.db) {
						this.indexText(handleId, sourceTool, text, rawPath);
					}
				} catch {
					// Background indexing failure is non-fatal; raw file remains recorded on source.
				} finally {
					resolve();
				}
			});
		});
		this.pendingJobs.add(job);
		void job.finally(() => this.pendingJobs.delete(job));

		return { handleId, sourceTool, totalBytes, totalLines, rawPath };
	}

	/** Wait for any scheduled background indexing jobs to finish. */
	async flushPending(): Promise<void> {
		while (this.pendingJobs.size > 0) {
			await Promise.all([...this.pendingJobs]);
		}
	}

	private runFtsRankQuery(
		table: "chunks" | "chunks_tri",
		matchQuery: string,
		handleId: string | undefined,
		limit: number,
	): RankedRow[] {
		const db = this.activeDb();
		const sql = handleId
			? `SELECT m.id AS chunkId, m.handle_id AS handleId, m.source_tool AS sourceTool,
				m.line_start AS lineStart, m.line_end AS lineEnd, m.content AS content
				FROM ${table} f
				JOIN chunk_meta m ON m.id = f.rowid
				WHERE ${table} MATCH ? AND m.handle_id = ?
				ORDER BY bm25(${table})
				LIMIT ?`
			: `SELECT m.id AS chunkId, m.handle_id AS handleId, m.source_tool AS sourceTool,
				m.line_start AS lineStart, m.line_end AS lineEnd, m.content AS content
				FROM ${table} f
				JOIN chunk_meta m ON m.id = f.rowid
				WHERE ${table} MATCH ?
				ORDER BY bm25(${table})
				LIMIT ?`;
		try {
			const rows = (
				handleId ? db.prepare(sql).all(matchQuery, handleId, limit) : db.prepare(sql).all(matchQuery, limit)
			) as Array<Omit<RankedRow, "rank">>;
			return rows.map((row, idx) => ({ ...row, rank: idx + 1 }));
		} catch {
			return [];
		}
	}

	/** Search indexed chunks using dual FTS5 (`porter` + `trigram`) combined with RRF (`1 / (60 + rank)`). */
	search(query: string, options: { handleId?: string; limit?: number } = {}): ContextSearchHit[] {
		if (this.closed || !this.db) return [];
		const trimmed = query.trim();
		if (!trimmed) return [];
		const limit = Math.max(1, Math.min(50, options.limit ?? 8));
		const candidateLimit = Math.max(limit * 3, 24);

		const porterQuery = buildPorterQuery(trimmed);
		const porterRows = porterQuery
			? this.runFtsRankQuery("chunks", porterQuery, options.handleId, candidateLimit)
			: [];

		const exactTri = buildExactTrigramQuery(trimmed);
		let trigramRows = exactTri ? this.runFtsRankQuery("chunks_tri", exactTri, options.handleId, candidateLimit) : [];
		if (trigramRows.length === 0) {
			const fuzzyTri = buildFuzzyTrigramQuery(trimmed);
			if (fuzzyTri) {
				trigramRows = this.runFtsRankQuery("chunks_tri", fuzzyTri, options.handleId, candidateLimit);
			}
		}

		const fused = new Map<number, { row: RankedRow; rrfScore: number }>();
		const accumulate = (rows: readonly RankedRow[]): void => {
			for (const row of rows) {
				const contribution = 1 / (RRF_K + row.rank);
				const existing = fused.get(row.chunkId);
				if (existing) {
					existing.rrfScore += contribution;
				} else {
					fused.set(row.chunkId, { row, rrfScore: contribution });
				}
			}
		};
		accumulate(porterRows);
		accumulate(trigramRows);

		return [...fused.values()]
			.sort((a, b) => b.rrfScore - a.rrfScore || a.row.chunkId - b.row.chunkId)
			.slice(0, limit)
			.map(({ row, rrfScore }) => ({
				handleId: row.handleId,
				sourceTool: row.sourceTool,
				lineStart: row.lineStart,
				lineEnd: row.lineEnd,
				snippet: extractSnippet(row.content, trimmed),
				rrfScore,
			}));
	}

	/** Append a deterministic journal event used by post-compaction snapshots. */
	recordEvent(kind: SnapshotEntryKind, summary: string, score: number): SnapshotCandidate {
		const db = this.activeDb();
		const cleaned = summary.replace(/\s+/g, " ").trim();
		const bytes = Buffer.byteLength(cleaned, "utf-8");
		const result = db
			.prepare("INSERT INTO events (kind, summary, score, bytes, created_at) VALUES (?, ?, ?, ?, ?)")
			.run(kind, cleaned, score, bytes, Date.now());
		return {
			seq: Number(result.lastInsertRowid),
			kind,
			summary: cleaned,
			score,
			bytes,
		};
	}

	/** Read all recorded journal events in chronological sequence order. */
	listEvents(): SnapshotCandidate[] {
		if (this.closed || !this.db) return [];
		const rows = this.db
			.prepare("SELECT seq, kind, summary, score, bytes FROM events ORDER BY seq ASC")
			.all() as Array<{
			seq: number;
			kind: SnapshotEntryKind;
			summary: string;
			score: number;
			bytes: number;
		}>;
		return rows.map((row) => ({
			seq: Number(row.seq),
			kind: row.kind,
			summary: row.summary,
			score: Number(row.score),
			bytes: Number(row.bytes),
		}));
	}

	/** Close SQLite and remove the database, WAL/SHM sidecars, spill files, and owned temp dir. */
	closeAndCleanup(): void {
		if (this.closed) return;
		this.closed = true;
		try {
			this.db?.close();
		} catch {
			// Best-effort close on teardown.
		}
		this.db = undefined;
		for (const filePath of [this.dbPath, `${this.dbPath}-wal`, `${this.dbPath}-shm`, ...this.rawFiles]) {
			try {
				rmSync(filePath, { force: true });
			} catch {
				// Best-effort removal.
			}
		}
		this.rawFiles.clear();
		if (this.ownsDir) {
			try {
				rmSync(this.dirPath, { recursive: true, force: true });
			} catch {
				// Best-effort temp dir removal.
			}
		}
	}
}
