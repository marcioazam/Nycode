// Search over the memory store's notes (experimental.memorySearch): each note is split into its sections and kept in a
// SQLite FTS5 trigram index beside the notes (`.index.sqlite`, 0600), rebuilt from the Markdown when a note changes and
// safe to delete. Every hit counts (hit_count, last_hit_at), so a store that outgrew MEMORY.md shows what is used.
// Search answers `note#section` with a snippet; reading `note#section` returns just that section.
import { chmodSync, closeSync, existsSync, openSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";

/** One search hit. */
export interface MemoryHit {
	readonly note: string;
	readonly section: string;
	readonly snippet: string;
	readonly hits: number;
}

const SKIP = new Set(["MEMORY.md", "STANDING.md"]);

/** The sections of a note: the text before the first heading, then each heading with its body. */
export function splitSections(body: string): Array<{ section: string; text: string }> {
	const out: Array<{ section: string; text: string }> = [];
	let section = "";
	let lines: string[] = [];
	const flush = () => {
		const text = lines.join("\n").trim();
		if (text) out.push({ section, text });
	};
	for (const line of body.split("\n")) {
		const heading = /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
		if (heading) {
			flush();
			section = heading[1] as string;
			lines = [line];
		} else lines.push(line);
	}
	flush();
	return out;
}

/** The section of `body` whose heading is `heading` (case-insensitive), or undefined. */
export function sectionOf(body: string, heading: string): string | undefined {
	const wanted = heading.trim().toLowerCase();
	return splitSections(body).find((s) => s.section.toLowerCase() === wanted)?.text;
}

export class MemoryIndex {
	private db: DatabaseSync | undefined;
	private readonly dir: string;

	constructor(dir: string) {
		this.dir = path.resolve(dir);
	}

	private open(): DatabaseSync {
		if (this.db) return this.db;
		// the index sits beside the notes: never at the filesystem root or the home directory itself
		if (this.dir === path.parse(this.dir).root || this.dir === path.resolve(homedir()))
			throw new Error(`refusing a memory index at ${this.dir}`);
		const sqlite = process.getBuiltinModule("node:sqlite");
		if (!sqlite) throw new Error("memory search needs the node:sqlite module (Node 22.13 or later)");
		const file = path.join(this.dir, ".index.sqlite");
		if (!existsSync(file)) closeSync(openSync(file, "a", 0o600));
		chmodSync(file, 0o600);
		const db = new sqlite.DatabaseSync(file);
		db.exec(`PRAGMA journal_mode = WAL;
			CREATE VIRTUAL TABLE IF NOT EXISTS notes_fts USING fts5(note UNINDEXED, section UNINDEXED, body, tokenize = 'trigram');
			CREATE TABLE IF NOT EXISTS notes (note TEXT PRIMARY KEY, modified REAL);
			CREATE TABLE IF NOT EXISTS hits (key TEXT PRIMARY KEY, hit_count INTEGER, last_hit_at TEXT);`);
		this.db = db;
		return db;
	}

	/** Re-indexes the notes added, changed or removed since the last sync. */
	sync(): void {
		const db = this.open();
		const files = readdirSync(this.dir).filter((f) => f.endsWith(".md") && !SKIP.has(f));
		const known = new Map(
			(db.prepare("SELECT note, modified FROM notes").all() as Array<{ note: string; modified: number }>).map(
				(r) => [r.note, r.modified],
			),
		);
		const drop = db.prepare("DELETE FROM notes_fts WHERE note = ?");
		for (const file of files) {
			const note = file.slice(0, -3);
			const modified = statSync(path.join(this.dir, file)).mtimeMs;
			known.delete(note);
			const row = db.prepare("SELECT modified FROM notes WHERE note = ?").get(note) as
				| { modified: number }
				| undefined;
			if (row?.modified === modified) continue;
			drop.run(note);
			for (const { section, text } of splitSections(readFileSync(path.join(this.dir, file), "utf8")))
				db.prepare("INSERT INTO notes_fts (note, section, body) VALUES (?, ?, ?)").run(note, section, text);
			db.prepare("INSERT OR REPLACE INTO notes (note, modified) VALUES (?, ?)").run(note, modified);
		}
		for (const note of known.keys()) {
			drop.run(note);
			db.prepare("DELETE FROM notes WHERE note = ?").run(note);
		}
	}

	/** The best matching sections, counted as hits. */
	search(query: string, limit = 8, now: Date = new Date()): MemoryHit[] {
		this.sync();
		const db = this.open();
		const words = query
			.split(/[^\p{L}\p{N}_-]+/u)
			.filter((w) => w.length >= 3)
			.slice(0, 16);
		if (words.length === 0) return [];
		const match = words.map((w) => `"${w.replaceAll('"', '""')}"`).join(" OR ");
		const rows = db
			.prepare(
				"SELECT note, section, snippet(notes_fts, 2, '[', ']', '…', 12) AS snippet FROM notes_fts WHERE notes_fts MATCH ? ORDER BY rank LIMIT ?",
			)
			.all(match, limit) as Array<{ note: string; section: string; snippet: string }>;
		const bump = db.prepare(
			"INSERT INTO hits (key, hit_count, last_hit_at) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET hit_count = hit_count + 1, last_hit_at = excluded.last_hit_at",
		);
		const count = db.prepare("SELECT hit_count FROM hits WHERE key = ?");
		return rows.map((r) => {
			const key = `${r.note}#${r.section}`;
			bump.run(key, now.toISOString());
			return {
				note: r.note,
				section: r.section,
				snippet: r.snippet.replace(/\s+/g, " "),
				hits: (count.get(key) as { hit_count: number }).hit_count,
			};
		});
	}

	close(): void {
		this.db?.close();
		this.db = undefined;
	}
}

/** `<private>…</private>` blocks removed before a memory is written: they are for the moment, not for every session. */
export function redactPrivate(text: string): string {
	return text.replace(/<private>[\s\S]*?<\/private>/gi, "[private]");
}
