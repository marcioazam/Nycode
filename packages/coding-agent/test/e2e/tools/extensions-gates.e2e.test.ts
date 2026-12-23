// Built-in extensions that act on tool calls: `syntax-check` (a tree-sitter parse of the file after edit/write, offline
// with the bundled wasm) and `completion-gate` (blocks the end of a turn once when code was edited and no check passed
// after the last edit, and in a headless run asks for a check of the result). Both are observable in what the model
// receives: the tool result text and the next request.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { jsonLines, runCli } from "../support/cli.ts";
import {
	type FakeLlm,
	lastUserText,
	reply,
	startFakeLlm,
	toolCall,
	toolResults,
	userTexts,
} from "../support/fake-llm.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";
import { ALLOW_MUTATIONS, runTools } from "./helpers.ts";

let llm: FakeLlm;
let box: Sandbox;

beforeEach(async () => {
	llm = await startFakeLlm();
	box = createSandbox({ llm, settings: ALLOW_MUTATIONS });
});

afterEach(async () => {
	box.cleanup();
	await llm.close();
});

const writeFile = (path: string, content: string) => toolCall("write", { path, content });
const lsCalls = (n: number) => Array.from({ length: n }, () => toolCall("bash", { command: "ls" }));

describe("syntax-check", () => {
	beforeEach(() => {
		// The gate would otherwise add a model request after every code edit; it has its own scenarios below.
		box.setSettings({ ...ALLOW_MUTATIONS, harness: { completionGate: false } });
	});

	test("T68 a write that leaves a parse error gets a warning with line and column; the file is still written", async () => {
		const { results } = await runTools(box, llm, [
			writeFile("bad.ts", "const x = ;\n"),
			writeFile("bad.py", "def f(:\n    pass\n"),
		]);
		expect(results[0]).toContain("Successfully wrote to bad.ts");
		expect(results[0]).toMatch(/Syntax check \(tree-sitter\): parse error at 1:\d+ — .* in the new file\./);
		expect(results[1]).toMatch(/Syntax check \(tree-sitter\): parse error at 1:\d+/);
	});

	test("T69 an edit that breaks a file that parsed cleanly says so", async () => {
		box.write("ok.ts", "const a = 1;\nconst b = 2;\n");
		const { results } = await runTools(box, llm, [
			toolCall("read", { path: "ok.ts" }),
			toolCall("edit", { path: "ok.ts", edits: [{ oldText: "const b = 2;", newText: "const b = ;" }] }),
		]);
		expect(results[1]).toContain("Successfully replaced 1 block(s)");
		expect(results[1]).toContain("parse error at 2:");
		expect(results[1]).toContain("The file parsed cleanly before this change.");
	});

	test("T70 valid code, an unsupported language and an already-broken file stay silent", async () => {
		box.write("broken.ts", "const y = ;\n");
		const { results } = await runTools(box, llm, [
			writeFile("fine.ts", "export const ok: number = 1;\n"),
			writeFile("notes.txt", "def f(:\n"),
			toolCall("read", { path: "broken.ts" }),
			toolCall("edit", { path: "broken.ts", edits: [{ oldText: "const y", newText: "const z" }] }),
		]);
		for (const index of [0, 1, 3]) expect(results[index]).not.toContain("Syntax check");
		expect(results[3]).toContain("Successfully replaced");
	});
});

describe("completion-gate", () => {
	const GATE = "Completion gate: code was edited this turn (a.ts) and no check passed after the last edit.";

	test("T71 ending a turn after a code edit with no check is blocked once; the model is asked to verify", async () => {
		llm.script(writeFile("a.ts", "export const a = 1;\n"), reply("FIRST-END"), reply("SECOND-END"));
		const run = await runCli(box, ["-p", "go"]);
		expect(run.code, run.stderr).toBe(0);
		const turns = llm.turns();
		expect(turns).toHaveLength(3);
		expect(lastUserText(turns[2] as NonNullable<(typeof turns)[number]>)).toContain(GATE);
		expect(userTexts(turns[1] as NonNullable<(typeof turns)[number]>).join("\n")).not.toContain("Completion gate");
		expect(run.stdout).toContain("SECOND-END");
	});

	test("T72 a passing check after the edit lets the turn end with no block", async () => {
		llm.script(
			writeFile("a.js", "console.log(1);\n"),
			toolCall("bash", { command: "node --check a.js" }),
			reply("DONE-AFTER-CHECK"),
		);
		const run = await runCli(box, ["-p", "go"]);
		expect(run.code, run.stderr).toBe(0);
		const turns = llm.turns();
		expect(turns).toHaveLength(3);
		expect(run.stdout).toContain("DONE-AFTER-CHECK");
		for (const turn of turns) expect(userTexts(turn).join("\n")).not.toContain("Completion gate");
	});

	test("T73 a check that failed is named in the block message", async () => {
		llm.script(
			writeFile("a.js", "const x = ;\n"),
			toolCall("bash", { command: "node --check a.js" }),
			reply("FIRST-END"),
			reply("SECOND-END"),
		);
		const run = await runCli(box, ["-p", "go"]);
		expect(run.code, run.stderr).toBe(0);
		const turns = llm.turns();
		expect(turns).toHaveLength(4);
		const last = lastUserText(turns[3] as NonNullable<(typeof turns)[number]>);
		expect(last).toContain("Completion gate: code was edited this turn (a.js)");
		expect(last).toContain("The check `node --check a.js` did not pass");
		expect(toolResults(turns[2] as NonNullable<(typeof turns)[number]>).join("\n")).toContain("SyntaxError");
	});

	test.each([
		[
			"harness.completionGate=false in settings.json",
			() => box.setSettings({ harness: { completionGate: false } }),
			{},
		],
		["NYCODE_COMPLETION_GATE=0", () => undefined, { NYCODE_COMPLETION_GATE: "0" }],
	])("T74 %s: the same edit ends the turn without a block", async (_name, configure, env) => {
		configure();
		llm.script(writeFile("a.ts", "export const a = 1;\n"), reply("ENDED-AT-ONCE"));
		const run = await runCli(box, ["-p", "go"], { env });
		expect(run.code, run.stderr).toBe(0);
		expect(llm.turns()).toHaveLength(2);
		expect(run.stdout).toContain("ENDED-AT-ONCE");
		expect(llm.unscripted).toHaveLength(0);
	});

	test("T78 a turn of at least 8 model calls gets one verification reminder before the final answer; a shorter one does not", async () => {
		const REMINDER = "Before you finish: re-read the task";
		llm.script(...lsCalls(7), reply("FIRST-END"), reply("SECOND-END"));
		const long = await runCli(box, ["-p", "go"], { env: { NYCODE_VERIFY_REMINDER: "1" } });
		expect(long.code, long.stderr).toBe(0);
		const turns = llm.turns();
		expect(turns).toHaveLength(9);
		expect(lastUserText(turns[8] as NonNullable<(typeof turns)[number]>)).toContain(REMINDER);
		expect(userTexts(turns[7] as NonNullable<(typeof turns)[number]>).join("\n")).not.toContain(REMINDER);
		expect(long.stdout).toContain("SECOND-END");
	});

	test("T79 a short turn ends without the reminder even when it is switched on", async () => {
		llm.script(toolCall("bash", { command: "ls" }), reply("ENDED-AT-ONCE"));
		const run = await runCli(box, ["-p", "go"], { env: { NYCODE_VERIFY_REMINDER: "1" } });
		expect(run.code, run.stderr).toBe(0);
		expect(llm.turns()).toHaveLength(2);
		expect(run.stdout).toContain("ENDED-AT-ONCE");
		expect(llm.unscripted).toHaveLength(0);
	});

	test("T80 a reply of only OK to the reminder delivers the first answer: text, json events and --json-schema", async () => {
		const env = { NYCODE_VERIFY_REMINDER: "1" };
		llm.script(...lsCalls(7), reply("FIRST-END"), reply("OK"));
		const text = await runCli(box, ["-p", "go"], { env });
		expect(text.code, text.stderr).toBe(0);
		expect(llm.turns()).toHaveLength(9);
		expect(text.stdout.trim()).toBe("FIRST-END");

		llm.script(...lsCalls(7), reply("JSON-FIRST-END"), reply("`OK`."));
		const json = await runCli(box, ["--mode", "json", "-p", "go"], { env });
		expect(json.code, json.stderr).toBe(0);
		const ends = jsonLines(json.stdout).filter((r) => r.type === "message_end");
		const last = ends.at(-1) as {
			message: { role: string; stopReason: string; content: { type: string; text?: string }[] };
		};
		expect(last.message).toMatchObject({ role: "assistant", stopReason: "stop" });
		expect(last.message.content).toEqual([{ type: "text", text: "JSON-FIRST-END" }]);

		llm.script(...lsCalls(7), reply('{"a":1}'), reply("OK"));
		const schema = await runCli(box, ["--json-schema", '{"type":"object","required":["a"]}', "-p", "go"], { env });
		expect(schema.code, schema.stderr).toBe(0);
		expect(JSON.parse(schema.stdout)).toEqual({ a: 1 });
		expect(llm.unscripted).toHaveLength(0);
	});

	test("T83 a result that was typed gets one request for a program; one that a program wrote does not", async () => {
		const env = { NYCODE_TYPED_RESULT_CHECK: "1" };
		const type = toolCall("bash", { command: "echo e2g4 > move.txt" });
		llm.script(type, reply("FIRST-END"), toolCall("bash", { command: "node -p 6*7" }), reply("OK"));
		const typed = await runCli(box, ["-p", "go"], { env });
		expect(typed.code, typed.stderr).toBe(0);
		const turns = llm.turns();
		expect(turns).toHaveLength(4);
		expect(lastUserText(turns[2] as NonNullable<(typeof turns)[number]>)).toContain(
			"Before you finish: you worked this result out yourself; no program that you ran computed or checked it.",
		);
		expect(typed.stdout.trim()).toBe("FIRST-END");
		expect(readFileSync(join(box.work, "move.txt"), "utf8")).toBe("e2g4\n");

		llm.script(toolCall("bash", { command: "node -p 6*7 > move.txt" }), reply("COMPUTED-END"));
		const computed = await runCli(box, ["-p", "go"], { env });
		expect(computed.code, computed.stderr).toBe(0);
		expect(computed.stdout.trim()).toBe("COMPUTED-END");
		expect(llm.unscripted).toHaveLength(0);
	});
});
