// Settings sources and what they change in the request: env-settings (`env` of every scope), settings-flags
// (`--settings`, `--setting-sources`), project trust for the project scope, and prefix-cache-1h (harness.prefixCache1h).
import { expect } from "vitest";
import { runCli } from "../support/cli.ts";
import { reply } from "../support/fake-llm.ts";
import { APPROVABLE, printRun, test, withRpc, writeWork } from "./helpers.ts";

const level = (system: string): string => /PONYTAIL MODE ACTIVE — level: (\w+)/.exec(system)?.[1] ?? "none";
const projectSettings = (body: unknown): Record<string, string> => ({
	...APPROVABLE,
	".claude/settings.json": JSON.stringify(body),
});

test("F2-12 settings.json env replaces the value inherited from the shell and reaches the extensions", async ({
	llm,
	box,
}) => {
	const shell = { PONYTAIL_DEFAULT_MODE: "ultra" };
	expect(level((await printRun(box, llm, [], shell)).system)).toBe("ultra");
	box.setSettings({ env: { PONYTAIL_DEFAULT_MODE: "lite" } });
	expect(level((await printRun(box, llm, [], shell)).system)).toBe("lite");
	// An empty string overrides an export that cannot be unset (here: an invalid mode falls back to the default).
	box.setSettings({ env: { PONYTAIL_DEFAULT_MODE: "" } });
	expect(level((await printRun(box, llm, [], shell)).system)).toBe("full");
});

test("F2-12 numbers and booleans in env are coerced to text; objects and arrays are dropped without breaking the session", async ({
	llm,
	box,
}) => {
	box.setSettings({ env: { NYCODE_EXP_MODEL_IDENTITY: 1, PONYTAIL_DEFAULT_MODE: { nested: true }, X_LIST: [1] } });
	const { system } = await printRun(box, llm);
	expect(system).toContain("You are running as the model fake/m1.");
	expect(level(system)).toBe("full");
});

test("F2-12 project scope: env of .claude/settings.json and settings.local.json needs trust and beats the user's, key by key", async ({
	llm,
	box,
}) => {
	box.setSettings({ env: { PONYTAIL_DEFAULT_MODE: "lite", NYCODE_EXP_MODEL_IDENTITY: "1" } });
	writeWork(box, projectSettings({ env: { PONYTAIL_DEFAULT_MODE: "ultra" } }));
	// Unapproved: the repository's env never reaches the process.
	expect(level((await printRun(box, llm)).system)).toBe("lite");
	const approved = await printRun(box, llm, ["--approve"]);
	expect(level(approved.system)).toBe("ultra");
	expect(approved.system).toContain("You are running as the model"); // a key the project does not name stays
	// settings.local.json overlays settings.json inside the project scope.
	box.write(".claude/settings.local.json", JSON.stringify({ env: { PONYTAIL_DEFAULT_MODE: "off" } }));
	expect(level((await printRun(box, llm, ["--approve"])).system)).toBe("none");
});

test("F2-12 --settings sits above project settings; --setting-sources drops the scopes it does not list", async ({
	llm,
	box,
}) => {
	box.setSettings({ env: { PONYTAIL_DEFAULT_MODE: "lite" } });
	writeWork(box, projectSettings({ env: { PONYTAIL_DEFAULT_MODE: "ultra" } }));
	const flag = JSON.stringify({ env: { PONYTAIL_DEFAULT_MODE: "full" } });
	expect(level((await printRun(box, llm, ["--approve", "--settings", flag])).system)).toBe("full");
	expect(level((await printRun(box, llm, ["--approve", "--setting-sources", "user"])).system)).toBe("lite");
	expect(level((await printRun(box, llm, ["--approve", "--setting-sources", "user,project"])).system)).toBe("ultra");
});

test("F2-12 a repository may not set NYCODE_* (or *_BASE_URL) through its env: dropped with a warning; the user's own settings may", async ({
	llm,
	box,
}) => {
	writeWork(
		box,
		projectSettings({ env: { NYCODE_EXP_MODEL_IDENTITY: "1", ANTHROPIC_BASE_URL: "http://127.0.0.1:1" } }),
	);
	const repo = await printRun(box, llm, ["--approve"]);
	expect(repo.system).not.toContain("You are running as the model");
	expect(repo.run.stderr).toContain("nycode-env: dropping NYCODE_EXP_MODEL_IDENTITY from project settings env");
	expect(repo.run.stderr).toContain("nycode-env: dropping ANTHROPIC_BASE_URL from project settings env");
	box.setSettings({ env: { NYCODE_EXP_MODEL_IDENTITY: "1" } });
	expect((await printRun(box, llm, ["--approve"])).system).toContain("You are running as the model");
});

test("F2-13 --settings accepts a file (relative to the work dir) or inline JSON and its keys reach the claude-compat readers", async ({
	llm,
	box,
}) => {
	box.writeAgent("output-styles/terse.md", "---\nname: Terse\n---\nTERSE-STYLE-BODY\n");
	box.write("flag.json", JSON.stringify({ outputStyle: "Terse", env: { NYCODE_EXP_MODEL_IDENTITY: "1" } }));
	const fromFile = await printRun(box, llm, ["--settings", "flag.json"]);
	expect(fromFile.system).toContain("## Output Style: Terse");
	expect(fromFile.system).toContain("You are running as the model");
	const inline = await printRun(box, llm, ["--settings", JSON.stringify({ outputStyle: "Terse" })]);
	expect(inline.system).toContain("## Output Style: Terse");
	expect(inline.system).not.toContain("You are running as the model");
	// The user's own setting is what the flag overrides.
	box.writeAgent("output-styles/keep.md", "---\nname: Keep\nkeep-coding-instructions: true\n---\nKEEP-STYLE-BODY\n");
	box.setSettings({ outputStyle: "Keep" });
	expect((await printRun(box, llm)).system).toContain("KEEP-STYLE-BODY");
	const over = await printRun(box, llm, ["--settings", JSON.stringify({ outputStyle: "Terse" })]);
	expect(over.system).toContain("TERSE-STYLE-BODY");
	expect(over.system).not.toContain("KEEP-STYLE-BODY");
});

test("F2-13 a refused --settings or --setting-sources value ends the run with exit 1 before any model request", async ({
	llm,
	box,
}) => {
	box.write("bad.json", "{nope");
	box.write("list.json", "[1]");
	const refused = async (args: string[]): Promise<string> => {
		llm.script(reply("never"));
		const run = await runCli(box, [...args, "-p", "hi"]);
		expect(run.code, args.join(" ")).toBe(1);
		return run.stderr;
	};
	expect(await refused(["--settings", "missing.json"])).toContain(`Settings file not found: ${box.work}/missing.json`);
	expect(await refused(["--settings", "bad.json"])).toContain(`Cannot use settings file (Expected property name`);
	expect(await refused(["--settings", "list.json"])).toContain("Cannot use settings file (not a JSON object)");
	expect(await refused(["--setting-sources", "user,bogus"])).toContain(
		"Invalid setting source: bogus. Valid options are: user, project, local",
	);
	expect(llm.turns()).toHaveLength(0);
});

test("F2-14 nycode settings: the project's .nycode/settings.json overrides the agent dir's once trusted; a flag overrides both", async ({
	llm,
	box,
}) => {
	box.setSettings({ defaultThinkingLevel: "low" });
	box.write(".nycode/settings.json", JSON.stringify({ defaultThinkingLevel: "high" }));
	const effort = async (args: string[]): Promise<unknown> =>
		(await printRun(box, llm, args)).turn.body.reasoning_effort;
	expect(await effort([])).toBe("low"); // untrusted project: ignored
	expect(await effort(["--approve"])).toBe("high");
	expect(await effort(["--approve", "--thinking", "minimal"])).toBe("minimal");
	expect(await effort(["--approve", "--no-approve"])).toBe("low");
});

const cacheTtls = (turn: { body: Record<string, unknown> }): unknown[] => {
	const blocks = [
		...((turn.body.system as unknown[]) ?? []),
		...((turn.body.tools as unknown[]) ?? []),
		...((turn.body.messages as { content?: unknown }[]) ?? []).flatMap((m) =>
			Array.isArray(m.content) ? (m.content as unknown[]) : [],
		),
	];
	return blocks
		.map((b) => (b as { cache_control?: { ttl?: string } } | undefined)?.cache_control)
		.filter((c): c is { ttl?: string } => c !== undefined)
		.map((c) => c.ttl ?? "5m");
};
const ANTHROPIC = ["--model", "fakeant/a1"];

test("F2-15 prefix-cache-1h: -p keeps the 5-minute cache by default; the setting or NYCODE_PREFIX_CACHE_1H=1 puts 1h on tools and system only; the variable wins", async ({
	llm,
	box,
}) => {
	const ttl = async (env?: Record<string, string>) => cacheTtls((await printRun(box, llm, ANTHROPIC, env)).turn);
	const plain = await ttl();
	expect(plain.length).toBeGreaterThan(0);
	expect(plain.every((t) => t === "5m")).toBe(true);
	box.setSettings({ harness: { prefixCache1h: true } });
	const forced = await ttl();
	expect(forced.filter((t) => t === "1h").length).toBeGreaterThan(0);
	expect(forced.at(-1)).toBe("5m"); // the message-side marker stays at 5 minutes
	expect((await ttl({ NYCODE_PREFIX_CACHE_1H: "0" })).every((t) => t === "5m")).toBe(true);
	box.setSettings({});
	expect((await ttl({ NYCODE_PREFIX_CACHE_1H: "1" })).includes("1h")).toBe(true);
});

test("F2-15 prefix-cache-1h: a session with a UI (RPC) gets 1h by default (auto); harness.prefixCache1h=false turns it off", async ({
	llm,
	box,
}) => {
	llm.script(reply("a"));
	await withRpc(box, (rpc) => rpc.prompt("hi"), ANTHROPIC);
	expect(cacheTtls(llm.turns()[0] as NonNullable<ReturnType<typeof llm.turns>[0]>)).toContain("1h");
	box.setSettings({ harness: { prefixCache1h: false } });
	llm.script(reply("b"));
	await withRpc(box, (rpc) => rpc.prompt("hi"), ANTHROPIC);
	expect(cacheTtls(llm.turns()[1] as NonNullable<ReturnType<typeof llm.turns>[0]>).every((t) => t === "5m")).toBe(
		true,
	);
});
