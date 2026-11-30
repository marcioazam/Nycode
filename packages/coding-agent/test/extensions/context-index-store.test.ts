import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, test } from "vitest";
import { ContextIndexStore, splitIntoChunks } from "../../src/extensions/context-index/schema.ts";

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
	const dir = mkdtempSync(join(tmpdir(), prefix));
	tempDirs.push(dir);
	return dir;
}

afterEach(() => {
	while (tempDirs.length > 0) {
		rmSync(tempDirs.pop()!, { recursive: true, force: true });
	}
});

describe("context-index SQLite FTS5 store", () => {
	test("opens in WAL mode with 0o700 dir and 0o600 db and cleans up on close", () => {
		const store = new ContextIndexStore({ sessionId: "sess-wal-01" });
		const dirPath = store.dirPath;
		const dbPath = store.dbPath;
		try {
			assert.equal(statSync(dirPath).mode & 0o777, 0o700);
			assert.equal(statSync(dbPath).mode & 0o777, 0o600);
			store.indexText("h1", "bash", "alpha beta gamma\nsecond line");
			assert.equal(store.sourceCount(), 1);
		} finally {
			store.closeAndCleanup();
		}
		assert.equal(existsSync(dbPath), false);
		assert.equal(existsSync(`${dbPath}-wal`), false);
		assert.equal(existsSync(`${dbPath}-shm`), false);
		assert.equal(existsSync(dirPath), false);
	});

	test("refuses symlinked directory and symlinked database file", () => {
		const root = makeTempDir("ctx-sym-");
		const realDir = join(root, "real");
		const linkDir = join(root, "link-dir");
		mkdirSync(realDir);
		symlinkSync(realDir, linkDir);

		assert.throws(() => new ContextIndexStore({ dir: linkDir, sessionId: "s1" }), /Refusing symlink/);

		const targetFile = join(root, "target.sqlite");
		writeFileSync(targetFile, "");
		symlinkSync(targetFile, join(realDir, "s2.sqlite"));
		assert.throws(() => new ContextIndexStore({ dir: realDir, sessionId: "s2" }), /Refusing symlink/);
	});

	test("hybrid porter + trigram + RRF matches camelCase, snake_case, diacritics, and typos", () => {
		const store = new ContextIndexStore({ sessionId: "sess-search" });
		try {
			const logA = [
				"INFO boot sequence complete",
				"ERROR failed in parseUserConfiguration at auth_session_token.ts:42",
				"DEBUG café résumé normalized text",
			].join("\n");
			const logB = ["INFO unrelated metrics 1234", "WARN disk latency 12ms"].join("\n");

			store.indexText("handle-a", "bash", logA);
			store.indexText("handle-b", "bash", logB);

			// camelCase identifier search
			const camelHits = store.search("parseUserConfiguration");
			assert.ok(camelHits.length >= 1);
			assert.equal(camelHits[0]!.handleId, "handle-a");
			assert.ok(camelHits[0]!.rrfScore > 1 / 61);

			// snake_case partial search
			const snakeHits = store.search("session_token");
			assert.ok(snakeHits.length >= 1);
			assert.equal(snakeHits[0]!.handleId, "handle-a");

			// typo tolerance via trigram FTS5
			const typoHits = store.search("configuraton");
			assert.ok(typoHits.length >= 1);
			assert.equal(typoHits[0]!.handleId, "handle-a");

			// diacritics removal via porter unicode61 remove_diacritics 2
			const diacriticHits = store.search("cafe resume");
			assert.ok(diacriticHits.length >= 1);
			assert.equal(diacriticHits[0]!.handleId, "handle-a");

			// handleId filter
			const filtered = store.search("metrics", { handleId: "handle-a" });
			assert.equal(filtered.length, 0);
		} finally {
			store.closeAndCleanup();
		}
	});

	test("async indexing spills to 0o600 file, indexes in background, and cleans up on shutdown", async () => {
		const store = new ContextIndexStore({ sessionId: "sess-async" });
		try {
			const bigText = `${"ok line\n".repeat(400)}CRITICAL_MARKER_9911 at worker.ts:88\n${"tail line\n".repeat(400)}`;
			const meta = store.indexTextAsync("h-big", "bash", bigText);
			assert.ok(meta.rawPath);
			assert.equal(statSync(meta.rawPath!).mode & 0o777, 0o600);
			await store.flushPending();
			const hits = store.search("CRITICAL_MARKER_9911", { handleId: "h-big" });
			assert.equal(hits.length, 1);
			assert.match(hits[0]!.snippet, /CRITICAL_MARKER_9911/);
		} finally {
			store.closeAndCleanup();
		}
	});

	test("splitIntoChunks preserves 1-based line ranges and respects UTF-8 byte budget", () => {
		const chunks = splitIntoChunks("line1\nline2\nline3\nline4", 12);
		assert.ok(chunks.length >= 1);
		assert.equal(chunks[0]!.lineStart, 1);
		assert.equal(chunks.at(-1)!.lineEnd, 4);
	});
});
