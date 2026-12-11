// Flags that decide what the model is told and where config comes from (docs/cli.md): --agent-dir, --bare,
// --managed-only and --exclude-dynamic-system-prompt-sections. Everything is read off the requests the fake model got.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect } from "vitest";
import { runCli } from "../support/cli.ts";
import { lastUserText, reply, systemText, toolCall, userTexts } from "../support/fake-llm.ts";
import { startRpc } from "../support/rpc.ts";
import { runTools } from "../tools/helpers.ts";
import { ask, found, test } from "./helpers.ts";

const NO_FLAG_PROMPT = "hello there";

test("G3-1 --agent-dir takes settings and context from that directory and wins over NYCODE_CODING_AGENT_DIR", async ({
	llm,
	box,
}) => {
	const other = join(box.root, "other-agent");
	cpSync(box.agentDir, other, { recursive: true });
	writeFileSync(
		join(other, "settings.json"),
		JSON.stringify({ defaultProvider: "fake", defaultModel: "m2", quietStartup: true }),
	);
	writeFileSync(join(other, "AGENTS.md"), "OTHER-AGENT-DIR-MARK\n");

	const plain = await ask(box, llm);
	expect(plain.turn.body.model).toBe("m1");
	expect(plain.prompt).not.toContain("OTHER-AGENT-DIR-MARK");

	const flagged = await ask(box, llm, ["--agent-dir", other], { env: { NYCODE_CODING_AGENT_DIR: box.agentDir } });
	expect(flagged.turn.body.model).toBe("m2");
	expect(flagged.prompt).toContain("OTHER-AGENT-DIR-MARK");
});

test("G3-1 --agent-dir without a value, a missing directory and a plain file exit 1 with no model request", async ({
	llm,
	box,
}) => {
	box.write("not-a-dir", "x");
	const missingValue = await runCli(box, ["--agent-dir"]);
	expect(missingValue.code).toBe(1);
	expect(missingValue.stderr).toContain("--agent-dir requires a directory");

	// An empty agent dir has no models.json, so there is no model to run with.
	const missing = await runCli(box, ["--agent-dir", join(box.root, "missing-agent"), "-p", "hi"]);
	expect(missing.code).toBe(1);
	expect(missing.stderr).toContain("No models available");

	const file = await runCli(box, ["--agent-dir", join(box.work, "not-a-dir"), "-p", "hi"]);
	expect(file.code).toBe(1);
	expect(file.stderr).toContain("EEXIST");
	expect(llm.requests).toHaveLength(0);
});

// Every place --bare is documented to skip, plus the sources that reach the prompt through the Claude-file importer.
const CONTEXT_FILES: Record<string, string> = {
	"AGENTS.md": "BARE-PROJ-AGENTS",
	"CLAUDE.md": "BARE-PROJ-CLAUDE",
	".claude/CLAUDE.md": "BARE-PROJ-DOTCLAUDE",
	"CLAUDE.local.md": "BARE-PROJ-LOCAL",
	".claude/rules/bare-rule.md": "BARE-PROJ-RULE",
};
const USER_FILES: Record<string, string> = {
	"AGENTS.md": "BARE-USER-AGENTS",
	"CLAUDE.md": "BARE-USER-CLAUDE",
	"rules/user-rule.md": "BARE-USER-RULE",
};
const ALL_MARKERS = [...Object.values(CONTEXT_FILES), ...Object.values(USER_FILES)];
const APPROVE = ["--approve"]; // the project's .nycode/settings.json below makes its Claude-shaped files trustable

function writeContext(box: Parameters<typeof ask>[0]): void {
	box.write(".nycode/settings.json", "{}\n");
	for (const [path, marker] of Object.entries(CONTEXT_FILES)) box.write(path, `${marker}\n`);
	for (const [path, marker] of Object.entries(USER_FILES)) box.writeAgent(path, `${marker}\n`);
}

test("G3-2 without --bare the project and user instruction files reach the prompt; --no-context-files drops them", async ({
	llm,
	box,
}) => {
	writeContext(box);
	expect(found((await ask(box, llm, APPROVE)).prompt, ALL_MARKERS)).toEqual(ALL_MARKERS);
	expect(found((await ask(box, llm, ["--no-context-files", ...APPROVE])).prompt, ALL_MARKERS)).toEqual([]);
});

test("G3-2 --bare keeps every project and user instruction file out of the prompt", async ({ llm, box }) => {
	writeContext(box);
	const bare = await ask(box, llm, ["--bare", ...APPROVE]);
	expect(found(bare.prompt, ALL_MARKERS)).toEqual([]);
});

test("G3-2 --bare skips non-managed hooks, auto-memory and agent-dir skills, which load without it", async ({
	llm,
	box,
}) => {
	const memory = join(box.root, "memory");
	mkdirSync(memory);
	writeFileSync(join(memory, "MEMORY.md"), "- [pref](pref.md) BARE-MEMORY-INDEX\n");
	// The index lists only memories whose file exists.
	writeFileSync(join(memory, "pref.md"), "---\nname: pref\ndescription: d\nmetadata:\n  type: user\n---\nBODY\n");
	box.writeAgent("skills/agentskill/SKILL.md", "---\nname: agentskill\ndescription: d\n---\nBARE-SKILL-BODY\n");
	box.setSettings({
		autoMemoryDirectory: memory,
		hooks: { UserPromptSubmit: [{ hooks: [{ type: "command", command: "echo ran >> hook.log" }] }] },
	});
	const hookLog = join(box.work, "hook.log");
	// A slash command prompt carries no memory index, so memory and skill are probed with one prompt each.
	const probe = async (args: string[]) => {
		const memoryRun = await ask(box, llm, args);
		const skillRun = await ask(box, llm, args, { prompt: "/skill:agentskill go" });
		return {
			memory: memoryRun.prompt.includes("BARE-MEMORY-INDEX"),
			skill: lastUserText(skillRun.turn).includes("BARE-SKILL-BODY"),
		};
	};
	expect(await probe([])).toEqual({ memory: true, skill: true });
	expect(existsSync(hookLog)).toBe(true);
	rmSync(hookLog);
	expect(await probe(["--bare"])).toEqual({ memory: false, skill: false });
	expect(existsSync(hookLog)).toBe(false);
});

test("G3-2 --bare ignores the stored auth.json credentials: the run fails before any request", async ({ llm, box }) => {
	box.writeAgent(
		"models.json",
		JSON.stringify({
			providers: {
				stored: {
					baseUrl: `${llm.url}/v1`,
					api: "openai-completions",
					models: [{ id: "sm", name: "sm", input: ["text"], contextWindow: 64000, maxTokens: 4096 }],
				},
			},
		}),
	);
	box.writeAgent("auth.json", JSON.stringify({ stored: { type: "api_key", key: "STORED-KEY" } }));
	const stored = await ask(box, llm, ["--model", "stored/sm"]);
	expect(stored.turn.headers.authorization).toBe("Bearer STORED-KEY");

	const bare = await runCli(box, ["--bare", "--model", "stored/sm", "-p", "hi"]);
	expect(bare.code).toBe(1);
	expect(bare.stderr).toContain("No API key found for stored");
	expect(llm.turns()).toHaveLength(1); // only the contrast run above
});

test("G3-3 --managed-only keeps only the managed instructions: project and user files drop out", async ({
	llm,
	box,
}) => {
	writeContext(box);
	// NYCODE_TEST_MANAGED_SETTINGS_FILE stands for /etc/nycode/managed-settings.json, a path the suite cannot write.
	const managed = box.write("../managed/managed-settings.json", JSON.stringify({ claudeMd: "MANAGED-POLICY-MARK" }));
	const env = { NYCODE_TEST_MANAGED_SETTINGS_FILE: managed };
	const plain = await ask(box, llm, APPROVE, { env });
	expect(found(plain.prompt, [...ALL_MARKERS, "MANAGED-POLICY-MARK"])).toEqual([
		...ALL_MARKERS,
		"MANAGED-POLICY-MARK",
	]);
	const only = await ask(box, llm, ["--managed-only", ...APPROVE], { env });
	expect(found(only.prompt, [...ALL_MARKERS, "MANAGED-POLICY-MARK"])).toEqual(["MANAGED-POLICY-MARK"]);
});

test("G3-3 --managed-only with no managed policy leaves no instruction file in the prompt", async ({ llm, box }) => {
	writeContext(box);
	const only = await ask(box, llm, ["--managed-only", ...APPROVE]);
	expect(found(only.prompt, ALL_MARKERS)).toEqual([]);
});

const DYNAMIC = ["<cwd>", "<project_context>"];

test("G3-4 --exclude-dynamic-system-prompt-sections moves the cwd and project context to the first user turn", async ({
	llm,
	box,
}) => {
	const plain = await ask(box, llm, [], { prompt: NO_FLAG_PROMPT });
	expect(found(systemText(plain.turn), DYNAMIC)).toEqual(DYNAMIC);
	expect(userTexts(plain.turn)).toEqual([NO_FLAG_PROMPT]);

	const moved = await ask(box, llm, ["--exclude-dynamic-system-prompt-sections"], { prompt: NO_FLAG_PROMPT });
	expect(found(systemText(moved.turn), DYNAMIC)).toEqual([]);
	expect(systemText(moved.turn).length).toBeLessThan(systemText(plain.turn).length);
	const [first] = userTexts(moved.turn);
	expect(first).toContain("<system-reminder>");
	expect(first).toContain(`<cwd>\n${box.work}\n</cwd>`);
	expect(first).toContain("<project_context>");
	expect(first?.endsWith(NO_FLAG_PROMPT)).toBe(true);
});

test("G3-4 the moved sections ride only the first user turn of a session, not the later ones", async ({ llm, box }) => {
	llm.script(reply("R1"), reply("R2"));
	const rpc = startRpc(box, ["--exclude-dynamic-system-prompt-sections"]);
	try {
		await rpc.prompt("first question");
		await rpc.prompt("second question");
	} finally {
		await rpc.close();
	}
	const second = llm.turns()[1];
	const texts = second ? userTexts(second) : [];
	expect(texts).toHaveLength(2);
	expect(texts[0]).toContain("<cwd>");
	expect(texts[1]).toBe("second question");
});

// --add-dir (context-file-imports): an extra working directory. Its memory files load only behind the Claude env gate;
// its path also widens the write scope that permissions.blockWritesOutsideWorkingDirectories enforces.
const ADD_DIR_GATE = { CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD: "1" };

function extraDir(box: Parameters<typeof ask>[0], name = "extra"): string {
	const dir = join(box.root, name);
	mkdirSync(join(dir, ".claude"), { recursive: true });
	writeFileSync(join(dir, "CLAUDE.md"), `ADDDIR-${name}-CLAUDE\n`);
	writeFileSync(join(dir, ".claude/CLAUDE.md"), `ADDDIR-${name}-DOTCLAUDE\n`);
	return dir;
}

test("I1-1 --add-dir loads the extra directory's CLAUDE.md files only with the Claude env gate set", async ({
	llm,
	box,
}) => {
	const dir = extraDir(box);
	const markers = ["ADDDIR-extra-CLAUDE", "ADDDIR-extra-DOTCLAUDE"];
	const gated = await ask(box, llm, ["--add-dir", dir], { env: ADD_DIR_GATE });
	expect(found(gated.prompt, markers)).toEqual(markers);
	expect(gated.prompt).toContain(join(dir, "CLAUDE.md")); // the block names its file

	// Contrast: no env gate, the flag alone, and the env gate alone load nothing.
	expect(found((await ask(box, llm, ["--add-dir", dir])).prompt, markers)).toEqual([]);
	expect(found((await ask(box, llm, [], { env: ADD_DIR_GATE })).prompt, markers)).toEqual([]);
	// An explicitly falsy gate is off too.
	const off = await ask(box, llm, ["--add-dir", dir], { env: { CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD: "0" } });
	expect(found(off.prompt, markers)).toEqual([]);
});

test("I1-1 --add-dir takes a comma-separated list and relative paths resolve against the working directory", async ({
	llm,
	box,
}) => {
	extraDir(box, "one");
	extraDir(box, "two");
	const both = await ask(box, llm, ["--add-dir", `${join(box.root, "one")},../two`], { env: ADD_DIR_GATE });
	expect(found(both.prompt, ["ADDDIR-one-CLAUDE", "ADDDIR-two-CLAUDE"])).toEqual([
		"ADDDIR-one-CLAUDE",
		"ADDDIR-two-CLAUDE",
	]);
});

test("I1-1 --add-dir on a missing directory is ignored: exit 0, and a valid directory beside it still loads", async ({
	llm,
	box,
}) => {
	const dir = extraDir(box);
	const missing = join(box.root, "no-such-dir");
	const alone = await ask(box, llm, ["--add-dir", missing], { env: ADD_DIR_GATE });
	expect(alone.prompt).not.toContain("no-such-dir");
	expect(alone.run.stderr).not.toContain("no-such-dir");
	const beside = await ask(box, llm, ["--add-dir", `${missing},${dir}`], { env: ADD_DIR_GATE });
	expect(beside.prompt).toContain("ADDDIR-extra-CLAUDE");
});

const BLOCK_OUTSIDE = { permissions: { allow: ["Write"], blockWritesOutsideWorkingDirectories: true } };

test("I1-2 --add-dir widens the write scope: a write there lands, while without it the guard blocks it", async ({
	llm,
	box,
}) => {
	const dir = extraDir(box);
	const target = join(dir, "out.txt");
	box.setSettings(BLOCK_OUTSIDE);
	const blocked = await runTools(box, llm, [toolCall("write", { path: target, content: "no\n" })]);
	expect(blocked.results.join("\n")).toContain("escrita fora dos diretórios de trabalho bloqueada");
	expect(existsSync(target)).toBe(false);

	const widened = await runTools(
		box,
		llm,
		[toolCall("write", { path: target, content: "yes\n" })],
		["--add-dir", dir],
	);
	expect(widened.results.join("\n")).toContain("Successfully wrote");
	expect(readFileSync(target, "utf8")).toBe("yes\n");
});

test("I1-2 --add-dir refuses the filesystem root and HOME: a write there stays blocked", async ({ llm, box }) => {
	box.setSettings(BLOCK_OUTSIDE);
	const target = join(box.home, "home-out.txt");
	const run = await runTools(
		box,
		llm,
		[toolCall("write", { path: target, content: "no\n" })],
		["--add-dir", `/,${box.home}`],
	);
	expect(run.results.join("\n")).toContain("escrita fora dos diretórios de trabalho bloqueada");
	expect(existsSync(target)).toBe(false);
});
