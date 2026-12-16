// Tool-selection flags (--tools, --exclude-tools, --no-tools, --no-builtin-tools): the set offered to the model
// (`tools` of the request) changes, a call to a tool that was not offered fails back to the model, and an invalid
// value stops the CLI before any model request.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { runCli } from "../support/cli.ts";
import { type FakeLlm, startFakeLlm, toolCall } from "../support/fake-llm.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";
import { ALLOW_MUTATIONS, offeredTools, runTools } from "./helpers.ts";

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

describe("offered tool set", () => {
	test("T29 the default set has the four core tools and none of the search tools", async () => {
		const run = await runTools(box, llm, []);
		const names = offeredTools(run);
		expect(names).toEqual(expect.arrayContaining(["read", "bash", "edit", "write"]));
		for (const off of ["grep", "find", "ls"]) expect(names).not.toContain(off);
	});

	test("T30 --tools replaces the selection with exactly the named tools", async () => {
		const run = await runTools(box, llm, [], ["--tools", "read,grep,find,ls"]);
		expect(offeredTools(run)).toEqual(["read", "grep", "find", "ls"]);
	});

	test("T31 --tools accepts * patterns", async () => {
		const run = await runTools(box, llm, [], ["--tools", "re*"]);
		expect(offeredTools(run)).toEqual(["read"]);
	});

	test("T32 --tools with +name and -name entries edits the defaults", async () => {
		const run = await runTools(box, llm, [], ["--tools", "+grep,-bash"]);
		const names = offeredTools(run);
		expect(names).toEqual(expect.arrayContaining(["read", "edit", "write", "grep"]));
		expect(names).not.toContain("bash");
	});

	test("T33 --exclude-tools removes the named tools and keeps the rest", async () => {
		const run = await runTools(box, llm, [], ["--exclude-tools", "bash,write"]);
		const names = offeredTools(run);
		expect(names).toEqual(expect.arrayContaining(["read", "edit"]));
		expect(names).not.toContain("bash");
		expect(names).not.toContain("write");
	});

	test("T34 --no-tools offers no tool at all", async () => {
		const run = await runTools(box, llm, [], ["--no-tools"]);
		expect(offeredTools(run)).toEqual([]);
	});

	test("T35 --no-builtin-tools drops the built-ins but keeps extension tools", async () => {
		// web_fetch is the only extension tool a top-level -p run keeps in the default setup (no user extension or MCP
		// server), and harness.headless.parity drops it
		box.setSettings({ harness: { headless: { parity: false } } });
		const run = await runTools(box, llm, [], ["--no-builtin-tools"]);
		const names = offeredTools(run);
		for (const builtin of ["read", "bash", "edit", "write"]) expect(names).not.toContain(builtin);
		expect(names.length).toBeGreaterThan(0);
	});
});

describe("a call to a tool that was not offered", () => {
	test("T36 the error goes back to the model, the command never runs and the run goes on", async () => {
		const { results } = await runTools(
			box,
			llm,
			[toolCall("bash", { command: "echo ran > marker.txt" })],
			["--tools", "read,grep"],
		);
		expect(results[0]).toContain("Tool bash not found");
		expect(existsSync(join(box.work, "marker.txt"))).toBe(false);
	});

	test("T37 --exclude-tools makes the excluded tool uncallable too", async () => {
		const { results } = await runTools(
			box,
			llm,
			[toolCall("write", { path: "w.txt", content: "x" })],
			["--exclude-tools", "write"],
		);
		expect(results[0]).toContain("Tool write not found");
		expect(existsSync(join(box.work, "w.txt"))).toBe(false);
	});
});

describe("invalid values", () => {
	test.each([
		["--tools mixes names with +name", ["--tools", "read,+grep"], /cannot be mixed with \+name or -name/],
		["--tools +name takes no pattern", ["--tools", "+gr*"], /take exact tool names, not patterns: \+gr\*/],
		["--permission-mode", ["--permission-mode", "bogus"], /Invalid --permission-mode "bogus"/],
		["--mode", ["--mode", "bogus"], /Invalid mode "bogus"/],
		["--max-turns", ["--max-turns", "abc"], /Invalid --max-turns "abc"/],
	])("T38 %s: error on stderr, exit 1, no model request", async (_name, args, message) => {
		const run = await runCli(box, [...args, "-p", "go"]);
		expect(run.code).toBe(1);
		expect(run.stderr).toMatch(message);
		expect(run.stdout).toBe("");
		expect(llm.requests).toHaveLength(0);
	});

	test("T39 an invalid --thinking level only warns and the run goes on", async () => {
		const { run } = await runTools(box, llm, [], ["--thinking", "bogus"]);
		expect(run.stderr).toContain('Invalid thinking level "bogus"');
	});
});
