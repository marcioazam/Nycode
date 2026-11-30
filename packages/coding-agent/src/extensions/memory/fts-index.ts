// Local SQLite FTS5 mirror (`.index.sqlite`) for persistent memory notes: lazy-loaded `node:sqlite`,
// WAL mode, `0o600` permissions, dual FTS5 (`porter` + `trigram`), `hit_count`/`last_hit_at` tracking,
// section-level retrieval (`slug#section`) with optional `paths` boost, and compaction recovery state.
import * as fs from "node:fs";
import { createRequire } from "node:module";
import * as os from "node:os";
import * as path from "node:path";
import type { DatabaseSync } from "node:sqlite";

export const FTS_INDEX_FILE = ".index.sqlite";

export interface MemorySearchHit {
	readonly ref: string;
	readonly slug: string;
	readonly section: string;
	readonly heading: string;
	readonly snippet: string;
	readonly hitCount: number;
	readonly lastHitAt: string;
	readonly score: number;
}

export interface MemorySearchOptions {
	readonly paths?: readonly string[];
	readonly limit?: number;
	readonly now?: string;
}

export type MemoryRecoveryOutcome =
	| { readonly kind: "confirmed"; readonly indexedNotes: number; readonly topMatches: readonly string[] }
	| { readonly kind: "failed"; readonly reason: string }
	| { readonly kind: "unknown" }
	| { readonly kind: "unavailable" };

export interface ParsedNoteSection {
	readonly section: string;
	readonly heading: string;
	readonly body: string;
	readonly paths: string;
}

const RESERVED_MD_FILES = new Set(["MEMORY.MD", "STANDING.MD"]);
const PATH_TOKEN_RE = /(?:^|[\s(`'"[])((?:[A-Za-z0-9_.-]+\/)+[A-Za-z0-9_.-]+)(?=[\s)`'".,:;!?]|$)/g;
const HEADING_RE = /^(#{1,6})\s+(.+?)\s*#*$/;
const DEFAULT_SEARCH_LIMIT = 8;

// Deliberate exception to the no-inline-imports rule: a top-level `import "node:sqlite"` would print Node 22's
// ExperimentalWarning on every nycode startup, so it is loaded lazily only when the FTS5 index is accessed.
function openSqlite(dbPath: string): DatabaseSync {
	const sqlite = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: typeof DatabaseSync };
	return new sqlite.DatabaseSync(dbPath);
}

function tryRealpath(target: string): string {
	try {
		return fs.realpathSync(target);
	} catch {
		return path.resolve(target);
	}
}

/** Refuses `/` (filesystem root) and `$HOME` so `.index.sqlite` is never created in a broad root directory. */
export function isUnsafeIndexDir(dir: string): boolean {
	if (!dir.trim()) return true;
	const resolved = path.resolve(dir);
	const real = tryRealpath(resolved);
	const home = path.resolve(os.homedir());
	const realHome = tryRealpath(home);
	const roots = new Set([path.parse(resolved).root, path.parse(real).root, home, realHome]);
	return roots.has(resolved) || roots.has(real);
}

function assertSafeIndexDir(dir: string): void {
	if (isUnsafeIndexDir(dir)) {
		throw new Error(`Refusing to open memory FTS index in unsafe directory: ${dir}`);
	}
}

function chmodIfExists(filePath: string, mode: number): void {
	try {
		if (fs.existsSync(filePath)) fs.chmodSync(filePath, mode);
	} catch {
		// Best effort on platforms that ignore POSIX mode bits.
	}
}

function ensureDbPermissions(dbPath: string): void {
	chmodIfExists(dbPath, 0o600);
	chmodIfExists(`${dbPath}-wal`, 0o600);
	chmodIfExists(`${dbPath}-shm`, 0o600);
}

function initSchema(db: DatabaseSync): void {
	db.exec(`
		PRAGMA journal_mode = WAL;
		PRAGMA synchronous = NORMAL;

		CREATE TABLE IF NOT EXISTS notes (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			slug TEXT NOT NULL,
			section TEXT NOT NULL,
			heading TEXT NOT NULL,
			body TEXT NOT NULL,
			paths TEXT NOT NULL DEFAULT '',
			hit_count INTEGER NOT NULL DEFAULT 0,
			last_hit_at TEXT,
			modified_at TEXT NOT NULL,
			UNIQUE(slug, section)
		);

		CREATE VIRTUAL TABLE IF NOT EXISTS notes_fts_porter USING fts5(
			slug,
			heading,
			body,
			paths,
			content='notes',
			content_rowid='id',
			tokenize='porter unicode61'
		);

		CREATE VIRTUAL TABLE IF NOT EXISTS notes_fts_trigram USING fts5(
			slug,
			heading,
			body,
			paths,
			content='notes',
			content_rowid='id',
			tokenize='trigram'
		);

		CREATE TRIGGER IF NOT EXISTS notes_ai AFTER INSERT ON notes BEGIN
			INSERT INTO notes_fts_porter(rowid, slug, heading, body, paths)
			VALUES (new.id, new.slug, new.heading, new.body, new.paths);
			INSERT INTO notes_fts_trigram(rowid, slug, heading, body, paths)
			VALUES (new.id, new.slug, new.heading, new.body, new.paths);
		END;

		CREATE TRIGGER IF NOT EXISTS notes_ad AFTER DELETE ON notes BEGIN
			INSERT INTO notes_fts_porter(notes_fts_porter, rowid, slug, heading, body, paths)
			VALUES ('delete', old.id, old.slug, old.heading, old.body, old.paths);
			INSERT INTO notes_fts_trigram(notes_fts_trigram, rowid, slug, heading, body, paths)
			VALUES ('delete', old.id, old.slug, old.heading, old.body, old.paths);
		END;

		CREATE TRIGGER IF NOT EXISTS notes_au AFTER UPDATE OF slug, heading, body, paths ON notes BEGIN
			INSERT INTO notes_fts_porter(notes_fts_porter, rowid, slug, heading, body, paths)
			VALUES ('delete', old.id, old.slug, old.heading, old.body, old.paths);
			INSERT INTO notes_fts_porter(rowid, slug, heading, body, paths)
			VALUES (new.id, new.slug, new.heading, new.body, new.paths);
			INSERT INTO notes_fts_trigram(notes_fts_trigram, rowid, slug, heading, body, paths)
			VALUES ('delete', old.id, old.slug, old.heading, old.body, old.paths);
			INSERT INTO notes_fts_trigram(rowid, slug, heading, body, paths)
			VALUES (new.id, new.slug, new.heading, new.body, new.paths);
		END;
	`);
}

function openIndexDb(dir: string): DatabaseSync {
	assertSafeIndexDir(dir);
	fs.mkdirSync(dir, { recursive: true });
	const dbPath = path.join(dir, FTS_INDEX_FILE);
	const db = openSqlite(dbPath);
	initSchema(db);
	ensureDbPermissions(dbPath);
	return db;
}

/** Slugifies a Markdown heading into a stable section anchor (`"Database Schema"` -> `"database-schema"`). */
export function slugifySection(heading: string): string {
	return heading
		.toLowerCase()
		.replaceAll(/[^\p{L}\p{N}]+/gu, "-")
		.replaceAll(/^-+|-+$/g, "")
		.slice(0, 64);
}

function stripFrontmatter(content: string): { readonly body: string; readonly modifiedAt?: string } {
	const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(content);
	if (!match) return { body: content };
	const modified = /^\s*modified\s*:\s*(\S+)/m.exec(match[1])?.[1];
	return { body: content.slice(match[0].length), modifiedAt: modified };
}

function extractMentionedPaths(text: string): string {
	const paths = new Set<string>();
	for (const match of text.matchAll(PATH_TOKEN_RE)) {
		const candidate = match[1];
		if (candidate.startsWith("http://") || candidate.startsWith("https://")) continue;
		paths.add(candidate);
		if (paths.size >= 32) break;
	}
	return [...paths].join(" ");
}

/** Splits a Markdown memory note into indexable sections (`""` for top-level intro, plus each heading). */
export function parseNoteSections(slug: string, content: string): ParsedNoteSection[] {
	const { body } = stripFrontmatter(content);
	const lines = body.split(/\r?\n/);
	const sections: ParsedNoteSection[] = [];
	const seenSlugs = new Map<string, number>();

	let currentSection = "";
	let currentHeading = slug;
	let currentLines: string[] = [];

	const flush = (): void => {
		const text = currentLines.join("\n").trim();
		if (text.length === 0 && currentSection === "") return;
		const fullBody = text || currentHeading;
		sections.push({
			section: currentSection,
			heading: currentHeading,
			body: fullBody,
			paths: extractMentionedPaths(`${currentHeading}\n${fullBody}`),
		});
	};

	for (const line of lines) {
		const match = HEADING_RE.exec(line);
		if (match && match[1].length >= 2) {
			flush();
			const baseSlug = slugifySection(match[2]) || "section";
			const count = (seenSlugs.get(baseSlug) ?? 0) + 1;
			seenSlugs.set(baseSlug, count);
			currentSection = count === 1 ? baseSlug : `${baseSlug}-${count}`;
			currentHeading = match[2].trim();
			currentLines = [];
		} else {
			currentLines.push(line);
		}
	}
	flush();

	if (sections.length === 0) {
		const trimmed = body.trim();
		sections.push({
			section: "",
			heading: slug,
			body: trimmed || slug,
			paths: extractMentionedPaths(trimmed),
		});
	}
	return sections;
}

/** Extracts a specific Markdown section from `content` by anchor slug or case-insensitive heading text. */
export function readNoteSection(content: string, sectionQuery: string): string | undefined {
	const target = sectionQuery.trim();
	if (!target) return content;
	const targetSlug = slugifySection(target);
	const targetLower = target.toLowerCase();
	const { body } = stripFrontmatter(content);
	const lines = body.split(/\r?\n/);

	let startIdx = -1;
	let startLevel = 0;
	let endIdx = lines.length;

	for (let i = 0; i < lines.length; i++) {
		const match = HEADING_RE.exec(lines[i]);
		if (!match) continue;
		const level = match[1].length;
		const title = match[2].trim();
		if (startIdx >= 0) {
			if (level <= startLevel) {
				endIdx = i;
				break;
			}
			continue;
		}
		if (title.toLowerCase() === targetLower || slugifySection(title) === targetSlug) {
			startIdx = i;
			startLevel = level;
		}
	}

	if (startIdx < 0) return undefined;
	return lines.slice(startIdx, endIdx).join("\n").trim();
}

function listMarkdownNoteFiles(dir: string): string[] {
	if (!fs.existsSync(dir)) return [];
	return fs
		.readdirSync(dir)
		.filter((name) => name.toLowerCase().endsWith(".md") && !RESERVED_MD_FILES.has(name.toUpperCase()))
		.sort();
}

function writeNoteSections(db: DatabaseSync, slug: string, content: string, modifiedAt: string): void {
	const existingHits = new Map<string, { hitCount: number; lastHitAt: string | null }>();
	const rows = db.prepare("SELECT section, hit_count, last_hit_at FROM notes WHERE slug = ?").all(slug) as Array<{
		section: string;
		hit_count: number;
		last_hit_at: string | null;
	}>;
	for (const row of rows) {
		existingHits.set(row.section, { hitCount: row.hit_count, lastHitAt: row.last_hit_at });
	}

	db.prepare("DELETE FROM notes WHERE slug = ?").run(slug);
	const insert = db.prepare(
		"INSERT INTO notes (slug, section, heading, body, paths, hit_count, last_hit_at, modified_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
	);
	for (const sec of parseNoteSections(slug, content)) {
		const prev = existingHits.get(sec.section);
		insert.run(
			slug,
			sec.section,
			sec.heading,
			sec.body,
			sec.paths,
			prev?.hitCount ?? 0,
			prev?.lastHitAt ?? null,
			modifiedAt,
		);
	}
}

/** Rebuilds `.index.sqlite` from all Markdown note files in `dir` (preserving existing hit counts). */
export function rebuildIndexFromMarkdown(dir: string): number {
	assertSafeIndexDir(dir);
	const files = listMarkdownNoteFiles(dir);
	const db = openIndexDb(dir);
	try {
		const preserved = new Map<string, { hitCount: number; lastHitAt: string | null }>();
		const prevRows = db.prepare("SELECT slug, section, hit_count, last_hit_at FROM notes").all() as Array<{
			slug: string;
			section: string;
			hit_count: number;
			last_hit_at: string | null;
		}>;
		for (const row of prevRows) {
			preserved.set(`${row.slug}#${row.section}`, { hitCount: row.hit_count, lastHitAt: row.last_hit_at });
		}

		db.exec("BEGIN");
		try {
			db.exec("DELETE FROM notes");
			const insert = db.prepare(
				"INSERT INTO notes (slug, section, heading, body, paths, hit_count, last_hit_at, modified_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
			);
			for (const file of files) {
				const fullPath = path.join(dir, file);
				let raw: string;
				let stat: fs.Stats;
				try {
					stat = fs.statSync(fullPath);
					if (!stat.isFile()) continue;
					raw = fs.readFileSync(fullPath, "utf-8");
				} catch {
					continue;
				}
				const slug = file.slice(0, -3);
				const { modifiedAt } = stripFrontmatter(raw);
				const stamp = modifiedAt ?? stat.mtime.toISOString();
				for (const sec of parseNoteSections(slug, raw)) {
					const prev = preserved.get(`${slug}#${sec.section}`);
					insert.run(
						slug,
						sec.section,
						sec.heading,
						sec.body,
						sec.paths,
						prev?.hitCount ?? 0,
						prev?.lastHitAt ?? null,
						stamp,
					);
				}
			}
			db.exec("COMMIT");
		} catch (error) {
			db.exec("ROLLBACK");
			throw error;
		}
		ensureDbPermissions(path.join(dir, FTS_INDEX_FILE));
		return files.length;
	} finally {
		db.close();
	}
}

/** Updates one saved note inside `.index.sqlite`. */
export function upsertNoteInIndex(
	dir: string,
	slug: string,
	content: string,
	modifiedAt: string = new Date().toISOString(),
): void {
	if (isUnsafeIndexDir(dir)) return;
	const db = openIndexDb(dir);
	try {
		db.exec("BEGIN");
		try {
			writeNoteSections(db, slug, content, modifiedAt);
			db.exec("COMMIT");
		} catch (error) {
			db.exec("ROLLBACK");
			throw error;
		}
		ensureDbPermissions(path.join(dir, FTS_INDEX_FILE));
	} finally {
		db.close();
	}
}

/** Removes one deleted note from `.index.sqlite`. */
export function removeNoteFromIndex(dir: string, slug: string): void {
	if (isUnsafeIndexDir(dir)) return;
	const dbPath = path.join(dir, FTS_INDEX_FILE);
	if (!fs.existsSync(dbPath)) return;
	const db = openIndexDb(dir);
	try {
		db.prepare("DELETE FROM notes WHERE slug = ?").run(slug);
		ensureDbPermissions(dbPath);
	} finally {
		db.close();
	}
}

function queryTerms(query: string): string[] {
	const tokens = query.match(/[\p{L}\p{N}_]+/gu) ?? [];
	return [...new Set(tokens.filter((t) => t.length >= 2))].slice(0, 12);
}

function quoteFtsToken(token: string): string {
	return `"${token.replaceAll('"', '""')}"`;
}

interface RawSearchRow {
	id: number;
	slug: string;
	section: string;
	heading: string;
	body: string;
	paths: string;
	hit_count: number;
	last_hit_at: string | null;
	rank: number;
}

function buildSnippet(body: string, query: string): string {
	const singleLine = body.replace(/\s+/g, " ").trim();
	if (singleLine.length <= 220) return singleLine;
	const terms = queryTerms(query);
	const lower = singleLine.toLowerCase();
	let pos = -1;
	for (const term of terms) {
		const idx = lower.indexOf(term.toLowerCase());
		if (idx >= 0 && (pos < 0 || idx < pos)) pos = idx;
	}
	if (pos < 0) return `${singleLine.slice(0, 217)}...`;
	const start = Math.max(0, pos - 60);
	const end = Math.min(singleLine.length, start + 220);
	const prefix = start > 0 ? "..." : "";
	const suffix = end < singleLine.length ? "..." : "";
	return `${prefix}${singleLine.slice(start, end)}${suffix}`;
}

function pathBoostScore(row: RawSearchRow, boostPaths: readonly string[]): number {
	if (boostPaths.length === 0) return 0;
	const haystack = `${row.paths}\n${row.body}\n${row.heading}`.toLowerCase();
	let boost = 0;
	for (const p of boostPaths) {
		const norm = p.replaceAll("\\", "/").trim().toLowerCase();
		if (!norm) continue;
		if (haystack.includes(norm)) {
			boost += 5;
			continue;
		}
		const base = path.posix.basename(norm);
		if (base.length >= 3 && haystack.includes(base)) boost += 2;
	}
	return boost;
}

function runFtsQuery(
	db: DatabaseSync,
	table: "notes_fts_porter" | "notes_fts_trigram",
	expr: string,
	limit: number,
): RawSearchRow[] {
	try {
		return db
			.prepare(
				`SELECT n.id, n.slug, n.section, n.heading, n.body, n.paths, n.hit_count, n.last_hit_at, bm25(${table}) AS rank
				 FROM ${table}
				 JOIN notes n ON n.id = ${table}.rowid
				 WHERE ${table} MATCH ?
				 ORDER BY rank
				 LIMIT ?`,
			)
			.all(expr, limit) as unknown as RawSearchRow[];
	} catch {
		return [];
	}
}

/**
 * Searches indexed memory notes using dual FTS5 (`porter` + `trigram`), applies optional `paths` boost,
 * and increments `hit_count` + `last_hit_at` for every returned hit.
 */
export function searchMemoryIndex(dir: string, query: string, options: MemorySearchOptions = {}): MemorySearchHit[] {
	assertSafeIndexDir(dir);
	const trimmed = query.trim();
	if (!trimmed) return [];

	const dbPath = path.join(dir, FTS_INDEX_FILE);
	const mdFiles = listMarkdownNoteFiles(dir);
	if (!fs.existsSync(dbPath) && mdFiles.length > 0) {
		rebuildIndexFromMarkdown(dir);
	}
	if (!fs.existsSync(dbPath)) return [];

	const limit = Math.max(1, Math.min(options.limit ?? DEFAULT_SEARCH_LIMIT, 25));
	const nowIso = options.now ?? new Date().toISOString();
	const boostPaths = options.paths ?? [];

	const db = openIndexDb(dir);
	try {
		const countRow = db.prepare("SELECT COUNT(*) AS cnt FROM notes").get() as { cnt: number };
		if (countRow.cnt === 0 && mdFiles.length > 0) {
			db.close();
			rebuildIndexFromMarkdown(dir);
			return searchMemoryIndex(dir, query, options);
		}

		const scored = new Map<number, { row: RawSearchRow; score: number }>();
		const mergeRows = (rows: RawSearchRow[], weight: number): void => {
			for (const row of rows) {
				// SQLite bm25() returns more negative numbers for better matches.
				const relevance = Math.max(0.1, -row.rank) * weight;
				const boost = pathBoostScore(row, boostPaths);
				const prev = scored.get(row.id);
				const total = (prev?.score ?? 0) + relevance + (prev ? 0 : boost);
				scored.set(row.id, { row, score: total });
			}
		};

		const terms = queryTerms(trimmed);
		if (terms.length > 0) {
			const andExpr = terms.map(quoteFtsToken).join(" ");
			const porterAnd = runFtsQuery(db, "notes_fts_porter", andExpr, limit * 3);
			if (porterAnd.length > 0) {
				mergeRows(porterAnd, 1.5);
			} else if (terms.length > 1) {
				const orExpr = terms.map(quoteFtsToken).join(" OR ");
				mergeRows(runFtsQuery(db, "notes_fts_porter", orExpr, limit * 3), 1.0);
			}
		}

		if (trimmed.length >= 3) {
			const trigramPhrase = runFtsQuery(db, "notes_fts_trigram", quoteFtsToken(trimmed), limit * 3);
			if (trigramPhrase.length > 0) {
				mergeRows(trigramPhrase, 1.3);
			} else {
				const longTerms = terms.filter((t) => t.length >= 3);
				if (longTerms.length > 0) {
					const trigramOr = longTerms.map(quoteFtsToken).join(" OR ");
					mergeRows(runFtsQuery(db, "notes_fts_trigram", trigramOr, limit * 3), 0.9);
				}
			}
		}

		const ranked = [...scored.values()]
			.sort((a, b) => b.score - a.score || b.row.hit_count - a.row.hit_count)
			.slice(0, limit);

		if (ranked.length === 0) return [];

		const bump = db.prepare("UPDATE notes SET hit_count = hit_count + 1, last_hit_at = ? WHERE id = ?");
		const hits: MemorySearchHit[] = [];
		db.exec("BEGIN");
		try {
			for (const entry of ranked) {
				bump.run(nowIso, entry.row.id);
				const ref = entry.row.section ? `${entry.row.slug}#${entry.row.section}` : entry.row.slug;
				hits.push({
					ref,
					slug: entry.row.slug,
					section: entry.row.section,
					heading: entry.row.heading,
					snippet: buildSnippet(entry.row.body, trimmed),
					hitCount: entry.row.hit_count + 1,
					lastHitAt: nowIso,
					score: Number(entry.score.toFixed(3)),
				});
			}
			db.exec("COMMIT");
		} catch (error) {
			db.exec("ROLLBACK");
			throw error;
		}
		ensureDbPermissions(dbPath);
		return hits;
	} finally {
		db.close();
	}
}

/**
 * Evaluates post-compaction memory recovery state (`confirmed` | `failed` | `unknown` | `unavailable`)
 * from the project's memory store and compaction summary.
 */
export function evaluateCompactionRecovery(dir: string, summary?: string): MemoryRecoveryOutcome {
	if (isUnsafeIndexDir(dir) || !fs.existsSync(dir)) return { kind: "unavailable" };
	const mdFiles = listMarkdownNoteFiles(dir);
	if (mdFiles.length === 0) return { kind: "unavailable" };

	if (!summary || summary.trim().length === 0) return { kind: "unknown" };

	try {
		const indexedNotes = rebuildIndexFromMarkdown(dir);
		const terms = queryTerms(summary);
		if (terms.length === 0) return { kind: "unknown" };
		const hits = searchMemoryIndex(dir, terms.slice(0, 8).join(" "), { limit: 5 });
		return {
			kind: "confirmed",
			indexedNotes,
			topMatches: hits.map((hit) => hit.ref),
		};
	} catch (error) {
		return {
			kind: "failed",
			reason: error instanceof Error ? error.message : String(error),
		};
	}
}
