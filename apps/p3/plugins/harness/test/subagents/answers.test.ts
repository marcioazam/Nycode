// The subagents' part on a worker, its answers and follow-ups (`harnessed`: the harness plugin beside stand-ins
// and a scripted login): a spawned subagent is a copy without the subagent tool, its answer reported back once to
// each sender; follow-ups delivered after the current answer, in the order sent, each with its sender's tools; Use
// withheld gives a running subagent no new message, withdraws the waiting ones and never delivers them, also after
// a regrant; a message sent during an archive's stop is held back from its abort, then delivered.

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@nycode/p3/v1";
import { configure } from "@nycode/p3/v1/worker";
import { eventually } from "../../../../test/until.ts";
import { Subagents } from "../../roster.ts";
import { calls, coding, login, other, runs, SENDER, says, subagents } from "../stubs.ts";
import {
	blocking,
	folder,
	fork,
	heldOrQueued,
	on,
	reported,
	requests,
	spawn,
	start,
	started,
	statuses,
	testTool,
	waiting,
} from "./fixture.ts";

describe("the subagents' part, its answers and follow-ups", () => {
	it("starts a subagent, a copy without the subagent tool, whose answer comes back; Use withheld: no tool", async () => {
		const script = [
			spawn("@spawn", "Summarize the plan"),
			says('"done":"started"', "started"),
			says("Summarize the plan", "the summary"),
			says("[subagent reader answered] the summary", "noted"),
			calls("@status", "subagent", { action: "status" }),
			says("", "ok"),
		];
		const held = [login("login", "faux", script), coding(), subagents()];
		const { ask, control } = await start(held);
		await ask("@spawn");
		await reported("[subagent reader answered] the summary");
		assert.deepEqual(requests()[0]?.tools, ["bash", "edit", "read", "subagent", "write"]);
		const child = requests().find(({ last }) => last === "Summarize the plan");
		assert.deepEqual(child?.tools, ["bash", "edit", "read", "write"], "the subagent has no subagent tool");
		await ask("@status");
		const all = "all";
		const reader = { name: "reader", working: false, model: "faux-model", thinkingLevel: "off", tools: all };
		assert.deepEqual(statuses(), [{ subagents: [reader] }]);
		control.hold([held[0]!, held[1]!, subagents(false)]);
		await ask("after");
		assert.deepEqual(requests().at(-1)?.tools, ["bash", "edit", "read", "write"]);
	});

	it("delivers a follow-up sent while the run fails after it, not left queued (Astra, rounds 1, 2)", async () => {
		const script = [
			spawn("@spawn", "child-start"),
			runs("child-start", "touch started; until [ -e gate ]; do sleep 0.02; done; echo not-scripted"),
			says('"done":', "ok"),
			on("@queue", "send", { message: "later", followUp: true }),
			says("later", "taken after the failure"),
			says("[subagent reader failed:", "noted"),
			says("[subagent reader answered]", "noted"),
		];
		const { harness } = await start([login("l", "faux", script), coding(), subagents()]);
		const open = await harness();
		await open.submit(undefined, { text: "@spawn", requestId: "spawn", author: SENDER }, context);
		await started();
		await open.submit(undefined, { text: "@queue", requestId: "q", author: SENDER }, context);
		await waiting(1);
		await writeFile(join(folder, "gate"), "");
		await reported("[subagent reader answered] taken after the failure");
		assert.ok(
			requests().some(({ last }) => last.startsWith("[subagent reader failed:")),
			"the first run's failure",
		);
		await eventually(
			() => open.durable.inspect(context),
			(found) => found.tasks.length === 0 && found.submissions.length === 0,
		);
	});

	it("reports each answer once; archived: out of status but by name; send and restore bring it back", async () => {
		const script = [
			spawn("@spawn", "first task"),
			says("first task", "first answer"),
			says("[subagent reader answered] first answer", "noted one"),
			on("@send", "send", { message: "second task" }),
			says("second task", "second answer"),
			says("[subagent reader answered] second answer", "noted two"),
			on("@hide-1", "archive"),
			calls("@all", "subagent", { action: "status" }),
			on("@named", "status"),
			on("@restore", "restore"),
			on("@hide-2", "archive"),
			on("@third", "send", { message: "third task" }),
			says("third task", "third answer"),
			says("", "ok"),
		];
		const { ask } = await start([login("login", "faux", script), coding(), subagents()]);
		await ask("@spawn");
		await reported("[subagent reader answered] first answer");
		await ask("@send");
		await reported("[subagent reader answered] second answer");
		// Each request has its own text: the text is its request id.
		await ask("@hide-1");
		await ask("@all-1");
		await ask("@named");
		await ask("@restore");
		await ask("@all-2");
		await ask("@hide-2");
		await ask("@third");
		await reported("[subagent reader answered] third answer");
		await ask("@all-3");
		const reader = { name: "reader", working: false, model: "faux-model", thinkingLevel: "off", tools: "all" };
		assert.deepEqual(statuses(), [
			{ subagents: [], archived: 1 },
			{ subagents: [{ ...reader, archived: true }] },
			{ subagents: [reader] },
			{ subagents: [reader] },
		]);
		assert.equal(requests().filter(({ last }) => last.startsWith("[subagent reader answered]")).length, 3);
	});

	it("reports an answer that ends two messages once: a steer taken into the running work", async () => {
		const script = [
			spawn("@spawn", "child-start"),
			runs("child-start", "touch started; until [ -e gate ]; do sleep 0.02; done; echo first done"),
			says("and this too", "both done"),
			on("@steer", "send", { message: "and this too" }),
			says("", "ok"),
		];
		const { ask, harness } = await start([login("login", "faux", script), coding(), subagents()]);
		await ask("@spawn");
		await started();
		await ask("@steer");
		await writeFile(join(folder, "gate"), "");
		await reported("[subagent reader answered] both done");
		await eventually(
			async () => (await (await harness()).durable.inspect(context)).tasks.length,
			(count) => count === 0,
		);
		assert.equal(requests().filter(({ last }) => last.startsWith("[subagent reader answered]")).length, 1);
	});

	it("gives a running subagent no new message once Use is withheld (ERNDL-1171, test 2)", async () => {
		const script = [
			spawn("@spawn", "child-start"),
			runs("child-start", "touch started; until [ -e gate ]; do sleep 0.02; done; echo first done"),
			says('"done":', "ok"),
			on("@send", "send", { message: "a new message" }),
			says("", "ok"),
		];
		const held = [login("login", "faux", script), coding(), subagents()];
		const { ask, control, harness } = await start(held);
		const open = await harness();
		await open.submit(undefined, { text: "@spawn", requestId: "spawn", author: SENDER }, context);
		await started();
		control.hold([held[0]!, held[1]!, subagents(false)]);
		await ask("@send");
		const offered = requests().find(({ last }) => last === "@send")?.tools ?? [];
		assert.ok(!offered.includes("subagent"), offered.join());
		await writeFile(join(folder, "gate"), "");
		await open.durable.waitForIdle(context);
		// The running subagent finished its step; it never got the new message.
		assert.ok(!requests().some(({ last }) => last.includes("a new message")));
	});

	it("answers a subagent's latest answer again, and whether it is working on a newer one (Opus, round 1)", async () => {
		const script = [
			spawn("@spawn", "child-start"),
			runs("child-start", "touch started; until [ -e gate ]; do sleep 0.02; done; echo ran"),
			says("ran", "the final answer"),
			on("@early", "answer"),
			on("@late", "answer"),
			on("@more", "send", { message: "more-work" }),
			runs("more-work", "touch more; until [ -e gate2 ]; do sleep 0.02; done; echo again"),
			says("again", "a newer answer"),
			on("@during", "answer"),
			says("", "ok"),
		];
		const { ask } = await start([login("login", "faux", script), coding(), subagents()]);
		await ask("@spawn");
		await started();
		await ask("@early");
		await writeFile(join(folder, "gate"), "");
		await reported("[subagent reader answered] the final answer");
		await ask("@late");
		await ask("@more");
		await eventually(() => existsSync(join(folder, "more")), Boolean);
		await ask("@during");
		await writeFile(join(folder, "gate2"), "");
		await reported("[subagent reader answered] a newer answer");
		const answers = requests()
			.filter(({ last }) => last.startsWith('{"name":"reader","working"'))
			.map(({ last }) => JSON.parse(last));
		assert.deepEqual(answers, [
			{ name: "reader", working: true, answer: null },
			{ name: "reader", working: false, answer: "the final answer" },
			{ name: "reader", working: true, answer: "the final answer" },
		]);
	});

	it("withdraws a waiting follow-up when Use is withheld, reports it, never delivers it (Opus S2)", async () => {
		const script = [
			spawn("@spawn", "child-start"),
			runs("child-start", "touch started; until [ -e gate ]; do sleep 0.02; done; echo first done"),
			says("first done", "first answer"),
			on("@queue", "send", { message: "queued message", followUp: true }),
			says("", "ok"),
		];
		const held = [login("login", "faux", script), coding(), subagents()];
		const { ask, control } = await start(held);
		await ask("@spawn");
		await started();
		await ask("@queue");
		await waiting(1);
		control.hold([held[0]!, held[1]!, subagents(false)]);
		await writeFile(join(folder, "gate"), "");
		await reported("[subagent reader answered] first answer");
		await eventually(
			() =>
				requests().filter(({ last }) => last.startsWith("[subagent reader failed: the message was withdrawn"))
					.length,
			(count) => count === 1,
		);
		assert.ok(!requests().some(({ last }) => last.includes("queued message")));
	});

	it("keeps a subagent's queued report when the agent is stopped: its next input takes it (Astra, must 3)", async () => {
		const script = [
			spawn("@spawn", "child-start"),
			runs("child-start", "touch started; until [ -e gate ]; do sleep 0.02; done; echo child-released"),
			says("child-released", "completed"),
			runs("@parent-block", "touch parent-busy; until [ -e parent-gate ]; do sleep 0.02; done"),
			says("", "ok"),
		];
		const { ask, harness } = await start([login("a", "faux", script), coding(), subagents()]);
		const open = await harness();
		await ask("@spawn");
		await started();
		try {
			await open.submit(undefined, { text: "@parent-block", requestId: "block", author: SENDER }, context);
			await eventually(() => existsSync(join(folder, "parent-busy")), Boolean);
			await writeFile(join(folder, "gate"), "");
			await eventually(
				() => open.durable.inspect(context),
				(info) =>
					info.submissions.some(
						(s) => s.status === "queued" && s.requestId?.startsWith("subagent-report:") === true,
					),
			);
			const parent = await open.durable.root(context);
			await parent.abort(context);
			await ask("next input");
			assert.equal(requests().filter((r) => r.last === "[subagent reader answered] completed").length, 1);
		} finally {
			await writeFile(join(folder, "parent-gate"), "");
		}
	});

	it("reports an answer two senders' messages share to each of them once (Astra, round 2 of the port)", async () => {
		const script = [
			spawn("@spawn", "root task"),
			runs("root task", "touch started; until [ -e gate ]; do sleep 0.02; done; echo ready"),
			on("@steer", "send", { message: "branch task" }),
			says("branch task", "joint result"),
			says("", "ok"),
		];
		const { ask, harness } = await start([login("a", "faux", script), coding(), subagents()]);
		await ask("@spawn");
		await started();
		const open = await harness();
		const root = await open.durable.root(context);
		const entry = (await root.entries({}, 1, undefined, context)).items[0]!;
		const branch = await root.fork(entry.id, { ownership: { kind: "ownerless" } }, context);
		await open.submit(String(branch.id), { text: "@steer", requestId: "branch", author: SENDER }, context);
		await branch.waitForIdle(context);
		await eventually(
			() => open.durable.inspect(context),
			(info) => info.submissions.some((s) => s.status === "queued" && s.requestId?.startsWith("subagent:") === true),
		);
		await writeFile(join(folder, "gate"), "");
		await eventually(
			() => requests(),
			(rs) => rs.some((r) => r.last === "[subagent reader answered] joint result"),
		);
		await eventually(
			() => open.durable.inspect(context),
			(info) => info.tasks.length === 0 && info.submissions.length === 0,
		);
		const counts = await Promise.all(
			[root, branch].map(
				async (chat) =>
					(await chat.entries({}, 100, undefined, context)).items.filter(
						(e) =>
							e.conversationId === chat.id &&
							e.model?.some(
								(m) =>
									m.role === "user" &&
									JSON.stringify(m.content).includes("[subagent reader answered] joint result"),
							),
					).length,
			),
		);
		assert.deepEqual(counts, [1, 1]);
	});

	it("gives each follow-up its own sender's tools, in the order sent (Astra, round 2 of the port)", async () => {
		const script = [
			spawn("@spawn", "busy work"),
			runs("busy work", "touch started; until [ -e gate ]; do sleep 0.02; done; echo released"),
			on("@one", "send", { message: "first follow up", followUp: true }),
			on("@two", "send", { message: "second follow up", followUp: true }),
			says("first follow up", "one done"),
			says("second follow up", "two done"),
			says("", "ok"),
		];
		const { ask, harness } = await start(
			[login("a", "faux", script), coding(), subagents(), other("test.label", "label")],
			[{ kind: "test.label", tools: [testTool("alpha_label"), testTool("beta_label")] }],
		);
		await ask("@spawn");
		await started();
		const { durable, ...open } = await harness();
		const root = await durable.root(context);
		const entry = (await root.entries({}, 1, undefined, context)).items[0]!;
		const branch = await root.fork(entry.id, { ownership: { kind: "ownerless" } }, context);
		for (const [sender, label] of [
			[root, "alpha_label"],
			[branch, "beta_label"],
		] as const) {
			const tools = (await sender.agent(context)).tools.filter((t) => t.name === "subagent" || t.name === label);
			await durable.commit((tx) => configure(tx, sender.id, { tools }), context);
		}
		// The follow-ups wait in their reporters, in the order sent, until the subagent's current work answered.
		await ask("@one");
		await waiting(1);
		await open.submit(String(branch.id), { text: "@two", requestId: "two", author: SENDER }, context);
		await branch.waitForIdle(context);
		await waiting(2);
		await writeFile(join(folder, "gate"), "");
		await reported("[subagent reader answered] two done");
		const offers = (text: string) =>
			requests()
				.find((r) => r.last === text)
				?.tools.filter((t) => t.endsWith("_label"));
		assert.deepEqual(
			[offers("@one"), offers("@two"), offers("first follow up"), offers("second follow up")],
			[["alpha_label"], ["beta_label"], ["alpha_label"], ["beta_label"]],
		);
	});

	it("holds a message sent during an archive's stop back from its abort, then delivers it (Astra, port 3)", async () => {
		const block = blocking();
		const script = [
			spawn("@spawn", "old run"),
			calls("old run", "block", {}),
			on("@archive", "archive"),
			on("@new", "send", { message: "new steer" }),
			says("new steer", "restored answer"),
			says("", "ok"),
		];
		const { ask, harness } = await start(
			[login("a", "faux", script), subagents(), other("test.block", "b")],
			[{ kind: "test.block", tools: [block.tool] }],
		);
		const open = await harness();
		await ask("@spawn");
		await block.reached.promise;
		const root = await open.durable.root(context);
		await open.submit(undefined, { text: "@archive", requestId: "archive", author: SENDER }, context);
		// The stopper aborts the old run, whose tool takes its time to end.
		await block.aborted.promise;
		const branch = await fork(open);
		await open.submit(String(branch.id), { text: "@new", requestId: "new", author: SENDER }, context);
		await branch.waitForIdle(context);
		await heldOrQueued(open.durable);
		block.release.resolve();
		await reported("[subagent reader answered] restored answer");
		await root.waitForIdle(context);
		assert.deepEqual(
			requests()
				.filter((r) => r.last.startsWith("[subagent reader "))
				.map((r) => r.last),
			["[subagent reader answered] restored answer"],
		);
	});

	it("never delivers a follow-up withdrawn by a withhold, also after a regrant (Astra, port round 3)", async () => {
		const script = [
			spawn("@spawn", "busy"),
			runs("busy", "touch started; until [ -e gate ]; do sleep 0.02; done; echo released"),
			on("@queue", "send", { message: "queued follow up", followUp: true }),
			says("queued follow up", "revived"),
			says("", "ok"),
		];
		const held = [login("a", "faux", script), coding(), subagents()];
		const { ask, harness, control } = await start(held);
		const { durable } = await harness();
		await ask("@spawn");
		await started();
		await ask("@queue");
		await waiting(1);
		control.hold([held[0]!, held[1]!, subagents(false)]);
		await eventually(
			() => durable.snapshot(Subagents, context),
			(v) => v?.withheld === true,
		);
		control.hold(held);
		await eventually(
			() => durable.snapshot(Subagents, context),
			(v) => v?.withheld === undefined,
		);
		await writeFile(join(folder, "gate"), "");
		await eventually(
			() => durable.inspect(context),
			(v) => v.tasks.length === 0 && v.submissions.length === 0,
		);
		assert.equal(
			requests().some((r) => r.last === "queued follow up"),
			false,
		);
		assert.ok(requests().some((r) => r.last.startsWith("[subagent reader failed: the message was withdrawn")));
	});

	it("delivers a follow-up sent before the thing was let go of and given back: only a withhold of Use counts", async () => {
		// Opus, check of the port's explainer: the tool gone with the thing (hidden, unlinked) recorded a withhold.
		const script = [
			spawn("@spawn", "busy"),
			runs("busy", "touch started; until [ -e gate ]; do sleep 0.02; done; echo released"),
			on("@queue", "send", { message: "queued follow up", followUp: true }),
			says("queued follow up", "revived"),
			says("", "ok"),
		];
		const held = [login("a", "faux", script), coding(), subagents()];
		const { ask, harness, control } = await start(held);
		const { durable } = await harness();
		await ask("@spawn");
		await started();
		await ask("@queue");
		await waiting(1);
		control.hold([held[0]!, held[1]!]);
		await ask("@gone");
		assert.equal(
			requests()
				.find(({ last }) => last === "@gone")
				?.tools.includes("subagent"),
			false,
		);
		control.hold(held);
		await ask("@back");
		assert.equal(
			requests()
				.find(({ last }) => last === "@back")
				?.tools.includes("subagent"),
			true,
		);
		const roster = await durable.snapshot(Subagents, context);
		assert.deepEqual([roster?.withheld, roster?.withholds], [undefined, undefined]);
		await writeFile(join(folder, "gate"), "");
		await reported("[subagent reader answered] revived");
	});

	it("records a withhold a hide follows at once, and a hide alone records none (Astra, round 5 of the port)", async () => {
		const held = [login("a", "faux", [says("", "ok")]), subagents()];
		const { harness, control } = await start(held);
		const { durable } = await harness();
		const roster = () => durable.snapshot(Subagents, context);
		await eventually(roster, (v) => v !== undefined);
		control.hold([held[0]!]);
		control.hold(held);
		control.hold([held[0]!, subagents(false)]);
		control.hold([held[0]!]);
		await eventually(roster, (v) => v?.withheld === true);
		assert.equal((await roster())?.withholds, 1);
		control.hold(held);
		await eventually(roster, (v) => v?.withheld === undefined);
		assert.equal((await roster())?.withholds, 1);
	});
});
