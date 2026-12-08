// The harness on a session's worker, its start (`runtime.ts`, `worker.ts`; target §6, §19): Durable opened on the
// worker's store, paused, with the root conversation; work resumes once what the agent holds is applied and ready (no
// holding given: at once); a worker's first input runs on the session's model whatever order the holding and the
// settings come in; a submit reaches the model the session chose; the always-installed extensions are in every
// conversation.

import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import {
	type Context,
	BACKGROUND_CONTEXT as context,
	contribute,
	defineFacet,
	defineThing,
	obj,
	type Writable,
} from "@earendil-works/p4/v1";
import {
	defineExtension,
	type Extension,
	fauxAssistantMessage,
	fauxProvider,
	HarnessPlugins,
	HeldThings,
	ROOT_CONVERSATION_ID,
	SessionSettings,
	type SubmissionId,
	thingHarness,
} from "@earendil-works/p4/v1/worker";
import { eventually } from "../../../../../test/until.ts";
import { ConversationSettings } from "../../../runtime/settings.ts";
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
import { extensions, scheduling, settled, settledFor } from "./shared.ts";

let world: HarnessWorld | undefined;

afterEach(async () => {
	await world?.close(context);
	world = undefined;
});

describe("opening and resuming", () => {
	it("opens Durable with the root conversation and resumes at once when nothing gives a holding", async () => {
		world = await harnessWorld(context, { session: false });
		const harness = await world.harness(context);
		assert.ok(await harness.durable.conversation(ROOT_CONVERSATION_ID, context));
		await eventually(
			() => scheduling(world!),
			(state) => state === "running",
		);
	});

	it("resumes only once the holding published and the first settings applied, in either order", async () => {
		for (const holdingFirst of [true, false]) {
			world = await harnessWorld(context);
			await world.harness(context);
			await settledFor(30);
			assert.equal(await scheduling(world), "paused");
			if (holdingFirst) world.hold(holdingOf({ [ModelProviderKind.name]: [PROVIDER] }));
			else world.settle(SETTINGS);
			await settledFor(30);
			assert.equal(await scheduling(world), "paused");
			if (holdingFirst) world.settle(SETTINGS);
			else world.hold(holdingOf({ [ModelProviderKind.name]: [PROVIDER] }));
			await eventually(
				() => scheduling(world!),
				(state) => state === "running",
			);
			await world.close(context);
			world = undefined;
		}
	});
});

describe("a worker's first input", () => {
	for (const order of [
		"settings first",
		"holding first",
		"settings a turn later",
		"settings after the submit",
	] as const)
		it(`runs on the session's model whatever order the holding and the settings come in: ${order}`, async () => {
			// Opus's H and Astra's must 1 (review round 4): the first message ended `unanswered/no_model`.
			world = await harnessWorld(context);
			const harness = await world.harness(context);
			const held = holdingOf({ [ModelProviderKind.name]: [PROVIDER] });
			FAUX.setResponses([fauxAssistantMessage("hello")]);
			let submitting: Promise<SubmissionId> | undefined;
			if (order === "settings after the submit") {
				world.hold(held);
				submitting = harness.submit(undefined, { text: "hi", requestId: "r-first" }, context);
				await settledFor(0);
				world.settle(SETTINGS);
			} else if (order === "settings first") {
				world.settle(SETTINGS);
				world.hold(held);
			} else {
				world.hold(held);
				if (order === "settings a turn later") await settledFor(0);
				world.settle(SETTINGS);
			}
			submitting ??= harness.submit(undefined, { text: "hi", requestId: "r-first" }, context);
			assert.equal(await settled(harness, await submitting), "done");
		});

	it("after a restart, runs on a model changed while the worker was down", async () => {
		// Astra's repro (review round 4): the first answer came from the old model.
		const first = await harnessWorld(context, {
			holding: holdingOf({ [ModelProviderKind.name]: [PROVIDER] }),
			settings: SETTINGS,
		});
		world = first;
		const root = (await (await first.harness(context)).durable.conversation(ROOT_CONVERSATION_ID, context))!;
		await eventually(
			() => root.agent(context),
			(agent) => agent.model?.modelId === "m1",
		);
		await first.stop(context);
		world = await harnessWorld(context, { at: first.path });
		try {
			const harness = await world.harness(context);
			const seen: string[] = [];
			FAUX.setResponses([
				(_context, _options, _state, model) => {
					seen.push(model.id);
					return fauxAssistantMessage("ok");
				},
			]);
			const submitting = harness.submit(undefined, { text: "after", requestId: "r-restart" }, context);
			world.hold(holdingOf({ [ModelProviderKind.name]: [PROVIDER] }));
			await settledFor(0);
			world.settle({ ...SETTINGS, conversations: new Map([["1", { model: { ...CHOICE, model: "m2" } }]]) });
			assert.equal(await settled(harness, await submitting), "done");
			assert.deepEqual(seen, ["m2"]);
		} finally {
			await first.close(context);
		}
	});

	it("waits for a model provider given while it waited for the settings: its ready, then the settings again", async () => {
		// Astra's must 1 (review round 5): the give's ready was never asked and the first input ended `no_model`.
		const Late = defineThing("test.late", { version: 1, ticks: {}, input: obj({}) });
		const late = fauxProvider({ provider: "late-1", models: [{ id: "m1" }] });
		const given = Promise.withResolvers<void>();
		const loaded = Promise.withResolvers<void>();
		let offered = false;
		let refresh: (() => void) | undefined;
		let readies = 0;
		world = await harnessWorld(context, {
			holding: holdingOf({}),
			facets: [
				partFacet("test.late", Late, (things) => {
					if (things.length === 0) return {};
					given.resolve();
					return {
						providers: offered ? [late.provider] : [],
						again: (asked) => {
							refresh = asked;
							return () => {};
						},
						ready: () => {
							readies++;
							return loaded.promise;
						},
					};
				}),
			],
		});
		try {
			const harness = await world.harness(context);
			// The submit is in the settings wait (nothing gives them yet) when the holding changes.
			const waiting = Promise.withResolvers<void>();
			const applied = ConversationSettings.prototype.applied;
			mock.method(ConversationSettings.prototype, "applied", function (this: ConversationSettings, ctx: Context) {
				waiting.resolve();
				return applied.call(this, ctx);
			});
			const submitting = harness.submit(undefined, { text: "first", requestId: "r-given" }, context);
			await waiting.promise;
			mock.restoreAll();
			world.hold(holdingOf({ [Late.name]: [PROVIDER] }));
			await given.promise;
			world.settle({ ...SETTINGS, model: { ...CHOICE, provider: "late-1" } });
			late.setResponses([fauxAssistantMessage("from late")]);
			await settledFor(40);
			offered = true;
			refresh!();
			loaded.resolve();
			assert.equal(await settled(harness, await submitting), "done");
			// Asked for the give made during the settings wait, and for the one its refresh made.
			assert.equal(readies, 2);
		} finally {
			mock.restoreAll();
			loaded.resolve();
		}
	});

	it("runs on the session's model after a sessions contributor joins a started worker", async () => {
		// Opus's probe I (review round 5), with the model provider's part the reloaded facet must keep.
		world = await harnessWorld(context, { session: false });
		const harness = await world.harness(context);
		await eventually(
			() => scheduling(world!),
			(state) => state === "running",
		);
		await world.reload(
			"test.session",
			context,
			defineFacet((_host, self) => {
				thingHarness(self, ModelProviderKind, (things) => ({
					providers: things.some(({ thing }) => thing === FAUX.provider.id) ? [FAUX.provider] : [],
				}));
				self.contribute(SessionSettings, SETTINGS);
				self.contribute(HeldThings, holdingOf({ [ModelProviderKind.name]: [PROVIDER] }));
			}),
		);
		FAUX.setResponses([fauxAssistantMessage("hello")]);
		const id = await harness.submit(undefined, { text: "hi", requestId: "r-joined" }, context);
		assert.equal(await settled(harness, id), "done");
	});

	it("after a restart, returns a conversation to the run settings when its compaction was cleared meanwhile", async () => {
		// Astra's must 4 (review round 5): the old compaction stayed.
		const compaction = { reserveTokens: 512, keepRecentTokens: 1000 };
		const held = holdingOf({ [ModelProviderKind.name]: [PROVIDER] });
		const first = await harnessWorld(context, {
			holding: held,
			settings: { ...SETTINGS, conversations: new Map([["1", { model: CHOICE, compaction }]]) },
		});
		world = first;
		const root = (await (await first.harness(context)).durable.conversation(ROOT_CONVERSATION_ID, context))!;
		await eventually(
			() => root.agent(context),
			(agent) => agent.compaction?.reserveTokens === 512,
		);
		await first.stop(context);
		world = await harnessWorld(context, {
			at: first.path,
			holding: held,
			settings: {
				...SETTINGS,
				conversations: new Map([["1", { model: { ...CHOICE, model: "m2" }, compaction: null }]]),
			},
		});
		try {
			const harness = await world.harness(context);
			const again = (await harness.durable.conversation(ROOT_CONVERSATION_ID, context))!;
			await eventually(
				() => again.agent(context),
				(agent) => agent.model?.modelId === "m2",
			);
			assert.equal((await again.agent(context)).compaction, undefined);
		} finally {
			await first.close(context);
		}
	});
});

describe("a submit", () => {
	it("asks the parts' readiness again when the settings change while it waits, and waits for that one", async () => {
		const Slow = defineThing("test.slow", { version: 1, ticks: {}, input: obj({}) });
		const gates = [Promise.withResolvers<void>(), Promise.withResolvers<void>()];
		const asked = [Promise.withResolvers<void>(), Promise.withResolvers<void>()];
		let readies = 0;
		world = await harnessWorld(context, {
			holding: holdingOf({ [ModelProviderKind.name]: [PROVIDER], [Slow.name]: [PROVIDER] }),
			settings: SETTINGS,
			facets: [
				partFacet("test.slow", Slow, () => ({
					ready: async () => {
						const at = readies++;
						asked[at]?.resolve();
						await gates[at]?.promise;
					},
				})),
			],
		});
		const harness = await world.harness(context);
		FAUX.setResponses([fauxAssistantMessage("hello")]);
		let submitted = false;
		const submitting = harness.submit(undefined, { text: "hi", requestId: "r-settings" }, context).then((id) => {
			submitted = true;
			return id;
		});
		await asked[0]!.promise;
		// New settings while the part's readiness for the old ones runs: its readiness is asked again for them.
		world.settle({ ...SETTINGS, conversations: new Map() });
		gates[0]!.resolve();
		await asked[1]!.promise;
		await settledFor(30);
		assert.equal(submitted, false, "the submit waits for the readiness of the settings it runs on");
		gates[1]!.resolve();
		const settled = await (await harness.durable.submission(await submitting, context))!.wait(context);
		assert.equal(settled.status, "done");
	});

	it("reaches the model the session chose, through the model provider the agent holds", async () => {
		world = await harnessWorld(context, {
			holding: holdingOf({ [ModelProviderKind.name]: [PROVIDER] }),
			settings: SETTINGS,
		});
		const harness = await world.harness(context);
		FAUX.setResponses([fauxAssistantMessage("hello")]);
		const id = await harness.submit(undefined, { text: "hi", requestId: "r1" }, context);
		const settled = await (await harness.durable.submission(id, context))!.wait(context);
		assert.equal(settled.status, "done");
	});
});

describe("the always-installed extensions", () => {
	it("are installed in every conversation before work resumes", async () => {
		const plugin = defineFacet((_host, self) =>
			self.contribute(HarnessPlugins, [defineExtension({ name: "test.dispatcher" })]),
		);
		world = await harnessWorld(context, { facets: [{ name: "test.plugin", facet: plugin }] });
		const harness = await world.harness(context);
		const root = (await harness.durable.conversation(ROOT_CONVERSATION_ID, context))!;
		const names = (await root.agent(context)).extensions.map(({ name }) => name);
		// Image fitting after the always-installed ones: an image their `afterTool` hooks return is fitted too.
		assert.ok(names.includes("test.dispatcher"));
		assert.ok(names.indexOf("test.dispatcher") < names.indexOf("fit-images"));
		assert.equal(await scheduling(world), "paused");
	});

	it("follow their contributions: one added later appends, one gone is uninstalled", async () => {
		let given: Writable<readonly Extension[]> | undefined;
		const plugin = defineFacet((host) =>
			contribute(host, "test.dispatchers", (object) => {
				given = object.writable<readonly Extension[]>([defineExtension({ name: "test.first" })]);
				object.contribute(HarnessPlugins, given);
			}),
		);
		world = await harnessWorld(context, { session: false, facets: [{ name: "test.plugin", facet: plugin }] });
		const harness = await world.harness(context);
		given!.set([defineExtension({ name: "test.first" }), defineExtension({ name: "test.later" })]);
		await eventually(
			() => extensions(harness),
			(installed) => installed.some(({ name }) => name === "test.later"),
		);
		// Installed at open after code mode and before image fitting; one added later appends after it.
		assert.deepEqual(
			(await extensions(harness)).map(({ name }) => name),
			["codemode", "test.first", "fit-images", "test.later"],
		);
		given!.set([]);
		await eventually(
			() => extensions(harness),
			(installed) => !installed.some(({ name }) => name.startsWith("test.")),
		);
	});
});
