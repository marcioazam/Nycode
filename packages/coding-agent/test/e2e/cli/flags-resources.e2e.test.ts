// Resource-loading flags of `nycode --help` (docs/cli.md "Resources"): extensions, skills, prompt templates, context
// files, MCP and the network switch, seen in the tools, system prompt and user text the fake model receives.
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { runCli } from "../support/cli.ts";
import {
	type FakeLlm,
	lastUserText,
	type RecordedRequest,
	reply,
	startFakeLlm,
	systemText,
	toolCall,
	toolNames,
	toolResults,
} from "../support/fake-llm.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";
import { commandNames } from "./helpers.ts";

let llm: FakeLlm;
let box: Sandbox;

beforeEach(async () => {
	llm = await startFakeLlm();
	box = createSandbox({ llm });
	box.write(
		"ext/e.ts",
		`export default (nycode) => nycode.registerTool({ name: "e2etool", label: "e2e", description: "E2E tool", parameters: { type: "object", properties: {} }, execute: async () => ({ content: [{ type: "text", text: "x" }], details: {} }) });\n`,
	);
	box.write("sk/e2eskill/SKILL.md", "---\nname: e2eskill\ndescription: E2E-SKILL-DESC\n---\nE2E-SKILL-BODY\n");
	box.writeAgent(
		"skills/agentskill/SKILL.md",
		"---\nname: agentskill\ndescription: AGENT-SKILL-DESC\n---\nAGENT-SKILL-BODY\n",
	);
	box.write("tpl/t.md", "---\ndescription: explicit template\n---\nEXPLICIT-TEMPLATE $ARGUMENTS\n");
	box.writeAgent("prompts/ptpl.md", "---\ndescription: discovered template\n---\nDISCOVERED-TEMPLATE $ARGUMENTS\n");
	box.write("AGENTS.md", "CONTEXT-FILE-MARKER\n");
});

afterEach(async () => {
	box.cleanup();
	await llm.close();
});

/** Runs `-p <prompt>` with `args` against one scripted reply and returns what the model received first. */
async function ask(args: string[], prompt = "hi") {
	llm.script(reply("ACK"));
	const before = llm.turns().length;
	const run = await runCli(box, [...args, "-p", prompt]);
	const turn = llm.turns()[before];
	return { run, turn };
}

describe("--extension and --no-extensions", () => {
	test("-e adds the extension's tool, -ne drops the built-in extensions, an explicit -e still loads under -ne", async () => {
		// web_fetch is the built-in extension's tool this test looks for; harness.headless.parity drops it from -p runs
		box.setSettings({ harness: { headless: { parity: false } } });
		const plain = await ask([]);
		const loaded = await ask(["-e", "ext/e.ts"]);
		const bare = await ask(["-ne"]);
		const bareExplicit = await ask(["-ne", "-e", "ext/e.ts"]);
		const names = (r: { turn?: Parameters<typeof toolNames>[0] | undefined }) => (r.turn ? toolNames(r.turn) : []);
		expect(names(plain)).not.toContain("e2etool");
		expect(names(plain)).toContain("web_fetch"); // a built-in extension's tool
		expect(names(loaded)).toContain("e2etool");
		expect(names(bare)).toContain("read");
		expect(names(bare)).not.toContain("web_fetch");
		expect(names(bareExplicit)).toContain("e2etool");
		expect(names(bareExplicit)).not.toContain("web_fetch");
	});

	test("a missing extension path and an unknown builtin: name exit 1 with a hint and no request", async () => {
		const missing = await ask(["-e", "nope/missing.ts"]);
		expect(missing.run.code).toBe(1);
		expect(missing.run.stderr).toContain('Failed to load extension "');
		expect(missing.run.stderr).toContain('Start without extensions using "nycode -ne"');
		const builtin = await ask(["-e", "builtin:nosuch"]);
		expect(builtin.run.code).toBe(1);
		expect(builtin.run.stderr).toContain("Unknown built-in extension: builtin:nosuch");
		expect(llm.requests).toHaveLength(0);
	});
});

describe("--skill and --no-skills", () => {
	test("--skill loads a skill that /skill:<name> then expands; without it the text stays literal", async () => {
		const loaded = await ask(["--skill", "sk/e2eskill"], "/skill:e2eskill do it");
		expect(loaded.turn && lastUserText(loaded.turn)).toContain("E2E-SKILL-BODY");
		expect(loaded.turn && lastUserText(loaded.turn)).toContain("do it");
		const absent = await ask([], "/skill:e2eskill do it");
		expect(absent.run.code, absent.run.stderr).toBe(0);
		expect(absent.turn && lastUserText(absent.turn)).toBe("/skill:e2eskill do it");
	});

	test("-ns keeps an explicit --skill working", async () => {
		const run = await ask(["-ns", "--skill", "sk/e2eskill"], "/skill:e2eskill go");
		expect(run.turn && lastUserText(run.turn)).toContain("E2E-SKILL-BODY");
	});

	// docs/cli.md: "-ns, --no-skills: Disables discovered and configured skills." The claude-skills extension hands
	// the agent-dir skills over regardless (src/extensions/claude-skills/index.ts, resources_discover).
	test("-ns disables a skill discovered in the agent directory", async () => {
		const withSkills = await ask([], "/skill:agentskill go");
		expect(withSkills.turn && lastUserText(withSkills.turn)).toContain("AGENT-SKILL-BODY");
		const without = await ask(["-ns"], "/skill:agentskill go");
		expect(without.turn && lastUserText(without.turn)).toBe("/skill:agentskill go");
	});
});

describe("--prompt-template and --no-prompt-templates", () => {
	test("an explicit template and a discovered one expand; -np keeps only the explicit one", async () => {
		const both = await ask(["--prompt-template", "tpl"], "/t one");
		expect(both.turn && lastUserText(both.turn)).toBe("EXPLICIT-TEMPLATE one");
		const discovered = await ask([], "/ptpl two");
		expect(discovered.turn && lastUserText(discovered.turn)).toBe("DISCOVERED-TEMPLATE two");
		const off = await ask(["-np"], "/ptpl three");
		expect(off.turn && lastUserText(off.turn)).toBe("/ptpl three");
		const explicit = await ask(["-np", "--prompt-template", "tpl"], "/t four");
		expect(explicit.turn && lastUserText(explicit.turn)).toBe("EXPLICIT-TEMPLATE four");
	});

	test("--verbatim-prompts sends the slash text as typed", async () => {
		const run = await ask(["--prompt-template", "tpl", "--verbatim-prompts"], "/t one");
		expect(run.run.code, run.run.stderr).toBe(0);
		expect(run.turn && lastUserText(run.turn)).toBe("/t one");
	});
});

describe("--no-context-files, --no-mcp and --offline", () => {
	test("AGENTS.md reaches the system prompt unless -nc is given", async () => {
		const withContext = await ask([]);
		expect(withContext.turn && systemText(withContext.turn)).toContain("CONTEXT-FILE-MARKER");
		const without = await ask(["-nc"]);
		expect(without.run.code, without.run.stderr).toBe(0);
		expect(without.turn && systemText(without.turn)).not.toContain("CONTEXT-FILE-MARKER");
	});

	test("--no-mcp removes the /mcp command that the built-in MCP support registers", async () => {
		expect(await commandNames(box)).toContain("mcp");
		const run = await runCli(box, ["--mode", "rpc", "--no-session", "--no-mcp"], {
			input: `${JSON.stringify({ type: "get_commands", id: "names" })}\n`,
		});
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout).toContain('"id":"names"');
		expect(run.stdout).not.toContain('"name":"mcp"');
	});

	test("--offline turns NYCODE_OFFLINE on for the run and the tools it starts; without it the variable is as inherited", async () => {
		box.setSettings({ permissions: { allow: ["Bash"] } });
		const echo = toolCall("bash", { command: "echo OFFLINE=$NYCODE_OFFLINE" });
		const env = { NYCODE_OFFLINE: "0" };
		const seen = async (args: string[]) => {
			llm.script(echo, reply("DONE"));
			const before = llm.turns().length;
			const run = await runCli(box, [...args, "-p", "go"], { env });
			expect(run.code, run.stderr).toBe(0);
			return toolResults(llm.turns()[before + 1] as RecordedRequest).join("\n");
		};
		expect(await seen(["--offline"])).toContain("OFFLINE=1");
		expect(await seen([])).toContain("OFFLINE=0");
	});

	test("a global flag after a subcommand is refused by that subcommand", async () => {
		const run = await runCli(box, ["update", "--extensions", "--offline"]);
		expect(run.code).toBe(1);
		expect(`${run.stdout}${run.stderr}`).toContain('Unknown option --offline for "update"');
	});
});
