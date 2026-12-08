// The harness on a session's worker, its end and restarts (`runtime.ts`, `worker.ts`; target §6, §19): the
// session's work ended freezes the work — Durable closed, the worker stopped, sends refused — and a new worker
// resumes; a worker restart resumes the stored run; deadlines at a restart resume nothing before work resumes; the
// runner's idle stop; a withdrawn holding uninstalls the kinds.

import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
	BACKGROUND_CONTEXT as context,
	defineFacet,
	defineThing,
	isChordError,
	obj,
	until,
	untilAborted,
} from "@earendil-works/p4/v1";
import {
	defineExtension,
	defineTask,
	defineTool,
	fauxAssistantMessage,
	fauxText,
	fauxToolCall,
	HarnessPlugins,
	type HarnessSession,
	ROOT_CONVERSATION_ID,
	SessionSettings,
	WorkerRuntime,
} from "@earendil-works/p4/v1/worker";
import { eventually, within } from "../../../../../test/until.ts";
import runnerWorker from "../../../../runner/worker.ts";
import {
	CHOICE,
	FAUX,
	type HarnessWorld,
	harnessWorld,
	holdingOf,
	ModelProviderKind,
	PROVIDER,
	partFacet,
	SETTINGS,
} from "../../world.ts";
import {
	entered,
	extensions,
	Napper,
	Sleeper,
	settled,
	settledFor,
	submitRun,
	toolsWorld,
	transcript,
} from "./shared.ts";

let world: HarnessWorld | undefined;

afterEach(async () => {
	await world?.close(context);
	world = undefined;
});

/** A `HarnessPlugins` extension with the napper's task. */
const napping = {
	name: "test.napping",
	facet: defineFacet((_host, self) =>
		self.contribute(HarnessPlugins, [defineExtension({ name: "test.napping", tasks: [Napper] })]),
	),
};

/** The runner plugin on the worker: it stops the worker once idle for its idle time. */
const RUNNER = { name: "@earendil-works/p4-runner", facet: runnerWorker };

/** A task that sleeps until its input (an epoch time), then ends. */
const SleepUntil = defineTask<number, { phase: "sleep" } | { phase: "end" }, null>({
	name: "test.sleep-until",
	version: 1,
	initial: () => ({ phase: "sleep" }),
	phases: {
		sleep: (task, runtime, ctx) => runtime.sleepUntil(task.input, { phase: "end" }, ctx),
		end: (_task, runtime, ctx) =>
			runtime.commit(() => ({ status: "terminal", outcome: { status: "completed", result: null } }), ctx),
	},
	abort: (_task, runtime, ctx) => runtime.commit(() => ({ status: "terminal", outcome: { status: "aborted" } }), ctx),
});

describe("the session's work ended", () => {
	// Restored, a new worker resumes the run mid-tool and the queued input.
	it("freezes the work: Durable closed, the worker stopped, sends refused; a new worker resumes", async () => {
		const first = await toolsWorld();
		world = first;
		const harness = await first.harness(context);
		const id = await submitRun(harness, "r-frozen");
		await entered.promise;
		// Queued behind the run (a follow-up): kept across the archive.
		const queued = await harness.submit(undefined, { text: "and then", requestId: "r-queued" }, context);
		first.settle({ ...SETTINGS, ended: true });
		await eventually(
			() => first.closes(),
			(count) => count === 1,
		);
		await assert.rejects(
			harness.submit(undefined, { text: "again", requestId: "r-again" }, context),
			(error) => isChordError(error, "forbidden") && /work ended/.test(error.message),
		);
		// Closed: Durable takes no further work.
		await assert.rejects(harness.durable.inspect(context));
		await first.stop(context);
		// Restored: the next worker opens the store and resumes where the work was (the interrupted call answered as
		// interrupted, the run to its answer, then the queued input).
		FAUX.setResponses([fauxAssistantMessage([fauxText("done")]), fauxAssistantMessage([fauxText("then")])]);
		world = await toolsWorld({ at: first.path });
		try {
			const resumed = await world.harness(context);
			assert.equal(await settled(resumed, id), "done");
			assert.equal(await settled(resumed, queued), "done");
			assert.deepEqual((await transcript(resumed)).answers.slice(-2), ["done", "then"]);
		} finally {
			await first.close(context);
		}
	});

	it("runs nothing after the end on a harness not resumed yet: a background task waits for the restore", async () => {
		const plugin = {
			name: "test.napping",
			facet: defineFacet((_host, self) =>
				self.contribute(HarnessPlugins, [defineExtension({ name: "test.napping", tasks: [Napper] })]),
			),
		};
		// No holding yet: the harness waits for it, so nothing resumed.
		const first = await harnessWorld(context, { settings: SETTINGS, facets: [plugin] });
		world = first;
		const harness = await first.harness(context);
		const task = await harness.durable.commit(
			(tx) =>
				tx.createTask(Napper, null, {
					ownership: { kind: "conversation" },
					conversationId: ROOT_CONVERSATION_ID,
					background: true,
				}),
			context,
		);
		assert.equal((await harness.durable.inspect(context)).scheduling, "paused");
		first.settle({ ...SETTINGS, ended: true });
		await eventually(
			() => first.closes(),
			(count) => count === 1,
		);
		await first.stop(context);
		// The next worker, before it resumes: the task never ran (it would be asleep or done).
		world = await harnessWorld(context, { settings: SETTINGS, facets: [plugin], at: first.path });
		try {
			const next = await world.harness(context);
			const inspected = await next.durable.inspect(context);
			assert.deepEqual(
				[inspected.scheduling, inspected.tasks.find(({ record }) => record.id === task)?.state.kind],
				["paused", "pending"],
			);
			world.hold(holdingOf({ [ModelProviderKind.name]: [PROVIDER] }));
			await eventually(
				() => next.durable.getTask(task, context),
				(record) => record?.state.status === "terminal",
			);
		} finally {
			await first.close(context);
		}
	});

	it("resumes nothing when the work ended while the harness waited for readiness", async (t) => {
		// No holding: the harness and a send wait for it.
		world = await harnessWorld(context, { settings: SETTINGS });
		const harness = await world.harness(context);
		const resume = t.mock.method(harness.durable, "resume");
		// The end's close held, so a resume made at readiness's end would still reach an open Durable.
		const closing = Promise.withResolvers<void>();
		const release = Promise.withResolvers<void>();
		const close = harness.durable.close.bind(harness.durable);
		t.mock.method(harness.durable, "close", async (...args: Parameters<typeof close>) => {
			closing.resolve();
			await release.promise;
			return close(...args);
		});
		try {
			const pending = harness.submit(undefined, { text: "while waiting", requestId: "r-waiting" }, context);
			world.settle({ ...SETTINGS, ended: true });
			await closing.promise;
			// The send's wait ended with the harness's own (both end at the end): the harness's went on before it.
			await assert.rejects(pending, (error) => isChordError(error, "forbidden") && /work ended/.test(error.message));
			assert.equal(resume.mock.callCount(), 0);
		} finally {
			release.resolve();
		}
	});

	it("ends a send's wait for readiness at the end: refused at once, not after the ready bound", async () => {
		// No holding: a send waits for it (up to the ready bound, 10 s).
		world = await harnessWorld(context, { settings: SETTINGS });
		const harness = await world.harness(context);
		const pending = harness.submit(undefined, { text: "while waiting", requestId: "r-waiting" }, context);
		world.settle({ ...SETTINGS, ended: true });
		// A deadline for the refusal well inside the ready bound: past it, the end didn't end the wait.
		const deadline = Promise.withResolvers<"still waiting">();
		const timer = setTimeout(() => deadline.resolve("still waiting"), 2_000);
		try {
			const outcome = await Promise.race([
				pending.then(
					() => "sent",
					(error: unknown) =>
						isChordError(error, "forbidden") && /work ended/.test(error.message) ? "refused" : error,
				),
				deadline.promise,
			]);
			assert.equal(outcome, "refused");
		} finally {
			clearTimeout(timer);
		}
	});

	// Astra, ERNDL-1250 close delta: a restore while the close waited for a tool's cleanup made the settings follower
	// commit to the closed Durable.
	for (const replay of ["safe", "unsafe"] as const) {
		it(`stays ended for this Durable's life: a restore during the close writes nothing (${replay} tool)`, async () => {
			let calls = 0;
			const entered = Promise.withResolvers<void>();
			const cancelled = Promise.withResolvers<void>();
			const cleanup = Promise.withResolvers<void>();
			const Echo = defineThing("test.echo", { version: 1, ticks: {}, input: obj({}) });
			const echo = defineTool({
				name: "echo_call",
				description: "Records a call.",
				direct: true,
				replay,
				parameters: obj({}),
				execute: async (_args, _api, ctx) => {
					const call = ++calls;
					if (call === 1) {
						entered.resolve();
						await untilAborted(ctx);
						cancelled.resolve();
						await cleanup.promise;
					}
					return { output: [{ type: "text", text: `call ${call}` }] };
				},
			});
			const worldAt = (at?: string) =>
				harnessWorld(context, {
					settings: SETTINGS,
					holding: holdingOf({ [ModelProviderKind.name]: [PROVIDER], [Echo.name]: [] }),
					facets: [partFacet("test.echo", Echo, () => ({ tools: [echo] }))],
					...(at === undefined ? {} : { at }),
				});
			const first = await worldAt();
			world = first;
			try {
				const harness = await first.harness(context);
				FAUX.setResponses([fauxAssistantMessage([fauxToolCall("echo_call", {})], { stopReason: "toolUse" })]);
				const running = await harness.submit(undefined, { text: "call", requestId: "r-call" }, context);
				await entered.promise;
				const queued = await harness.submit(undefined, { text: "after it", requestId: "r-after" }, context);
				first.settle({ ...SETTINGS, ended: true });
				await cancelled.promise;
				// Restored while the close waits for the tool: new settings, which this harness must not write.
				first.settle({ ...SETTINGS, model: { ...CHOICE, thinking: "high" } });
				await assert.rejects(
					harness.submit(undefined, { text: "late", requestId: "r-late" }, context),
					(error) => isChordError(error, "forbidden") && /work ended/.test(error.message),
				);
				cleanup.resolve();
				await eventually(
					() => first.closes(),
					(count) => count === 1,
				);
				assert.deepEqual(
					first.errors.filter((error) => error.kind === "routine_failed"),
					[],
				);
				await first.stop(context);
				FAUX.setResponses([fauxAssistantMessage("resumed"), fauxAssistantMessage("after")]);
				world = await worldAt(first.path);
				const resumed = await world.harness(context);
				assert.equal(await settled(resumed, running), "done");
				assert.equal(await settled(resumed, queued), "done");
				assert.equal(calls, replay === "safe" ? 2 : 1);
			} finally {
				cleanup.resolve();
				if (world !== first) await first.close(context);
			}
		});
	}

	// Astra, ERNDL-1250 worker-end recheck: the end step and the harness's own close each stopped a part's `again`.
	it("ends a running part effect at the end and stops each part's again subscription once", async () => {
		const Effects = defineThing("test.effects", { version: 1, ticks: {}, input: obj({}) });
		const started = Promise.withResolvers<void>();
		const cancelled = Promise.withResolvers<void>();
		const finish = Promise.withResolvers<void>();
		let runs = 0;
		let stops = 0;
		world = await harnessWorld(context, {
			settings: SETTINGS,
			holding: holdingOf({ [Effects.name]: [] }),
			facets: [
				partFacet("test.effects", Effects, () => ({
					again: () => () => void stops++,
					effect: async (_effects, ctx) => {
						runs++;
						started.resolve();
						await untilAborted(ctx);
						cancelled.resolve();
						await finish.promise;
					},
				})),
			],
		});
		try {
			await world.harness(context);
			await started.promise;
			world.settle({ ...SETTINGS, ended: true });
			await cancelled.promise;
			// Restored and given again while it ends: nothing starts.
			world.settle(SETTINGS);
			world.hold(holdingOf({ [Effects.name]: [] }));
			finish.resolve();
			await eventually(
				() => world!.closes(),
				(count) => count === 1,
			);
			await world.stop(context);
			assert.deepEqual([runs, stops], [1, 1]);
		} finally {
			finish.resolve();
		}
	});

	// Astra, ERNDL-1250 worker-end recheck: a worker whose session had ended before it started still started a part's
	// effect (a part's migration) on that harness.
	it("starts no part effect when the work has ended before the harness opened", async () => {
		const Effects = defineThing("test.effects", { version: 1, ticks: {}, input: obj({}) });
		let calls = 0;
		world = await harnessWorld(context, {
			settings: { ...SETTINGS, ended: true },
			holding: holdingOf({ [Effects.name]: [] }),
			facets: [partFacet("test.effects", Effects, () => ({ effect: async () => void calls++ }))],
		});
		await eventually(
			() => world!.closes(),
			(count) => count === 1,
		);
		assert.equal(calls, 0);
	});

	it("closes Durable and stops the worker when the work has ended before the harness opened", async () => {
		world = await harnessWorld(context, { settings: { ...SETTINGS, ended: true }, holding: holdingOf({}) });
		await world.harness(context);
		await eventually(
			() => world!.closes(),
			(count) => count === 1,
		);
	});

	// Astra, ERNDL-1250 close delta: a send whose lookup returned after the end and a restore fell through to Durable's
	// plain "Session is closed".
	it("refuses, typed, a send whose conversation lookup returns after the end and a restore", async (t) => {
		world = await harnessWorld(context, { settings: SETTINGS, holding: holdingOf({}) });
		const harness = await world.harness(context);
		const looked = Promise.withResolvers<void>();
		const unblock = Promise.withResolvers<void>();
		const root = harness.durable.root.bind(harness.durable);
		t.mock.method(harness.durable, "root", async (...args: Parameters<typeof root>) => {
			const target = await root(...args);
			looked.resolve();
			await unblock.promise;
			return target;
		});
		try {
			const pending = harness.submit(undefined, { text: "across the end", requestId: "r-across" }, context);
			await looked.promise;
			world.settle({ ...SETTINGS, ended: true });
			await eventually(
				() => world!.closes(),
				(count) => count === 1,
			);
			world.settle(SETTINGS);
			unblock.resolve();
			await assert.rejects(pending, (error) => isChordError(error, "forbidden") && /work ended/.test(error.message));
		} finally {
			unblock.resolve();
		}
	});

	// Astra, ERNDL-1250 non-core round: a send whose conversation lookup returned after the end was submitted and ran.
	it("refuses a send whose conversation lookup returns after the work ended", async (t) => {
		world = await harnessWorld(context, { holding: holdingOf({}), settings: SETTINGS });
		const harness = await world.harness(context);
		const looked = Promise.withResolvers<void>();
		const unblock = Promise.withResolvers<void>();
		const root = harness.durable.root.bind(harness.durable);
		t.mock.method(harness.durable, "root", async (...args: Parameters<typeof root>) => {
			const target = await root(...args);
			looked.resolve();
			await unblock.promise;
			return target;
		});
		const pending = harness.submit(undefined, { text: "across the end", requestId: "r-across" }, context);
		await looked.promise;
		world.settle({ ...SETTINGS, ended: true });
		await until(
			await world.host.registry(SessionSettings, context),
			(value) => value?.ended === true,
			within("the end", context),
		);
		unblock.resolve();
		await assert.rejects(pending, (error) => isChordError(error, "forbidden") && /work ended/.test(error.message));
	});
});

describe("a worker restart", () => {
	it("resumes the stored run to its answer, and a subagent's stored task of an always-installed extension", async () => {
		const first = await toolsWorld({ facets: [napping] });
		world = first;
		const harness = await first.harness(context);
		// A subagent's conversation, owned by a task of the root; the napper runs in it.
		const { child, napper } = await harness.durable.commit(async (tx) => {
			const owner = await tx.createTask(Sleeper, null, {
				ownership: { kind: "conversation" },
				conversationId: ROOT_CONVERSATION_ID,
			});
			const child = (await tx.createConversation({ ownership: { kind: "task", taskId: owner } })).id;
			const napper = await tx.createTask(Napper, null, {
				ownership: { kind: "conversation" },
				conversationId: child,
			});
			return { child, napper };
		}, context);
		const names = (await (await harness.durable.conversation(child, context))!.agent(context)).extensions.map(
			({ name }) => name,
		);
		assert.ok(names.includes("test.napping") && names.includes("fit-images"), names.join());
		const id = await submitRun(harness, "r-restart");
		await entered.promise;
		await first.stop(context);
		world = await toolsWorld({ facets: [napping], at: first.path });
		try {
			const resumed = await world.harness(context);
			assert.equal(await settled(resumed, id), "done");
			assert.equal((await transcript(resumed)).answers.at(-1), "done");
			await eventually(
				() => resumed.durable.commit((tx) => tx.task(napper), context),
				(task) => task?.state.status === "terminal",
			);
		} finally {
			await first.close(context);
		}
	});
});

describe("deadlines at a restart", () => {
	it("resume nothing before work resumes: a due sleep waits for the holding", async () => {
		const first = await harnessWorld(context, { session: false, facets: [napping] });
		world = first;
		const harness = await first.harness(context);
		const napper = await harness.durable.commit(
			(tx) =>
				tx.createTask(Napper, null, { ownership: { kind: "conversation" }, conversationId: ROOT_CONVERSATION_ID }),
			context,
		);
		await until(harness.deadline, ({ at }) => at !== undefined, context);
		await first.stop(context);
		world = await harnessWorld(context, { facets: [napping], at: first.path });
		try {
			const resumed = await world.harness(context);
			const status = async () => (await resumed.durable.commit((tx) => tx.task(napper), context))?.state.status;
			// Past the nap's deadline, with no holding yet: the sleep stays.
			await settledFor(500);
			assert.equal(await status(), "sleeping");
			world.hold(holdingOf({}));
			world.settle(SETTINGS);
			await eventually(status, (state) => state === "terminal");
		} finally {
			await first.close(context);
		}
	});
});

describe("the runner's idle stop", () => {
	// Astra, ERNDL-1250 worker-end recheck: the idle stop's timer, armed before the worker started ending, fired and
	// stopped it while its end still owed a step; an idle worker that isn't ending still stops.
	it("never stops an ending worker, a timer armed before the end included; an idle one stops", async () => {
		const idleMs = 100;
		world = await harnessWorld(context, { session: false, idleMs, facets: [RUNNER] });
		await world.harness(context);
		const runtime = (await world.host.registry(WorkerRuntime, context)).value;
		// Idle from the start (nothing held or busy): the idle stop's timer is armed; the end comes before it fires.
		const step = Promise.withResolvers<void>();
		runtime.atEnd(() => step.promise);
		runtime.end();
		await settledFor(idleMs * 5);
		assert.equal(world.closes(), 0, "the idle stop stood down: the end owes its step");
		step.resolve();
		await eventually(
			() => world!.closes(),
			(count) => count === 1,
		);
		// The control: an idle worker that isn't ending stops after its idle time.
		await world.close(context);
		world = await harnessWorld(context, { session: false, idleMs, facets: [RUNNER] });
		await world.harness(context);
		await eventually(
			() => world!.closes(),
			(count) => count === 1,
		);
	});

	it("waits while a sleep is armed, and stops the worker once none is", async () => {
		const plugin = defineFacet((_host, self) =>
			self.contribute(HarnessPlugins, [defineExtension({ name: "test.sleeps", tasks: [Sleeper] })]),
		);
		const idleMs = 100;
		world = await harnessWorld(context, {
			session: false,
			idleMs,
			facets: [{ name: "test.plugin", facet: plugin }, RUNNER],
		});
		const harness = await world.harness(context);
		const sleeper = await harness.durable.commit(
			(tx) =>
				tx.createTask(Sleeper, null, { ownership: { kind: "conversation" }, conversationId: ROOT_CONVERSATION_ID }),
			context,
		);
		await until(harness.deadline, ({ at }) => at !== undefined, context);
		// Several idle times pass with every task parked: the armed sleep keeps the worker.
		await settledFor(idleMs * 5);
		assert.equal(world.closes(), 0);
		await harness.durable.abortTask(sleeper, context);
		await eventually(
			() => world!.closes(),
			(count) => count === 1,
		);
	});

	it("stops a worker once its last sleep ran", async () => {
		const plugin = defineFacet((_host, self) =>
			self.contribute(HarnessPlugins, [defineExtension({ name: "test.sleeps", tasks: [SleepUntil] })]),
		);
		world = await harnessWorld(context, {
			session: false,
			idleMs: 50,
			facets: [{ name: "test.plugin", facet: plugin }, RUNNER],
		});
		const harness = await world.harness(context);
		await harness.durable.commit(
			(tx) =>
				tx.createTask(SleepUntil, Date.now() + 100, {
					ownership: { kind: "conversation" },
					conversationId: ROOT_CONVERSATION_ID,
				}),
			context,
		);
		await until(harness.deadline, ({ at }) => at !== undefined, context);
		const closes = world.closes();
		await eventually(
			() => world!.closes(),
			(count) => count > closes,
		);
		assert.equal(harness.deadline.value.at, undefined);
	});
});

describe("a withdrawn holding", () => {
	it("uninstalls the kinds and stops their watches when the holding's plugin goes", async () => {
		const Leased = defineThing("test.leased", { version: 1, ticks: {}, input: obj({}) });
		let stops = 0;
		let session: HarnessSession | undefined;
		world = await harnessWorld(context, {
			holding: holdingOf({ [Leased.name]: [PROVIDER] }),
			settings: SETTINGS,
			facets: [
				partFacet("test.leased", Leased, (_things, given) => {
					session = given;
					return { again: () => () => void stops++ };
				}),
			],
		});
		const harness = await world.harness(context);
		await eventually(
			() => extensions(harness),
			(installed) => installed.some(({ name }) => name === Leased.name),
		);
		await world.reload(
			"test.session",
			context,
			defineFacet(() => {}),
		);
		await eventually(
			() => extensions(harness),
			(installed) => !installed.some(({ name }) => name === Leased.name),
		);
		assert.equal(stops, 1);
		assert.ok((await extensions(harness)).some(({ name }) => name === "fit-images"));
		// A part's session object holds nothing of the withdrawn holding: no things, its workspace only.
		assert.deepEqual([session?.things(Leased), session?.workspace], [[], "w1"]);
	});
});
