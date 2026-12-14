// --safe-mode and --permission-prompts (docs/cli.md, docs/permissions.md): what turns a permission ask into a denial
// without a prompt, what keeps the prompt, and what safe mode strips (project trust and bypass); then the flag
// aliases of `nycode --help`, each pair leaving the same observable result.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect } from "vitest";
import { type CliProcess, runCli } from "../support/cli.ts";
import { type FakeLlm, reply, stall, toolCall } from "../support/fake-llm.ts";
import { startRpc } from "../support/rpc.ts";
import type { Sandbox } from "../support/sandbox.ts";
import { runTools } from "../tools/helpers.ts";
import { test } from "./helpers.ts";

const write = (name = "n.txt") => toolCall("write", { path: name, content: "x\n" });
const exists = (box: Sandbox, name: string): boolean => existsSync(join(box.work, name));
const BYPASS_ENV = { NYCODE_BYPASS_PERMISSIONS: "1" };

describe("--safe-mode", () => {
	test("G3-9 --safe-mode turns off the bypass that NYCODE_BYPASS_PERMISSIONS and settings.permissions.bypass give", async ({
		llm,
		box,
	}) => {
		box.setSettings({ permissions: { bypass: true } });
		const bypassed = await runTools(box, llm, [write("on.txt")], [], BYPASS_ENV);
		expect(bypassed.results[0]).toContain("Successfully wrote to on.txt");
		const safe = await runTools(box, llm, [write("off.txt")], ["--safe-mode"], BYPASS_ENV);
		expect(safe.results[0]).toContain("Permission prompt suppressed");
		expect(exists(box, "on.txt")).toBe(true);
		expect(exists(box, "off.txt")).toBe(false);
	});

	test("G3-9 --safe-mode ignores the project's .nycode settings even with --approve", async ({ llm, box }) => {
		box.write(".nycode/settings.json", JSON.stringify({ permissions: { allow: ["Write"] } }));
		const trusted = await runTools(box, llm, [write("trusted.txt")], ["--approve"]);
		expect(trusted.results[0]).toContain("Successfully wrote to trusted.txt");
		const safe = await runTools(box, llm, [write("safe.txt")], ["--approve", "--safe-mode"]);
		expect(safe.results[0]).not.toContain("Successfully wrote");
		expect(exists(box, "trusted.txt")).toBe(true);
		expect(exists(box, "safe.txt")).toBe(false);
	});

	test("G3-9 --safe-mode with --bypass (or --dangerously-skip-permissions) exits 1 with no model request", async ({
		llm,
		box,
	}) => {
		for (const bypass of [
			["--bypass"],
			["--dangerously-skip-permissions"],
			["--permission-mode", "bypassPermissions"],
		]) {
			const run = await runCli(box, ["--safe-mode", ...bypass, "-p", "hi"]);
			expect(run.code, bypass.join(" ")).toBe(1);
			expect(run.stderr, bypass.join(" ")).toContain("--safe-mode cannot be combined with --bypass");
		}
		expect(llm.requests).toHaveLength(0);
	});
});

type Rec = Record<string, unknown>;
const isDialog = (r: Rec): boolean =>
	r.type === "extension_ui_request" && (r.method === "confirm" || r.method === "select");

/** Prompts an RPC session that must write; resolves with the first dialog (answered "no") or null if the run settled. */
async function firstDialog(proc: CliProcess): Promise<Rec | null> {
	const from = proc.records.length;
	proc.send({ type: "prompt", message: "go", id: "e2e-prompt" });
	const first = await proc.waitForRecord(
		"a dialog or agent_settled",
		(r) => isDialog(r) || r.type === "agent_settled",
		30_000,
		from,
	);
	if (!isDialog(first)) return null;
	proc.send({ type: "extension_ui_response", id: first.id, confirmed: false });
	await proc.waitForRecord("agent_settled", (r) => r.type === "agent_settled", 30_000, from);
	return first;
}

describe("--permission-prompts", () => {
	test.for([
		{ name: "none", args: ["--permission-prompts", "none"], asks: false },
		{ name: "auto", args: ["--permission-prompts", "auto"], asks: true },
		{ name: "host", args: ["--permission-prompts", "host"], asks: true },
		{ name: "the bare flag", args: ["--permission-prompts"], asks: true },
		{ name: "no flag", args: [], asks: true },
	])("G3-10 $name: a declarative ask rule over RPC (asks the client: $asks)", async ({ args, asks }, { llm, box }) => {
		box.setSettings({ permissions: { ask: ["Write"] } });
		// A refused dialog ends the run; a suppressed prompt is a tool error the model still answers.
		llm.script(write(), reply("AFTER-SUPPRESSED"));
		const rpc = startRpc(box, args);
		try {
			const dialog = await firstDialog(rpc.proc);
			if (asks) expect(dialog).toMatchObject({ method: "confirm", title: "Allow write?" });
			else expect(dialog).toBeNull();
			const end = rpc.proc.records.find((r) => r.type === "tool_execution_end");
			expect(end).toMatchObject({ toolName: "write", isError: true });
			if (!asks) expect(JSON.stringify(end)).toContain("Permission prompt suppressed (--no-permission-prompts)");
			expect(exists(box, "n.txt")).toBe(false);
		} finally {
			await rpc.close();
		}
		expect(llm.turns()).toHaveLength(asks ? 1 : 2);
	});

	test("G3-10 none in -p denies at once and names the switch; the pure flag keeps the (UI-less) refusal", async ({
		llm,
		box,
	}) => {
		const none = await runTools(box, llm, [write("none.txt")], ["--permission-prompts", "none"]);
		expect(none.results[0]).toContain("Permission prompt suppressed (--no-permission-prompts)");
		const bare = await runTools(box, llm, [write("bare.txt")], ["--permission-prompts"]);
		expect(bare.results[0]).toContain("Confirmação necessária");
		expect(bare.results[0]).not.toContain("suppressed");
		expect(exists(box, "none.txt") || exists(box, "bare.txt")).toBe(false);
	});

	test("G3-10 an unknown value exits 1 naming the valid ones, with no model request", async ({ llm, box }) => {
		const run = await runCli(box, ["--permission-prompts", "sometimes", "-p", "hi"]);
		expect(run.code).toBe(1);
		expect(run.stderr).toContain('Invalid --permission-prompts "sometimes". Valid values: none, auto, host');
		expect(llm.requests).toHaveLength(0);
	});
});

interface Ctx {
	llm: FakeLlm;
	box: Sandbox;
	flag: string;
	/** 0 for the long form, 1 for the short one: names that must differ between the two runs of a case. */
	index: number;
}

interface AliasCase {
	name: string;
	flags: [string, string];
	/** What the test must see for BOTH flags (after `observe` normalizes names that differ per run). */
	expected: string;
	setup?: (ctx: Omit<Ctx, "flag" | "index">) => void;
	observe: (ctx: Ctx) => Promise<string>;
}

const writeCall = (name: string) => toolCall("write", { path: name, content: "x\n" });

const CASES: AliasCase[] = [
	{
		name: "--print and -p print the same answer",
		flags: ["--print", "-p"],
		expected: "PRINT-ANSWER",
		observe: async ({ llm, box, flag }) => {
			llm.script(reply("PRINT-ANSWER"));
			const run = await runCli(box, [flag, "say it"]);
			expect(run.code, flag).toBe(0);
			return run.stdout.trim();
		},
	},
	{
		name: "--dangerously-skip-permissions and --bypass both approve a declarative ask rule",
		flags: ["--dangerously-skip-permissions", "--bypass"],
		expected: "Successfully wrote to FILE",
		setup: ({ box }) => box.setSettings({ permissions: { ask: ["Write"] } }),
		observe: async ({ llm, box, flag, index }) => {
			const name = `bypass-${index}.txt`;
			const { results } = await runTools(box, llm, [writeCall(name)], [flag]);
			expect(existsSync(join(box.work, name)), flag).toBe(true);
			return (results[0] ?? "").replace(name, "FILE").trim();
		},
	},
	{
		name: "--no-bypass and --safe both beat NYCODE_BYPASS_PERMISSIONS=1",
		flags: ["--no-bypass", "--safe"],
		expected: "Confirmação necessária",
		observe: async ({ llm, box, flag, index }) => {
			const name = `safe-${index}.txt`;
			const { results } = await runTools(box, llm, [writeCall(name)], [flag], BYPASS_ENV);
			expect(existsSync(join(box.work, name)), flag).toBe(false);
			return (results[0] ?? "").replace(name, "FILE").trim();
		},
	},
	{
		name: "--output-last-message and -o write the final answer, and refuse a missing directory alike",
		flags: ["--output-last-message", "-o"],
		expected: "LAST-ANSWER|refused",
		observe: async ({ llm, box, flag, index }) => {
			const out = join(box.work, `last-${index}.txt`);
			llm.script(reply("LAST-ANSWER"));
			const ok = await runCli(box, [flag, out, "-p", "go"]);
			expect(ok.code, flag).toBe(0);
			const refused = await runCli(box, [flag, join(box.work, "no-dir", "x.txt"), "-p", "go"]);
			expect(refused.code, flag).not.toBe(0);
			return `${readFileSync(out, "utf8").trim()}|refused|${refused.stderr.replaceAll(box.work, "<work>").trim()}`;
		},
	},
	{
		name: "--background and --bg start a detached session and print its id",
		flags: ["--background", "--bg"],
		expected: "Started background session bg-ID",
		observe: async ({ llm, box, flag, index }) => {
			llm.script(stall(`BG-STALLED-${index}`));
			const run = await runCli(box, [flag, "--name", `alias${index}`, "-p", "work in the background"]);
			expect(run.code, `${flag}: ${run.stderr}`).toBe(0);
			await llm.waitForRequests(index + 1);
			return run.stdout
				.replace(/bg-[0-9a-f]+/, "bg-ID")
				.replace(/pid \d+/, "pid N")
				.replace(`alias${index}`, "NAME")
				.trim();
		},
	},
];

test.for(CASES)("G3-17 $name", async (aliasCase, { llm, box }) => {
	aliasCase.setup?.({ llm, box });
	const seen: string[] = [];
	for (const [index, flag] of aliasCase.flags.entries()) seen.push(await aliasCase.observe({ llm, box, flag, index }));
	expect(seen[1]).toBe(seen[0]);
	expect(seen[0]).toContain(aliasCase.expected);
});
