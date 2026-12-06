// The reporter of the sessions plugin's worker: its first report whole and fenced by the worker's own incarnation, a
// run's failure reported and published, each change of the deadline reported as the next wake (the worker busy while
// it sleeps), a move of an idle conversation reported, and a named subagent reported while it is in the map.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	BACKGROUND_CONTEXT as context,
	conversationKey,
	type Link,
	MAIN_CONVERSATION,
	memoryLinkPair,
	until,
} from "@earendil-works/p4/v1";
import { Things } from "@earendil-works/p4/v1/server";
import { ROOT_CONVERSATION_ID, WorkerBusy } from "@earendil-works/p4/v1/worker";
import { eventually, within } from "../../../../test/until.ts";
import { AT, FixedSleeper, named, Sleeper, s, workerOf } from "./shared.ts";

describe("the reporter", () => {
	it("sends a whole first report fenced by the worker's incarnation, then a run's failure, published", async () => {
		const session = await s.session("Robot");
		const agent = await s.agentOf(session);
		const worker = await workerOf(session);
		await eventually(
			async () => (await s.store.agents.one.page({ agent }, 1, context)).items[0],
			(row) => row?.incarnation === worker.host.incarnation && row.seq >= 1,
		);
		// No model chosen: the run ends `no_model`, a failure the reporter maps and the World shows.
		const harness = await worker.harness(context);
		const id = await harness.submit(undefined, { text: "hi", requestId: "r1" }, context);
		await (await harness.durable.submission(id, context))!.wait(context);
		const things = await s.n.host.get(Things, {}, context);
		await eventually(
			async () => (await things.factsOf({ rows: [session] }, context))[0],
			(facts) => facts?.attention === "failed",
		);
		const conversations = (await s.store.conversations.of.page({ agent }, 10, context)).items;
		assert.deepEqual(
			conversations.map(({ conversation, run }) => [conversation, run.kind]),
			[[MAIN_CONVERSATION, "failed"]],
		);
	});

	it("reports each change of the deadline as the next wake (cleared: none); the worker is busy while it sleeps", async () => {
		const session = await s.session("Robot");
		const agent = await s.agentOf(session);
		const worker = await workerOf(session);
		const harness = await worker.harness(context);
		const busy = await worker.host.registry(WorkerBusy, context);
		const wakeAt = async () => (await s.store.agents.one.page({ agent }, 1, context)).items[0]?.wakeAt;
		const sleeper = await harness.durable.commit(
			(tx) =>
				tx.createTask(Sleeper, null, { ownership: { kind: "conversation" }, conversationId: ROOT_CONVERSATION_ID }),
			context,
		);
		const { at } = await until(harness.deadline, (value) => value.at !== undefined, within("the deadline", context));
		await eventually(wakeAt, (stored) => stored === at);
		assert.equal(busy.value, 1);
		await harness.durable.abortTask(sleeper, context);
		await eventually(wakeAt, (stored) => stored === 0);
		await eventually(
			() => busy.value,
			(value) => value === 0,
		);
	});
	// Astra, ERNDL-1250 core round 4: a clear the server applied, its answer lost, then the same deadline armed again
	// offline: nothing differed from the last answered report, so nothing was sent.
	it("sends a whole report after one whose answer didn't arrive: a sleep armed again at the same deadline reaches A", async (t) => {
		const session = await s.session("Robot");
		// The server's link to the worker, its answers withheld while `withheld`.
		let link: Link | undefined;
		let withheld = false;
		const accept = s.n.host.accept.bind(s.n.host);
		t.mock.method(
			s.n.host,
			"accept",
			(to: Link, ...rest: Parameters<typeof accept> extends [Link, ...infer R] ? R : never) => {
				link = to;
				const gated: Link = {
					send: (bytes) => {
						if (!withheld) to.send(bytes);
					},
					onMessage: (listener) => to.onMessage(listener),
					onClose: (listener) => to.onClose(listener),
					close: () => to.close(),
				};
				return accept(gated, ...rest);
			},
		);
		const worker = await workerOf(session);
		const harness = await worker.harness(context);
		const row = async () => (await s.store.agents.ofSession.page({ session }, 1, context)).items[0]!;
		const sleep = () =>
			harness.durable.commit(
				(tx) =>
					tx.createTask(FixedSleeper, null, {
						ownership: { kind: "conversation" },
						conversationId: ROOT_CONVERSATION_ID,
					}),
				context,
			);
		const first = await sleep();
		await eventually(row, (now) => now.wakeAt === AT);
		await new Promise<void>((resolve) => setImmediate(resolve));
		// The clear is applied; its answer never reaches the worker, whose link then drops.
		withheld = true;
		await harness.durable.abortTask(first, context);
		await eventually(row, (now) => now.wakeAt === 0);
		link!.close();
		await new Promise<void>((resolve) => setImmediate(resolve));
		withheld = false;
		const second = await sleep();
		await until(harness.deadline, (value) => value.at === AT, within("armed again", context));
		// The same worker linked again.
		const [up, down] = memoryLinkPair();
		worker.host.connect(up, { principal: { kind: "server" }, trusted: true }, context);
		s.n.host.accept(down, { principal: { kind: "worker", session }, trusted: true }, context);
		try {
			await eventually(row, (now) => now.wakeAt === AT);
		} finally {
			await harness.durable.abortTask(second, context);
		}
	});
});

describe("the reporter's locations", () => {
	// Astra, ERNDL-1250 non-core round: a move of an idle conversation reached the harness, but the agent thing's
	// `conversations` kept the old folder until something else was reported.
	it("reports a move of an idle conversation, with nothing else happening", async () => {
		const session = await s.session("Robot");
		const agent = await s.agentOf(session);
		const worker = await workerOf(session);
		const harness = await worker.harness(context);
		const reported = async () => (await s.store.conversations.of.page({ agent }, 2, context)).items[0];
		await eventually(reported, (row) => row?.conversation === MAIN_CONVERSATION);
		const { location } = (await s.store.agents.one.page({ agent }, 1, context)).items[0]!;
		const to = { machine: location!.machine, folder: "/work" };
		const ann = await s.n.person("Ann");
		await s.n.tick(session, agent, { kind: "person", person: ann.id }, "configure", true);
		await s.n.holding(ann, session, agent, (ref, ctx) =>
			ref.moveLocation!({ conversation: MAIN_CONVERSATION, location: to }, ctx),
		);
		await eventually(
			() => harness.location(MAIN_CONVERSATION, context),
			(at) => at?.folder === "/work",
		);
		await eventually(reported, (row) => row?.location?.folder === "/work");
	});
});

describe("the reporter's conversations", () => {
	it("reports a subagent the subagents plugin names, and its end once it leaves the map", async () => {
		const session = await s.session("Robot");
		const agent = await s.agentOf(session);
		const worker = await workerOf(session);
		const harness = await worker.harness(context);
		const child = await harness.durable.commit(async (tx) => {
			const taskId = await tx.createTask(Sleeper, null, {
				ownership: { kind: "conversation" },
				conversationId: ROOT_CONVERSATION_ID,
			});
			return (await tx.createConversation({ ownership: { kind: "task", taskId } })).id;
		}, context);
		const key = conversationKey(child);
		const keys = async () =>
			(await s.store.conversations.of.page({ agent }, 10, context)).items.map(({ conversation }) => conversation);
		named!.set(new Map([[key, { name: "helper" }]]));
		await eventually(keys, (found) => found.includes(key) && found.includes(MAIN_CONVERSATION));
		named!.set(new Map());
		await eventually(keys, (found) => !found.includes(key));
	});
});
