// What the sessions plugin's worker holds (`HeldThings`: an interface-wide part called with the things the session's
// agent is given, by their slots; a thing taken away leaves at once), the plugin reloaded while in use (the holding
// hands over, the settings and the reports go on, on the worker and on the server), and `SessionStart` (the server
// only).

import assert from "node:assert/strict";
import { StatementSync } from "node:sqlite";
import { describe, it } from "node:test";
import {
	BACKGROUND_CONTEXT as context,
	type Link,
	type P4Principal,
	type RefState,
	until,
} from "@earendil-works/p4/v1";
import { Things } from "@earendil-works/p4/v1/server";
import { HeldThings, interfaceSlot, ROOT_CONVERSATION_ID, SessionSettings } from "@earendil-works/p4/v1/worker";
import { eventually, within } from "../../../../test/until.ts";
import { Device, Local } from "../../../things/test/kinds/interface/devices.ts";
import { type Report, SessionStart } from "../../contract.ts";
import { SESSIONS } from "../sessions.ts";
import { called, Sleeper, s, workerOf } from "./shared.ts";

describe("the holding", () => {
	it("calls the parts with what the agent is given: an interface-wide part at its slot", async () => {
		const session = await s.session("Robot");
		const worker = await workerOf(session);
		const held = await worker.host.registry(HeldThings, context);
		const slot = interfaceSlot(Device.name, "test.parts");
		const holding = await until(
			held,
			(value) => (value?.things.get(slot)?.length ?? 0) > 0,
			within("the holding", context),
		);
		const [device] = holding!.things.get(slot)!;
		assert.deepEqual([device?.kind, device?.implements, device?.depth], [Local.name, Device.name, 1]);
		await eventually(
			() => called.devices,
			(things) => things.includes(device!.thing),
		);
		// Work withheld from the session's agent: the device leaves at once.
		await s.n.tick(s.n.nycode, device!.thing, { kind: "agent", session }, "work", false);
		await until(held, (value) => value?.things.get(slot) === undefined, within("the withholding", context));
	});

	// Astra, ERNDL-1250 non-core round: a reference that went from live back to loading (its link lost) stayed listed
	// with its old grant.
	it("takes a thing away once its reference is no longer live (the worker's link lost)", async (t) => {
		let link: Link | undefined;
		const accept = s.n.host.accept.bind(s.n.host);
		t.mock.method(
			s.n.host,
			"accept",
			(to: Link, ...rest: Parameters<typeof accept> extends [Link, ...infer R] ? R : never) => {
				link = to;
				return accept(to, ...rest);
			},
		);
		const session = await s.session("Robot");
		const worker = await workerOf(session);
		const held = await worker.host.registry(HeldThings, context);
		const slot = interfaceSlot(Device.name, "test.parts");
		const holding = await until(
			held,
			(value) => (value?.things.get(slot)?.length ?? 0) > 0,
			within("the holding", context),
		);
		const [device] = holding!.things.get(slot)!;
		link!.close();
		await eventually(
			() => device!.ref.state.value.kind,
			(kind) => kind !== "live",
		);
		await until(held, (value) => value?.things.get(slot) === undefined, within("the device taken away", context));
	});
});

describe("reloads while in use", () => {
	it("the sessions plugin on the worker: the holding hands over, the settings and the reports go on", async () => {
		const session = await s.session("Robot");
		const agent = await s.agentOf(session);
		const worker = await workerOf(session);
		const held = await worker.host.registry(HeldThings, context);
		const slot = interfaceSlot(Device.name, "test.parts");
		await until(held, (value) => (value?.things.get(slot)?.length ?? 0) > 0, within("the holding", context));
		await worker.reload(SESSIONS, context);
		await until(held, (value) => (value?.things.get(slot)?.length ?? 0) > 0, within("the holding again", context));
		const settings = await worker.host.registry(SessionSettings, context);
		const model = { provider: "p1", model: "m9", thinking: "low" } as const;
		await s.store.setModel({ agent, model }, context);
		await until(settings, (value) => value?.model?.model === "m9", within("the model after the reload", context));
		const harness = await worker.harness(context);
		const id = await harness.submit(undefined, { text: "hi", requestId: "r-reload" }, context);
		await (await harness.durable.submission(id, context))!.wait(context);
		const things = await s.n.host.get(Things, {}, context);
		await eventually(
			async () => (await things.factsOf({ rows: [session] }, context))[0],
			(facts) => facts?.attention === "failed",
		);
	});

	it("the sessions plugin on the worker: its reporter goes on after the server's seq, so a sleep armed then is recorded", async (t) => {
		const session = await s.session("Robot");
		const worker = await workerOf(session);
		const harness = await worker.harness(context);
		const row = async () => (await s.store.agents.ofSession.page({ session }, 1, context)).items[0]!;
		await eventually(row, (now) => now.incarnation === worker.host.incarnation);
		// A long-lived worker's seq, far past what a restarted reporter counts from.
		const far = 100_000;
		const report: Report = {
			kind: "whole",
			seq: far,
			run: { kind: "idle" },
			busy: 0,
			conversations: [],
			lastMessage: 0,
			answeredAt: 0,
			wakeAt: null,
		};
		await s.store.report({ session, incarnation: worker.host.incarnation, report }, context);
		// The reads of A's rows from here: each report reads A's row once.
		let reads = 0;
		const all = StatementSync.prototype.all;
		t.mock.method(StatementSync.prototype, "all", function (this: StatementSync, ...args: Parameters<typeof all>) {
			if (this.sourceSQL.includes("sessions.agents")) reads++;
			return all.apply(this, args);
		});
		await worker.reload(SESSIONS, context);
		const task = await harness.durable.commit(
			(tx) =>
				tx.createTask(Sleeper, null, { ownership: { kind: "conversation" }, conversationId: ROOT_CONVERSATION_ID }),
			context,
		);
		const { at } = await until(harness.deadline, (value) => value.at !== undefined, within("the deadline", context));
		const after = await eventually(row, (now) => now.wakeAt === at);
		// Answered behind once, then a whole report right after the server's seq: a few reads, never one per seq.
		assert.ok(after.seq > far, `${after.seq}`);
		assert.ok(reads < 50, `${reads} reads of A's rows`);
		await harness.durable.abortTask(task, context);
	});

	it("the sessions plugin on the server: the worker's settings and reports go on", async () => {
		const session = await s.session("Robot");
		const agent = await s.agentOf(session);
		const worker = await workerOf(session);
		const settings = await worker.host.registry(SessionSettings, context);
		await until(settings, (value) => value !== undefined, within("the settings", context));
		await s.n.world.reload(SESSIONS, context);
		const model = { provider: "p1", model: "m8", thinking: "low" } as const;
		await s.store.setModel({ agent, model }, context);
		await until(settings, (value) => value?.model?.model === "m8", within("the model after the reload", context));
	});
});

describe("SessionStart", () => {
	it("is held by the server only", async () => {
		const session = await s.session("Robot");
		const worker = await workerOf(session);
		const state = (principal: P4Principal) =>
			worker.host.root(
				async (ctx) => (await ctx.get(SessionStart, { session }, { readyTimeout: 500 })).state.value,
				context,
				{ principal },
			);
		assert.equal(((await state({ kind: "server" })) as RefState).kind, "live");
		await assert.rejects(state({ kind: "person", id: "p1", name: "Ann" }));
	});
});
