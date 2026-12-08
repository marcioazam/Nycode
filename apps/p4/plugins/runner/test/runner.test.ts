// The local runner against real processes (`runner-rig.ts`'s rig): what it reports of its workers' plugins, its
// rollouts, its stops and exits. The whole behavior, with the cases of the link and the close in `runner-end.test.ts`,
// is described there.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

import { getEventListeners } from "node:events";
import { closeSync, constants, openSync } from "node:fs";
import { mkdir, open, readdir } from "node:fs/promises";

import { join } from "node:path";

import { afterEach, beforeEach, describe, it, mock } from "node:test";

import { type Context, BACKGROUND_CONTEXT as context, Session, withCancel } from "@earendil-works/p4/v1";
import type { PluginScript } from "@earendil-works/p4/v1/server";

import { collected, eventually } from "../../../test/until.ts";
import { LocalRunner } from "../local-runner.ts";
import { GRACE_MS } from "../worker-process.ts";
import { pidOf, type Rig, ready, rig, rollout, scriptsOf, scriptsWith, settledSoon, stateOf } from "./runner-rig.ts";

describe("what the local runner reports of its workers' plugins", () => {
	let t: Rig;
	beforeEach(async () => {
		t = await rig();
	});
	afterEach(() => t.close());

	it("reports a worker's ready, each reload's answer with what failed there, and its exit, in that order", async () => {
		t.scripts = async () => scriptsWith({ p: "1", q: "1" });
		await t.runner.start(Session({ id: "a" }), context);
		const worker = await t.standIn();
		await worker.next();
		worker.say("failing");
		assert.deepEqual(await worker.next(), { event: "failing", scripts: "" });
		worker.say("ready");
		await stateOf(t.runner, "a", (status) => status === "running");
		t.scripts = async () => scriptsWith({ p: "2", q: "2" });
		assert.deepEqual(await rollout(t), [{ kind: "reloaded", host: "a" }]);
		worker.say("exit");
		await eventually(
			() => t.reported,
			(reported) => reported.includes("exited a"),
		);
		assert.deepEqual(t.reported, ["ready a: q", "reloaded a", "exited a"]);
	});

	it("reports a reload a ready worker skips because it runs the set: nothing fails there", async () => {
		const { worker } = await ready(t);
		assert.deepEqual(await rollout(t), [], "nothing shipped");
		assert.deepEqual(t.reported, ["ready a", "runs a"]);
		// A starting worker's skip reports nothing: its `ready` will.
		await t.runner.start(Session({ id: "b" }), context);
		const next = await t.standIn();
		await next.next();
		assert.deepEqual(await rollout(t), []);
		assert.deepEqual(t.reported, ["ready a", "runs a", "runs a"]);
		worker.say("exit");
		await eventually(
			() => t.reported,
			(reported) => reported.includes("exited a"),
		);
	});

	it("reports a skip decided at a reload's turn: a second apply of the set the first one is shipping", async () => {
		await ready(t);
		t.scripts = async () => scriptsOf("2");
		const shipping = rollout(t);
		const again = rollout(t);
		assert.deepEqual(await shipping, [{ kind: "reloaded", host: "a" }]);
		assert.deepEqual(await again, []);
		assert.deepEqual(t.reported, ["ready a", "reloaded a", "runs a"]);
	});

	it("names in each report the number of the worker that made it, higher for each next worker of the session, also of another runner", async () => {
		await ready(t);
		await rollout(t);
		await t.runner.stop("a");
		await ready(t);
		await t.runner.stop("a");
		// The runner plugin reloaded: a new runner on the same server, nothing of the old one's queues kept.
		const successor = new LocalRunner(() => t.runtime);
		try {
			await successor.start(Session({ id: "a" }), context);
			const worker = await t.standIn();
			await worker.next();
			worker.say("ready");
			await eventually(
				() => t.reported,
				(reported) => reported.length === 6,
			);
		} finally {
			await successor.close();
		}
		assert.deepEqual(t.reported.slice(0, 6), ["ready a", "runs a", "exited a", "ready a", "exited a", "ready a"]);
		const [first, skip, exit, second, secondExit, third] = t.incarnations;
		assert.equal(skip, first);
		assert.equal(exit, first);
		assert.equal(secondExit, second);
		assert.ok(first! < second! && second! < third!, JSON.stringify(t.incarnations));
	});

	it("reports the exit of a worker that never said it was ready", async () => {
		await t.runner.start(Session({ id: "a" }), context);
		const worker = await t.standIn();
		await worker.next();
		worker.say("exit");
		await eventually(
			() => t.reported,
			(reported) => reported.includes("exited a"),
		);
		assert.deepEqual(t.reported, ["exited a"]);
	});
});

describe("the local runner's rollouts", () => {
	let t: Rig;
	beforeEach(async () => {
		t = await rig();
	});
	afterEach(() => t.close());

	it("an apply during a worker's start reaches it once it is ready, with the new scripts", async () => {
		await t.runner.start(Session({ id: "a" }), context);
		const worker = await t.standIn();
		assert.deepEqual(await worker.next(), { event: "start", scripts: "1" });
		t.scripts = async () => scriptsOf("2");
		const applied = rollout(t);
		// A turn: a reload shipped at once would reach the worker before its `ready`.
		await new Promise((resolve) => setImmediate(resolve));
		worker.say("ready");
		assert.deepEqual(await applied, [{ kind: "reloaded", host: "a" }]);
		assert.deepEqual(await worker.next(), { event: "reload", scripts: "2" });
		// It runs the new scripts now: the next apply has nothing to ship.
		assert.deepEqual(await rollout(t), []);
	});

	it("an apply while a start has read the scripts but not forked yet reaches its worker (Sol B1, Astra B2)", async () => {
		const read = Promise.withResolvers<void>();
		const old = Promise.withResolvers<readonly PluginScript[]>();
		t.scripts = () => {
			read.resolve();
			return old.promise;
		};
		const started = t.runner.start(Session({ id: "a" }), context);
		await read.promise;
		t.scripts = async () => scriptsOf("2");
		const applied = rollout(t);
		old.resolve(scriptsOf("1"));
		await started;
		const worker = await t.standIn();
		assert.deepEqual(await worker.next(), { event: "start", scripts: "1" });
		worker.say("ready");
		assert.deepEqual(await applied, [{ kind: "reloaded", host: "a" }]);
		assert.deepEqual(await worker.next(), { event: "reload", scripts: "2" });
	});

	it("an apply back to what the worker runs, behind a change not answered yet, ships again (Astra B3)", async () => {
		await t.runner.start(Session({ id: "a" }), context);
		const worker = await t.standIn();
		await worker.next();
		t.scripts = async () => scriptsOf("2");
		const change = rollout(t);
		t.scripts = async () => scriptsOf("1");
		const revert = rollout(t);
		worker.say("ready");
		assert.deepEqual(await change, [{ kind: "reloaded", host: "a" }]);
		assert.deepEqual(await revert, [{ kind: "reloaded", host: "a" }]);
		assert.deepEqual(await worker.next(), { event: "reload", scripts: "2" });
		assert.deepEqual(await worker.next(), { event: "reload", scripts: "1" });
	});

	it("two reloads the worker's exit interrupts both settle", async () => {
		const { worker } = await ready(t);
		worker.say("mute");
		t.scripts = async () => scriptsOf("2");
		const first = rollout(t);
		t.scripts = async () => scriptsOf("3");
		const second = rollout(t);
		assert.deepEqual(await worker.next(), { event: "reload", scripts: "2" });
		worker.say("exit");
		for (const applied of [first, second]) assert.deepEqual(await applied, [{ kind: "failed", host: "a" }]);
		assert.equal(t.runner.state().a?.status, "failed");
	});

	it("a reload queued during the start settles when the worker exits before it is ready", async () => {
		await t.runner.start(Session({ id: "a" }), context);
		const worker = await t.standIn();
		await worker.next();
		t.scripts = async () => scriptsOf("2");
		const applied = rollout(t);
		worker.say("exit");
		assert.deepEqual(await applied, [{ kind: "failed", host: "a" }]);
	});

	// Astra B2 and Opus S1, review round 3: after a reload in which one plugin failed, the worker ran neither set, but
	// the runner kept the old one as shipped, so an apply back to it shipped nothing and left the new code running.
	it("after a reload in part, ships a revert and skips exactly what the worker runs: a failed plugin keeps its old script", async () => {
		t.scripts = async () => scriptsWith({ p: "1", q: "1" });
		const { worker } = await ready(t);
		worker.say("failing");
		assert.deepEqual(await worker.next(), { event: "failing", scripts: "" });
		t.scripts = async () => scriptsWith({ p: "2", q: "2" });
		assert.deepEqual(await rollout(t), [{ kind: "reloaded", host: "a" }]);
		assert.deepEqual(await worker.next(), { event: "reload", scripts: "2,2" });
		// It runs p@2 and, q failing there, q@1.
		t.scripts = async () => scriptsWith({ p: "2", q: "1" });
		assert.deepEqual(await rollout(t), [], "what it runs ships nothing");
		t.scripts = async () => scriptsWith({ p: "1", q: "1" });
		assert.deepEqual(await rollout(t), [{ kind: "reloaded", host: "a" }]);
		assert.deepEqual(await worker.next(), { event: "reload", scripts: "1,1" });
	});

	// D144 for p4's runner (Chord's workers decide the same): a rollout decides a starting worker from the set it was
	// started with, so an apply waits for no `ready`; a plugin that then fails at the start is shipped by the next apply.
	it("an apply of the start's set while the worker starts ships nothing at once; a plugin failing at the start ships next", async () => {
		t.scripts = async () => scriptsWith({ p: "1", q: "1" });
		await t.runner.start(Session({ id: "a" }), context);
		const worker = await t.standIn();
		await worker.next();
		worker.say("failing");
		assert.deepEqual(await worker.next(), { event: "failing", scripts: "" });
		assert.deepEqual(await rollout(t), [], "the start's set: nothing to ship, no wait for ready");
		worker.say("ready");
		await stateOf(t.runner, "a", (status) => status === "running");
		assert.deepEqual(await rollout(t), [{ kind: "reloaded", host: "a" }]);
		assert.deepEqual(await worker.next(), { event: "reload", scripts: "1,1" });
		assert.deepEqual(await rollout(t), [], "both loaded now");
	});

	// ERNDL-1196 / ERNDL-1296: what a worker runs after a reload that threw is what it says it runs (`PluginRuntime.runs`
	// with `reload_failed`), never a guess: a rollout back to it ships nothing, the set it threw on ships again.
	it("a plugin that failed at the start runs nothing: the same set ships again; after a reload that threw, what it says it runs decides", async () => {
		t.scripts = async () => scriptsWith({ p: "1", q: "1" });
		await t.runner.start(Session({ id: "a" }), context);
		const worker = await t.standIn();
		await worker.next();
		worker.say("failing");
		assert.deepEqual(await worker.next(), { event: "failing", scripts: "" });
		worker.say("ready");
		await stateOf(t.runner, "a", (status) => status === "running");
		assert.deepEqual(await rollout(t), [{ kind: "reloaded", host: "a" }]);
		assert.deepEqual(await worker.next(), { event: "reload", scripts: "1,1" });
		assert.deepEqual(await rollout(t), [], "both loaded now");
		worker.say("throwing");
		assert.deepEqual(await worker.next(), { event: "throwing", scripts: "" });
		t.scripts = async () => scriptsWith({ p: "2", q: "2" });
		assert.deepEqual(await rollout(t), [{ kind: "failed", host: "a" }]);
		await worker.next();
		// The reload threw after it applied p@2 (the stand-in applies its first plugin): it says it runs p@2, q@1.
		t.scripts = async () => scriptsWith({ p: "2", q: "1" });
		assert.deepEqual(await rollout(t), [], "what it says it runs ships nothing");
		t.scripts = async () => scriptsWith({ p: "1", q: "1" });
		assert.deepEqual(await rollout(t), [{ kind: "reloaded", host: "a" }]);
		assert.deepEqual(await worker.next(), { event: "reload", scripts: "1,1" });
	});

	// Fable M2 and Astra M3, ERNDL-1295 review round 1: a worker kept the whole set it was started with (each plugin's
	// built script and source map) for its life, though only `ready` read it.
	it("a worker keeps nothing of the set it was started with but its digests: the builds go once nothing else holds them", async () => {
		let built: WeakRef<object> | undefined;
		t.scripts = async () => {
			const scripts = scriptsOf("1");
			built = new WeakRef(scripts[0]?.built ?? assert.fail("no script"));
			return scripts;
		};
		const { worker } = await ready(t);
		t.scripts = async () => scriptsOf("2");
		assert.deepEqual(await rollout(t), [{ kind: "reloaded", host: "a" }]);
		await worker.next();
		assert.ok(built !== undefined && (await collected([built])), "the start's build is still held");
	});

	// Astra M3, ERNDL-1295 review round 1: the reload queue kept the last reload's whole result until the next one.
	it("keeps no reload's result once its caller let go of it, also after an apply with nothing to ship", async () => {
		const { worker } = await ready(t);
		t.scripts = async () => scriptsOf("2");
		const result = new WeakRef((await t.runner.reload(context)).hosts[0] ?? assert.fail("nothing shipped"));
		await worker.next();
		assert.deepEqual(await rollout(t), []);
		assert.ok(await collected([result]), "the shipped reload's result is still held");
	});

	// Opus S4 and Fable S3, review round 3: no test pinned that an apply ends a crash's failure (ERNDL-954).
	it("clears a crashed session's failure: the route resolves it again and the next start forks", async () => {
		const { worker } = await ready(t);
		worker.say("exit");
		await stateOf(t.runner, "a", (status) => status === "failed");
		await assert.rejects(
			t.runner.start(Session({ id: "a" }), context),
			/runner: session a: worker exited \(code 1\)/,
		);
		assert.deepEqual(await rollout(t), []);
		// Recovered, not retried: a stop asked after the crash would stay in force (Astra M1, ERNDL-1295 round 1).
		assert.deepEqual(t.route, ["recover a: none"]);
		await t.runner.start(Session({ id: "a" }), context);
		assert.deepEqual(await (await t.standIn()).next(), { event: "start", scripts: "1" });
	});

	// Opus S4, review round 3: a rollout waits for a start under way to fork; one whose start failed must not wait.
	it("a rollout during a start whose script read fails settles, with nothing to ship", async () => {
		const read = Promise.withResolvers<void>();
		const failing = Promise.withResolvers<readonly PluginScript[]>();
		t.scripts = () => {
			read.resolve();
			return failing.promise;
		};
		const started = t.runner.start(Session({ id: "a" }), context);
		await read.promise;
		t.scripts = async () => scriptsOf("2");
		const applied = rollout(t);
		failing.reject(new Error("the build failed"));
		await assert.rejects(started, /the build failed/);
		assert.equal(await settledSoon(applied), true, "the rollout does not wait for a start that forked nothing");
		assert.deepEqual(await applied, []);
	});

	// Astra S5, review round 3: each rollout left an abort listener on its context until that context ended.
	it("leaves no abort listener on the apply's context", async () => {
		await ready(t);
		const controller = new AbortController();
		const cancellable: Context = {
			abortSignal: controller.signal,
			telemetry: context.telemetry,
			value: () => undefined,
			toString: () => "a cancellable apply",
		};
		for (const digest of ["2", "3", "4"]) {
			t.scripts = async () => scriptsOf(digest);
			await t.runner.reload(cancellable);
		}
		for (let i = 0; i < 3; i++) await t.runner.reload(cancellable);
		assert.deepEqual(getEventListeners(controller.signal, "abort"), []);
	});
});

describe("the local runner's stops and exits", () => {
	let t: Rig;
	beforeEach(async () => {
		t = await rig();
	});
	afterEach(async () => {
		mock.restoreAll();
		mock.timers.reset();
		await t.close();
	});

	// Astra, push 4 round 2: an empty id named `workers/` itself.
	it("removes one session's workers' directory, refusing an id that names no session's before it stops anything", async () => {
		const workers = join(t.runtime.dataDir, "workers");
		await mkdir(join(workers, "kept"), { recursive: true });
		await mkdir(join(workers, "gone"), { recursive: true });
		await mkdir(join(workers, "not a session"), { recursive: true });
		for (const id of ["", ".", "..", "a/b", "../kept", "kept/.."]) {
			await assert.rejects(t.runner.remove(id, context), /is no session id/, JSON.stringify(id));
		}
		assert.deepEqual(t.route, [], "nothing was stopped (the route never suspended)");
		assert.deepEqual((await t.runner.stored(context)).toSorted(), ["gone", "kept"], "only session ids are listed");
		await t.runner.remove("gone", context);
		assert.deepEqual((await readdir(workers)).toSorted(), ["kept", "not a session"]);
		assert.deepEqual(t.route, ["suspend gone: none"]);
	});

	it("refuses a listing and a removal whose context aborted, before it stops or deletes anything", async () => {
		const workers = join(t.runtime.dataDir, "workers");
		await mkdir(join(workers, "kept"), { recursive: true });
		const { context: aborted, cancel } = withCancel(context);
		cancel(new Error("test: the caller left"));
		await assert.rejects(t.runner.stored(aborted), /the caller left/);
		await assert.rejects(t.runner.remove("kept", aborted), /the caller left/);
		assert.deepEqual(t.route, [], "nothing was stopped");
		assert.deepEqual(await readdir(workers), ["kept"]);
	});

	// Astra, ERNDL-1250 core round 4: an aborted listing waited for a busy file system thread.
	it("lets a listing's caller go at the abort while the file system is busy", async () => {
		await mkdir(join(t.runtime.dataDir, "workers"), { recursive: true });
		// Every thread of libuv's pool held by an open of a FIFO with no writer: the listing's read waits behind them.
		const threads = Number(process.env.UV_THREADPOOL_SIZE ?? 4);
		const fifos = Array.from({ length: threads }, (_, i) => join(t.runtime.dataDir, `fifo-${i}`));
		for (const fifo of fifos) execFileSync("mkfifo", [fifo]);
		const opens = fifos.map((fifo) => open(fifo, constants.O_RDONLY));
		try {
			const { context: own, cancel } = withCancel(context);
			const listing = t.runner.stored(own);
			cancel(new Error("test: the pass was abandoned"));
			assert.equal(await settledSoon(listing), true, "the aborted listing waited for the file system");
			await assert.rejects(listing, /the pass was abandoned/);
		} finally {
			// A writer each lets the opens finish, and the pool goes on.
			const writers = fifos.map((fifo) => openSync(fifo, constants.O_RDWR));
			for (const handle of await Promise.all(opens)) await handle.close();
			for (const writer of writers) closeSync(writer);
		}
	});

	// Astra, ERNDL-1250 core round 4: a cancel during the stop waited for the old worker's drain, then deleted.
	it("lets its caller go at the abort while the worker's stop drains, and deletes nothing after it", async () => {
		await mkdir(join(t.runtime.dataDir, "workers", "a"), { recursive: true });
		await ready(t, "a");
		const drained = Promise.withResolvers<void>();
		const draining = Promise.withResolvers<void>();
		t.settled = () => {
			draining.resolve();
			return drained.promise;
		};
		try {
			const { context: own, cancel } = withCancel(context);
			const removing = t.runner.remove("a", own);
			await draining.promise;
			cancel(new Error("test: the pass was abandoned"));
			const left = await settledSoon(removing);
			drained.resolve();
			await assert.rejects(removing, /the pass was abandoned/);
			assert.ok(left, "the aborted removal waited for the old worker's drain");
			// The worker exited: the removal's stop answered and its deletion step is queued; a stop queued now runs after it.
			await eventually(
				() => t.reported,
				(reported) => reported.includes("exited a"),
			);
			await t.runner.stop("a");
			assert.ok((await readdir(join(t.runtime.dataDir, "workers"))).includes("a"));
		} finally {
			drained.resolve();
		}
	});

	// Astra, ERNDL-1250 core round 4: a cancel right after the call, the stop of a session with no worker answering,
	// still deleted.
	it("deletes nothing when the abort comes right after the call, before its deletion began", async () => {
		const workers = join(t.runtime.dataDir, "workers");
		await mkdir(join(workers, "kept"), { recursive: true });
		const { context: own, cancel } = withCancel(context);
		const removing = t.runner.remove("kept", own);
		// Before the deletion's step runs: `stop` of an id with no worker is still answering.
		queueMicrotask(() => cancel(new Error("test: the pass was abandoned")));
		const result = await removing.then(
			() => "resolved",
			() => "rejected",
		);
		assert.deepEqual([result, await readdir(workers)], ["rejected", ["kept"]]);
	});

	it("an exit counts once the server's store settled, its link closed first; the next start forks only then (Sol S2, S6)", async () => {
		const { worker, link } = await ready(t);
		const store = Promise.withResolvers<void>();
		t.settled = () => store.promise;
		let closed = false;
		link.onClose(() => {
			closed = true;
		});
		// A process of its own keeps the worker's channel open: only the runner's close of the link ends it.
		worker.say("orphan");
		const orphan = Number((await worker.next()).scripts);
		try {
			await eventually(
				() => closed,
				(done) => done,
			);
			assert.equal(t.runner.state().a?.status, "stopping", "not gone while the store has not settled");
			const next = t.runner.start(Session({ id: "a" }), context);
			assert.equal(await settledSoon(next), false, "the next start waits for the exit to count");
			store.resolve();
			await next;
			assert.deepEqual(await (await t.standIn()).next(), { event: "start", scripts: "1" });
		} finally {
			store.resolve();
			process.kill(orphan, "SIGKILL");
		}
	});

	it("a stop suspends the session before its worker stops, so its holders do not start it again", async () => {
		await ready(t);
		await t.runner.stop("a");
		// Before the worker stops, against the start the route may not have settled (the base holds it): the route
		// resolves the session again only if a retry lifts the stop meanwhile.
		assert.deepEqual(t.route, ["suspend a: running", "recover a: running"]);
		assert.deepEqual(t.runner.state(), {});
		t.runner.retry("a");
		assert.deepEqual(t.route, ["suspend a: running", "recover a: running", "retry a: none"]);
	});

	// ERNDL-1293: the route refuses the link of a session stopped while its worker started (still suspended when the
	// start returned), and tells the runner before it closes the link.
	it("a refused link stops its worker cleanly: no crash, no failure", async () => {
		const started = await t.runner.start(Session({ id: "a" }), context);
		await t.standIn();
		assert.equal(t.runner.state().a?.status, "starting");
		started.refused();
		started.link.close();
		await stateOf(t.runner, "a", (status) => status === undefined);
		assert.deepEqual(t.runner.state(), {});
	});

	// Opus S3 and Fable S1, review round 3: the case waited for the link's close, which the IPC disconnect brings before
	// the exit: under load the stop came before the exit was seen and armed the kill.
	it("a stop after the worker exited, while its exit has not counted, arms no kill (Astra S3)", async () => {
		const { worker } = await ready(t);
		const pid = pidOf(t.runner, "a");
		const store = Promise.withResolvers<void>();
		// The exit is seen: the runner waits for the store right after it took the exit.
		const exited = Promise.withResolvers<void>();
		t.settled = () => {
			exited.resolve();
			return store.promise;
		};
		try {
			worker.say("exit");
			await exited.promise;
			const kill = mock.method(process, "kill");
			mock.timers.enable({ apis: ["setTimeout"] });
			const stopped = t.runner.stop("a");
			mock.timers.tick(GRACE_MS * 2);
			assert.deepEqual(
				kill.mock.calls.filter(({ arguments: [target] }) => target === -pid),
				[],
				"no kill of a process that exited",
			);
			store.resolve();
			await stopped;
		} finally {
			store.resolve();
		}
	});

	// Fable S2, review round 3: a worker that said `closed` and then hung kept its session's next start waiting for ever.
	it("a worker that said it leaves but stays is killed after the grace, and its session starts again (Astra S7)", async () => {
		const { worker } = await ready(t);
		const pid = pidOf(t.runner, "a");
		const kill = mock.method(process, "kill");
		mock.timers.enable({ apis: ["setTimeout"] });
		worker.say("linger");
		while (t.runner.state().a?.status !== "stopping") await new Promise((resolve) => setImmediate(resolve));
		const next = t.runner.start(Session({ id: "a" }), context);
		mock.timers.tick(GRACE_MS);
		assert.equal(kill.mock.calls.filter(({ arguments: [target] }) => target === -pid).length, 1);
		mock.timers.reset();
		await next;
		assert.deepEqual(await (await t.standIn()).next(), { event: "start", scripts: "1" });
	});

	// Astra B4, review round 3: a worker whose close failed still exited 0 after saying `closed`, a clean exit.
	it("a worker that said it leaves and exits non-zero (its close failed) crashed", async () => {
		const { worker } = await ready(t);
		worker.say("unclosed");
		assert.deepEqual(await stateOf(t.runner, "a", (status) => status === "failed"), {
			status: "failed",
			reason: "exited (code 1)",
		});
	});

	it("a worker that exited by itself leaves nothing of it behind", async () => {
		const link = new WeakRef((await t.runner.start(Session({ id: "a" }), context)).link);
		const worker = await t.standIn();
		worker.say("ready");
		worker.say("idle");
		await stateOf(t.runner, "a", (status) => status === undefined);
		assert.ok(await collected([link]), "the link is not kept by the session's queue");
	});

	// Astra B1, review round 3: `p4 stop` kills the workers of a server that does not stop, by these pids.
	it("lists the pid of every worker process not exited: running, leaving, also while it closes; none once exited", async () => {
		const a = await ready(t, "a");
		const b = await ready(t, "b");
		const [pa, pb] = [pidOf(t.runner, "a"), pidOf(t.runner, "b")];
		assert.deepEqual([...t.runner.pids()].sort(), [pa, pb].sort());
		const store = Promise.withResolvers<void>();
		const exited = Promise.withResolvers<void>();
		t.settled = () => {
			exited.resolve();
			return store.promise;
		};
		try {
			a.worker.say("exit");
			await exited.promise;
			assert.deepEqual(t.runner.pids(), [pb], "an exited worker is no longer listed, before its exit counts");
		} finally {
			store.resolve();
		}
		t.settled = async () => {};
		b.worker.say("stubborn");
		mock.timers.enable({ apis: ["setTimeout"] });
		const closing = t.runner.close();
		assert.deepEqual(t.runner.pids(), [pb], "a closing runner's worker that has not exited");
		mock.timers.tick(GRACE_MS);
		await closing;
		assert.deepEqual(t.runner.pids(), []);
	});
});
