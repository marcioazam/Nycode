// A worker process's reload, bounded: a worker that never answers its reload (wedged: a blocked loop, a deadlock)
// fails the reload after the reload timeout and is killed, so its session can start again; a worker that answers in
// time stays alive past the timeout (the timer is cleaned on the success path); one that exits mid-reload fails the
// reload as exited (the path there was before the timeout). The fixture workers are plain scripts written to the
// test's temporary directory, speaking the control messages of `src/api/v1/control.ts` and no link frames.

import assert from "node:assert/strict";
import { mkdir, mkdtemp, realpath, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { type ChordStore, openStore, sqliteBackend } from "@nycode/chord";
import { BACKGROUND_CONTEXT as context } from "@nycode/chord/context";
import { openNodeSqliteDatabase } from "@nycode/chord/sqlite/node";
import { processLock } from "@nycode/chord/workers/child";
import { WORKER } from "../../src/install.ts";
import { workerLock } from "../../src/records.ts";
import { alive, eventually } from "../../test/support.ts";
import { WorkerProcess } from "./worker-process.ts";

/** The reload timeout the tests inject: long beside a forked process's answer, short beside the test. */
const RELOAD_MS = 200;

/** A fake worker: answers its start; by `P3_TEST_MODE` it never answers a reload, exits on one, or answers each. */
const FIXTURE = `process.on("message", (message) => {
	const control = message?.p3;
	if (control?.kind === "start") process.send({ p3: { kind: "ready", failed: [] } });
	else if (control?.kind === "shutdown") {
		if (process.env.P3_TEST_MODE !== "wedged") process.exit(0);
	} else if (control?.kind === "reload") {
		if (process.env.P3_TEST_MODE === "exiting") process.exit(0);
		else if (process.env.P3_TEST_MODE !== "wedged") process.send({ p3: { kind: "reloaded", failed: [] } });
	}
});
`;

describe("a worker process's reload", () => {
	it("fails a reload its worker never answers, and kills the worker", async () => {
		const { worker, store, dir } = await fakeWorker("wedged");
		try {
			await eventually(
				async () => worker.status,
				(status) => status === "running",
			);
			const pid = worker.pid;
			const result = await Promise.race([
				worker.reload("s", []),
				sleep(RELOAD_MS * 5).then(() => {
					throw new Error("the reload never resolved");
				}),
			]);
			assert.equal(result.kind, "failed");
			if (result.kind === "failed") assert.match(String(result.error), /no answer/);
			assert.equal((await worker.gone).kind, "crash");
			assert.throws(() => process.kill(pid, 0), "the worker process is gone");
		} finally {
			await worker.stop();
			await store.close(context);
			await rm(dir, { recursive: true, force: true });
		}
	});

	it("keeps a worker that answers its reloads alive past the timeout", async () => {
		const { worker, store, dir } = await fakeWorker("healthy");
		try {
			await eventually(
				async () => worker.status,
				(status) => status === "running",
			);
			const pid = worker.pid;
			assert.equal((await worker.reload("s", [])).kind, "reloaded");
			await sleep(RELOAD_MS * 3);
			assert.equal(worker.status, "running");
			assert.doesNotThrow(() => process.kill(pid, 0), "the worker process is alive");
			// A stale timer would have cleared this reload's answer or killed the worker.
			assert.equal((await worker.reload("s", [])).kind, "reloaded");
		} finally {
			await worker.stop();
			await store.close(context);
			await rm(dir, { recursive: true, force: true });
		}
	});

	it("fails the reload of a worker that exits without answering", async () => {
		const { worker, store, dir } = await fakeWorker("exiting");
		try {
			await eventually(
				async () => worker.status,
				(status) => status === "running",
			);
			const result = await worker.reload("s", []);
			assert.equal(result.kind, "failed");
			if (result.kind === "failed") assert.match(String(result.error), /exited/);
			assert.equal((await worker.gone).kind, "crash");
		} finally {
			await worker.stop();
			await store.close(context);
			await rm(dir, { recursive: true, force: true });
		}
	});
});

/** Forks the fixture worker in `mode`, with the tests' short reload timeout. */
async function fakeWorker(
	mode: "healthy" | "wedged" | "exiting",
): Promise<{ worker: WorkerProcess; store: ChordStore; dir: string }> {
	const dir = await mkdtemp(join(tmpdir(), "p3-worker-process-"));
	const entry = join(dir, "worker.mjs");
	await writeFile(entry, FIXTURE);
	// `openStore` makes the one kind of store there is.
	const store = (await openStore(sqliteBackend(await openNodeSqliteDatabase(":memory:")), context)) as ChordStore;
	const worker = new WorkerProcess({
		session: "s",
		entry,
		execArgv: [],
		env: { P3_TEST_MODE: mode },
		dir,
		idleMs: 60_000,
		scripts: [],
		store,
		reloadMs: RELOAD_MS,
	});
	return { worker, store, dir };
}

describe("a worker process's lock", () => {
	it("blocks a second worker for the same session directory (including via symlink) until the first exits", async () => {
		const root = await mkdtemp(join(tmpdir(), "p3-worker-lock-"));
		const realRoot = join(root, "real");
		const sessionDir = join(realRoot, "workers", "s");
		const linkedRoot = join(root, "alias");
		await symlink(realRoot, linkedRoot);
		const aliasedSessionDir = join(linkedRoot, "workers", "s");
		const store = (await openStore(sqliteBackend(await openNodeSqliteDatabase(":memory:")), context)) as ChordStore;
		const startWorker = (dir: string): WorkerProcess =>
			new WorkerProcess({
				session: "s",
				entry: WORKER.entry,
				execArgv: WORKER.execArgv,
				env: {},
				dir,
				idleMs: 60_000,
				scripts: [],
				store,
			});
		const first = startWorker(sessionDir);
		let second: WorkerProcess | undefined;
		try {
			const t0 = Date.now();
			await eventually(
				async () => first.status,
				(status) => status === "running",
			);
			const startupMs = Math.max(300, (Date.now() - t0) * 3);
			second = startWorker(aliasedSessionDir);
			await sleep(startupMs);
			assert.equal(second.status, "starting", "second worker must wait for the first worker's lock");
			assert.ok(alive(first.pid), "first worker is still alive");
			assert.ok(alive(second.pid), "second worker is waiting, not crashed");

			const firstPid = first.pid;
			assert.equal((await first.stop()).kind, "clean");
			assert.ok(!alive(firstPid), "first worker exited");

			await eventually(
				async () => second!.status,
				(status) => status === "running",
			);
			assert.ok((await stat(join(await realpath(sessionDir), "store.sqlite"))).isFile());
		} finally {
			await second?.stop();
			await first.stop();
			await store.close(context);
			await rm(root, { recursive: true, force: true });
		}
	});

	it("does not open store.sqlite while an existing holder owns the session lock", async () => {
		const root = await mkdtemp(join(tmpdir(), "p3-worker-lock-store-"));
		const sessionDir = join(root, "workers", "s");
		await mkdir(sessionDir, { recursive: true, mode: 0o700 });
		const canonicalDir = await realpath(sessionDir);
		const store = (await openStore(sqliteBackend(await openNodeSqliteDatabase(":memory:")), context)) as ChordStore;
		const held = await processLock(workerLock(canonicalDir), context);
		let released = false;
		const worker = new WorkerProcess({
			session: "s",
			entry: WORKER.entry,
			execArgv: WORKER.execArgv,
			env: {},
			dir: sessionDir,
			idleMs: 60_000,
			scripts: [],
			store,
		});
		try {
			await sleep(400);
			assert.equal(worker.status, "starting");
			await assert.rejects(stat(join(canonicalDir, "store.sqlite")), { code: "ENOENT" });

			await held.release();
			released = true;

			await eventually(
				async () => worker.status,
				(status) => status === "running",
			);
			assert.ok((await stat(join(canonicalDir, "store.sqlite"))).isFile());
		} finally {
			if (!released) await held.release();
			await worker.stop();
			await store.close(context);
			await rm(root, { recursive: true, force: true });
		}
	});

	it("exits cleanly when stopped while waiting for the session lock", async () => {
		const root = await mkdtemp(join(tmpdir(), "p3-worker-lock-stop-"));
		const sessionDir = join(root, "workers", "s");
		await mkdir(sessionDir, { recursive: true, mode: 0o700 });
		const canonicalDir = await realpath(sessionDir);
		const store = (await openStore(sqliteBackend(await openNodeSqliteDatabase(":memory:")), context)) as ChordStore;
		const held = await processLock(workerLock(canonicalDir), context);
		const worker = new WorkerProcess({
			session: "s",
			entry: WORKER.entry,
			execArgv: WORKER.execArgv,
			env: {},
			dir: sessionDir,
			idleMs: 60_000,
			scripts: [],
			store,
		});
		try {
			await sleep(300);
			assert.equal(worker.status, "starting");
			const exit = await Promise.race([
				worker.stop(),
				sleep(2000).then(() => {
					throw new Error("worker waiting on lock did not stop promptly");
				}),
			]);
			assert.equal(exit.kind, "clean");
		} finally {
			await held.release();
			await worker.stop();
			await store.close(context);
			await rm(root, { recursive: true, force: true });
		}
	});
});
