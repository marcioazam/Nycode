// Built-in extensions that act on tool calls: `syntax-check` (a tree-sitter parse of the file after edit/write, offline
// with the bundled wasm) and `completion-gate` (blocks the end of a turn once when code was edited and no check passed
// after the last edit). Both are observable in what the model receives: the tool result text and the next request.
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { runCli } from "../support/cli.ts";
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
});
