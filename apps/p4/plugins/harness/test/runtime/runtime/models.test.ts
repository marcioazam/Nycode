// The harness on a session's worker, the models (`runtime.ts`, `worker.ts`; target §6, §19): the root
// gets the session's model once its provider offers it, not before; a running conversation's model changes only once
// the models have it; nothing written of a choice withdrawn while its pass stages its writes; a submit runs on what
// the reconciled settings and models have; a running stream keeps its Models when the providers change.

import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import { type Context, BACKGROUND_CONTEXT as context, defineThing, obj } from "@earendil-works/p4/v1";
import {
	AgentDoc,
	type ConversationId,
	defineTool,
	fauxAssistantMessage,
	fauxProvider,
	fauxToolCall,
	ROOT_CONVERSATION_ID,
	type SessionSettings,
	type Tx,
} from "@earendil-works/p4/v1/worker";
import { eventually } from "../../../../../test/until.ts";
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
import { scheduling, settled, settledFor, transcript } from "./shared.ts";

let world: HarnessWorld | undefined;

afterEach(async () => {
	await world?.close(context);
	world = undefined;
});

/** One conversation's own choices in the session's settings. */
type Own = NonNullable<ReturnType<SessionSettings["conversations"]["get"]>>;

describe("the models", () => {
	it("gives the root the session's model once its provider offers it, not before", async () => {
		world = await harnessWorld(context, { holding: holdingOf({}), settings: SETTINGS });
		const harness = await world.harness(context);
		await eventually(
			() => scheduling(world!),
			(state) => state === "running",
		);
		const root = (await harness.durable.conversation(ROOT_CONVERSATION_ID, context))!;
		assert.equal((await root.agent(context)).model, undefined);
		world.hold(holdingOf({ [ModelProviderKind.name]: [PROVIDER] }));
		await eventually(
			() => root.agent(context),
			(agent) => agent.model?.provider === FAUX.provider.id,
		);
	});

	it("changes a running conversation's model only once the models have it: its next request uses it", async () => {
		// Astra's must 2 (review round 4): an on-demand model configured before it existed failed `no_model`.
		const Late = defineThing("test.late", { version: 1, ticks: {}, input: obj({}) });
		const paused = Promise.withResolvers<void>();
		const resume = Promise.withResolvers<void>();
		const pause = defineTool({
			name: "late_pause",
			direct: true,
			description: "Pauses.",
			parameters: obj({}),
			execute: async () => {
				paused.resolve();
				await resume.promise;
				return { output: [{ type: "text", text: "ok" }] };
			},
		});
		const late = fauxProvider({ provider: "late-1", models: [{ id: "m9" }] });
		let offered = false;
		let refresh: (() => void) | undefined;
		world = await harnessWorld(context, {
			holding: holdingOf({ [ModelProviderKind.name]: [PROVIDER], [Late.name]: [] }),
			settings: SETTINGS,
			facets: [
				partFacet("test.late", Late, () => ({
					tools: [pause],
					providers: offered ? [late.provider] : [],
					again: (asked) => {
						refresh = asked;
						return () => {};
					},
				})),
			],
		});
		try {
			const harness = await world.harness(context);
			const root = (await harness.durable.conversation(ROOT_CONVERSATION_ID, context))!;
			FAUX.setResponses([fauxAssistantMessage([fauxToolCall("late_pause", {})], { stopReason: "toolUse" })]);
			late.setResponses([fauxAssistantMessage("from m9")]);
			const id = await harness.submit(undefined, { text: "go", requestId: "r-late" }, context);
			await paused.promise;
			world.settle({
				...SETTINGS,
				conversations: new Map([["1", { model: { ...CHOICE, provider: "late-1", model: "m9" } }]]),
			});
			await settledFor(20);
			// The models don't have it yet: the conversation keeps its model.
			assert.equal((await root.agent(context)).model?.modelId, "m1");
			offered = true;
			refresh!();
			await eventually(
				() => root.agent(context),
				(agent) => agent.model?.modelId === "m9",
			);
			resume.resolve();
			assert.equal(await settled(harness, id), "done");
			assert.equal((await transcript(harness)).answers.at(-1), "from m9");
		} finally {
			resume.resolve();
		}
	});

	for (const offered of [false, true])
		it(`never writes a choice withdrawn ${offered ? "after" : "before"} its model was offered while a follow was held up`, async () => {
			// Astra's must 2 of review round 5 and must 1 of round 6: a follow held up behind another write wrote a choice
			// a newer row had withdrawn (and, in round 6, whose definition was gone): the next request ended `no_model`.
			const Late = defineThing("test.late", { version: 1, ticks: {}, input: obj({}) });
			const late = fauxProvider({ provider: "late-1", models: [{ id: "b" }] });
			let given = offered;
			let refresh: (() => void) | undefined;
			world = await harnessWorld(context, {
				holding: holdingOf({ [ModelProviderKind.name]: [PROVIDER], [Late.name]: [] }),
				settings: SETTINGS,
				facets: [
					partFacet("test.late", Late, () => ({
						providers: given ? [late.provider] : [],
						again: (asked) => {
							refresh = asked;
							return () => {};
						},
					})),
				],
			});
			const harness = await world.harness(context);
			const root = (await harness.durable.conversation(ROOT_CONVERSATION_ID, context))!;
			await eventually(
				() => root.agent(context),
				(agent) => agent.model?.modelId === "m1",
			);
			const other = await harness.durable.createConversation({ ownership: { kind: "ownerless" } }, context);
			// The follow's write of the other conversation's compaction waits behind another commit until released.
			const entered = Promise.withResolvers<void>();
			const release = Promise.withResolvers<void>();
			const commit = harness.durable.commit.bind(harness.durable);
			let gate = true;
			mock.method(harness.durable, "commit", async (...args: Parameters<typeof commit>) => {
				if (gate) {
					gate = false;
					entered.resolve();
					await release.promise;
				}
				return commit(...args);
			});
			try {
				const compaction = { reserveTokens: 512, keepRecentTokens: 1000 };
				const b = { ...CHOICE, provider: "late-1", model: "b" };
				world.settle({
					...SETTINGS,
					conversations: new Map([
						["1", { model: b }],
						[String(other.id), { compaction }],
					]),
				});
				await entered.promise;
				world.settle({
					...SETTINGS,
					conversations: new Map([[String(other.id), { compaction: { ...compaction, reserveTokens: 513 } }]]),
				});
				given = !offered;
				refresh!();
				release.resolve();
				await eventually(
					() => other.agent(context),
					(agent) => agent.compaction?.reserveTokens === 513,
				);
				const asked: string[] = [];
				FAUX.setResponses([
					(_context, _options, _state, model) => {
						asked.push(model.id);
						return fauxAssistantMessage("ok");
					},
				]);
				const id = await harness.submit(undefined, { text: "trace", requestId: "r-withdrawn" }, context);
				assert.equal(await settled(harness, id), "done");
				assert.deepEqual(asked, ["m1"]);
			} finally {
				release.resolve();
				mock.restoreAll();
			}
		});

	it("gives a root without a model the session's model as it is when the models have it, not the one it was made with", async () => {
		// Astra's must 1 (review round 8): the root took both the session's new model and the one it was made with in one
		// pass, the latter last, and kept the old model.
		world = await harnessWorld(context, { holding: holdingOf({}), settings: SETTINGS });
		const harness = await world.harness(context);
		const root = (await harness.durable.conversation(ROOT_CONVERSATION_ID, context))!;
		const other = await harness.durable.createConversation({ ownership: { kind: "ownerless" } }, context);
		assert.equal((await root.agent(context)).model, undefined);
		world.settle({ ...SETTINGS, model: { ...CHOICE, model: "m2" } });
		await settledFor(0);
		world.hold(holdingOf({ [ModelProviderKind.name]: [PROVIDER] }));
		const asked: string[] = [];
		FAUX.setResponses([
			(_context, _options, _state, model) => {
				asked.push(model.id);
				return fauxAssistantMessage("ok");
			},
		]);
		const id = await harness.submit(undefined, { text: "hi", requestId: "r-root" }, context);
		assert.equal(await settled(harness, id), "done");
		assert.deepEqual(asked, ["m2"]);
		// Another top-level conversation keeps the model it was made with.
		assert.equal((await other.agent(context)).model?.modelId, "m1");
	});

	it("writes nothing of a pass whose choice is withdrawn while it stages its writes", async () => {
		// Astra's must 2 (review round 8): the pair was checked before staging; a withdrawal during it still committed B,
		// and the next request ended `no_model` though m1 was there.
		const Late = defineThing("test.late", { version: 1, ticks: {}, input: obj({}) });
		const late = fauxProvider({ provider: "late-1", models: [{ id: "b" }] });
		let given = true;
		let refresh: (() => void) | undefined;
		world = await harnessWorld(context, {
			holding: holdingOf({ [ModelProviderKind.name]: [PROVIDER], [Late.name]: [] }),
			settings: SETTINGS,
			facets: [
				partFacet("test.late", Late, () => ({
					providers: given ? [late.provider] : [],
					again: (asked) => {
						refresh = asked;
						return () => {};
					},
				})),
			],
		});
		const harness = await world.harness(context);
		const root = (await harness.durable.conversation(ROOT_CONVERSATION_ID, context))!;
		await eventually(
			() => root.agent(context),
			(agent) => agent.model?.modelId === "m1",
		);
		const ids = await harness.durable.commit(async (tx) => {
			const made: ConversationId[] = [];
			for (let i = 0; i < 64; i++) made.push((await tx.createConversation({ ownership: { kind: "ownerless" } })).id);
			return made;
		}, context);
		const compaction = { reserveTokens: 512, keepRecentTokens: 1000 };
		const entries = ids.map((id): [string, Own] => [String(id), { compaction }]);
		// The pass's first agent document opened: it stages its writes.
		const staging = Promise.withResolvers<void>();
		const commit = harness.durable.commit.bind(harness.durable);
		let first = true;
		mock.method(harness.durable, "commit", <T>(change: (tx: Tx) => T | Promise<T>, ctx: Context) => {
			if (!first) return commit(change, ctx);
			first = false;
			return commit((tx) => {
				// The transaction's document reads, observed (neither delayed nor reordered).
				const observed = tx as unknown as { doc(...args: unknown[]): Promise<unknown> };
				const doc = observed.doc.bind(tx);
				observed.doc = (...args) => {
					if (args[0] === AgentDoc) staging.resolve();
					return doc(...args);
				};
				return change(tx);
			}, ctx);
		});
		try {
			world.settle({
				...SETTINGS,
				conversations: new Map([...entries, ["1", { model: { ...CHOICE, provider: "late-1", model: "b" } }]]),
			});
			await staging.promise;
			world.settle({ ...SETTINGS, conversations: new Map(entries) });
			given = false;
			refresh!();
			await eventually(
				async () => (await harness.durable.conversation(ids[0]!, context))!.agent(context),
				(agent) => agent.compaction?.reserveTokens === 512,
			);
			const asked: string[] = [];
			FAUX.setResponses([
				(_context, _options, _state, model) => {
					asked.push(model.id);
					return fauxAssistantMessage("ok");
				},
			]);
			const id = await harness.submit(undefined, { text: "hi", requestId: "r-staged" }, context);
			assert.equal(await settled(harness, id), "done");
			assert.deepEqual(asked, ["m1"]);
		} finally {
			mock.restoreAll();
		}
	});

	it("runs a submit made while a pass commits on what that pass writes", async () => {
		// Astra's must 1 (review round 7): a submit right after the pass began writing ran on the old model.
		world = await harnessWorld(context, {
			holding: holdingOf({ [ModelProviderKind.name]: [PROVIDER] }),
			settings: SETTINGS,
		});
		const harness = await world.harness(context);
		const root = (await harness.durable.conversation(ROOT_CONVERSATION_ID, context))!;
		await eventually(
			() => root.agent(context),
			(agent) => agent.model?.modelId === "m1",
		);
		const m2 = { ...CHOICE, model: "m2" };
		const entries: [string, { model: typeof m2 }][] = [];
		for (let i = 0; i < 32; i++)
			entries.push([
				String((await harness.durable.createConversation({ ownership: { kind: "ownerless" } }, context)).id),
				{ model: m2 },
			]);
		entries.push(["1", { model: m2 }]);
		// Observed only: the pass's commit is neither delayed nor reordered.
		const committing = Promise.withResolvers<void>();
		const commit = harness.durable.commit.bind(harness.durable);
		mock.method(harness.durable, "commit", (...args: Parameters<typeof commit>) => {
			const committed = commit(...args);
			committing.resolve();
			return committed;
		});
		try {
			const asked: string[] = [];
			FAUX.setResponses([
				(_context, _options, _state, model) => {
					asked.push(model.id);
					return fauxAssistantMessage("ok");
				},
			]);
			world.settle({ ...SETTINGS, conversations: new Map(entries) });
			await committing.promise;
			const id = await harness.submit(undefined, { text: "trace", requestId: "r-during" }, context);
			assert.equal(await settled(harness, id), "done");
			assert.deepEqual(asked, ["m2"]);
		} finally {
			mock.restoreAll();
		}
	});

	it("looks up no model at a submit while the settings and models stay as the follower reconciled them", async () => {
		// Astra's should (review round 6): each submit looked up every waiting choice, here 32 for another provider.
		const Lookups = defineThing("test.lookups", { version: 1, ticks: {}, input: obj({}) });
		const provider = fauxProvider({ provider: "late-1", models: [{ id: "else" }] }).provider;
		let lookups = 0;
		const counted = {
			...provider,
			getModels: () => {
				lookups++;
				return provider.getModels();
			},
		};
		world = await harnessWorld(context, {
			holding: holdingOf({ [ModelProviderKind.name]: [PROVIDER], [Lookups.name]: [] }),
			settings: SETTINGS,
			facets: [partFacet("test.lookups", Lookups, () => ({ providers: [counted] }))],
		});
		const harness = await world.harness(context);
		const root = (await harness.durable.conversation(ROOT_CONVERSATION_ID, context))!;
		await eventually(
			() => root.agent(context),
			(agent) => agent.model?.modelId === "m1",
		);
		// New conversations wait for a model the other provider doesn't have.
		world.settle({ ...SETTINGS, model: { ...CHOICE, provider: "late-1", model: "b" } });
		FAUX.setResponses(Array.from({ length: 5 }, () => fauxAssistantMessage("ok")));
		const run = async (i: number) =>
			assert.equal(
				await settled(harness, await harness.submit(undefined, { text: "hi", requestId: `r-${i}` }, context)),
				"done",
			);
		await run(0);
		for (let i = 0; i < 32; i++)
			await harness.durable.createConversation({ ownership: { kind: "ownerless" } }, context);
		lookups = 0;
		for (let i = 1; i <= 4; i++) await run(i);
		assert.equal(lookups, 0);
	});

	it("lets a submit right after a model provider is held reach the model the root has", async () => {
		world = await harnessWorld(context, { holding: holdingOf({}), settings: SETTINGS });
		const harness = await world.harness(context);
		await eventually(
			() => scheduling(world!),
			(state) => state === "running",
		);
		world.hold(holdingOf({ [ModelProviderKind.name]: [PROVIDER] }));
		FAUX.setResponses([fauxAssistantMessage("held")]);
		const id = await harness.submit(undefined, { text: "hi", requestId: "r-join" }, context);
		assert.equal(await settled(harness, id), "done");
	});

	it("writes a conversation's changed own choice into its agent at once, also mid-run; a submit configures nothing", async () => {
		world = await harnessWorld(context, {
			holding: holdingOf({ [ModelProviderKind.name]: [PROVIDER] }),
			settings: SETTINGS,
		});
		const harness = await world.harness(context);
		const root = (await harness.durable.conversation(ROOT_CONVERSATION_ID, context))!;
		await eventually(
			() => root.agent(context),
			(agent) => agent.model?.modelId === "m1",
		);
		const entered = Promise.withResolvers<void>();
		const gate = Promise.withResolvers<void>();
		FAUX.setResponses([
			async () => {
				entered.resolve();
				await gate.promise;
				return fauxAssistantMessage("first");
			},
		]);
		const id = await harness.submit(undefined, { text: "hi", requestId: "r-mid" }, context);
		await entered.promise;
		world.settle({ ...SETTINGS, conversations: new Map([["1", { model: { ...CHOICE, model: "m2" } }]]) });
		await eventually(
			() => root.agent(context),
			(agent) => agent.model?.modelId === "m2",
		);
		gate.resolve();
		await settled(harness, id);
		// A changed session model is for new top-level conversations: the root keeps its agent, also at a submit.
		world.settle({ ...SETTINGS, model: { ...CHOICE, model: "m3" }, conversations: new Map() });
		FAUX.setResponses([fauxAssistantMessage("second")]);
		await settled(harness, await harness.submit(undefined, { text: "again", requestId: "r-kept" }, context));
		assert.equal((await root.agent(context)).model?.modelId, "m2");
	});

	it("leaves a running stream its Models when the providers change", async () => {
		// A kind given in the same apply as the model provider: once it is given again, so is the model provider's part.
		const Probe = defineThing("test.probe", { version: 1, ticks: {}, input: obj({}) });
		const given: number[] = [];
		world = await harnessWorld(context, {
			holding: holdingOf({ [ModelProviderKind.name]: [PROVIDER], [Probe.name]: [] }),
			settings: SETTINGS,
			facets: [
				partFacet("test.probe", Probe, (things) => {
					given.push(things.length);
					return {};
				}),
			],
		});
		const harness = await world.harness(context);
		const entered = Promise.withResolvers<void>();
		const gate = Promise.withResolvers<void>();
		FAUX.setResponses([
			async () => {
				entered.resolve();
				await gate.promise;
				return fauxAssistantMessage("kept");
			},
		]);
		const id = await harness.submit(undefined, { text: "hi", requestId: "r-stream" }, context);
		await entered.promise;
		world.hold(holdingOf({ [Probe.name]: [PROVIDER] }));
		await eventually(
			async () => given.includes(1),
			(held) => held,
		);
		gate.resolve();
		assert.equal(await settled(harness, id), "done");
		assert.equal((await transcript(harness)).answers.at(-1), "kept");
	});
});
