// todo (the tool, /todos) and todo-turn-check: the model keeps a task list; with todo.sync on, a turn that ran 3+
// tool calls without touching an open list gets one extra round that asks it to close, park or confirm the items.
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { waitFor } from "../../support/cli.ts";
import { type FakeLlm, reply, startFakeLlm, toolCall, userTexts } from "../../support/fake-llm.ts";
import { type Rpc, startRpc } from "../../support/rpc.ts";
import { createSandbox, type Sandbox } from "../../support/sandbox.ts";
import { ALLOW_MUTATIONS, followId, notices, toolEnds, turnAt } from "../helpers.ts";

let llm: FakeLlm;
let box: Sandbox;
let rpc: Rpc;

const open = (settings: Record<string, unknown> = {}) => {
	box = createSandbox({ llm, settings: { ...ALLOW_MUTATIONS, ...settings } });
	box.write("f.txt", "x\n");
	rpc = startRpc(box);
};

beforeEach(async () => {
	llm = await startFakeLlm();
});

afterEach(async () => {
	await rpc?.close();
	box.cleanup();
	await llm.close();
});

const READS = [
	toolCall("read", { path: "f.txt" }),
	toolCall("read", { path: "f.txt" }),
	toolCall("read", { path: "f.txt" }),
];
const CHECK =
	/^Todo check: this turn ran 3 tool calls and the todo list did not change\. Open items:\n#1 \[pending\] item A\n/;
const checkTexts = (): string[] =>
	llm
		.turns()
		.flatMap((t) => userTexts(t))
		.filter((t) => t.startsWith("Todo check:"));

describe("todo tool", () => {
	test("E2-33 add, start, complete, list, delete and clear update the list the model reads and /todos prints", async () => {
		open();
		llm.script(
			toolCall("todo", { action: "add", text: "item A" }),
			toolCall("todo", { action: "add", text: "item B", activeForm: "Doing B" }),
			toolCall("todo", { action: "start", id: 1 }),
			toolCall("todo", { action: "start", id: 2 }),
			toolCall("todo", { action: "complete", id: 2 }),
			toolCall("todo", { action: "list" }),
			toolCall("todo", { action: "delete", id: 1 }),
			toolCall("todo", { action: "clear" }),
			reply("TODO-DONE"),
		);
		const ends = toolEnds(await rpc.prompt("plan"));
		expect(ends.map((e) => e.isError)).toEqual(Array(8).fill(false));
		expect(ends[0]?.text).toBe("Added todo #1: item A");
		expect(ends[2]?.text).toBe("Started #1: item A");
		expect(ends[3]?.text).toBe("Started #2: item B (moved #1 back to pending)");
		expect(ends[4]?.text).toBe("Completed #2: item B");
		expect(ends[5]?.text).toMatch(/#1: item A\n.*#2: item B/);
		expect(ends[6]?.text).toBe("Deleted #1: item A");
		expect(ends[7]?.text).toBe("Cleared 1 todos");
		expect(notices(await rpc.prompt("/todos"))).toEqual(["No todos"]);
	});

	test("E2-34 closing actions keep the reason; bad input is an error result, not a crash", async () => {
		open();
		llm.script(
			toolCall("todo", { action: "add", text: "item A" }),
			toolCall("todo", { action: "block", id: 1, reason: "waits for review" }),
			toolCall("todo", { action: "block", id: 1 }),
			toolCall("todo", { action: "add" }),
			toolCall("todo", { action: "start", id: 99 }),
			toolCall("todo", { action: "complete" }),
			reply("ERRORS-DONE"),
		);
		const ends = toolEnds(await rpc.prompt("plan"));
		expect(ends[1]?.text).toBe("Marked #1 blocked: item A (waits for review)");
		expect(ends.slice(2).map((e) => e.text)).toEqual([
			"Error: #1 is already blocked",
			"Error: text required for add",
			"Error: #99 not found",
			"Error: id required for complete",
		]);
		const listed = notices(await rpc.prompt("/todos"))[0];
		expect(listed).toContain("#1: item A (waits for review)");
	});
});

describe("todo-turn-check", () => {
	beforeEach(() => open({ todo: { sync: true } }));

	test("E2-35 todo.sync: 3 tool calls over an untouched open item add one round that lists it; it fires once per turn", async () => {
		llm.script(toolCall("todo", { action: "add", text: "item A" }), reply("ADDED"));
		await rpc.prompt("plan");
		llm.script(...READS, reply("FIRST-STOP"), reply("SECOND-STOP"));
		const before = llm.turns().length;
		await rpc.prompt("work");
		await waitFor("the extra round", () => llm.turns().length >= before + 5);
		expect(llm.turns()).toHaveLength(before + 5); // 3 reads, the stop that got checked, the stop after the check
		expect(checkTexts()).toHaveLength(1);
		expect(checkTexts()[0]).toMatch(CHECK);
		expect(checkTexts()[0]).toContain("`todo confirm`");
		expect(userTexts(turnAt(llm, -1)).at(-1)).toMatch(CHECK);
	});

	test("E2-36 `todo confirm` in the turn silences the check; so does touching the list", async () => {
		llm.script(toolCall("todo", { action: "add", text: "item A" }), reply("ADDED"));
		await rpc.prompt("plan");
		const before = llm.turns().length;
		llm.script(...READS, toolCall("todo", { action: "confirm" }), reply("CONFIRMED"));
		await rpc.prompt("work");
		expect(llm.turns()).toHaveLength(before + 5);
		llm.script(...READS, toolCall("todo", { action: "start", id: 1 }), reply("TOUCHED"));
		await rpc.prompt("work again");
		expect(llm.turns()).toHaveLength(before + 10);
		expect(checkTexts()).toEqual([]);
	});

	test("E2-37 fewer than 3 tool calls, or an empty list, add no round", async () => {
		llm.script(toolCall("todo", { action: "add", text: "item A" }), reply("ADDED"));
		await rpc.prompt("plan");
		const before = llm.turns().length;
		llm.script(READS[0] as never, READS[1] as never, reply("TWO-READS"));
		await rpc.prompt("light work");
		expect(llm.turns()).toHaveLength(before + 3);
		llm.script(toolCall("todo", { action: "clear" }), reply("CLEARED"));
		await rpc.prompt("clean up");
		llm.script(...READS, reply("NO-ITEMS"));
		const empty = llm.turns().length;
		await rpc.prompt("work");
		expect(llm.turns()).toHaveLength(empty + 4);
		expect(checkTexts()).toEqual([]);
	});

	test("E2-38 with todo.sync off the same turn gets no check", async () => {
		await rpc.close();
		box.cleanup();
		open({ todo: { sync: false } });
		llm.script(toolCall("todo", { action: "add", text: "item A" }), reply("ADDED"));
		await rpc.prompt("plan");
		const before = llm.turns().length;
		llm.script(...READS, reply("STOP"));
		await rpc.prompt("work");
		expect(llm.turns()).toHaveLength(before + 4);
		expect(checkTexts()).toEqual([]);
	});

	test("E2-39 an awaited run adds an `aguardando` item to the list", async () => {
		followId(
			llm,
			toolCall("run", { action: "start", command: "sleep 1; echo SYNCED", name: "job", await: true }),
			/iniciado (\S+)/,
			[() => reply("STARTED")],
		);
		await rpc.prompt("go");
		await waitFor("the run notice", () =>
			llm
				.turns()
				.flatMap((t) => userTexts(t))
				.some((t) => t.includes("Run terminou:")),
		);
		expect(notices(await rpc.prompt("/todos")).join("\n")).toMatch(/#1: aguardando .*job/);
	});
});
