// The settings the sessions plugin's worker follows (`SessionSettings`, from `OwnAgent`: live, the conversations'
// choices from its whole list, `ended` once the session is archived, followed again once restored), the first follow
// of the members held back included.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context, MAIN_CONVERSATION, until } from "@earendil-works/p4/v1";
import { ROOT_CONVERSATION_ID, SessionSettings } from "@earendil-works/p4/v1/worker";
import { within } from "../../../../test/until.ts";
import { OwnAgent } from "../../contract.ts";
import { AT, FixedSleeper, holdMembersFollow, s, workerOf } from "./shared.ts";

describe("the settings", () => {
	it("follow the agent thing live, end when the session is archived, and follow again once restored", async () => {
		const session = await s.session("Robot");
		const agent = await s.agentOf(session);
		const worker = await workerOf(session);
		const settings = await worker.host.registry(SessionSettings, context);
		const first = await until(settings, (value) => value !== undefined, within("the settings", context));
		assert.deepEqual([first?.ended, first?.model], [false, null]);
		const model = { provider: "p1", model: "m1", thinking: "low" } as const;
		await s.store.setModel({ agent, model }, context);
		await until(settings, (value) => value?.model?.model === "m1", within("the model", context));
		await s.n.things.setArchived({ parent: s.n.nycode, thing: session, archived: true }, context);
		const ended = await until(settings, (value) => value?.ended === true, within("the end", context));
		assert.equal(ended?.model?.model, "m1", "the choices last followed are kept");
		await s.n.things.setArchived({ parent: s.n.nycode, thing: session, archived: false }, context);
		await until(settings, (value) => value?.ended === false, within("the restore", context));
	});

	it("follow the conversations' choices, set and dropped; a change of the defaults alone keeps their map", async () => {
		const session = await s.session("Robot");
		const agent = await s.agentOf(session);
		const worker = await workerOf(session);
		const settings = await worker.host.registry(SessionSettings, context);
		await until(settings, (value) => value !== undefined, within("the settings", context));
		const location = { machine: "box", folder: "/w" };
		await s.store.moveLocation({ agent, conversation: MAIN_CONVERSATION, location }, context);
		const moved = await until(
			settings,
			(value) => value?.conversations.get(MAIN_CONVERSATION)?.location !== undefined,
			within("the choice", context),
		);
		assert.deepEqual(moved?.conversations.get(MAIN_CONVERSATION), { conversation: MAIN_CONVERSATION, location });
		const model = { provider: "p1", model: "m1", thinking: "low" } as const;
		await s.store.setModel({ agent, model }, context);
		const defaults = await until(settings, (value) => value?.model?.model === "m1", within("the model", context));
		// The harness applies no conversation's entry again for a change of the defaults alone.
		assert.equal(defaults?.conversations, moved?.conversations);
		await s.store.moveLocation({ agent, conversation: MAIN_CONVERSATION, location: null }, context);
		await until(settings, (value) => value?.conversations.size === 0, within("the move dropped", context));
	});
});

describe("the settings while their members open", () => {
	// Astra, ERNDL-1250 keeper delta: archived while the worker's first follow of OwnAgent's members was under way, the
	// denial rejected the follow and was never seen: no `ended`, and the harness ran a pending task after its readiness
	// bound.
	it("publish ended when archived before the members' first follow is answered; follow once restored", async (t) => {
		const session = await s.session("Robot");
		const agent = await s.agentOf(session);
		const gate = holdMembersFollow(t);
		const starting = workerOf(session);
		await gate.reached;
		try {
			const worker = await starting;
			const settings = await worker.host.registry(SessionSettings, context);
			const harness = await worker.harness(context);
			await harness.durable.commit(
				(tx) =>
					tx.createTask(FixedSleeper, null, {
						ownership: { kind: "conversation" },
						conversationId: ROOT_CONVERSATION_ID,
					}),
				context,
			);
			const own = worker.host.hold(OwnAgent, { session }, context);
			try {
				await s.n.things.setArchived({ parent: s.n.nycode, thing: session, archived: true }, context);
				await until(own.state, (state) => state.kind === "failed", within("the denial", context));
				gate.release();
				// Ended first: the pending sleep never runs (it would arm the deadline after the harness's readiness bound).
				const first = await Promise.race([
					until(settings, (value) => value?.ended === true, within("the end", context)).then(() => "ended"),
					until(harness.deadline, (value) => value.at === AT, within("the sleep", context)).then(
						() => "the archived session's work ran",
					),
				]);
				assert.equal(first, "ended");
				await s.n.things.setArchived({ parent: s.n.nycode, thing: session, archived: false }, context);
				await until(settings, (value) => value?.ended === false, within("the restore", context));
				const location = { machine: "box", folder: "/w" };
				await s.store.moveLocation({ agent, conversation: MAIN_CONVERSATION, location }, context);
				await until(
					settings,
					(value) => value?.conversations.get(MAIN_CONVERSATION)?.location?.folder === "/w",
					within("a choice after the restore", context),
				);
				// The denial while the members opened is no failure of the follower.
				assert.deepEqual(
					worker.errors.filter((error) => error.kind === "routine_failed"),
					[],
				);
			} finally {
				own.release();
			}
		} finally {
			gate.release();
		}
	});
});
