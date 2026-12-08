// The harness on a session's worker, its work (`runtime.ts`, `worker.ts`; target §6, §19): the worker counts
// busy while a sleep is armed; interface-wide parts installed under their slot; tool results' images fitted before
// they are stored; reloads while in use; a tool's Chord calls run as the session's worker; Durable's run settings
// reach the next request; a tool's environment.

import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { deflateSync } from "node:zlib";
import {
	BACKGROUND_CONTEXT as context,
	contribute,
	defineFacet,
	defineInterface,
	defineThing,
	obj,
	until,
	type Writable,
} from "@earendil-works/p4/v1";
import {
	type Conversation,
	chord,
	createCodingTools,
	defineExtension,
	defineTool,
	fauxAssistantMessage,
	fauxText,
	fauxToolCall,
	HarnessPlugins,
	HarnessSettings,
	type HeldThing,
	hook,
	interfaceSlot,
	ROOT_CONVERSATION_ID,
	type RunSettings,
	SessionHarness,
	ToolTask,
	thingHarness,
	WorkerBusy,
} from "@earendil-works/p4/v1/worker";
import { eventually } from "../../../../../test/until.ts";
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
import {
	Dozer,
	entered,
	extensions,
	gate,
	generation,
	Sleeper,
	scheduling,
	settled,
	submitRun,
	Tools,
	toolsWorld,
	transcript,
} from "./shared.ts";

let world: HarnessWorld | undefined;

afterEach(async () => {
	await world?.close(context);
	world = undefined;
});

/** A tool that returns a 3000x2000 PNG (and a damaged one). */
const Screens = defineThing("test.screens", { version: 1, ticks: {}, input: obj({}) });
const shot = defineTool({
	name: "screens_shot",
	direct: true,
	description: "Takes a screenshot.",
	parameters: obj({}),
	execute: async () => ({
		output: [
			{ type: "image", data: png(3000, 2000).toString("base64"), mimeType: "image/png" },
			{ type: "image", data: Buffer.from("not a png").toString("base64"), mimeType: "image/png" },
		],
	}),
});

/** Whether `conversation`'s result of tool `name` carries one image, fitted within 2000x2000. */
async function fittedImage(conversation: Conversation, name: string): Promise<boolean> {
	const { messages } = await conversation.context(context);
	const result = messages.find((message) => message.role === "toolResult" && message.toolName === name);
	if (result?.role !== "toolResult") return false;
	const images = result.content.filter((part) => part.type === "image");
	const [width, height] = images.length === 1 ? pngSize(Buffer.from(images[0]!.data, "base64")) : [0, 0];
	return width > 0 && width <= 2000 && height <= 2000;
}

/** A solid grey PNG of `width` x `height`. */
function png(width: number, height: number): Buffer {
	const chunk = (type: string, data: Buffer) => {
		const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
		const out = Buffer.alloc(body.length + 8);
		out.writeUInt32BE(data.length, 0);
		body.copy(out, 4);
		out.writeUInt32BE(crc(body), body.length + 4);
		return out;
	};
	const header = Buffer.alloc(13);
	header.writeUInt32BE(width, 0);
	header.writeUInt32BE(height, 4);
	header.set([8, 0, 0, 0, 0], 8); // 8-bit grey
	const row = Buffer.alloc(width + 1, 0x80);
	row[0] = 0;
	const raw = Buffer.concat(Array.from({ length: height }, () => row));
	return Buffer.concat([
		Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
		chunk("IHDR", header),
		chunk("IDAT", deflateSync(raw)),
		chunk("IEND", Buffer.alloc(0)),
	]);
}

/** A PNG's or JPEG's size from its header. */
function pngSize(bytes: Buffer): [number, number] {
	if (bytes[0] === 0x89) return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
	// JPEG: the first start-of-frame marker holds height, then width.
	for (let i = 2; i < bytes.length; ) {
		const marker = bytes[i + 1]!;
		const length = bytes.readUInt16BE(i + 2);
		if (marker >= 0xc0 && marker <= 0xc3) return [bytes.readUInt16BE(i + 7), bytes.readUInt16BE(i + 5)];
		i += 2 + length;
	}
	throw new Error("no image size");
}

/** PNG's CRC-32. */
function crc(bytes: Buffer): number {
	let c = ~0;
	for (const byte of bytes) {
		c ^= byte;
		for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
	}
	return ~c >>> 0;
}

describe("busy", () => {
	it("counts busy while a sleep is armed, idle once none is", async () => {
		const plugin = defineFacet((_host, self) =>
			self.contribute(HarnessPlugins, [defineExtension({ name: "test.sleeps", tasks: [Sleeper, Dozer] })]),
		);
		world = await harnessWorld(context, { session: false, facets: [{ name: "test.plugin", facet: plugin }] });
		const harness = await world.harness(context);
		const busy = await world.host.registry(WorkerBusy, context);
		const late = await harness.durable.commit(
			(tx) =>
				tx.createTask(Sleeper, null, { ownership: { kind: "conversation" }, conversationId: ROOT_CONVERSATION_ID }),
			context,
		);
		const first = await until(harness.deadline, ({ at }) => at !== undefined, context);
		await eventually(
			() => busy.value,
			(value) => value === 1,
		);
		// An earlier sleep is a new deadline, still busy.
		const early = await harness.durable.commit(
			(tx) =>
				tx.createTask(Dozer, null, { ownership: { kind: "conversation" }, conversationId: ROOT_CONVERSATION_ID }),
			context,
		);
		await until(harness.deadline, (value) => value !== first && value.at !== undefined, context);
		assert.equal(busy.value, 1);
		await harness.durable.abortTask(early, context);
		await harness.durable.abortTask(late, context);
		await until(harness.deadline, ({ at }) => at === undefined, context);
		await eventually(
			() => busy.value,
			(value) => value === 0,
		);
	});
});

describe("interface-wide parts", () => {
	it("are called with the things the holding lists at their slot, installed under it, called again with none once the holding drops them", async () => {
		const Gadget = defineInterface("test.gadget", { version: 1, ticks: {} });
		const seen: (readonly string[])[] = [];
		const gadgets = defineFacet((_host, self) =>
			thingHarness(self, Gadget, (things) => {
				seen.push(things.map(({ thing }) => thing));
				return { namespace: { name: "gadgets", description: "Gadgets." } };
			}),
		);
		const slot = interfaceSlot(Gadget.name, "test.gadgets");
		const gadget = { thing: "g1" } as unknown as HeldThing;
		world = await harnessWorld(context, {
			holding: holdingOf({ [ModelProviderKind.name]: [PROVIDER], [slot]: [gadget] }),
			settings: SETTINGS,
			facets: [{ name: "test.gadgets", facet: gadgets }],
		});
		const harness = await world.harness(context);
		await eventually(
			async () => (await extensions(harness)).map(({ name }) => name),
			(names) => names.includes(slot),
		);
		assert.deepEqual(seen.at(-1), ["g1"]);
		world.hold(holdingOf({ [ModelProviderKind.name]: [PROVIDER] }));
		await eventually(
			() => seen.at(-1),
			(things) => things?.length === 0,
		);
	});
});

describe("images", () => {
	it("fits a tool result's images before they are stored, leaving a damaged one out with a note", async () => {
		world = await harnessWorld(context, {
			holding: holdingOf({ [ModelProviderKind.name]: [PROVIDER], [Screens.name]: [] }),
			settings: SETTINGS,
			facets: [partFacet("test.screens", Screens, () => ({ tools: [shot] }))],
		});
		const harness = await world.harness(context);
		FAUX.setResponses([
			fauxAssistantMessage([fauxToolCall("screens_shot", {})], { stopReason: "toolUse" }),
			fauxAssistantMessage([fauxText("ok")]),
		]);
		const id = await harness.submit(undefined, { text: "shoot", requestId: "r2" }, context);
		assert.equal((await (await harness.durable.submission(id, context))!.wait(context)).status, "done");
		const root = (await harness.durable.conversation(ROOT_CONVERSATION_ID, context))!;
		const { messages } = await root.context(context);
		const result = messages.find((message) => message.role === "toolResult");
		assert.ok(result !== undefined && result.role === "toolResult");
		const images = result.content.filter((part) => part.type === "image");
		assert.equal(images.length, 1);
		const [width, height] = pngSize(Buffer.from(images[0]!.data, "base64"));
		assert.ok(width <= 2000 && height <= 2000, `${width}x${height}`);
		// What changed is said in the info diagnostic (code `image`), the damaged image's note included.
		const notes = result.content.filter((part) => part.type === "text").map(({ text }) => text);
		assert.ok(
			notes.some((text) => /\[info\].*cannot be prepared/s.test(text)),
			notes.join("\n"),
		);
	});

	it("leaves a nested call's image to its program, fits a subagent's and an always-installed hook's", async () => {
		const nested = defineTool({
			name: "screens_nested",
			direct: true,
			description: "Takes a screenshot through another tool.",
			parameters: obj({}),
			execute: async (_args, api, ctx) => {
				const run = await api.executeTool("screens_shot", {}, ctx);
				const [first] = run.structuredOutput as { type: string; data: string }[];
				return { output: [{ type: "text", text: pngSize(Buffer.from(first!.data, "base64")).join("x") }] };
			},
		});
		const plain = defineTool({
			name: "screens_plain",
			direct: true,
			description: "Answers text.",
			parameters: obj({}),
			execute: async () => ({ output: [{ type: "text", text: "plain" }] }),
		});
		const hooked = defineFacet((_host, self) =>
			self.contribute(HarnessPlugins, [
				defineExtension({
					name: "test.hooked",
					tasks: [Sleeper],
					hooks: [
						hook(ToolTask, {
							afterTool: (call, result) =>
								call.name === "screens_plain"
									? {
											...result,
											output: [
												{ type: "image", data: png(3000, 2000).toString("base64"), mimeType: "image/png" },
											],
										}
									: undefined,
						}),
					],
				}),
			]),
		);
		world = await harnessWorld(context, {
			holding: holdingOf({ [ModelProviderKind.name]: [PROVIDER], [Screens.name]: [] }),
			settings: SETTINGS,
			facets: [
				partFacet("test.screens", Screens, () => ({ tools: [shot, nested, plain] })),
				{ name: "test.hooked", facet: hooked },
			],
		});
		const harness = await world.harness(context);
		await eventually(
			() => scheduling(world!),
			(state) => state === "running",
		);
		const calling = (tool: string) => [
			fauxAssistantMessage([fauxToolCall(tool, {})], { stopReason: "toolUse" }),
			fauxAssistantMessage([fauxText("ok")]),
		];
		FAUX.setResponses([...calling("screens_nested"), ...calling("screens_plain")]);
		assert.equal(
			await settled(harness, await harness.submit(undefined, { text: "n", requestId: "r-n" }, context)),
			"done",
		);
		assert.equal(
			await settled(harness, await harness.submit(undefined, { text: "p", requestId: "r-p" }, context)),
			"done",
		);
		const { results } = await transcript(harness);
		assert.equal(results[0], "3000x2000");
		const root = (await harness.durable.conversation(ROOT_CONVERSATION_ID, context))!;
		assert.ok(await fittedImage(root, "screens_plain"));
		const child = await harness.durable.commit(async (tx) => {
			const owner = await tx.createTask(Sleeper, null, {
				ownership: { kind: "conversation" },
				conversationId: ROOT_CONVERSATION_ID,
			});
			return (await tx.createConversation({ ownership: { kind: "task", taskId: owner } })).id;
		}, context);
		const subagent = (await harness.durable.conversation(child, context))!;
		FAUX.setResponses(calling("screens_shot"));
		const id = (await subagent.submit({ type: "input", content: "shoot", requestId: "r-sub" }, context)).id;
		assert.equal(await settled(harness, id), "done");
		assert.ok(await fittedImage(subagent, "screens_shot"));
	});
});

describe("reloads while in use", () => {
	it("a kind's plugin mid-call: its extension replaced in place, the running call finishing on the old code", async () => {
		world = await toolsWorld();
		const harness = await world.harness(context);
		const id = await submitRun(harness, "r-kind");
		await entered.promise;
		const before = await extensions(harness);
		const old = before.find(({ name }) => name === Tools.name);
		await world.reload("test.tools", context);
		await eventually(
			() => extensions(harness),
			(installed) => installed.find(({ name }) => name === Tools.name) !== old,
		);
		const after = await extensions(harness);
		assert.deepEqual(
			after.map(({ name }) => name),
			before.map(({ name }) => name),
		);
		assert.ok(after.every((extension, i) => extension === before[i] || extension.name === Tools.name));
		gate.resolve();
		assert.equal(await settled(harness, id), "done");
		const { results, answers } = await transcript(harness);
		assert.deepEqual(results, [`v${generation - 1}`]);
		assert.equal(answers.at(-1), "done");
	});

	it("the harness plugin mid-run: the old Durable closed, the new one resuming the run to its answer", async () => {
		world = await toolsWorld();
		const old = await world.harness(context);
		const id = await submitRun(old, "r-harness");
		await entered.promise;
		const { durable } = old;
		await world.reload(HARNESS.name, context);
		const registry = await world.host.registry(SessionHarness, context);
		const renewed = (await until(registry, (value) => value !== undefined && value !== old, context))!;
		await assert.rejects(durable.inspect(context));
		assert.equal(await settled(renewed, id), "done");
		assert.equal((await transcript(renewed)).answers.at(-1), "done");
	});

	it("the things plugin: the kinds' extensions stay, and a submit after it runs", async () => {
		world = await toolsWorld({ waits: false });
		const harness = await world.harness(context);
		const before = (await extensions(harness)).map(({ name }) => name);
		await world.reload("@earendil-works/p4-things", context);
		const id = await submitRun(harness, "r-things");
		assert.equal(await settled(harness, id), "done");
		assert.deepEqual(
			(await extensions(harness)).map(({ name }) => name),
			before,
		);
	});
});

describe("a tool's Chord calls", () => {
	it("run as the session's worker: every phase context carries the worker's host", async () => {
		const Who = defineThing("test.who", { version: 1, ticks: {}, input: obj({}) });
		const who = defineTool({
			name: "who_am_i",
			direct: true,
			description: "Answers who the tool acts as.",
			parameters: obj({}),
			execute: async (_args, _api, ctx) => ({
				output: [{ type: "text", text: await chord(async (scope) => JSON.stringify(scope.principal), ctx) }],
			}),
		});
		world = await harnessWorld(context, {
			holding: holdingOf({ [ModelProviderKind.name]: [PROVIDER], [Who.name]: [] }),
			settings: SETTINGS,
			facets: [partFacet("test.who", Who, () => ({ tools: [who] }))],
		});
		const harness = await world.harness(context);
		FAUX.setResponses([
			fauxAssistantMessage([fauxToolCall("who_am_i", {})], { stopReason: "toolUse" }),
			fauxAssistantMessage([fauxText("ok")]),
		]);
		const id = await harness.submit(undefined, { text: "who", requestId: "r-who" }, context);
		assert.equal(await settled(harness, id), "done");
		assert.deepEqual(
			(await transcript(harness)).results.map((text) => JSON.parse(text)),
			[{ kind: "worker", session: "s1" }],
		);
	});
});

describe("Durable's run settings", () => {
	it("reach the next request from a watchable contribution, without a commit", async () => {
		let given: Writable<RunSettings> | undefined;
		const plugin = defineFacet((host) =>
			contribute(host, "test.run", (object) => {
				given = object.writable<RunSettings>({ stream: { headers: { "x-test": "one" } } });
				object.contribute(HarnessSettings, given);
			}),
		);
		world = await harnessWorld(context, {
			holding: holdingOf({ [ModelProviderKind.name]: [PROVIDER] }),
			settings: SETTINGS,
			facets: [{ name: "test.run", facet: plugin }],
		});
		const harness = await world.harness(context);
		const seen: (string | undefined)[] = [];
		const answer = (_context: unknown, options: { headers?: Record<string, string | null> } | undefined) => {
			seen.push(options?.headers?.["x-test"] ?? undefined);
			return fauxAssistantMessage("ok");
		};
		FAUX.setResponses([answer]);
		assert.equal(
			await settled(harness, await harness.submit(undefined, { text: "1", requestId: "h1" }, context)),
			"done",
		);
		given!.set({ stream: { headers: { "x-test": "two" } } });
		FAUX.setResponses([answer]);
		assert.equal(
			await settled(harness, await harness.submit(undefined, { text: "2", requestId: "h2" }, context)),
			"done",
		);
		assert.deepEqual(seen, ["one", "two"]);
		// @ts-expect-error: the extension selection is the harness's, never a run setting.
		const refused: RunSettings = { extensions: [] };
		assert.ok(refused);
	});
});

describe("a tool's environment", () => {
	it("is none where no kind gives one: Durable's tools answer an error result", async () => {
		const Files = defineThing("test.files", { version: 1, ticks: {}, input: obj({}) });
		const read = createCodingTools().tools!.find(({ name }) => name === "read")!;
		world = await harnessWorld(context, {
			holding: holdingOf({ [ModelProviderKind.name]: [PROVIDER], [Files.name]: [] }),
			settings: { ...SETTINGS, location: { machine: "nowhere", folder: "/w" } },
			facets: [partFacet("test.files", Files, () => ({ tools: [{ ...read, direct: true }] }))],
		});
		const harness = await world.harness(context);
		FAUX.setResponses([
			fauxAssistantMessage([fauxToolCall("read", { path: "a.txt" })], { stopReason: "toolUse" }),
			fauxAssistantMessage([fauxText("ok")]),
		]);
		const id = await harness.submit(undefined, { text: "read", requestId: "r-env" }, context);
		assert.equal(await settled(harness, id), "done");
		const root = (await harness.durable.conversation(ROOT_CONVERSATION_ID, context))!;
		const result = (await root.context(context)).messages.find((message) => message.role === "toolResult");
		assert.ok(result?.role === "toolResult" && result.isError, JSON.stringify(result));
	});
});
