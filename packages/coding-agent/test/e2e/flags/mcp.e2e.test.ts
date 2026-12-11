// --mcp-config and --strict-mcp-config (docs/mcp.md): servers declared only for this run, from inline JSON or a file,
// against the real stdio fixture server of the integrations suite.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect } from "vitest";
import { fixturePath, NODE_BIN } from "../integrations/fixtures/helpers.ts";
import { runCli } from "../support/cli.ts";
import { reply, toolCall, toolNames, toolResults } from "../support/fake-llm.ts";
import { ask, test } from "./helpers.ts";

const server = { command: NODE_BIN, args: [fixturePath("mcp-server.mjs")], exposure: "direct" };
const declare = (name: string): string => JSON.stringify({ mcpServers: { [name]: server } });
const mcpTools = (turn: Parameters<typeof toolNames>[0]): string[] =>
	toolNames(turn).filter((n) => n.startsWith("mcp__"));

test("G3-5 --mcp-config with inline JSON exposes the server's tool and answers the call", async ({ llm, box }) => {
	llm.script(toolCall("mcp__inl__echo", { text: "hi" }), reply("INLINE-DONE"));
	const run = await runCli(box, ["--mcp-config", declare("inl"), "-p", "use it"]);
	expect(run.code, run.stderr).toBe(0);
	expect(run.stdout).toContain("INLINE-DONE");
	const [first, second] = llm.turns();
	expect(first && mcpTools(first)).toEqual(["mcp__inl__boom", "mcp__inl__echo"]);
	expect(second && toolResults(second).join("\n")).toContain("MCP-ECHO:HI");
});

test("G3-5 --mcp-config with a file path does the same, relative to the working directory", async ({ llm, box }) => {
	writeFileSync(join(box.work, "servers.json"), declare("fil"));
	llm.script(toolCall("mcp__fil__echo", { text: "from file" }), reply("FILE-DONE"));
	const run = await runCli(box, ["--mcp-config", "servers.json", "-p", "use it"]);
	expect(run.code, run.stderr).toBe(0);
	const [first, second] = llm.turns();
	expect(first && mcpTools(first)).toEqual(["mcp__fil__boom", "mcp__fil__echo"]);
	expect(second && toolResults(second).join("\n")).toContain("MCP-ECHO:FROM FILE");
});

test("G3-5 an unreadable or invalid --mcp-config exits 1 before any model request", async ({ llm, box }) => {
	writeFileSync(join(box.work, "bad.json"), "{not json");
	for (const value of ["missing.json", "bad.json"]) {
		const run = await runCli(box, ["--mcp-config", value, "-p", "hi"]);
		expect(run.code, value).toBe(1);
		expect(run.stderr, value).toContain("Invalid MCP configuration");
	}
	expect(llm.requests).toHaveLength(0);
});

test("G3-6 --strict-mcp-config leaves only the --mcp-config servers; without it mcp.json servers load too", async ({
	llm,
	box,
}) => {
	box.writeAgent("mcp.json", declare("fx"));
	const both = await ask(box, llm, ["--mcp-config", declare("cli")]);
	expect(mcpTools(both.turn)).toEqual(["mcp__cli__boom", "mcp__cli__echo", "mcp__fx__boom", "mcp__fx__echo"]);

	const strict = await ask(box, llm, ["--mcp-config", declare("cli"), "--strict-mcp-config"]);
	expect(mcpTools(strict.turn)).toEqual(["mcp__cli__boom", "mcp__cli__echo"]);
});

test("G3-6 --strict-mcp-config with no --mcp-config runs with no MCP server at all", async ({ llm, box }) => {
	box.writeAgent("mcp.json", declare("fx"));
	expect(mcpTools((await ask(box, llm)).turn)).toEqual(["mcp__fx__boom", "mcp__fx__echo"]);
	expect(mcpTools((await ask(box, llm, ["--strict-mcp-config"])).turn)).toEqual([]);
});

test("G3-6 a broken --mcp-config under --strict-mcp-config still stops the run (no fallback to mcp.json)", async ({
	llm,
	box,
}) => {
	box.writeAgent("mcp.json", declare("fx"));
	const run = await runCli(box, ["--mcp-config", "missing.json", "--strict-mcp-config", "-p", "hi"]);
	expect(run.code).toBe(1);
	expect(run.stderr).toContain("Invalid MCP configuration");
	expect(llm.requests).toHaveLength(0);
});
