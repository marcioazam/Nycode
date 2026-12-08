// Shared fixtures of the harness runtime tests (`runtime.ts`, `worker.ts`): the sleeping tasks, the `Tools` kind's
// facet and world, a run's submission and settlement helpers. Each test file keeps and closes its own world.

import { BACKGROUND_CONTEXT as context, defineFacet, defineThing, obj, untilAborted } from "@earendil-works/p4/v1";
import {
	defineTask,
	defineTool,
	fauxAssistantMessage,
	fauxText,
	fauxToolCall,
	type OpenHarness,
	ROOT_CONVERSATION_ID,
	type SubmissionId,
	thingHarness,
} from "@earendil-works/p4/v1/worker";
import {
	FAUX,
	type HarnessWorld,
	harnessWorld,
	holdingOf,
	ModelProviderKind,
	PROVIDER,
	SETTINGS,
	type WorldOptions,
} from "../../world.ts";

/** Whether Durable's scheduling runs (work resumed). */
export const scheduling = async (w: HarnessWorld) =>
	(await (await w.harness(context)).durable.inspect(context)).scheduling;

/** A task named `name` that sleeps `ms`, then ends: stored, it can run only where its extension is installed. */
export function sleeping(name: string, ms: number) {
	return defineTask<null, { phase: "sleep" } | { phase: "end" }, null>({
		name,
		version: 1,
		initial: () => ({ phase: "sleep" }),
		phases: {
			sleep: (_task, runtime, ctx) => runtime.sleepUntil(runtime.now() + ms, { phase: "end" }, ctx),
			end: (_task, runtime, ctx) =>
				runtime.commit(() => ({ status: "terminal", outcome: { status: "completed", result: null } }), ctx),
		},
		abort: (_task, runtime, ctx) =>
			runtime.commit(() => ({ status: "terminal", outcome: { status: "aborted" } }), ctx),
	});
}

/** Tasks sleeping an hour, half an hour, and 300 ms. */
export const Sleeper = sleeping("test.sleeper", 3_600_000);
export const Dozer = sleeping("test.dozer", 1_800_000);
export const Napper = sleeping("test.napper", 300);

/** A kind whose part gives one tool, `tools_run`. */
export const Tools = defineThing("test.tools", { version: 1, ticks: {}, input: obj({}) });

/** How often the `Tools` facet's setup ran: each run (a load, a reload) is a new version of its code. */
export let generation = 0;

/** Lets the running `tools_run` call end; resolved once a call entered. */
export let gate = Promise.withResolvers<void>();
export let entered = Promise.withResolvers<void>();

/**
 * The `Tools` facet: each setup is a new version of its code, whose `tools_run` answers its version once the test opens
 * the gate (or at once with `waits: false`), and settles when its call is aborted.
 */
const toolsFacet = (waits = true) => ({
	name: "test.tools",
	facet: defineFacet((_host, self) => {
		const version = ++generation;
		const run = defineTool({
			name: "tools_run",
			direct: true,
			description: "Runs.",
			parameters: obj({}),
			execute: async (_args, _api, ctx) => {
				entered.resolve();
				if (waits) await Promise.race([gate.promise, untilAborted(ctx)]);
				return { output: [{ type: "text", text: `v${version}` }] };
			},
		});
		thingHarness(self, Tools, () => ({ tools: [run] }));
	}),
});

/** The texts of the root conversation's tool results and its last assistant message. */
export async function transcript(harness: OpenHarness) {
	const root = (await harness.durable.conversation(ROOT_CONVERSATION_ID, context))!;
	const { messages } = await root.context(context);
	const texts = (role: string) => {
		const found: string[] = [];
		for (const message of messages) {
			if (message.role !== role) continue;
			if (typeof message.content === "string") found.push(message.content);
			else for (const part of message.content) if (part.type === "text") found.push(part.text);
		}
		return found;
	};
	return { results: texts("toolResult"), answers: texts("assistant") };
}

/** The extensions of the root conversation, in order. */
export async function extensions(harness: OpenHarness) {
	const root = (await harness.durable.conversation(ROOT_CONVERSATION_ID, context))!;
	return (await root.agent(context)).extensions;
}

/** A world holding the model provider and `Tools`, with the facet `toolsFacet(waits)` and `facets`. */
export const toolsWorld = (options: { waits?: boolean; at?: string; facets?: WorldOptions["facets"] } = {}) =>
	harnessWorld(context, {
		holding: holdingOf({ [ModelProviderKind.name]: [PROVIDER], [Tools.name]: [] }),
		settings: SETTINGS,
		facets: [toolsFacet(options.waits), ...(options.facets ?? [])],
		...(options.at === undefined ? {} : { at: options.at }),
	});

/** Submits a turn whose model calls `tools_run` once, then answers "done". */
export async function submitRun(harness: OpenHarness, requestId: string) {
	gate = Promise.withResolvers<void>();
	entered = Promise.withResolvers<void>();
	FAUX.setResponses([
		fauxAssistantMessage([fauxToolCall("tools_run", {})], { stopReason: "toolUse" }),
		fauxAssistantMessage([fauxText("done")]),
	]);
	return await harness.submit(undefined, { text: "run", requestId }, context);
}

/** The settled status of submission `id`. */
export async function settled(harness: OpenHarness, id: SubmissionId) {
	return (await (await harness.durable.submission(id, context))!.wait(context)).status;
}

/** Lets `ms` pass (a test's settling time, never a gate on work). */
export const settledFor = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
