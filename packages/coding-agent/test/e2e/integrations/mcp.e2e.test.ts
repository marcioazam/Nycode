// MCP (stdio server declared in mcp.json), tool-search and the codemode route to MCP tools, end to end.
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { runCli } from "../support/cli.ts";
import { type FakeLlm, reply, startFakeLlm, toolCall, toolNames, toolResults } from "../support/fake-llm.ts";
import { startRpc } from "../support/rpc.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";
import { declareMcpFixture } from "./fixtures/helpers.ts";

let llm: FakeLlm;
let box: Sandbox;

beforeEach(async () => {
	llm = await startFakeLlm();
	box = createSandbox({ llm });
});

afterEach(async () => {
	box.cleanup();
	await llm.close();
});

const lastResults = (): string[] => {
	const last = llm.turns().at(-1);
	if (!last) throw new Error("the model got no request");
	return toolResults(last);
};

describe("mcp stdio server", () => {
	test("a direct tool is declared to the model and its real result comes back in the next request", async () => {
		declareMcpFixture(box, { exposure: "direct" });
		llm.script(toolCall("mcp__fx__echo", { text: "hello" }), reply("MCP-DONE"));
		const run = await runCli(box, ["-p", "use the tool"]);
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout).toContain("MCP-DONE");
		const [first] = llm.turns();
		expect(first && toolNames(first)).toContain("mcp__fx__echo");
		expect(lastResults().join("\n")).toContain("MCP-ECHO:HELLO");
		expect(llm.unscripted).toHaveLength(0);
	});

	test("a tool that fails reaches the model as an error result and the run goes on", async () => {
		declareMcpFixture(box, { exposure: "direct" });
		llm.script(toolCall("mcp__fx__boom", {}), reply("AFTER-BOOM"));
		const run = await runCli(box, ["-p", "use the tool"]);
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout).toContain("AFTER-BOOM");
		expect(lastResults().join("\n")).toContain("MCP-BOOM-FAILED");
	});

	test("a server whose command does not exist is reported with a warning and the session still answers", async () => {
		declareMcpFixture(box, { command: "/nonexistent/e2e-mcp-server", args: [], exposure: "direct" });
		const rpc = startRpc(box);
		try {
			const warning = await rpc.proc.waitForRecord(
				"the MCP attention warning",
				(r) => r.type === "extension_ui_request" && r.method === "notify" && String(r.message).includes("fx"),
			);
			expect(warning).toMatchObject({ notifyType: "warning" });
			expect(String(warning.message)).toContain("MCP servers need attention");
			llm.script(reply("SESSION-CONTINUES"));
			await rpc.prompt("hello");
			expect(await rpc.request({ type: "get_last_assistant_text" })).toMatchObject({
				data: { text: "SESSION-CONTINUES" },
			});
			const [first] = llm.turns();
			expect(first && toolNames(first)).not.toContain("mcp__fx__echo");
		} finally {
			await rpc.close();
		}
	});

	test("/mcp in rpc prints the status of a connected server with its tool count", async () => {
		declareMcpFixture(box);
		const rpc = startRpc(box);
		try {
			const records = await rpc.prompt("/mcp");
			const status = records.find((r) => r.type === "extension_ui_request" && r.method === "notify");
			expect(String(status?.message)).toContain("fx");
			expect(String(status?.message)).toMatch(/2 tools?/);
			expect(llm.requests).toHaveLength(0);
		} finally {
			await rpc.close();
		}
	});

	test("`nycode mcp list` connects to the server and prints its tools; a missing command exits 1", async () => {
		declareMcpFixture(box);
		const ok = await runCli(box, ["mcp", "list"]);
		expect(ok.code, ok.stderr).toBe(0);
		expect(ok.stdout).toContain("echo");
		declareMcpFixture(box, { command: "/nonexistent/e2e-mcp-server", args: [] });
		const bad = await runCli(box, ["mcp", "list"]);
		expect(bad.code).toBe(1);
	});

	test("--no-mcp keeps the server out of the session", async () => {
		declareMcpFixture(box, { exposure: "direct" });
		llm.script(reply("NO-MCP"));
		const run = await runCli(box, ["--no-mcp", "-p", "hello"]);
		expect(run.code, run.stderr).toBe(0);
		const [first] = llm.turns();
		expect(first && toolNames(first).filter((name) => name.startsWith("mcp__"))).toEqual([]);
	});
});

describe("tool-search", () => {
	test("a deferred tool is not declared until tool_search loads it, then the model calls it", async () => {
		declareMcpFixture(box, { exposure: "deferred" });
		llm.script(
			toolCall("tool_search", { query: "echo uppercased text" }),
			toolCall("mcp__fx__echo", { text: "deferred" }),
			reply("SEARCH-DONE"),
		);
		const run = await runCli(box, ["-p", "find a tool"]);
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout).toContain("SEARCH-DONE");
		const turns = llm.turns();
		expect(turns).toHaveLength(3);
		const names = turns.map(toolNames);
		expect(names[0]).toContain("tool_search");
		expect(names[0]).not.toContain("mcp__fx__echo");
		expect(names[1]).toContain("mcp__fx__echo");
		expect(lastResults().join("\n")).toContain("MCP-ECHO:DEFERRED");
	});

	test("a query that matches nothing loads nothing and the model hears so", async () => {
		declareMcpFixture(box, { exposure: "deferred" });
		llm.script(toolCall("tool_search", { query: "zzzqqq-no-such-capability" }), reply("NOTHING-FOUND"));
		const run = await runCli(box, ["-p", "find a tool"]);
		expect(run.code, run.stderr).toBe(0);
		const second = llm.turns()[1];
		expect(second && toolNames(second)).not.toContain("mcp__fx__echo");
		expect(lastResults().join("\n")).not.toContain("MCP-ECHO");
	});
});

describe("codemode over mcp", () => {
	test("the default exposure is reached from a codemode script and the real result returns", async () => {
		declareMcpFixture(box);
		const code = 'const r = await tools.mcp__fx__echo({ text: "via script" });\nreturn r.content[0].text;';
		llm.script(toolCall("codemode", { code }), reply("SCRIPT-DONE"));
		const run = await runCli(box, ["-p", "script it"]);
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout).toContain("SCRIPT-DONE");
		const [first] = llm.turns();
		expect(first && toolNames(first)).toContain("codemode");
		expect(first && toolNames(first)).not.toContain("mcp__fx__echo");
		expect(lastResults().join("\n")).toContain("MCP-ECHO:VIA SCRIPT");
	});
});
