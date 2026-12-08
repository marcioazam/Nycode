// The shared harness of the sessions plugin's worker suite (the `*.test.ts` files of this directory): the sessions
// server each test starts from, the worker linked to it (`workerOf`, `nextWorker`), the tasks the tests store
// (`Sleeper`, `FixedSleeper`, `Counted`, `Holder`), the test's worker facet (`parts`, its interface-wide part over the
// devices and its `SessionAgents`), and `holdMembersFollow` (the first worker's follow of the members held back).
// Importing this module registers the suite's `beforeEach`/`afterEach`.

import { afterEach, beforeEach, type TestContext } from "node:test";
import {
	BACKGROUND_CONTEXT as context,
	contribute,
	defineFacet,
	type Link,
	untilAborted,
	type Writable,
} from "@earendil-works/p4/v1";
import {
	defineExtension,
	defineTask,
	type HarnessPart,
	HarnessPlugins,
	thingHarness,
} from "@earendil-works/p4/v1/worker";
import { binaryCodec } from "@nycode/chord";
import { type HarnessWorld, harnessWorld, type WorldOptions } from "../../../harness/test/world.ts";
import { DEVICES, Device, Local } from "../../../things/test/kinds/interface/devices.ts";
import { OwnAgent } from "../../contract.ts";
import { SessionAgents, type SessionAgentsMap } from "../../contract.worker.ts";
import sessionsWorker from "../../worker.ts";
import { SESSIONS, type SessionsServer, sessionsServer, WITH_MACHINES } from "../sessions.ts";

export let s: SessionsServer;
export let w: HarnessWorld | undefined;
/** Workers stopped for a next one on their store: removed after it. */
export const stopped: HarnessWorld[] = [];

/** Records `world` as the current worker the after-each closes (what a test's own `harnessWorld` became). */
export function setW(world: HarnessWorld | undefined): void {
	w = world;
}

beforeEach(async () => {
	s = await sessionsServer(context, [DEVICES, ...WITH_MACHINES]);
});

afterEach(async () => {
	await w?.close(context);
	w = undefined;
	for (const last of stopped.splice(0)) await last.close(context);
	await s.close();
});

/** What the interface-wide part was last called with, by thing. */
export const called = { devices: [] as string[] };

/** The subagents the test names in `SessionAgents`. */
export let named: Writable<SessionAgentsMap> | undefined;

/** A sleep an hour ahead (stored work with a deadline). */
export const Sleeper = defineTask<null, { phase: "sleep" } | { phase: "end" }, null>({
	name: "test.sleeper",
	version: 1,
	initial: () => ({ phase: "sleep" }),
	phases: {
		sleep: (_task, runtime, ctx) => runtime.sleepUntil(runtime.now() + 3_600_000, { phase: "end" }, ctx),
		end: (_task, runtime, ctx) =>
			runtime.commit(() => ({ status: "terminal", outcome: { status: "completed", result: null } }), ctx),
	},
	abort: (_task, runtime, ctx) => runtime.commit(() => ({ status: "terminal", outcome: { status: "aborted" } }), ctx),
});

/** A deadline an hour from the test's start: every `FixedSleeper` sleeps until it. */
export const AT = Date.now() + 3_600_000;

/** A sleep until `AT` (two of them, one after the other, arm the same deadline). */
export const FixedSleeper = defineTask<null, { phase: "sleep" } | { phase: "end" }, null>({
	name: "test.fixed-sleeper",
	version: 1,
	initial: () => ({ phase: "sleep" }),
	phases: {
		sleep: (_task, runtime, ctx) => runtime.sleepUntil(AT, { phase: "end" }, ctx),
		end: (_task, runtime, ctx) =>
			runtime.commit(() => ({ status: "terminal", outcome: { status: "completed", result: null } }), ctx),
	},
	abort: (_task, runtime, ctx) => runtime.commit(() => ({ status: "terminal", outcome: { status: "aborted" } }), ctx),
});

/** How often `Counted`'s first phase ran (in any worker of the test). */
export let counted = 0;

/** Zeroes `counted` for a test that counts the phase's runs. */
export function resetCounted(): void {
	counted = 0;
}

/** A sleep of 300 ms whose first phase counts its runs. */
export const Counted = defineTask<null, { phase: "sleep" } | { phase: "end" }, null>({
	name: "test.counted",
	version: 1,
	initial: () => ({ phase: "sleep" }),
	phases: {
		sleep: (_task, runtime, ctx) => {
			counted++;
			return runtime.sleepUntil(runtime.now() + 300, { phase: "end" }, ctx);
		},
		end: (_task, runtime, ctx) =>
			runtime.commit(() => ({ status: "terminal", outcome: { status: "completed", result: null } }), ctx),
	},
	abort: (_task, runtime, ctx) => runtime.commit(() => ({ status: "terminal", outcome: { status: "aborted" } }), ctx),
});

/** `Holder`'s gates: its phase entered, its abort seen, and the release of its cleanup; how often its phase ran. */
export let holding = {
	entered: Promise.withResolvers<void>(),
	cancelled: Promise.withResolvers<void>(),
	release: Promise.withResolvers<void>(),
	runs: 0,
};

/** Fresh gates for `Holder`. */
export function holdingAnew(): void {
	holding = {
		entered: Promise.withResolvers(),
		cancelled: Promise.withResolvers(),
		release: Promise.withResolvers(),
		runs: 0,
	};
}

/** The effect the interface-wide part gives once it holds a device (a case sets it; none by default). */
let deviceEffect: HarnessPart["effect"];

/** Sets the effect the interface-wide part gives once it holds a device. */
export function setDeviceEffect(effect: HarnessPart["effect"]): void {
	deviceEffect = effect;
}

/** A task whose phase runs until its invocation is stopped, then holds its cleanup until released (a close joins). */
export const Holder = defineTask<null, { phase: "run" }, null>({
	name: "test.holder",
	version: 1,
	initial: () => ({ phase: "run" }),
	phases: {
		run: async (_task, runtime, ctx) => {
			holding.runs++;
			holding.entered.resolve();
			await untilAborted(ctx);
			holding.cancelled.resolve();
			await holding.release.promise;
			return runtime.commit(() => ({ status: "terminal", outcome: { status: "completed", result: null } }), ctx);
		},
	},
	abort: (_task, runtime, ctx) => runtime.commit(() => ({ status: "terminal", outcome: { status: "aborted" } }), ctx),
});

/** The test's worker facet: the device kind registered, a part over the interface, the sleeper. */
export const parts = defineFacet((_host, self) => {
	thingHarness(self, Local);
	thingHarness(self, Device, (things) => {
		called.devices = things.map(({ thing }) => thing);
		return things.length > 0 && deviceEffect !== undefined ? { effect: deviceEffect } : {};
	});
	self.contribute(HarnessPlugins, [
		defineExtension({ name: "test.sleeps", tasks: [Sleeper, FixedSleeper, Counted, Holder] }),
	]);
	contribute(_host, "test.subagents", (object) => {
		named = object.writable<SessionAgentsMap>(new Map());
		object.contribute(SessionAgents, named);
	});
});

/**
 * Session `session`'s worker, linked to the sessions server, as the current worker the base records; with `at`, on the
 * store a stopped worker left (the next worker); with `options`, the harness world's own.
 */
export async function workerOf(session: string, at?: string, options: WorldOptions = {}): Promise<HarnessWorld> {
	w = await harnessWorld(context, {
		session: false,
		sessionId: session,
		server: s.n.host,
		facets: [
			{ name: SESSIONS, facet: sessionsWorker },
			{ name: "test.parts", facet: parts },
		],
		...(at === undefined ? {} : { at }),
		...options,
	});
	s.current.set(session, w.host.incarnation);
	return w;
}

/** Stops the current worker (as its close does) and starts the next one on its store: a worker after a restore. */
export async function nextWorker(session: string): Promise<HarnessWorld> {
	const last = w!;
	await last.stop(context);
	stopped.push(last);
	return workerOf(session, last.path);
}

/**
 * Holds back every frame the first worker sends the server from its first follow of an `OwnAgent` member on, in order,
 * until `release`; the server's frames still reach the worker (a denial among them). A later worker's link is not held.
 */
export function holdMembersFollow(t: TestContext): { readonly reached: Promise<void>; release(): void } {
	const reached = Promise.withResolvers<void>();
	let release = () => {};
	/** Whether the first worker's link was accepted. */
	let first = false;
	const accept = s.n.host.accept.bind(s.n.host);
	t.mock.method(
		s.n.host,
		"accept",
		(to: Link, ...rest: Parameters<typeof accept> extends [Link, ...infer R] ? R : never) => {
			if (first) return accept(to, ...rest);
			first = true;
			const gated: Link = {
				send: (bytes) => to.send(bytes),
				onMessage: (listener) => {
					/** The worker's holds of `OwnAgent`. */
					const holds = new Set<number>();
					const held: Uint8Array[] = [];
					let state: "open" | "holding" | "released" = "open";
					release = () => {
						state = "released";
						for (const bytes of held.splice(0)) listener(bytes);
					};
					to.onMessage((bytes) => {
						const message = binaryCodec.decode(bytes);
						if (message.kind === "hold" && message.type === OwnAgent.name) holds.add(message.hold);
						if (
							state === "open" &&
							message.kind === "follow" &&
							holds.has(message.hold) &&
							message.members.length > 0
						) {
							state = "holding";
							reached.resolve();
						}
						if (state === "holding") held.push(bytes);
						else listener(bytes);
					});
				},
				onClose: (listener) => to.onClose(listener),
				close: () => to.close(),
			};
			return accept(gated, ...rest);
		},
	);
	return { reached: reached.promise, release: () => release() };
}
