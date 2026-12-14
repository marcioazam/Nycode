// Run-shaping flags of `nycode --help` (docs/cli.md): version/help, models, prompts, limits, structured output and
// output files. Each group has a working case and a refused one (invalid flag, invalid value, forbidden combination).
import { existsSync, readFileSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { jsonLines, runCli } from "../support/cli.ts";
import {
	type FakeLlm,
	lastUserText,
	type RecordedRequest,
	reply,
	startFakeLlm,
	systemText,
	toolCall,
	toolNames,
} from "../support/fake-llm.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";
import { runTools } from "../tools/helpers.ts";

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

const output = (run: { stdout: string; stderr: string }): string => `${run.stdout}${run.stderr}`;
const firstTurn = () => {
	const turn = llm.turns()[0];
	if (!turn) throw new Error("the model got no request");
	return turn;
};
const PACKAGE_VERSION = (
	JSON.parse(readFileSync(new URL("../../../package.json", import.meta.url), "utf8")) as { version: string }
).version;

describe("--version and --help", () => {
	test("--version and -v print the package version and exit 0", async () => {
		for (const flag of ["--version", "-v"]) {
			const run = await runCli(box, [flag]);
			expect(run.code, flag).toBe(0);
			expect(run.stdout.trim()).toBe(PACKAGE_VERSION);
		}
	});

	test("--help and -h print the same usage, with extension flags, and `<command> --help` its own", async () => {
		const long = await runCli(box, ["--help"]);
		const short = await runCli(box, ["-h"]);
		expect(long.code, long.stderr).toBe(0);
		expect(short.stdout).toBe(long.stdout);
		for (const text of ["Usage:", "Commands:", "Options:", "--max-turns", "Extension CLI Flags:", "--plan"]) {
			expect(long.stdout).toContain(text);
		}
		const install = await runCli(box, ["install", "--help"]);
		expect(install.code).toBe(0);
		expect(install.stdout).toContain("nycode install <source>");
		expect(llm.requests).toHaveLength(0);
	});

	test("unknown long and short flags exit 1 naming the option, with no model request", async () => {
		for (const flag of ["--bogus", "-x"]) {
			const run = await runCli(box, [flag, "-p", "hi"]);
			expect(run.code, flag).toBe(1);
			expect(run.stderr).toContain(`Unknown option: ${flag}`);
		}
		expect(llm.requests).toHaveLength(0);
	});
});

describe("--list-models, --model, --provider", () => {
	test("--list-models lists the sandbox models and a search filters them", async () => {
		const all = await runCli(box, ["--list-models"]);
		expect(all.code, all.stderr).toBe(0);
		for (const model of ["m1", "m2", "mcost", "tiny", "a1"]) expect(all.stdout).toContain(model);
		const search = await runCli(box, ["--list-models", "mcost"]);
		expect(search.stdout).toContain("mcost");
		expect(search.stdout).not.toContain("tiny");
		const none = await runCli(box, ["--list-models", "zzzzqq"]);
		expect(none.stdout).toContain('No models matching "zzzzqq"');
	});

	test("--model, --provider with --model and a thinking suffix pick what the request carries", async () => {
		llm.script(reply("A"), reply("B"), reply("C"), reply("D"));
		await runCli(box, ["--model", "fake/m2", "-p", "hi"]);
		await runCli(box, ["--provider", "fake", "--model", "mcost", "-p", "hi"]);
		await runCli(box, ["--model", "m1:high", "-p", "hi"]);
		await runCli(box, ["--thinking", "off", "-p", "hi"]);
		const bodies = llm.turns().map((t) => t.body);
		expect(bodies.map((b) => b.model)).toEqual(["m2", "mcost", "m1", "m1"]);
		expect(bodies[2]?.reasoning_effort).toBe("high");
		expect(bodies[3]).not.toHaveProperty("reasoning_effort");
	});

	test("an unknown model, --provider without --model, --api-key without a model and a bad thinking level", async () => {
		const unknown = await runCli(box, ["--model", "nonexistent/zzz", "-p", "hi"]);
		expect(unknown.code).toBe(1);
		expect(unknown.stderr).toContain('Model "nonexistent/zzz" not found');
		const provider = await runCli(box, ["--provider", "fake", "-p", "hi"]);
		expect(provider.code).toBe(1);
		expect(provider.stderr).toContain("--provider requires --model");
		const key = await runCli(box, ["--api-key", "k", "-p", "hi"]);
		expect(key.code).toBe(1);
		expect(key.stderr).toContain("--api-key requires a model");
		expect(llm.requests).toHaveLength(0);

		llm.script(reply("STILL-RUNS"));
		const thinking = await runCli(box, ["--thinking", "bogus", "-p", "hi"]);
		expect(thinking.code, thinking.stderr).toBe(0);
		expect(thinking.stderr).toContain('Invalid thinking level "bogus"');
		expect(firstTurn().body.reasoning_effort).toBe("medium");
	});
});

describe("-p with @files, stdin and prompt files", () => {
	test("@file, piped stdin and --prompt-file reach the model as user text", async () => {
		box.write("notes.txt", "NOTES-CONTENT-XYZ\n");
		box.write("prompt.txt", "PROMPT-FROM-FILE");
		llm.script(reply("A"), reply("B"), reply("C"));
		await runCli(box, ["@notes.txt", "-p", "what is in it"]);
		await runCli(box, ["-p", "summarize"], { input: "STDIN-PIPED-TEXT" });
		await runCli(box, ["--prompt-file", "prompt.txt"]);
		const [file, stdin, promptFile] = llm.turns().map(lastUserText);
		expect(file).toContain(`<file name="${join(box.work, "notes.txt")}">`);
		expect(file).toContain("NOTES-CONTENT-XYZ");
		expect(file).toContain("what is in it");
		expect(stdin).toContain("STDIN-PIPED-TEXT");
		expect(stdin).toContain("summarize");
		expect(promptFile).toBe("PROMPT-FROM-FILE");
	});

	test("a missing @file or --prompt-file exits 1 with no model request", async () => {
		const file = await runCli(box, ["@missing.txt", "-p", "hi"]);
		expect(file.code).toBe(1);
		expect(file.stderr).toContain("File not found");
		const prompt = await runCli(box, ["--prompt-file", "nofile.txt"]);
		expect(prompt.code).toBe(1);
		expect(prompt.stderr).toContain('Failed to read --prompt-file "nofile.txt"');
		expect(llm.requests).toHaveLength(0);
	});

	test("-- ends option parsing so a prompt can start with a dash", async () => {
		llm.script(reply("DASH-OK"));
		const run = await runCli(box, ["-p", "--", "- list these points"]);
		expect(run.code, run.stderr).toBe(0);
		expect(lastUserText(firstTurn())).toBe("- list these points");
	});
});

describe("--system-prompt and --append-system-prompt", () => {
	test("the system prompt is replaced, the appended text and file are added, and a file works as value", async () => {
		box.write("extra.md", "APPENDED-FROM-FILE");
		llm.script(reply("A"), reply("B"));
		await runCli(box, [
			"--system-prompt",
			"CUSTOM-SYS-PROMPT",
			"--append-system-prompt",
			"APPENDED-TEXT",
			"-p",
			"hi",
		]);
		await runCli(box, ["--append-system-prompt", "extra.md", "--append-system-prompt", "SECOND-APPEND", "-p", "hi"]);
		const [replaced, appended] = llm.turns().map(systemText);
		expect(replaced?.startsWith("CUSTOM-SYS-PROMPT")).toBe(true);
		expect(replaced).toContain("APPENDED-TEXT");
		expect(replaced).not.toContain("You are a coding assistant");
		expect(appended).toContain("You are a coding assistant");
		expect(appended).toContain("APPENDED-FROM-FILE");
		expect(appended).toContain("SECOND-APPEND");
	});

	test("a flag with no value is refused with a missing-value error", async () => {
		for (const flag of ["--system-prompt", "--append-system-prompt"]) {
			const run = await runCli(box, ["-p", "hi", flag]);
			expect(run.code, flag).toBe(1);
			expect(run.stderr).toContain(`Error: ${flag} requires a value`);
			expect(run.stderr).not.toContain("Unknown option");
		}
		expect(llm.requests).toHaveLength(0);
	});
});

describe("--max-turns and --max-budget-usd", () => {
	test("--max-turns 2 lets a tool turn and the answer through, 1 stops after the first turn with exit 1", async () => {
		box.write("notes.txt", "x\n");
		llm.script(toolCall("read", { path: "notes.txt" }), reply("TWO-TURNS-DONE"));
		const two = await runCli(box, ["--max-turns", "2", "-p", "go"]);
		expect(two.code, two.stderr).toBe(0);
		expect(two.stdout).toContain("TWO-TURNS-DONE");
		expect(llm.turns()).toHaveLength(2);

		llm.script(toolCall("read", { path: "notes.txt" }), reply("NEVER-REACHED"));
		const one = await runCli(box, ["--max-turns", "1", "-p", "go"]);
		expect(one.code).toBe(1);
		expect(one.stderr).toContain("Maximum turns reached (1)");
		expect(one.stdout).not.toContain("NEVER-REACHED");
		expect(llm.turns()).toHaveLength(3);
	});

	test("an invalid --max-turns value exits 1 before any request", async () => {
		for (const value of ["0", "x", "-3"]) {
			const run = await runCli(box, ["--max-turns", value, "-p", "hi"]);
			expect(run.code, value).toBe(1);
			expect(run.stderr, value).toContain("--max-turns");
		}
		expect(llm.requests).toHaveLength(0);
	});

	test("--max-budget-usd stops the run once a priced turn spent it", async () => {
		box.write("notes.txt", "x\n");
		llm.script(toolCall("read", { path: "notes.txt" }), reply("NEVER-REACHED"));
		const over = await runCli(box, ["--model", "fake/mcost", "--max-budget-usd", "0.000001", "-p", "go"]);
		expect(over.code).toBe(1);
		expect(over.stderr).toContain("Budget limit reached");
		expect(over.stdout).not.toContain("NEVER-REACHED");
		expect(llm.turns()).toHaveLength(1);
	});

	test("a large --max-budget-usd lets the same run finish", async () => {
		box.write("notes.txt", "x\n");
		llm.script(toolCall("read", { path: "notes.txt" }), reply("WITHIN-BUDGET"));
		const within = await runCli(box, ["--model", "fake/mcost", "--max-budget-usd", "1000", "-p", "go"]);
		expect(within.code, within.stderr).toBe(0);
		expect(within.stdout).toContain("WITHIN-BUDGET");
		expect(llm.turns()).toHaveLength(2);
	});

	test("a non-positive or non-numeric --max-budget-usd exits 1 before any request", async () => {
		for (const value of ["abc", "0", "-1"]) {
			const run = await runCli(box, ["--max-budget-usd", value, "-p", "hi"]);
			expect(run.code, value).toBe(1);
			expect(run.stderr, value).toContain("--max-budget-usd");
		}
		expect(llm.requests).toHaveLength(0);
	});
});

describe("--json-schema and --output-schema", () => {
	const SCHEMA = JSON.stringify({ type: "object", required: ["a"] });

	test("a conforming answer exits 0, and the schema reaches the model (inline and @file)", async () => {
		box.write("schema.json", SCHEMA);
		llm.script(reply('{"a":1}'), reply('{"a":2}'));
		const inline = await runCli(box, ["--json-schema", SCHEMA, "-p", "give a"]);
		expect(inline.code, inline.stderr).toBe(0);
		expect(JSON.parse(inline.stdout)).toEqual({ a: 1 });
		expect(lastUserText(firstTurn())).toContain("JSON Schema");
		const file = await runCli(box, ["--json-schema", "@schema.json", "-p", "give a"]);
		expect(file.code, file.stderr).toBe(0);
		expect(JSON.parse(file.stdout)).toEqual({ a: 2 });
	});

	test("exit 2 after the retries when the answer never conforms; a malformed schema exits 1", async () => {
		llm.script(...Array.from({ length: 4 }, () => reply('{"b":1}')));
		const run = await runCli(box, ["--json-schema", SCHEMA, "-p", "give a"]);
		expect(run.code).toBe(2);
		expect(run.stderr).toContain("Structured output validation failed after 3 retries");
		expect(llm.turns()).toHaveLength(4);
		expect(lastUserText(llm.turns().at(-1) ?? firstTurn())).toContain("Schema validation failed");

		const before = llm.turns().length;
		const bad = await runCli(box, ["--json-schema", "{bad", "-p", "hi"]);
		expect(bad.code).toBe(1);
		expect(bad.stderr).toContain("Invalid JSON in --json-schema");
		expect(llm.turns()).toHaveLength(before);
	});

	test("--output-schema reads a schema file; a missing file exits 1", async () => {
		box.write("schema.json", SCHEMA);
		llm.script(reply('{"a":1}'));
		const ok = await runCli(box, ["--output-schema", "schema.json", "-p", "give a"]);
		expect(ok.code, ok.stderr).toBe(0);
		expect(JSON.parse(ok.stdout)).toEqual({ a: 1 });
		const missing = await runCli(box, ["--output-schema", "nofile.json", "-p", "hi"]);
		expect(missing.code).toBe(1);
		expect(missing.stderr).toContain("--output-schema: cannot read nofile.json");
	});
});

describe("output flags", () => {
	test("-o writes the final answer to a file; a symlink or a missing directory is refused", async () => {
		llm.script(reply("ANSWER-IN-FILE"));
		const ok = await runCli(box, ["-o", "out.txt", "-p", "hi"]);
		expect(ok.code, ok.stderr).toBe(0);
		expect(readFileSync(join(box.work, "out.txt"), "utf8").trim()).toBe("ANSWER-IN-FILE");

		box.write("target.txt", "UNTOUCHED");
		symlinkSync(join(box.work, "target.txt"), join(box.work, "link.txt"));
		for (const path of ["link.txt", "nodir/out.txt"]) {
			const run = await runCli(box, ["-o", path, "-p", "hi"]);
			expect(run.code, path).toBe(1);
		}
		expect(readFileSync(join(box.work, "target.txt"), "utf8")).toBe("UNTOUCHED");
	});

	test("--output-format json gives one result object, stream-json the event stream, a bad format exits 1", async () => {
		llm.script(reply("FORMAT-REPLY"), reply("FORMAT-REPLY"));
		const json = await runCli(box, ["--output-format", "json", "-p", "hi"]);
		expect(json.code, json.stderr).toBe(0);
		expect(JSON.parse(json.stdout)).toMatchObject({
			type: "result",
			subtype: "success",
			is_error: false,
			result: "FORMAT-REPLY",
			num_turns: 1,
		});
		const stream = await runCli(box, ["--output-format", "stream-json", "-p", "hi"]);
		const records = jsonLines(stream.stdout);
		expect(records[0]).toMatchObject({ type: "session" });
		expect(records.at(-1)).toMatchObject({ type: "agent_settled" });
		const bad = await runCli(box, ["--output-format", "bogus", "-p", "hi"]);
		expect(bad.code).toBe(1);
		expect(bad.stderr).toContain('Invalid --output-format "bogus"');
	});

	test("--stats adds one summary line on stderr and keeps stdout to the answer; a bad --mode exits 1", async () => {
		llm.script(reply("STATS-ANSWER"));
		const run = await runCli(box, ["--stats", "-p", "hi"]);
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout.trim()).toBe("STATS-ANSWER");
		expect(run.stderr).toMatch(/\[stats\] cost=\$[\d.]+ tokens=15 .* turns=1 tools=0/);
		const mode = await runCli(box, ["--mode", "bogus", "-p", "hi"]);
		expect(mode.code).toBe(1);
		expect(output(mode)).toContain('Invalid mode "bogus"');
	});
});

describe("forbidden flag combinations", () => {
	test.each([
		[["--fork", "x", "--no-session"], "--fork cannot be combined with --no-session"],
		[["--fork", "x", "--session", "y"], "--fork cannot be combined with --session"],
		[["--session-id", "a", "--continue"], "--session-id cannot be combined with --continue"],
		[["--session-id", "-bad"], "Session id must be non-empty"],
		[["--restricted", "--bypass"], "--restricted cannot be combined with --bypass"],
		[["--permission-mode", "bogus"], 'Invalid --permission-mode "bogus"'],
		[["--tui-mode", "bogus"], 'Invalid TUI mode "bogus"'],
	])("%j exits 1 with a reason and sends no request", async (args, message) => {
		const run = await runCli(box, [...args, "-p", "hi"]);
		expect(run.code).toBe(1);
		expect(run.stderr).toContain(message);
		expect(llm.requests).toHaveLength(0);
	});
});

// --restricted: bypass locked off, project trust off, execution and network tools removed.
describe("--restricted", () => {
	const EXECUTION_AND_NETWORK = [
		"bash",
		"powershell",
		"run",
		"task_stop",
		"monitor",
		"codemode",
		"web_fetch",
		"web_search",
	];
	const write = (path: string) => toolCall("write", { path, content: "x\n" });

	test("I1-5 the first request has no execution or network tool, and a bash call is refused without running", async () => {
		const restricted = await runTools(box, llm, [toolCall("bash", { command: "touch ran.txt" })], ["--restricted"]);
		const offered = toolNames(restricted.turns[0] as NonNullable<(typeof restricted.turns)[0]>);
		expect(offered).toEqual(expect.arrayContaining(["read", "write", "edit"]));
		expect(offered.filter((name) => EXECUTION_AND_NETWORK.includes(name))).toEqual([]);
		expect(restricted.results.join("\n")).toContain("Tool bash not found");
		expect(existsSync(join(box.work, "ran.txt"))).toBe(false);

		// Contrast: the same call without the flag runs (a bash call needs an allow rule, none exists without a UI).
		box.setSettings({ permissions: { allow: ["Bash"] } });
		const plain = await runTools(box, llm, [toolCall("bash", { command: "touch ran.txt" })]);
		expect(toolNames(plain.turns[0] as NonNullable<(typeof plain.turns)[0]>)).toContain("bash");
		expect(existsSync(join(box.work, "ran.txt"))).toBe(true);
	});

	test("I1-5 neither NYCODE_BYPASS_PERMISSIONS=1 nor permissions.bypass releases a write under --restricted", async () => {
		const env = { NYCODE_BYPASS_PERMISSIONS: "1" };
		llm.script(write("env-on.txt"), reply("done"));
		const open = await runCli(box, ["-p", "go"], { env });
		expect(open.code, open.stderr).toBe(0);
		expect(existsSync(join(box.work, "env-on.txt"))).toBe(true); // contrast: the env alone bypasses

		for (const [name, settings, extra] of [
			["env", {}, env],
			["settings", { permissions: { bypass: true } }, {}],
		] as const) {
			box.setSettings(settings);
			const locked = await runTools(box, llm, [write(`${name}.txt`)], ["--restricted"], extra);
			expect(locked.results[0], name).toContain("Confirmação necessária");
			expect(existsSync(join(box.work, `${name}.txt`)), name).toBe(false);
		}
	});

	test("I1-5 project resources stay out even with --approve: its allow rule and its skill", async () => {
		box.write(".nycode/settings.json", JSON.stringify({ permissions: { allow: ["Write"] } }));
		box.write(".nycode/skills/projskill/SKILL.md", "---\nname: projskill\ndescription: d\n---\nPROJ-SKILL-BODY\n");
		const trusted = await runTools(box, llm, [write("trusted.txt")], ["--approve"]);
		expect(trusted.results[0]).toContain("Successfully wrote to trusted.txt");
		llm.script(reply("ok"));
		await runCli(box, ["--approve", "-p", "/skill:projskill go"]);
		expect(lastUserText(llm.turns().at(-1) as RecordedRequest)).toContain("PROJ-SKILL-BODY");

		const locked = await runTools(box, llm, [write("locked.txt")], ["--restricted", "--approve"]);
		expect(locked.results[0]).toContain("Confirmação necessária");
		expect(existsSync(join(box.work, "locked.txt"))).toBe(false);
		llm.script(reply("ok"));
		await runCli(box, ["--restricted", "--approve", "-p", "/skill:projskill go"]);
		expect(lastUserText(llm.turns().at(-1) as RecordedRequest)).not.toContain("PROJ-SKILL-BODY");
	});
});
