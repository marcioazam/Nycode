// The local runner against real processes (`runner-rig.ts`'s rig): a link lost by either side, the runner's close,
// and the real worker (the session's lock, the worker's close) with the fixture plugins in `workers/`. Most cases of
// the runner's behavior are in `runner.test.ts`.

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";

import { readdir, rm } from "node:fs/promises";
import { createServer, type Socket } from "node:net";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, Session } from "@earendil-works/p4/v1";
import type { PluginScript } from "@earendil-works/p4/v1/server";
import { workerScripts } from "@earendil-works/p4/v1/testing";
import { WORKER } from "../../../src/data/install.ts";
import { FORCED_EXIT_MS } from "../../../src/worker.ts";

import { LocalRunner, START_MS } from "../local-runner.ts";
import { GRACE_MS } from "../worker-process.ts";
import {
	IDLE_MS,
	lockName,
	only,
	pidOf,
	type Rig,
	ready,
	rig,
	rollout,
	type StandIn,
	scriptsOf,
	stateOf,
	WORKERS,
} from "./runner-rig.ts";

describe("the local runner and a lost link", () => {
	let t: Rig;
	beforeEach(async () => {
		t = await rig();
	});
	afterEach(async () => {
		mock.restoreAll();
		mock.timers.reset();
		await t.close();
	});

	// ERNDL-1061 decision 13: the route's heartbeat (or a protocol error) closes the link; a failure the owner must see.
	it("a worker whose link the server closes is a crash once it exits, the lost link its reason", async () => {
		const { link } = await ready(t);
		link.close();
		assert.deepEqual(await stateOf(t.runner, "a", (status) => status === "failed"), {
			status: "failed",
			reason: "its link was lost (closed by the server)",
		});
	});

	it("a worker deaf to the server's close of its link is killed after the grace, a crash", async () => {
		const { worker, link } = await ready(t);
		const pid = pidOf(t.runner, "a");
		worker.say("stubborn");
		assert.deepEqual(await worker.next(), { event: "stubborn", scripts: "" });
		const kill = mock.method(process, "kill");
		mock.timers.enable({ apis: ["setTimeout"] });
		link.close();
		mock.timers.tick(GRACE_MS);
		assert.equal(kill.mock.calls.filter(({ arguments: [target] }) => target === -pid).length, 1);
		mock.timers.reset();
		kill.mock.restore();
		process.kill(-pid, "SIGKILL");
		assert.deepEqual(await stateOf(t.runner, "a", (status) => status === "failed"), {
			status: "failed",
			reason: "its link was lost (closed by the server)",
		});
	});

	// clean-runner round 6 (Opus M1): a server's close closes the links before the runner stops its workers; the stop
	// that follows must count, not be swallowed by the kill the lost link armed.
	it("a stop after the server closed the link is that stop: the worker's exit is clean", async () => {
		const { worker, link } = await ready(t);
		worker.say("stubborn");
		assert.deepEqual(await worker.next(), { event: "stubborn", scripts: "" });
		mock.timers.enable({ apis: ["setTimeout"] });
		link.close();
		const stopped = t.runner.stop("a");
		assert.equal(t.runner.state().a?.status, "stopping");
		// The one grace the lost link armed kills it; the stop asked before that makes the kill its stop.
		mock.timers.tick(GRACE_MS);
		mock.timers.reset();
		await stopped;
		assert.deepEqual(t.runner.state(), {}, "no failure");
	});

	// clean-runner round 6 (Astra M2): a worker that dropped its IPC channel and hung stayed listed as running, and a
	// start queued behind it waited for ever.
	it("a worker that closes its link and lives on is killed after the grace, and a start queued behind it settles", async () => {
		const { worker, link } = await ready(t);
		const pid = pidOf(t.runner, "a");
		const closed = Promise.withResolvers<void>();
		link.onClose(() => closed.resolve());
		const kill = mock.method(process, "kill");
		mock.timers.enable({ apis: ["setTimeout"] });
		worker.say("drop");
		await closed.promise;
		assert.ok(t.runner.pids().includes(pid), "it lives on");
		const next = t.runner.start(Session({ id: "a" }), context);
		next.catch(() => {});
		mock.timers.tick(GRACE_MS);
		assert.equal(kill.mock.calls.filter(({ arguments: [target] }) => target === -pid).length, 1);
		mock.timers.reset();
		kill.mock.restore();
		process.kill(-pid, "SIGKILL");
		await assert.rejects(next, /its link closed and it did not exit within 5 s/);
	});

	// clean-runner round 6 (Astra M1): the exit's cleanup closed the link before it marked the exit, and a close told
	// then armed a kill of a process group that may belong to another process by then. A process of the worker's own
	// keeps its channel open, so the exit, not the channel's close, comes first, as with a link-adapting bridge.
	it("an exit with its channel still open arms no kill, nor does a close of the link after it", async () => {
		const { worker, link } = await ready(t);
		const pid = pidOf(t.runner, "a");
		const store = Promise.withResolvers<void>();
		const exited = Promise.withResolvers<void>();
		t.settled = () => {
			exited.resolve();
			return store.promise;
		};
		const kill = mock.method(process, "kill");
		// Before the exit: a kill its cleanup armed would be on these timers.
		mock.timers.enable({ apis: ["setTimeout"] });
		worker.say("vanish");
		const orphan = Number((await worker.next()).scripts);
		try {
			await exited.promise;
			const atExit = kill.mock.calls.filter(({ arguments: [target] }) => target === -pid).length;
			link.close();
			mock.timers.tick(GRACE_MS * 2);
			assert.equal(
				kill.mock.calls.filter(({ arguments: [target] }) => target === -pid).length,
				atExit,
				"no kill after the exit's own",
			);
		} finally {
			store.resolve();
			kill.mock.restore();
			process.kill(orphan, "SIGKILL");
		}
	});
});

describe("the local runner's close", () => {
	let t: Rig;
	beforeEach(async () => {
		t = await rig();
	});
	afterEach(async () => {
		mock.timers.reset();
		await t.close();
	});

	it("a close while a start waits for the scripts forks nothing and does not wait for that start", async () => {
		const asked = Promise.withResolvers<void>();
		const scripts = Promise.withResolvers<readonly PluginScript[]>();
		t.scripts = () => {
			asked.resolve();
			return scripts.promise;
		};
		const started = t.runner.start(Session({ id: "a" }), context);
		await asked.promise;
		await t.runner.close();
		scripts.resolve(scriptsOf("1"));
		await assert.rejects(started, /runner: closed/);
		assert.deepEqual(t.runner.state(), {});
		await assert.rejects(t.runner.start(Session({ id: "b" }), context), /runner: closed/);
	});

	it("a close stops a worker that no longer answers while a start waits for its exit, and forks nothing (Sol B2, Astra S7)", async () => {
		const { worker } = await ready(t);
		worker.say("stubborn");
		// As the route resolves again after it lost the worker's link: the start waits for that worker's exit.
		const replacement = t.runner.start(Session({ id: "a" }), context);
		replacement.catch(() => {});
		await new Promise((resolve) => setImmediate(resolve));
		mock.timers.enable({ apis: ["setTimeout"] });
		const closing = t.runner.close();
		mock.timers.tick(GRACE_MS);
		await closing;
		await assert.rejects(replacement, /runner: closed/);
		assert.deepEqual(t.runner.state(), {});
	});

	// Astra must 1, ERNDL-1295 round 2: a session failed here lost its failure with the runner, and nobody recovered it.
	it("a close has the route recover a session that crashed here, for the next runner", async () => {
		const { worker } = await ready(t);
		worker.say("exit");
		await stateOf(t.runner, "a", (status) => status === "failed");
		await t.runner.close();
		// Asked while this runner still lists the failure: the route resolves it again on the next runner.
		assert.deepEqual(t.route, ["recover a: failed"]);
	});

	// Astra M1, ERNDL-1295 round 1: the close retried the route, which lifted a stop in force.
	it("a close stops a worker not ready yet and has the route recover its session for the next runner, a stop kept", async () => {
		await t.runner.start(Session({ id: "a" }), context);
		await (await t.standIn()).next();
		await t.runner.close();
		// Asked before the stop: held by the base against the start the route has not settled.
		assert.deepEqual(t.route, ["recover a: starting"]);
	});
});

describe("the local runner with the real worker", () => {
	let t: Rig;
	beforeEach(async () => {
		t = await rig(WORKER);
		t.scripts = async () => [];
	});
	afterEach(async () => {
		mock.restoreAll();
		mock.timers.reset();
		await t.close();
	});

	it("stops every worker it runs when it closes, and none of them counts as failed", async () => {
		for (const id of ["a", "b"]) await t.runner.start(Session({ id }), context);
		const pids: number[] = [];
		for (const id of ["a", "b"]) {
			const state = await stateOf(t.runner, id, (status) => status === "running");
			pids.push(state?.status === "running" ? state.pid : assert.fail(JSON.stringify(state)));
		}
		await t.runner.close();
		assert.deepEqual(t.runner.state(), {});
		for (const pid of pids) assert.throws(() => process.kill(pid, 0), "the worker process is gone");
	});

	it("a session's next worker waits for the previous one's lock, and says so when it times out (D2, Opus N4)", async () => {
		await t.runner.start(Session({ id: "a" }), context);
		await stateOf(t.runner, "a", (status) => status === "running");
		// A successor on the same data directory, as after a server's crash: the first runner's worker still runs.
		const successor = new LocalRunner(() => t.runtime);
		const next = new LocalRunner(() => t.runtime);
		try {
			// Before the fork: its start timer is on these timers.
			mock.timers.enable({ apis: ["setTimeout"] });
			await successor.start(Session({ id: "a" }), context);
			// Turns, not timers (they are mocked): it forked and waits for the lock.
			await turnsUntil(() => successor.state().a?.status === "starting");
			assert.deepEqual(Object.keys(successor.state().a ?? {}).sort(), ["pid", "status", "waiting"]);
			mock.timers.tick(START_MS);
			mock.timers.reset();
			const failed = await stateOf(successor, "a", (status) => status === "failed");
			assert.match(
				failed?.status === "failed" ? failed.reason : "",
				/^did not start within 60 s: the session's previous worker still holds the session's lock/,
			);
			await next.start(Session({ id: "a" }), context);
			await t.runner.stop("a");
			await stateOf(next, "a", (status) => status === "running");
		} finally {
			mock.timers.reset();
			await successor.close();
			await next.close();
		}
	});

	// Astra B4, review round 3: taking the lock after the store opened passed every test, two workers on one store.
	it("a worker opens no store while its session's lock is held; once it is free, it does", async () => {
		const dir = join(t.runtime.dataDir, "workers", "a");
		// The lock held as Chord's `processLock` holds it on Linux: a worker waiting for it connects, so the test knows
		// the worker reached its wait (a timeout would not: under load a worker may not get there in time).
		const waiting: Socket[] = [];
		const reached = Promise.withResolvers<void>();
		const holder = createServer((socket) => {
			waiting.push(socket);
			reached.resolve();
		});
		await new Promise<void>((resolve) => holder.listen(`\0${lockName(`p4-session:${dir}`)}`, resolve));
		try {
			await t.runner.start(Session({ id: "a" }), context);
			await reached.promise;
			assert.deepEqual(await readdir(dir), [], "no store while the lock is held");
			const { pid } = t.runner.state().a as { readonly pid: number };
			assert.deepEqual(t.runner.state().a, { status: "starting", pid, waiting: "lock" });
		} finally {
			for (const socket of waiting) socket.destroy();
			await new Promise((resolve) => holder.close(resolve));
		}
		await stateOf(t.runner, "a", (status) => status === "running");
		assert.ok((await readdir(dir)).includes("store.sqlite"));
	});

	it("clears a lock file a killed worker left where the lock is a file (macOS, the BSDs) before it forks", async (c) => {
		const name = `p4-session:${join(t.runtime.dataDir, "workers", "a")}`;
		// Chord's file lock for `name`, left by a holder killed at once.
		const file = join(tmpdir(), `${lockName(name)}.sock`);
		const holder = spawn(process.execPath, [
			"-e",
			`require("node:net").createServer().listen(${JSON.stringify(file)}, () => process.kill(process.pid, "SIGKILL"))`,
		]);
		await new Promise((resolve) => holder.once("exit", resolve));
		c.after(() => rm(file, { force: true }));
		assert.ok((await readdir(tmpdir())).includes(basename(file)), "the stale file is there");
		// The server's side as on macOS: the runner's clear looks for the file (the worker, on Linux, takes its own lock).
		const platform = Object.getOwnPropertyDescriptor(process, "platform");
		Object.defineProperty(process, "platform", { value: "darwin" });
		try {
			await t.runner.start(Session({ id: "a" }), context);
		} finally {
			if (platform !== undefined) Object.defineProperty(process, "platform", platform);
		}
		assert.ok(!(await readdir(tmpdir())).includes(basename(file)), "the runner cleared it");
	});

	it("a worker that holds the session's lock but is not ready in time fails with its start time alone", async () => {
		// A worker plugin that blocks its worker for good while it is evaluated: once the worker took the lock (and said
		// so) and opened its store.
		const frozen = only(await workerScripts(WORKERS, context), "p4-runner-test-frozen");
		t.scripts = async () => frozen;
		mock.timers.enable({ apis: ["setTimeout"] });
		await t.runner.start(Session({ id: "a" }), context);
		// Turns, not timers (they are mocked): until the runner read the worker's `locked` (it no longer waits for the lock).
		await turnsUntil(() => {
			const state = t.runner.state().a;
			return state?.status === "starting" && state.waiting === undefined;
		});
		mock.timers.tick(START_MS);
		mock.timers.reset();
		assert.deepEqual(await stateOf(t.runner, "a", (status) => status === "failed"), {
			status: "failed",
			reason: "did not start within 60 s",
		});
	});

	// Astra B4, Opus S4 and Fable S3, review round 3 (Opus round 2 M7): dropping the store's close passed every test.
	it("closes its host, then its store, before it exits: the process stays while its closes run", async () => {
		await gatedWorker(t);
		const stopping = t.runner.stop("a");
		const closing = await Promise.race([t.standIn(), stopping.then(() => undefined)]);
		assert.ok(closing !== undefined, "it exited without closing its host");
		assert.deepEqual(await closing.next(), { event: "closing", scripts: "" });
		assert.equal(t.runner.state().a?.status, "stopping", "its exit has not come");
		closing.say("go");
		await stopping;
		assert.deepEqual(t.runner.state(), {}, "a clean exit");
		assert.equal(await storeClosed(t), true, "its store was closed");
	});

	// Astra B4, review round 3: a host's close that threw skipped the store's close and still exited 0.
	it("closes its store also when its host's close fails, then exits non-zero: its session failed", async () => {
		await gatedWorker(t);
		const stopping = t.runner.stop("a");
		const closing = await Promise.race([t.standIn(), stopping.then(() => undefined)]);
		assert.ok(closing !== undefined, "it exited without closing its host");
		assert.deepEqual(await closing.next(), { event: "closing", scripts: "" });
		closing.say("fail");
		await stopping;
		assert.deepEqual(t.runner.state().a, { status: "failed", reason: "exited (code 1)" });
		assert.equal(await storeClosed(t), true, "its store was closed");
	});

	// Fable S3, review round 3: dropping the worker's forced exit passed every test.
	it("exits within its forced exit when its close does not finish, before the runner's kill, as a crash", async () => {
		await gatedWorker(t);
		const began = Date.now();
		const stopping = t.runner.stop("a");
		// The close says it began and is never answered.
		const closing = await t.standIn();
		assert.deepEqual(await closing.next(), { event: "closing", scripts: "" });
		await stopping;
		assert.ok(Date.now() - began < GRACE_MS, `gone after ${Date.now() - began} ms, not killed after the grace`);
		assert.ok(Date.now() - began >= FORCED_EXIT_MS - 100);
		assert.deepEqual(t.runner.state().a, { status: "failed", reason: "exited (code 1)" });
	});
	it("an ending worker takes no reload while its end's step runs, then stops: a rollout finds it stopped", async () => {
		const ending = only(await workerScripts(WORKERS, context), "p4-runner-test-ending");
		t.scripts = async () => ending;
		await t.runner.start(Session({ id: "a" }), context);
		await stateOf(t.runner, "a", (status) => status === "running");
		const worker = await t.standIn();
		assert.deepEqual(await worker.next(), { event: "started", scripts: "" });
		worker.say("end");
		assert.deepEqual(await worker.next(), { event: "ending", scripts: "" });
		// A changed set while it ends (the gated plugin added): the reload reaches the process, which answers none, and
		// the rollout settles with its exit.
		const gated = only(await workerScripts(WORKERS, context), "p4-runner-test-gated");
		t.scripts = async () => [...ending, ...gated];
		const shipping = rollout(t);
		assert.deepEqual(await worker.next(), { event: "reload", scripts: "" });
		worker.say("go");
		assert.deepEqual(await shipping, [{ kind: "stopped", host: "a" }]);
		assert.deepEqual(t.runner.state(), {}, "a clean exit");
		assert.equal(await storeClosed(t), true, "its store was closed");
	});

	// Astra, ERNDL-1250 worker-end rechecks: a reload's close of Durable took the end's step back before its join, then
	// ran under the reload's teardown context, and the runner's idle stop saw the ending worker idle: each stopped the
	// worker before the join, which then exited 1 at the forced exit, its log left. (The native close deadline cutting a
	// caller's wait short is the sessions worker test's linked case, with a short deadline.)
	it("an end during a reload's Durable close waits for its join past the forced exit and the idle time", async () => {
		const own = await rig(WORKER, IDLE_MS);
		try {
			const built = await workerScripts(fileURLToPath(new URL("../../", import.meta.url)), context);
			const fixtures = await workerScripts(WORKERS, context);
			const plugins = [
				...only(built, "@earendil-works/p4-runner"),
				...only(built, "@earendil-works/p4-things"),
				...only(built, "@earendil-works/p4-harness"),
				...only(fixtures, "p4-runner-test-joining"),
				...only(fixtures, "p4-runner-test-ending"),
			];
			own.scripts = async () => plugins;
			await own.runner.start(Session({ id: "a" }), context);
			await stateOf(own.runner, "a", (status) => status === "running");
			const gates = new Map<string, StandIn>();
			for (let i = 0; i < 2; i++) {
				const gate = await own.standIn();
				gates.set((await gate.next()).event, gate);
			}
			const task = gates.get("active") ?? assert.fail("the task's gate");
			const control = gates.get("started") ?? assert.fail("the ending plugin's gate");
			// The harness plugin's code changed (its bytes): the rollout reloads it, and its old object's close of Durable
			// joins the task, which holds its cleanup.
			own.scripts = async () =>
				plugins.map((script) => {
					if (script.plugin.name !== "@earendil-works/p4-harness" || script.built.kind !== "script") return script;
					const source = `${script.built.source}\n// a revision\n`;
					const digest = createHash("sha256").update(source).digest("hex");
					return { ...script, built: { ...script.built, source, digest } };
				});
			const shipping = rollout(own);
			assert.equal((await task.next()).event, "cleanup");
			control.say("end");
			assert.equal((await control.next()).event, "ending");
			control.say("go");
			// The join outlasts the worker's forced exit (3 s) and its idle time (1 s): a stop before the join would exit
			// 1 at the forced exit, its log left. Its end waits for the join instead, so the worker still runs.
			await new Promise((resolve) => setTimeout(resolve, FORCED_EXIT_MS + 1500));
			assert.equal(own.runner.state().a?.status, "running");
			task.say("go");
			await shipping;
			await stateOf(own.runner, "a", (status) => status === undefined);
			assert.equal(await storeClosed(own), true, "a clean exit: its store was closed");
			// Frozen, not ended: the close wrote the task back as pending for the session's next worker.
			const db = new DatabaseSync(join(own.runtime.dataDir, "workers", "a", "store.sqlite"), { readOnly: true });
			try {
				const row = db.prepare(`SELECT status FROM "harness:tasks" WHERE kind = ?`).get("runner-test.joining");
				assert.deepEqual({ ...row }, { status: "pending" });
			} finally {
				db.close();
			}
		} finally {
			await own.close();
		}
	});
});

/**
 * Session `a`'s real worker running the gated fixture plugin (`workers/gated`), whose close waits for the test's word.
 */
async function gatedWorker(t: Rig): Promise<void> {
	const gated = only(await workerScripts(WORKERS, context), "p4-runner-test-gated");
	t.scripts = async () => gated;
	await t.runner.start(Session({ id: "a" }), context);
	await stateOf(t.runner, "a", (status) => status === "running");
}

/**
 * Whether session `a`'s store was closed: its database is there and its write-ahead log is not (SQLite folds the log
 * into the database and removes it when its last connection closes; a process that exits without closing leaves it).
 */
async function storeClosed(t: Rig): Promise<boolean> {
	const files = await readdir(join(t.runtime.dataDir, "workers", "a"));
	return files.includes("store.sqlite") && !files.includes("store.sqlite-wal");
}

/**
 * Resolves once `done` holds, tried every turn (for cases whose timers are mocked). No deadline of its own: the case's
 * timeout is the hang guard (ERNDL-1412).
 */
async function turnsUntil(done: () => boolean): Promise<void> {
	while (!done()) await new Promise((resolve) => setImmediate(resolve));
}
