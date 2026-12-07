// The server's workers and its apply (`src/server.ts`): the route's start of a worker (while no runner is
// contributed; a refused start told on the runner's own object), a restart the runner asks while the route has not
// settled the session's start, the runner the server uses (the one runner, a second reported and not used, the wraps
// composed over it once) and the apply's wait for the bases' records. The base's registries and the server's close are
// in `server.test.ts`.

import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";

import { join } from "node:path";
import { describe, it, type TestContext } from "node:test";
import { setImmediate as tick } from "node:timers/promises";
import { defineFacet, Session, until, WebScripts } from "@earendil-works/p4/v1";
import { type StartedWorker, type WorkerRunner, WorkerRunners, WorkerRunnerWraps } from "@earendil-works/p4/v1/server";
import { testServer } from "@earendil-works/p4/v1/testing";
import { type Link, memoryLinkPair } from "@nycode/chord";
import { type Context, BACKGROUND_CONTEXT as context, withAbortSignal } from "@nycode/chord/context";

import { startWorker, usedRunner } from "../../../src/server.ts";
import { ANN } from "../../support.ts";
import { collected, eventually, within } from "../../until.ts";

import { builtInCopy, HELD, Held, hostWith, passing, replaceRunner, server, startOne } from "./server-host.ts";

describe("the route's start of a worker", () => {
	// Astra, review round 2 (nit), and Opus S4, review round 3: a start while no runner is contributed (the runner plugin
	// reloads) waits for the next one; nothing pinned that the hold's end ends that wait.
	it("while no runner is contributed, rejects at its context's abort, also one that came before it", async (t) => {
		const { host } = await hostWith(t, {});
		const used = usedRunner(host, context);
		const before = new AbortController();
		before.abort(new Error("the hold ended before"));
		const early = startWorker(used, Session({ id: "s" }), withAbortSignal(before.signal, context));
		await assert.rejects(early, /the hold ended before/);
		const during = new AbortController();
		const waiting = startWorker(used, Session({ id: "s" }), withAbortSignal(during.signal, context));
		await new Promise((resolve) => setImmediate(resolve));
		during.abort(new Error("the hold ended"));
		await assert.rejects(waiting, /the hold ended/);
	});

	// ERNDL-1293 (clean-runner round 6, Astra Must 3): the base took `refused` off the runner's `StartedWorker`, so a
	// runner whose `refused` is a method using `this` did not stop its worker, and the clean stop counted as a crash.
	it("tells a refused start on the runner's own `StartedWorker`: a method using `this` stops its worker cleanly", async (t) => {
		const entered = Promise.withResolvers<void>();
		const gate = Promise.withResolvers<void>();
		const refused: string[] = [];
		class Started implements StartedWorker {
			readonly link: Link;
			readonly #inner: StartedWorker;
			readonly #id: string;

			constructor(inner: StartedWorker, id: string) {
				this.link = inner.link;
				this.#inner = inner;
				this.#id = id;
			}

			refused(): void {
				refused.push(this.#id);
				this.#inner.refused();
			}
		}
		const gating = defineFacet((_host, self) =>
			self.contribute(WorkerRunnerWraps, (inner) => ({
				...passing(inner, []),
				start: async (address, ctx) => {
					entered.resolve();
					await gate.promise;
					return new Started(await inner.start(address, ctx), address.params.id);
				},
			})),
		);
		const { running } = await server(t, [{ name: "test.gating", facet: gating }], HELD);
		const { host } = running.runtime;
		const id = "refused";
		const worker = host.hold(Held, { session: id }, context);
		await entered.promise;
		const runner = await running.runner.now(context);
		// The session is stopped while its worker starts: still suspended when the start returns, the route refuses it.
		await runner?.stop(id);
		gate.resolve();
		await eventually(
			() => refused,
			(told) => told.length === 1,
		);
		assert.deepEqual(refused, [id]);
		await eventually(
			() => runner?.state() ?? {},
			(state) => state[id] === undefined,
		);
		assert.equal(worker.state.value.kind, "failed");
		// Stopped, not failed: a retry starts it, and the holder binds the new worker.
		runner?.retry(id);
		await until(worker.state, (state) => state.kind === "live", within("the new worker", context));
		worker.release();
	});
});

/**
 * A wrap holding its first start's result until `gate` resolves (`entered` once it holds it), as an async wrap that
 * finishes adapting a link after its inner start forked may: the route's resolve is still pending meanwhile.
 */
function late(entered: PromiseWithResolvers<void>, gate: PromiseWithResolvers<void>) {
	let starts = 0;
	return defineFacet((_host, self) =>
		self.contribute(WorkerRunnerWraps, (inner) => ({
			...passing(inner, []),
			start: async (address, ctx) => {
				const started = await inner.start(address, ctx);
				if (++starts === 1) {
					entered.resolve();
					await gate.promise;
				}
				return started;
			},
		})),
	);
}

/**
 * A link over a native message port: its own close stops delivery at once and is told on the port's queued `close`
 * event, as a transport whose close is asynchronous tells it; messages that came before a listener are delivered to it.
 */
function portLink(port: MessagePort): Link {
	let closing = false;
	let ended = false;
	let told: (() => void) | undefined;
	let heard: ((message: Uint8Array) => void) | undefined;
	const queued: Uint8Array[] = [];
	port.onmessage = (event: MessageEvent<Uint8Array>) => {
		if (closing || ended) return;
		if (heard === undefined) queued.push(event.data);
		else heard(event.data);
	};
	port.addEventListener(
		"close",
		() => {
			ended = true;
			const tell = told;
			told = undefined;
			heard = undefined;
			queued.length = 0;
			tell?.();
		},
		{ once: true },
	);
	return {
		send: (message) => {
			if (!closing && !ended) port.postMessage(message);
		},
		close: () => {
			if (ended || closing) return;
			closing = true;
			queued.length = 0;
			port.close();
		},
		onClose: (listener) => {
			if (ended || closing) listener();
			else told = listener;
		},
		onMessage: (listener) => {
			if (closing || ended) return;
			heard = listener;
			for (const message of queued.splice(0)) listener(message);
		},
	};
}

/**
 * A wrap that puts a memory pair between the route and the runner's link, carrying messages both ways, whose route end
 * learns of the runner's link's close 30 ms late, as a wrap over a real transport (a socket to another machine) would.
 */
const slowBridge = defineFacet((_host, self) =>
	self.contribute(WorkerRunnerWraps, (inner) => ({
		...passing(inner, []),
		start: async (address, ctx) => {
			const started = await inner.start(address, ctx);
			const [far, near] = memoryLinkPair();
			near.onMessage((message) => started.link.send(message));
			started.link.onMessage((message) => near.send(message));
			near.onClose(() => started.link.close());
			started.link.onClose(() => setTimeout(() => near.close(), 30));
			return { link: far, refused: () => started.refused() };
		},
	})),
);

describe("a restart the runner asks while the route has not settled the session's start (D196, D198, D219)", () => {
	// Opus, ERNDL-1295 review round 2: the stop queued behind a start under way killed the worker whose link the route
	// had taken after a retry; the wrap's route end closed 30 ms later, the recover asked meanwhile found the address
	// linked, and the holder stayed failed.
	it("a retry while a stop waits for a start under way leaves the holder live, also behind a wrap closing late", async (t) => {
		const { running } = await server(t, [{ name: "test.slow-bridge", facet: slowBridge }], HELD);
		const { runtime } = running;
		const scripts = runtime.workerScripts;
		const reading = Promise.withResolvers<void>();
		const release = Promise.withResolvers<void>();
		let reads = 0;
		runtime.workerScripts = async (ctx) => {
			const current = await scripts(ctx);
			if (++reads === 1) {
				reading.resolve();
				await release.promise;
			}
			return current;
		};
		const id = "slow";
		const holder = runtime.host.hold(Held, { session: id }, context);
		t.after(() => holder.release());
		await reading.promise;
		const runner = (await running.runner.now(context)) ?? assert.fail("no runner");
		const stopped = runner.stop(id);
		runner.retry(id);
		release.resolve();
		await stopped;
		await until(holder.state, (state) => state.kind === "live", within("the holder live", context));
	});

	// Astra, ERNDL-1295 review round 2 (must 2): a stop counted its exit while a wrap still held the start's result; the
	// recover asked then found the route resolving, and the route then took the dead link.
	for (const order of ["stop, retry", "stop, the last holder's release, a new hold", "a crash, an apply"] as const) {
		it(`a start result a wrap returns late, after ${order}: the holder goes live with no further retry`, async (t) => {
			const entered = Promise.withResolvers<void>();
			const gate = Promise.withResolvers<void>();
			t.after(() => gate.resolve());
			const { running } = await server(t, [{ name: "test.late", facet: late(entered, gate) }], HELD);
			const id = "late";
			let holder = running.runtime.host.hold(Held, { session: id }, context);
			t.after(() => holder.release());
			await entered.promise;
			const runner = (await running.runner.now(context)) ?? assert.fail("no runner");
			if (order === "a crash, an apply") {
				const first = runner.state()[id];
				assert.ok(first !== undefined && first.status !== "failed");
				process.kill(first.pid, "SIGKILL");
				await eventually(
					() => runner.state()[id],
					(state) => state?.status === "failed",
				);
				assert.equal((await running.runtime.apply(context)).stopped, undefined);
			} else {
				const stopped = runner.stop(id);
				if (order === "stop, retry") runner.retry(id);
				else {
					holder.release();
					holder = running.runtime.host.hold(Held, { session: id }, context);
				}
				await stopped;
			}
			gate.resolve();
			await until(holder.state, (state) => state.kind === "live", within("the holder live", context));
		});
	}

	// Astra, ERNDL-1295 review round 3 (must 1): a hello arrived and the link closed while the route was installing it;
	// the route found no open link and failed the holder, and a handshake taken as success dropped the only retry.
	it("a link that greeted and closed before the route took it runs the held restart: the holder goes live", async (t) => {
		const hello = Promise.withResolvers<void>();
		const gate = Promise.withResolvers<void>();
		t.after(() => gate.resolve());
		const disconnected = Promise.withResolvers<void>();
		let starts = 0;
		const eof = defineFacet((_host, self) =>
			self.contribute(WorkerRunnerWraps, (inner) => ({
				...passing(inner, []),
				start: async (address, ctx) => {
					const started = await inner.start(address, ctx);
					if (++starts !== 1) return started;
					// The worker's real hello buffered in a memory pair, drained to the route as it takes the link, then
					// the end: the runner's link closed meanwhile.
					const [far, near] = memoryLinkPair();
					let ended = false;
					near.onMessage((message) => started.link.send(message));
					started.link.onMessage((message) => {
						near.send(message);
						hello.resolve();
					});
					near.onClose(() => started.link.close());
					started.link.onClose(() => {
						ended = true;
						disconnected.resolve();
					});
					await gate.promise;
					const link: Link = {
						send: (message) => far.send(message),
						close: () => far.close(),
						onClose: (listener) => far.onClose(listener),
						onMessage: (listener) => {
							far.onMessage(listener);
							if (ended) far.close();
						},
					};
					return { link, refused: () => started.refused() };
				},
			})),
		);
		const { running } = await server(t, [{ name: "test.eof", facet: eof }], HELD);
		const id = "eof";
		const holder = running.runtime.host.hold(Held, { session: id }, context);
		t.after(() => holder.release());
		await hello.promise;
		const runner = (await running.runner.now(context)) ?? assert.fail("no runner");
		const stopped = runner.stop(id);
		runner.retry(id);
		await stopped;
		await disconnected.promise;
		gate.resolve();
		await until(holder.state, (state) => state.kind === "live", within("the holder live", context));
	});

	// Astra, ERNDL-1295 review round 3 (musts 2, 3): a runner replaced after its worker said `ready` but before the route
	// took that worker's link, and a retry after a counted crash, each with the start's result still held by a wrap.
	for (const order of ["the runner replaced", "a crash, then a retry"] as const) {
		for (const stop of [false, true]) {
			const name = stop ? "an explicit stop keeps it stopped until a retry" : "the holder goes live";
			it(`a start result a wrap returns late, after its worker is ready and ${order}: ${name}`, async (t) => {
				const entered = Promise.withResolvers<void>();
				const gate = Promise.withResolvers<void>();
				t.after(() => gate.resolve());
				const builtIn = await builtInCopy(t);
				const { running } = await server(t, [{ name: "test.late", facet: late(entered, gate) }], HELD, builtIn);
				const id = "pending";
				const holder = running.runtime.host.hold(Held, { session: id }, context);
				t.after(() => holder.release());
				const old = (await running.runner.now(context)) ?? assert.fail("no runner");
				await entered.promise;
				const first = await eventually(
					() => old.state()[id],
					(state) => state?.status === "running",
				);
				if (order === "a crash, then a retry") {
					assert.ok(first !== undefined && first.status === "running");
					process.kill(first.pid, "SIGKILL");
					await eventually(
						() => old.state()[id],
						(state) => state?.status === "failed",
					);
					old.retry(id);
					if (stop) await old.stop(id);
				} else {
					if (stop) await old.stop(id);
					await replaceRunner(running, builtIn, old);
				}
				gate.resolve();
				if (stop) {
					await until(
						holder.state,
						(state) => state.kind === "failed" && /suspended/.test(state.cause.error.message),
						within("still suspended", context),
					);
					((await running.runner.now(context)) ?? assert.fail("no runner")).retry(id);
				}
				await until(holder.state, (state) => state.kind === "live", within("the holder live", context));
			});
		}
	}

	// Astra, ERNDL-1295 review round 3 (must 4): the link's callbacks kept the whole start result, a wrap's refusal-only
	// resources with it, for the live worker's life.
	it("a live worker's link keeps nothing a wrap gave only for a refusal", async (t) => {
		let owner: WeakRef<object> | undefined;
		const keeping = defineFacet((_host, self) =>
			self.contribute(WorkerRunnerWraps, (inner) => ({
				...passing(inner, []),
				start: async (address, ctx) => {
					const started = await inner.start(address, ctx);
					const refusing = { refused: () => started.refused() };
					owner = new WeakRef(refusing);
					return { link: started.link, refused: () => refusing.refused() };
				},
			})),
		);
		const { running } = await server(t, [{ name: "test.keeping", facet: keeping }], HELD);
		const holder = running.runtime.host.hold(Held, { session: "kept" }, context);
		t.after(() => holder.release());
		await until(holder.state, (state) => state.kind === "live", within("the holder live", context));
		assert.ok(owner !== undefined && (await collected([owner])), "the live link keeps the refusal's resources");
		assert.equal(holder.state.value.kind, "live");
	});

	// Astra, ERNDL-1295 review round 4: a refused start's link closed late (a native port reports its own close on a
	// queued event) after a retry's newer start had failed, and its held recover started a third worker nobody asked for.
	it("a start that settles after a newer one took its address acts on nothing; a later retry still works", async (t) => {
		const resume = Promise.withResolvers<void>();
		const refused = Promise.withResolvers<void>();
		t.after(() => resume.resolve());
		const events: string[] = [];
		let calls = 0;
		const broker = defineFacet((_host, self) =>
			self.contribute(WorkerRunnerWraps, (inner) => ({
				...passing(inner, []),
				start: async (address, ctx) => {
					const n = ++calls;
					if (n === 1) await resume.promise;
					if (n === 2) {
						events.push("second start rejected");
						throw new Error("the broker is offline");
					}
					const started = await inner.start(address, ctx);
					if (n !== 1) return started;
					// The first start bridged over a native message channel: its close is told on a queued event.
					const { port1, port2 } = new MessageChannel();
					port1.addEventListener("close", () => void events.push("first link closed"), { once: true });
					const near = portLink(port1);
					const far = portLink(port2);
					far.onMessage((message) => started.link.send(message));
					started.link.onMessage((message) => far.send(message));
					far.onClose(() => started.link.close());
					started.link.onClose(() => far.close());
					return {
						link: near,
						refused: () => {
							started.refused();
							refused.resolve();
						},
					};
				},
			})),
		);
		const { running } = await server(t, [{ name: "test.port-bridge", facet: broker }], HELD);
		const runner = (await running.runner.now(context)) ?? assert.fail("no runner");
		const id = "relay";
		const holder = running.runtime.host.hold(Held, { session: id }, context);
		t.after(() => holder.release());
		await eventually(
			() => calls,
			(count) => count === 1,
		);
		// The stop suspends the first start (the runner has no queue for it yet: the wrap holds it before the inner
		// start), and the route refuses that start's link.
		await runner.stop(id);
		resume.resolve();
		await refused.promise;
		// The retry is the intent held against the first start, whose link's close is not told yet; it lifts the stop,
		// and its start (the second) fails first.
		runner.retry(id);
		await eventually(
			() => events,
			(seen) => seen.includes("first link closed") && seen.includes("second start rejected"),
		);
		await new Promise((resolve) => setTimeout(resolve, 100));
		assert.equal(calls, 2, "the first start's late close started another worker");
		assert.equal(holder.state.value.kind, "failed");
		// The control: a retry asked now restarts the session.
		runner.retry(id);
		await until(holder.state, (state) => state.kind === "live", within("live after the retry", context));
		assert.equal(calls, 3);
	});

	it("the control: stop, retry, a second stop while the start result is held: the session stays stopped", async (t) => {
		const entered = Promise.withResolvers<void>();
		const gate = Promise.withResolvers<void>();
		t.after(() => gate.resolve());
		const { running } = await server(t, [{ name: "test.late", facet: late(entered, gate) }], HELD);
		const id = "control";
		const holder = running.runtime.host.hold(Held, { session: id }, context);
		t.after(() => holder.release());
		await entered.promise;
		const runner = (await running.runner.now(context)) ?? assert.fail("no runner");
		const stopped = runner.stop(id);
		runner.retry(id);
		await runner.stop(id);
		await stopped;
		gate.resolve();
		await until(
			holder.state,
			(state) => state.kind === "failed" && /suspended/.test(state.cause.error.message),
			within("the holder suspended", context),
		);
		await new Promise((resolve) => setTimeout(resolve, 100));
		assert.equal(runner.state()[id], undefined, "nothing started it again");
		runner.retry(id);
		await until(holder.state, (state) => state.kind === "live", within("live after the retry", context));
	});
});

describe("the runner the server uses", () => {
	// Decided in review round 4 (Astra B1): a second runner that sorted first took over the route while the first one
	// still ran a held worker, which the status then left out. One runner; how workers run changes by wraps.
	it("is the one runner with the wraps over it: a wrap sees every start and the apply's reload, composed once", async (t) => {
		const seen: string[] = [];
		let composed = 0;
		const wrapping = defineFacet((_host, self) =>
			self.contribute(WorkerRunnerWraps, (inner) => {
				composed++;
				return passing(inner, seen);
			}),
		);
		// Made-up sessions: without the sessions plugin, which stops the worker of a session that is no workspace.
		const { running } = await server(t, [{ name: "test.wrap", facet: wrapping }], HELD, await builtInCopy(t));
		const one = await startOne(running);
		const two = await startOne(running);
		await running.runtime.apply(context);
		assert.deepEqual(seen, [`start ${one}`, `start ${two}`, "reload"]);
		assert.equal(composed, 1, "composed once for the one runner and its wraps");
		assert.deepEqual(Object.keys((await running.runner.now(context))?.state() ?? {}).sort(), [one, two].sort());
	});

	it("reports a second runner as a conflict naming both plugins, and does not use it", async (t) => {
		const refusing: WorkerRunner = {
			start: () => Promise.reject(new Error("the second runner was used")),
			stop: async () => {},
			retry: () => {},
			remove: async () => {},
			stored: async () => [],
			state: () => ({}),
			pids: () => [],
			reload: async () => ({ hosts: [] }),
		};
		const second = defineFacet((_host, self) => self.contribute(WorkerRunners, refusing));
		const { running, errors } = await server(t, [{ name: "test.runner", facet: second }], HELD);
		await startOne(running);
		const conflicts = errors.flatMap(({ kind, error }) =>
			kind === "host" && error.kind === "registry_conflict" ? [error] : [],
		);
		assert.equal(conflicts.length, 1);
		assert.equal(conflicts[0]?.registry, WorkerRunners.name);
		assert.deepEqual(conflicts[0]?.plugins, ["@earendil-works/p4-runner", "test.runner"]);
	});
});

describe("the apply", () => {
	// D136 amendment: an apply first waits for the bases' records (the first one starts them); its caller leaving ends
	// that wait, and the next apply records and answers.
	it("waits for the bases' records first, a wait its caller's context ends; the next apply answers", async (t) => {
		const running = await testServer({}, context);
		t.after(() => running.close(context));
		const leaving = new AbortController();
		leaving.abort(new Error("the caller left"));
		await assert.rejects(running.apply(withAbortSignal(leaving.signal, context)), /the caller left/);
		const applied = await running.apply(context);
		assert.equal(applied.stopped, undefined);
		assert.deepEqual(applied.comparison, { kind: "compared" });
		assert.deepEqual(applied.restartNeeded, []);
	});

	/** A test server with the runner's `reload` held at its first call until `finish` resolves. */
	async function heldReload(t: TestContext) {
		const running = await testServer({}, context);
		t.after(() => running.close(context));
		const runners = (await running.host.registry(WorkerRunners, context)).value;
		assert.ok(runners !== undefined);
		const reload = runners.reload.bind(runners);
		const reached = Promise.withResolvers<void>();
		const finish = Promise.withResolvers<void>();
		t.after(() => finish.resolve());
		let first = true;
		t.mock.method(runners, "reload", async (ctx: Context) => {
			const result = await reload(ctx);
			if (first) {
				first = false;
				reached.resolve();
				await finish.promise;
			}
			return result;
		});
		return { running, reached, finish };
	}

	// Review of the perf pass (Astra, ERNDL-1060): apply A's workers step was delayed, an edit, apply B finished, then A:
	// both reported success, the page went back to A's code, nothing was dirty, and a third apply did not repair it.
	it("runs one build and rollout at a time: a newer apply is not undone by an older one finishing late", async (t) => {
		const { running, reached, finish } = await heldReload(t);
		const file = join(running.userRoot, "race.web.ts");
		const write = (said: string) => writeFile(file, `export default { setup() { globalThis.said = "${said}"; } };`);
		await write("a");
		await until(running.plugins, ({ dirty, set }) => set || dirty.includes("race"), context);
		const scripts = await running.host.get(WebScripts, {}, context);
		t.after(() => scripts.release());
		const older = running.apply(context);
		await reached.promise;
		await write("b");
		await until(running.plugins, ({ dirty }) => dirty.includes("race"), context);
		// Round 2 (Astra): the newer apply reads what is dirty when it builds; while the older one is held it reads nothing.
		const reads = t.mock.getter(running.plugins, "value");
		const newer = running.apply(context);
		// Unheld, it reads within this turn's microtasks.
		await tick();
		const read = reads.mock.callCount();
		reads.mock.restore();
		finish.resolve();
		assert.equal(read, 0, "the newer apply started while the older one was held");
		assert.equal((await older).stopped, undefined);
		assert.equal((await newer).stopped, undefined);
		assert.deepEqual(running.plugins.value.dirty, []);
		const shown = combinedOf(scripts.scripts.value);
		const headers = { authorization: `Bearer ${running.token(ANN)}` };
		const combined = await (await fetch(`http://127.0.0.1:${running.port}${shown}`, { headers })).text();
		assert.equal(/said\s*=\s*"(\w+)"/.exec(combined)?.[1], "b");
		await running.apply(context);
		assert.equal(combinedOf(scripts.scripts.value), shown);
	});

	// Round 2 (Astra): a queued apply whose caller left waited for the one before it, and built once its turn came.
	it("lets a queued apply's caller stop waiting: its apply builds nothing, the next one still waits", async (t) => {
		const { running, reached, finish } = await heldReload(t);
		const first = running.apply(context);
		await reached.promise;
		const controller = new AbortController();
		const second = running.apply(withAbortSignal(controller.signal, context));
		controller.abort(new Error("the caller left"));
		// It rejects at the abort, while the first apply is still held.
		const settled = await Promise.race([
			second.then(
				() => "applied",
				(error: Error) => error.message,
			),
			tick(),
		]);
		assert.equal(settled, "the caller left");
		const reads = t.mock.getter(running.plugins, "value");
		const third = running.apply(context);
		// Unheld, it reads within this turn's microtasks.
		await tick();
		const read = reads.mock.callCount();
		reads.mock.restore();
		finish.resolve();
		assert.equal(read, 0, "the third apply started while the first was held");
		assert.equal((await first).stopped, undefined);
		assert.equal((await third).stopped, undefined);
	});
});

/** The combined file of the set a scripts object shows (read after an apply: the page surface built). */
function combinedOf(
	state: { readonly kind: "building" } | { readonly kind: "built"; readonly set: { readonly combined: string } },
): string {
	if (state.kind !== "built") throw new Error("the page surface shows no set yet");
	return state.set.combined;
}
