// lsp and dap: fake servers (a language server in lsp.json, a debug adapter in dap.json) driven through the real tools.
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { runCli } from "../support/cli.ts";
import { type FakeLlm, reply, startFakeLlm, toolCall, toolNames, toolResults } from "../support/fake-llm.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";
import { runTools } from "../tools/helpers.ts";
import { fixturePath, NODE_BIN } from "./fixtures/helpers.ts";

let llm: FakeLlm;
let box: Sandbox;

beforeEach(async () => {
	llm = await startFakeLlm();
	box = createSandbox({
		llm,
		settings: { permissions: { allow: ["Write", "Edit", "debug"] }, harness: { headless: { tools: "all" } } },
	});
});

afterEach(async () => {
	box.cleanup();
	await llm.close();
});

const declareLsp = (server: Record<string, unknown> = {}): void => {
	box.writeAgent(
		"lsp.json",
		JSON.stringify({
			servers: [
				{
					id: "fake-lsp",
					bin: NODE_BIN,
					args: [fixturePath("lsp-server.mjs")],
					include: ["**/*.e2e"],
					languageIdByExtension: { ".e2e": "e2e" },
					...server,
				},
			],
		}),
	);
};

const lastResults = (): string => {
	const last = llm.turns().at(-1);
	if (!last) throw new Error("the model got no request");
	return toolResults(last).join("\n");
};

describe("lsp", () => {
	test("a write the server flags carries the server's error in the tool result", async () => {
		declareLsp();
		llm.script(toolCall("write", { path: "sample.e2e", content: "BAD line\n" }), reply("LSP-WRITE-DONE"));
		const run = await runCli(box, ["--tools", "write,lsp_hover", "-p", "write it"]);
		expect(run.code, run.stderr).toBe(0);
		expect(lastResults()).toContain("LSP-FAKE-ERROR: BAD is not allowed");
		expect(lastResults()).toContain("sample.e2e:1:1");
	});

	test("a clean write adds no diagnostics text", async () => {
		declareLsp();
		llm.script(toolCall("write", { path: "clean.e2e", content: "fine\n" }), reply("LSP-CLEAN-DONE"));
		const run = await runCli(box, ["--tools", "write", "-p", "write it"]);
		expect(run.code, run.stderr).toBe(0);
		expect(lastResults()).not.toContain("LSP-FAKE-ERROR");
	});

	test("lsp_hover reaches the server and returns its answer", async () => {
		declareLsp();
		box.write("doc.e2e", "hello\n");
		llm.script(toolCall("lsp_hover", { path: "doc.e2e", line: 0, character: 2 }), reply("HOVER-DONE"));
		const run = await runCli(box, ["--tools", "read,lsp_hover", "-p", "hover"]);
		expect(run.code, run.stderr).toBe(0);
		expect(lastResults()).toContain("LSP-FAKE-HOVER line=0 char=2");
	});

	test("a server whose binary is missing is reported in the tool result and the run goes on", async () => {
		declareLsp({ bin: "/nonexistent/e2e-lsp", args: [] });
		llm.script(toolCall("write", { path: "sample.e2e", content: "BAD line\n" }), reply("LSP-MISSING-DONE"));
		const run = await runCli(box, ["--tools", "write", "-p", "write it"]);
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout).toContain("LSP-MISSING-DONE");
		expect(lastResults()).toContain("fake-lsp");
		expect(lastResults()).not.toContain("LSP-FAKE-ERROR");
	});

	test("without lsp.json the lsp tools are not offered", async () => {
		llm.script(reply("NO-LSP"));
		const run = await runCli(box, ["-p", "hello"]);
		expect(run.code, run.stderr).toBe(0);
		const [first] = llm.turns();
		expect(first && toolNames(first).filter((name) => name.startsWith("lsp_"))).toEqual([]);
	});
});

describe("lsp navigation and refactoring tools", () => {
	const LSP_TOOLS = [
		"lsp_definition",
		"lsp_references",
		"lsp_symbols",
		"lsp_diagnostics",
		"lsp_rename",
		"lsp_code_action",
		"lsp_call_hierarchy",
		"lsp_implementation",
		"lsp_type_definition",
	].join(",");
	const SOURCE = "targetFn(1)\ncallerFn(targetFn)\n";

	// lsp_rename, lsp_code_action and lsp_call_hierarchy exist only with experimental.lspV2.
	beforeEach(() => {
		box.setSettings({ experimental: { lspV2: true } });
		declareLsp();
		box.write("doc.e2e", SOURCE);
	});

	const call = (steps: ReturnType<typeof toolCall>[]) => runTools(box, llm, steps, ["--tools", LSP_TOOLS]);

	test("I3-1 lsp_definition, lsp_references and lsp_symbols return the server's answers", async () => {
		const { results } = await call([
			toolCall("lsp_definition", { path: "doc.e2e", line: 0, character: 2 }),
			toolCall("lsp_references", { path: "doc.e2e", line: 0, character: 2 }),
			toolCall("lsp_references", { path: "doc.e2e", line: 0, character: 2, includeDeclaration: true }),
			toolCall("lsp_symbols", { path: "doc.e2e" }),
		]);
		const definition = JSON.parse(results[0] ?? "null") as { uri: string; range: { start: { line: number } } }[];
		expect(definition).toHaveLength(1);
		expect(definition[0]?.uri).toBe(`file://${box.work}/target.e2e`);
		expect(definition[0]?.range.start).toEqual({ line: 4, character: 2 });
		const lines = (text: string | undefined) =>
			(JSON.parse(text ?? "[]") as { range: { start: { line: number } } }[]).map((l) => l.range.start.line);
		expect(lines(results[1])).toEqual([1, 6]);
		expect(lines(results[2])).toEqual([0, 1, 6]);
		const symbols = JSON.parse(results[3] ?? "[]") as { name: string; kind: number }[];
		expect(symbols).toMatchObject([{ name: "fakeSymbol", kind: 12 }]);
	});

	test("I3-2 lsp_diagnostics lists the server's error for a flagged file", async () => {
		box.write("bad.e2e", "BAD line\n");
		const { results } = await call([toolCall("lsp_diagnostics", { path: "bad.e2e" })]);
		expect(results[0]).toContain("bad.e2e:1:1 - error: fake-lsp: LSP-FAKE-ERROR: BAD is not allowed [E2E001]");
	});

	// BUG-R: with lspV2 a file the server published with an empty list read as "cold: has not published diagnostics",
	// because silentVerdict never asked whether the server had answered for the open document.
	test("I3-3 lsp_diagnostics does not call a file the server published as clean 'cold'", async () => {
		const { results } = await call([toolCall("lsp_diagnostics", { path: "doc.e2e" })]);
		expect(results[0]).toBe(`LSP diagnostics:\n\n✅ no diagnostics recorded for ${box.work}/doc.e2e`);
	});

	test("I3-4 lsp_rename lists the edits as a dry run, then applies them to the file", async () => {
		const { results } = await call([
			toolCall("lsp_rename", { path: "doc.e2e", line: 0, character: 2, newName: "renamedFn", dryRun: true }),
			toolCall("lsp_rename", { path: "doc.e2e", line: 0, character: 2, newName: "renamedFn" }),
		]);
		expect(results[0]).toBe('doc.e2e:1:1: "targetFn" -> "renamedFn"\ndoc.e2e:2:10: "targetFn" -> "renamedFn"');
		expect(results[1]).toBe("Applied 2 edit(s) in 1 file(s): doc.e2e");
		expect(readFileSync(`${box.work}/doc.e2e`, "utf8")).toBe("renamedFn(1)\ncallerFn(renamedFn)\n");
	});

	test("I3-4 lsp_rename failures: the server's error, an edit outside the workspace, a missing file", async () => {
		const { results } = await call([
			toolCall("lsp_rename", { path: "doc.e2e", line: 0, character: 11, newName: "x" }),
			toolCall("lsp_rename", { path: "doc.e2e", line: 0, character: 2, newName: "ESCAPE" }),
			toolCall("lsp_rename", { path: "missing.e2e", line: 0, character: 0, newName: "x" }),
			toolCall("lsp_rename", { path: "notes.txt", line: 0, character: 0, newName: "x" }),
		]);
		expect(results[0]).toContain("LSP-FAKE-RENAME: nothing to rename here");
		expect(results[1]).toBe("Rename refused: /nonexistent-e2e/outside.e2e is outside the workspace");
		expect(results[2]).toContain("ENOENT");
		expect(results[3]).toBe("No matching LSP server for notes.txt");
		expect(readFileSync(`${box.work}/doc.e2e`, "utf8")).toBe(SOURCE);
	});

	test("I3-5 lsp_code_action lists the actions and applies the chosen edit to the file", async () => {
		box.write("bad.e2e", "BAD line\n");
		const { results } = await call([
			toolCall("lsp_code_action", { path: "bad.e2e", line: 0, character: 0 }),
			toolCall("lsp_code_action", { path: "bad.e2e", line: 0, character: 0, apply: 0 }),
			toolCall("lsp_code_action", { path: "bad.e2e", line: 0, character: 0, apply: 1 }),
			toolCall("lsp_code_action", { path: "bad.e2e", line: 0, character: 0, apply: 7 }),
		]);
		expect(results[0]).toBe("0. Replace BAD with GOOD [quickfix]\n1. Run the fake fixer [source]");
		expect(results[1]).toBe("Applied 1 edit(s) in 1 file(s): bad.e2e");
		expect(readFileSync(`${box.work}/bad.e2e`, "utf8")).toBe("GOOD line\n");
		expect(results[2]).toBe('"Run the fake fixer" runs a server command, which nycode does not run');
		expect(results[3]).toBe("No code action 7 (there are 2)");
	});

	test("I3-6 lsp_call_hierarchy lists callers and callees", async () => {
		const { results } = await call([
			toolCall("lsp_call_hierarchy", { path: "doc.e2e", line: 0, character: 2, direction: "incoming" }),
			toolCall("lsp_call_hierarchy", { path: "doc.e2e", line: 0, character: 2, direction: "outgoing" }),
			toolCall("lsp_call_hierarchy", { path: "doc.e2e", line: 0, character: 2, direction: "sideways" }),
		]);
		expect(results[0]).toBe("callerFn doc.e2e:4:1");
		expect(results[1]).toBe("calleeFn doc.e2e:6:1");
		expect(results[2]).toContain("direction");
	});

	test("I3-7 lsp_definition, lsp_references and lsp_symbols on a file no server matches say so", async () => {
		const { results } = await call([
			toolCall("lsp_definition", { path: "notes.txt", line: 0, character: 0 }),
			toolCall("lsp_references", { path: "notes.txt", line: 0, character: 0 }),
			toolCall("lsp_symbols", { path: "notes.txt" }),
		]);
		expect(results).toEqual([
			"No matching LSP server for notes.txt",
			"No matching LSP server for notes.txt",
			"No matching LSP server for notes.txt",
		]);
	});

	test("I3-14 lsp_implementation and lsp_type_definition answer relpath:line:col; a file no server matches says so", async () => {
		const { results } = await call([
			toolCall("lsp_implementation", { path: "doc.e2e", line: 0, character: 2 }),
			toolCall("lsp_type_definition", { path: "doc.e2e", line: 0, character: 2 }),
			toolCall("lsp_type_definition", { path: "notes.txt", line: 0, character: 0 }),
		]);
		expect(results).toEqual(["impl.e2e:3:5", "types.e2e:8:1", "No matching LSP server for notes.txt"]);
	});
});

describe("dap", () => {
	const declareAdapter = (adapter: Record<string, unknown> = {}): void => {
		box.writeAgent(
			"dap.json",
			JSON.stringify({
				adapters: { fake: { command: NODE_BIN, args: [fixturePath("dap-adapter.mjs")], ...adapter } },
			}),
		);
	};
	const DAP_ENV = { NYCODE_DAP: "1" };

	test("tool_search loads debug, which launches the adapter, stops at a breakpoint and inspects the frame", async () => {
		declareAdapter();
		box.write("prog.e2e", "line1\nline2\nline3\n");
		llm.script(
			toolCall("tool_search", { query: "debug program adapter breakpoints" }),
			toolCall("debug", {
				action: "launch",
				adapter: "fake",
				program: "prog.e2e",
				breakpoints: [{ path: "prog.e2e", lines: [3] }],
			}),
			toolCall("debug", { action: "variables" }),
			toolCall("debug", { action: "evaluate", expression: "answer + 1" }),
			toolCall("debug", { action: "continue" }),
			reply("DEBUG-DONE"),
		);
		const run = await runCli(box, ["--tools", "+tool_search", "-p", "debug it"], { env: DAP_ENV });
		expect(run.code, run.stderr).toBe(0);
		const turns = llm.turns();
		expect(turns).toHaveLength(6);
		expect(turns[0] && toolNames(turns[0])).not.toContain("debug");
		expect(turns[1] && toolNames(turns[1])).toContain("debug");
		const results = (index: number) => toolResults(turns[index] as (typeof turns)[number]).at(-1) ?? "";
		expect(results(2)).toContain("Stopped (breakpoint).");
		expect(results(2)).toContain("fake_main at ");
		expect(results(2)).toContain("prog.e2e:3");
		expect(results(2)).toContain("DAP-FAKE-PROGRAM-OUTPUT");
		expect(results(3)).toContain("answer = 42 (int)");
		expect(results(4)).toContain("DAP-EVAL:answer + 1");
		expect(results(5)).toContain("Program terminated");
	});

	test("an unknown adapter and an adapter that cannot start are reported to the model", async () => {
		declareAdapter({ command: "/nonexistent/e2e-dap-adapter", args: [] });
		llm.script(
			toolCall("tool_search", { query: "debug program adapter" }),
			toolCall("debug", { action: "launch", adapter: "nope", program: "x" }),
			toolCall("debug", { action: "launch", adapter: "fake", program: "x" }),
			toolCall("debug", { action: "stack" }),
			reply("DEBUG-FAIL-DONE"),
		);
		const run = await runCli(box, ["--tools", "+tool_search", "-p", "debug it"], { env: DAP_ENV });
		expect(run.code, run.stderr).toBe(0);
		const turns = llm.turns();
		const results = (index: number) => toolResults(turns[index] as (typeof turns)[number]).at(-1) ?? "";
		expect(results(2)).toContain('Unknown adapter "nope". Known: python, lldb, fake.');
		expect(results(3)).toContain("Launch failed:");
		expect(results(4)).toContain("No debug session: use action launch first.");
	});

	test("without NYCODE_DAP=1 the debug tool does not exist", async () => {
		declareAdapter();
		llm.script(toolCall("tool_search", { query: "debug program adapter" }), reply("NO-DEBUG"));
		const run = await runCli(box, ["--tools", "+tool_search", "-p", "debug it"]);
		expect(run.code, run.stderr).toBe(0);
		const second = llm.turns()[1];
		expect(second && toolNames(second)).not.toContain("debug");
	});
});
