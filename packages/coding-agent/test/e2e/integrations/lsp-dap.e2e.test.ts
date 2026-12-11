// lsp and dap: fake servers (a language server in lsp.json, a debug adapter in dap.json) driven through the real tools.
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { runCli } from "../support/cli.ts";
import { type FakeLlm, reply, startFakeLlm, toolCall, toolNames, toolResults } from "../support/fake-llm.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";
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
