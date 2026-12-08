// A context: fork skill's allowed-tools / disallowed-tools reach the forked child, which never gets more tools than
// the skill would have inline (port of #537 C06).
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ExtensionAPI, InputEventResult } from "../../../src/core/extensions/types.ts";
import { type AgentRunRequest, setAgentRunner } from "../../../src/extensions/_shared/seams/agent-run.ts";
import skillsExtension from "../../../src/extensions/claude-skills/index.ts";
import { agentInvocationArgs, scopeAgentTools } from "../../../src/extensions/subagent/core/child.ts";

const tmp = mkdtempSync(join(tmpdir(), "forked-skill-scope-"));
const savedAgentDir = process.env.NYCODE_CODING_AGENT_DIR;
const agentDir = join(tmp, "agent");

function skill(name: string, extra: string): void {
	mkdirSync(join(agentDir, "skills", name), { recursive: true });
	writeFileSync(
		join(agentDir, "skills", name, "SKILL.md"),
		`---\ndescription: ${name}\ncontext: fork\nbackground: false\n${extra}---\nInspect files.\n`,
	);
}

beforeAll(() => {
	process.env.NYCODE_CODING_AGENT_DIR = agentDir;
	skill("scoped", "allowed-tools: Read, Grep\ndisallowed-tools: Bash\n");
	skill("none", "allowed-tools: []\n");
	skill("open", "");
	writeFileSync(join(agentDir, "settings.json"), "{}");
});
afterAll(() => {
	setAgentRunner(undefined);
	if (savedAgentDir === undefined) delete process.env.NYCODE_CODING_AGENT_DIR;
	else process.env.NYCODE_CODING_AGENT_DIR = savedAgentDir;
	rmSync(tmp, { recursive: true });
});

async function invoke(name: string): Promise<AgentRunRequest | undefined> {
	let captured: AgentRunRequest | undefined;
	setAgentRunner(async (request) => {
		captured = request;
		return "inspected";
	});
	const handlers = new Map<string, (event: unknown, ctx: unknown) => unknown>();
	skillsExtension({
		on: (event: string, handler: (event: unknown, ctx: unknown) => unknown) => handlers.set(event, handler),
		events: { on: () => () => {}, emit: () => {} },
		registerCommand: () => {},
		registerTool: () => {},
		getCommands: () => [],
		getSettings: () => ({}),
	} as unknown as ExtensionAPI);
	const ctx = { cwd: tmp, hasUI: false, isIdle: () => true, ui: { notify() {} } };
	const out = (await handlers.get("input")?.({ text: `/skill:${name}`, source: "interactive" }, ctx)) as
		| InputEventResult
		| undefined;
	expect(out?.action).toBe("transform");
	return captured;
}

describe("forked skill tool scope", () => {
	it("passes allowed-tools and disallowed-tools to the runner", async () => {
		const request = await invoke("scoped");
		expect(request?.allowedTools).toEqual(["read", "grep"]);
		expect(request?.disallowedTools).toEqual(["bash"]);
	});

	it("passes an empty allowed-tools as no tools, and nothing when the skill sets none", async () => {
		expect((await invoke("none"))?.allowedTools).toEqual([]);
		const open = await invoke("open");
		expect(open?.allowedTools).toBeUndefined();
		expect(open?.disallowedTools).toBeUndefined();
	});
});

describe("scopeAgentTools", () => {
	const base = { name: "a", description: "", systemPrompt: "", source: "user" as const, filePath: "/a.md" };

	it("leaves the agent untouched without a scope", () => {
		const agent = { ...base, tools: ["read"] };
		expect(scopeAgentTools(agent, {})).toBe(agent);
	});

	it("intersects with the agent's own tools and never widens", () => {
		const scoped = scopeAgentTools({ ...base, tools: ["read", "bash"] }, { allowedTools: ["read", "write"] });
		expect(scoped.tools).toEqual(["read"]);
		expect(scopeAgentTools(base, { allowedTools: ["grep"] }).tools).toEqual(["grep"]);
		expect(
			scopeAgentTools({ ...base, tools: ["mcp__gh__*"] }, { allowedTools: ["mcp__gh__issue", "bash"] }).tools,
		).toEqual(["mcp__gh__issue"]);
	});

	it("unions disallowed tools", () => {
		const scoped = scopeAgentTools({ ...base, disallowedTools: ["edit"] }, { disallowedTools: ["bash", "edit"] });
		expect(scoped.disallowedTools).toEqual(["edit", "bash"]);
	});

	it("turns an empty tool list into --no-tools on the child command line", () => {
		const args = agentInvocationArgs(scopeAgentTools(base, { allowedTools: [] }));
		expect(args).toContain("--no-tools");
		expect(args).not.toContain("--tools");
		expect(agentInvocationArgs({ ...base, tools: ["read"] })).toEqual(expect.arrayContaining(["--tools", "read"]));
	});
});
