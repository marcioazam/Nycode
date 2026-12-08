// The harness on a session's worker, the ready bound and what it lets go of (`runtime.ts`, `worker.ts`;
// target §6, §19): the whole wait bounded by READY_MS, reported; a cancelled caller rejects at once; the holding's
// current value waited for; a part whose ready fails isolated; cancelled submits let go at once, what a kind gave
// before let go once given again, the harness and its session collected once the worker closes.

import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import {
	BACKGROUND_CONTEXT as context,
	defineFacet,
	defineThing,
	local,
	obj,
	type Reference,
	until,
	type Writable,
	withCancel,
} from "@earendil-works/p4/v1";
import {
	againWhen,
	defineTool,
	fauxAssistantMessage,
	type HarnessPart,
	type HarnessSession,
	thingHarness,
} from "@earendil-works/p4/v1/worker";
import { createContextKey, withContextValue } from "@nycode/chord/context";
import { collected, eventually, within } from "../../../../../test/until.ts";
import { READY_MS } from "../../../runtime/runtime.ts";
import {
	FAUX,
	HARNESS,
	type HarnessWorld,
	harnessWorld,
	holdingOf,
	ModelProviderKind,
	PROVIDER,
	partFacet,
	SETTINGS,
} from "../../world.ts";
import { extensions, scheduling, settled, settledFor, sleeping } from "./shared.ts";

let world: HarnessWorld | undefined;

afterEach(async () => {
	await world?.close(context);
	world = undefined;
});

/** A caller's own value in its context (a GC case's marker). */
const CALLER = createContextKey<object>("test caller");

/** A source a part follows (`againWhen`): a writable of a host-lifetime object, served on the test worker. */
const Source = local("test.source", { version: 1, params: {}, members: {} });

/** A kind whose part follows `Source` and holds it through the session. */
const Followed = defineThing("test.followed", { version: 1, ticks: {}, input: obj({}) });

describe("the ready bound", () => {
	it(
		"bounds the whole wait: past READY_MS work resumes and a submit goes on, reported",
		{ timeout: 30_000 },
		async () => {
			const reported: string[] = [];
			mock.method(console, "error", (...args: unknown[]) => void reported.push(args.join(" ")));
			const Stuck = defineThing("test.stuck", { version: 1, ticks: {}, input: obj({}) });
			const effect = Promise.withResolvers<void>();
			world = await harnessWorld(context, {
				holding: holdingOf({ [ModelProviderKind.name]: [PROVIDER], [Stuck.name]: [] }),
				settings: SETTINGS,
				facets: [
					partFacet("test.stuck", Stuck, () => ({
						tasks: [sleeping("test.stuck.task", 1000)],
						ready: () => new Promise<void>(() => {}),
						// It must outlive any one submit: it runs in the harness's context, which no caller cancels.
						effect: () => effect.promise,
					})),
				],
			});
			try {
				const harness = await world.harness(context);
				FAUX.setResponses([fauxAssistantMessage("late")]);
				const started = performance.now();
				const id = await harness.submit(undefined, { text: "hi", requestId: "r-late" }, context);
				assert.ok(performance.now() - started >= READY_MS - 100);
				assert.equal(await scheduling(world), "running");
				assert.equal(await settled(harness, id), "done");
				assert.ok(
					reported.some((line) => line.includes(`the parts not ready in ${READY_MS} ms`)),
					reported.join("\n"),
				);
				// The effect hasn't run: the part's new task stays out.
				assert.deepEqual((await extensions(harness)).find(({ name }) => name === Stuck.name)?.tasks, []);
			} finally {
				effect.resolve();
				mock.restoreAll();
			}
		},
	);

	it("rejects at once when the caller cancels, whatever a part's effect does", async () => {
		const Stuck = defineThing("test.stuck", { version: 1, ticks: {}, input: obj({}) });
		const effect = Promise.withResolvers<void>();
		world = await harnessWorld(context, {
			holding: holdingOf({ [Stuck.name]: [] }),
			settings: SETTINGS,
			facets: [partFacet("test.stuck", Stuck, () => ({ effect: () => effect.promise }))],
		});
		try {
			const harness = await world.harness(context);
			const reported: string[] = [];
			mock.method(console, "error", (...args: unknown[]) => void reported.push(args.join(" ")));
			const gone = new Error("the caller went");
			const { context: cancelled, cancel } = withCancel(context);
			const started = performance.now();
			const submitting = assert.rejects(
				harness.submit(undefined, { text: "hi", requestId: "r-cancel" }, cancelled),
				(error) => error === gone,
			);
			setTimeout(() => cancel(gone), 50);
			await submitting;
			assert.ok(performance.now() - started < 1000);
			assert.ok(!reported.some((line) => line.includes("not ready")), reported.join("\n"));
		} finally {
			effect.resolve();
			mock.restoreAll();
		}
	});

	it("waits for the holding's current value: one published during the wait is waited for too", async () => {
		const Part = defineThing("test.part", { version: 1, ticks: {}, input: obj({}) });
		const first = Promise.withResolvers<void>();
		const second = Promise.withResolvers<void>();
		const updated = Promise.withResolvers<void>();
		world = await harnessWorld(context, {
			holding: holdingOf({ [Part.name]: [] }),
			settings: SETTINGS,
			facets: [
				partFacet("test.part", Part, (things) => {
					if (things.length > 0) updated.resolve();
					return { ready: () => (things.length > 0 ? second : first).promise };
				}),
			],
		});
		try {
			await world.harness(context);
			world.hold(holdingOf({ [Part.name]: [PROVIDER] }));
			await updated.promise;
			first.resolve();
			await settledFor(30);
			assert.equal(await scheduling(world), "paused");
			second.resolve();
			await eventually(
				() => scheduling(world!),
				(state) => state === "running",
			);
		} finally {
			first.resolve();
			second.resolve();
		}
	});

	it("waits for a kind a holding applied during the wait gives: its new part's ready before resume", async () => {
		// Astra's repro (review round 2), with the parts' wait in the place of the settings drain.
		const First = defineThing("test.first", { version: 1, ticks: {}, input: obj({}) });
		const Gate = defineThing("test.gate", { version: 1, ticks: {}, input: obj({}) });
		const first = Promise.withResolvers<void>();
		const gate = Promise.withResolvers<void>();
		const given = Promise.withResolvers<void>();
		world = await harnessWorld(context, {
			holding: holdingOf({ [First.name]: [] }),
			settings: SETTINGS,
			facets: [
				partFacet("test.first", First, () => ({ ready: () => first.promise })),
				partFacet("test.gate", Gate, (things) => {
					if (things.length === 0) return {};
					given.resolve();
					return { ready: () => gate.promise };
				}),
			],
		});
		try {
			await world.harness(context);
			world.hold(holdingOf({ [First.name]: [], [Gate.name]: [PROVIDER] }));
			await given.promise;
			first.resolve();
			await settledFor(30);
			assert.equal(await scheduling(world), "paused", "the new kind's part not ready");
			gate.resolve();
			await eventually(
				() => scheduling(world!),
				(state) => state === "running",
			);
		} finally {
			first.resolve();
			gate.resolve();
		}
	});

	it("isolates a part whose ready fails: another part's effect is still waited for", async () => {
		const Bad = defineThing("test.bad", { version: 1, ticks: {}, input: obj({}) });
		const Slow = defineThing("test.slow", { version: 1, ticks: {}, input: obj({}) });
		const entered = Promise.withResolvers<void>();
		const done = Promise.withResolvers<void>();
		world = await harnessWorld(context, {
			holding: holdingOf({ [Bad.name]: [], [Slow.name]: [] }),
			settings: SETTINGS,
			facets: [
				partFacet("test.bad", Bad, () => ({ ready: () => Promise.reject(new Error("ready failed")) })),
				partFacet("test.slow", Slow, () => ({
					effect: async () => {
						entered.resolve();
						await done.promise;
					},
				})),
			],
		});
		try {
			await world.harness(context);
			await entered.promise;
			await settledFor(30);
			assert.equal(await scheduling(world), "paused");
			done.resolve();
			await eventually(
				() => scheduling(world!),
				(state) => state === "running",
			);
		} finally {
			done.resolve();
		}
	});
});

describe("GC", () => {
	for (const hang of ["effect", "ready"] as const) {
		it(`lets go of cancelled submits at once, while the ${hang} they waited for still runs`, async () => {
			// Astra's repros (review rounds 2 and 3): a hanging effect, a part's shared `ready: () => loading`.
			const Hang = defineThing("test.hang", { version: 1, ticks: {}, input: obj({}) });
			const loading = Promise.withResolvers<void>();
			const started = Promise.withResolvers<void>();
			const waits = async () => {
				started.resolve();
				await loading.promise;
			};
			world = await harnessWorld(context, {
				holding: holdingOf({ [Hang.name]: [] }),
				settings: SETTINGS,
				facets: [partFacet("test.hang", Hang, () => (hang === "effect" ? { effect: waits } : { ready: waits }))],
			});
			try {
				const harness = await world.harness(context);
				await started.promise;
				const submitted = async (i: number) => {
					const caller = { i };
					const { context: own, cancel } = withCancel(withContextValue(CALLER, caller, context));
					const submitting = harness.submit(undefined, { text: "hi", requestId: `r-gone-${i}` }, own);
					await settledFor(0);
					// The reason carries the caller too: what a waiter left on the shared work would keep.
					cancel(Object.assign(new Error("the caller went"), { caller }));
					await assert.rejects(submitting, /the caller went/);
					return new WeakRef(caller);
				};
				const refs: WeakRef<object>[] = [];
				for (let i = 0; i < 12; i++) refs.push(await submitted(i));
				assert.ok(await collected(refs), `${refs.filter((ref) => ref.deref()).length} of 12 callers kept`);
			} finally {
				loading.resolve();
			}
		});
	}

	/** What the parts gave, weakly: per call of the part, its result, tool, `again`'s refresh and the session. */
	let given: { result: WeakRef<object>; tool: WeakRef<object>; refresh?: WeakRef<object>; session: WeakRef<object> }[];
	/** The source's writable, once served. */
	let source: Writable<number> | undefined;
	/** The reference the part held through the session. */
	let held: WeakRef<object> | undefined;

	const followed = {
		name: "test.followed",
		facet: defineFacet((host, self) => {
			host.serve(Source, (_params, object) => {
				source = object.writable(0);
				return {};
			});
			thingHarness(self, Followed, (_things, session) => {
				const tool = defineTool({
					name: "followed_read",
					direct: true,
					description: "Reads.",
					parameters: obj({}),
					execute: async () => ({ output: [] }),
				});
				const entry: (typeof given)[number] = {
					result: new WeakRef({}),
					tool: new WeakRef(tool),
					session: new WeakRef(session),
				};
				const result: HarnessPart = {
					tools: [tool],
					...(source === undefined
						? {}
						: {
								again: (refresh: () => void) => {
									entry.refresh = new WeakRef(refresh);
									held ??= new WeakRef(session.hold(Source, {}, context));
									return againWhen([source!], (value) => value)(refresh);
								},
							}),
				};
				entry.result = new WeakRef(result);
				given.push(entry);
				return result;
			});
		}),
	};

	it("lets go of what a kind gave before, its watch included, once it is given again", async () => {
		given = [];
		world = await harnessWorld(context, {
			holding: holdingOf({ [Followed.name]: [] }),
			settings: SETTINGS,
			facets: [followed],
		});
		await world.harness(context);
		await world.host.get(Source, {}, context);
		world.hold(holdingOf({ [Followed.name]: [PROVIDER] }));
		await eventually(
			async () => given.some(({ refresh }) => refresh !== undefined),
			(held) => held,
		);
		const first = given.at(-1)!;
		// A change of what it follows gives the kind again: the first give's result, tool and watch are let go.
		source!.set(1);
		await eventually(
			async () => given.at(-1) !== first,
			(held) => held,
		);
		assert.ok(await collected([first.result, first.tool, first.refresh!]));
	});

	it("releases what the session held when the harness closes (a reload), the worker still running", async () => {
		given = [];
		world = await harnessWorld(context, {
			holding: holdingOf({ [Followed.name]: [] }),
			settings: SETTINGS,
			facets: [followed],
		});
		await world.harness(context);
		await world.host.get(Source, {}, context);
		await eventually(
			async () => given.length > 0,
			(held) => held,
		);
		// Held from outside any of the host's calls, as a tool's code holds through the session it kept.
		const session = given.at(-1)!.session.deref() as HarnessSession;
		const ref = session.hold(Source, {}, context);
		await until(ref.state, (state) => state.kind === "live", context);
		await world.reload(HARNESS.name, context);
		// The old harness's close runs after the reload answered (its Durable closes first); an ended reference's watch
		// ends with it.
		await until(ref.state, (state) => state.kind === "ended", within("the session's hold ends", context)).catch(
			() => {},
		);
		assert.equal(ref.state.value.kind, "ended");
	});

	it("ends a hold a part made with its give's ready context once that give ends (the part given again)", async () => {
		const Keeper = defineThing("test.keeper", { version: 1, ticks: {}, input: obj({}) });
		const holds: Reference<typeof Source>[] = [];
		const keeper = {
			name: "test.keeper",
			facet: defineFacet((host, self) => {
				host.serve(Source, () => ({}));
				thingHarness(self, Keeper, (_things, session) => ({
					ready: async (ctx) => void holds.push(session.hold(Source, {}, ctx)),
				}));
			}),
		};
		world = await harnessWorld(context, {
			holding: holdingOf({ [Keeper.name]: [] }),
			settings: SETTINGS,
			facets: [keeper],
		});
		await world.harness(context);
		await eventually(
			async () => holds.length === 1,
			(held) => held,
		);
		await until(holds[0]!.state, (state) => state.kind === "live", context);
		world.hold(holdingOf({ [Keeper.name]: [PROVIDER] }));
		await eventually(
			async () => holds[0]!.state.value.kind === "ended",
			(held) => held,
		);
	});

	it("lets go of the harness, its session object and what the session held once the worker closes", async () => {
		given = [];
		world = await harnessWorld(context, {
			holding: holdingOf({ [Followed.name]: [] }),
			settings: SETTINGS,
			facets: [followed],
		});
		const harness = new WeakRef(await world.harness(context));
		await world.host.get(Source, {}, context);
		world.hold(holdingOf({ [Followed.name]: [PROVIDER] }));
		await eventually(
			async () => held !== undefined,
			(held) => held,
		);
		const refs = [harness, held!, ...given.flatMap(({ result, session }) => [result, session])];
		await world.close(context);
		world = undefined;
		source = undefined;
		held = undefined;
		assert.ok(await collected(refs));
	});
});
