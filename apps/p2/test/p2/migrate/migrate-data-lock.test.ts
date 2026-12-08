// S05R0-001: offline migration and server startup must converge on the canonical realpath lock
// so a server started via a symlink blocks migration via the real path and vice versa.

import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { migrateData } from "../../../scripts/migrate/migrate-data.ts";
import { startServer } from "../../../src/hosts/server.ts";
import { takeProcessLock } from "../../../src/runtime/server/process-lock.ts";

function createSymlinkedDataDir(t: { after: (fn: () => void) => void }): { realDir: string; linkDir: string } {
	const root = realpathSync(mkdtempSync(join(tmpdir(), "p2-migrate-lock-")));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const realDir = join(root, "real-data");
	const linkDir = join(root, "link-data");
	mkdirSync(realDir, { recursive: true });
	symlinkSync(realDir, linkDir);
	return { realDir, linkDir };
}

test("migrateData rejects when a server holds the symlinked dataDir and migration uses the real path", async (t) => {
	const { realDir, linkDir } = createSymlinkedDataDir(t);
	const server = await startServer({ dataDir: linkDir, port: 0, fake: true, web: false });
	try {
		await assert.rejects(migrateData({ dataDir: realDir, dryRun: true }), /A p2 server runs/);
	} finally {
		await server.close();
	}
});

test("migrateData rejects when a server holds the real dataDir and migration uses a symlink", async (t) => {
	const { realDir, linkDir } = createSymlinkedDataDir(t);
	const server = await startServer({ dataDir: realDir, port: 0, fake: true, web: false });
	try {
		await assert.rejects(migrateData({ dataDir: linkDir, dryRun: true }), /A p2 server runs/);
	} finally {
		await server.close();
	}
});

test("migrateData rejects via symlink when the canonical process lock is held directly, then succeeds after release", async (t) => {
	const { realDir, linkDir } = createSymlinkedDataDir(t);
	const unlock = await takeProcessLock(`p2:server:${realDir}`, 1000);
	try {
		await assert.rejects(migrateData({ dataDir: linkDir, dryRun: true }), /A p2 server runs/);
	} finally {
		await unlock();
	}

	const summary = await migrateData({ dataDir: linkDir, dryRun: true });
	assert.equal(summary.dryRun, true);
});
