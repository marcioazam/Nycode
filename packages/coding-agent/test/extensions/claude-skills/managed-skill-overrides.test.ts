// Regression: enterprise managed-settings.json has the highest precedence in Claude's settings
// chain, and `skillOverrides` is documented as settable in any file. A skill turned off there must
// stay off even when user or project settings enable it — otherwise a repository or a user edit
// re-enables what the organization turned off.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import type { ExtensionAPI, ExtensionContext, InputEventResult } from "../../../src/core/extensions/types.ts";
import { setManagedSettingsPath } from "../../../src/extensions/_shared/settings/managed-settings.ts";
import skillsExtension from "../../../src/extensions/claude-skills/index.ts";
import { registerUnifiedSkillTool, type UnifiedSkillEntry } from "../../../src/extensions/claude-skills/skill-tool.ts";

const tmp = mkdtempSync(join(tmpdir(), "managed-skill-overrides-"));
const savedAgentDir = process.env.NYCODE_CODING_AGENT_DIR;
const agentDir = join(tmp, "agent");
const managedDir = join(tmp, "managed");
const managedFile = join(managedDir, "managed-settings.json");

beforeAll(() => {
	process.env.NYCODE_CODING_AGENT_DIR = agentDir;
	mkdirSync(join(agentDir, "skills", "offtest"), { recursive: true });
	writeFileSync(join(agentDir, "skills", "offtest", "SKILL.md"), "---\ndescription: off test\n---\nDo nothing.\n");
	mkdirSync(join(agentDir, "skills", "freetest"), { recursive: true });
	writeFileSync(join(agentDir, "skills", "freetest", "SKILL.md"), "---\ndescription: free test\n---\nDo nothing.\n");
	// The user settings enable nothing explicitly but turn nothing off either: the managed
	// file alone carries the "off".
	writeFileSync(join(agentDir, "settings.json"), "{}");
	mkdirSync(managedDir, { recursive: true });
	writeFileSync(managedFile, JSON.stringify({ skillOverrides: { offtest: "off" } }));
	setManagedSettingsPath(managedFile);
});
afterAll(() => {
	setManagedSettingsPath(undefined);
	if (savedAgentDir === undefined) delete process.env.NYCODE_CODING_AGENT_DIR;
	else process.env.NYCODE_CODING_AGENT_DIR = savedAgentDir;
	rmSync(tmp, { recursive: true });
});

function setup() {
	const handlers = new Map<string, (event: unknown, ctx: unknown) => unknown>();
	const notes: Array<{ message: unknown; kind: unknown }> = [];
	const api = {
		on: (name: string, handler: (event: unknown, ctx: unknown) => unknown) => handlers.set(name, handler),
		events: { on: () => () => {}, emit: () => {} },
		registerCommand: () => {},
		registerTool: () => {},
		getCommands: () => [],
		sendUserMessage: () => {},
		sendMessage: () => {},
		getSettings: () => ({}),
		exec: () => Promise.resolve({ stdout: "", stderr: "", code: 0 }),
	};
	skillsExtension(api as unknown as ExtensionAPI);
	const ctx = {
		cwd: tmp,
		hasUI: true,
		isIdle: () => true,
		ui: { notify: (message: unknown, kind: unknown) => notes.push({ message, kind }), confirm: async () => true },
		sessionManager: { getEntries: () => [], getBranch: () => [] },
		isProjectTrusted: () => false,
	};
	return { handlers, notes, ctx };
}

async function invoke(
	handlers: Map<string, (event: unknown, ctx: unknown) => unknown>,
	ctx: unknown,
	text: string,
): Promise<InputEventResult | undefined> {
	const handler = handlers.get("input");
	expect(handler).toBeDefined();
	return Promise.resolve(
		handler?.({ type: "input", text, source: "interactive" }, ctx as unknown as ExtensionContext),
	) as Promise<InputEventResult | undefined>;
}

it("a skill turned off in managed-settings stays off and is swallowed with a notice", async () => {
	const { handlers, notes, ctx } = setup();
	await handlers.get("session_start")?.({}, ctx);
	const result = await invoke(handlers, ctx, "/skill:offtest");
	expect(result).toEqual({ action: "handled" });
	expect(notes.some((note) => typeof note.message === "string" && note.message.includes("skillOverrides"))).toBe(true);
});

it("a skill the managed file does not name is not swallowed by the override", async () => {
	const { handlers, notes, ctx } = setup();
	await handlers.get("session_start")?.({}, ctx);
	const result = await invoke(handlers, ctx, "/skill:freetest");
	expect(notes.some((note) => typeof note.message === "string" && note.message.includes("skillOverrides"))).toBe(
		false,
	);
	expect(result).not.toEqual({ action: "handled" });
});

function setupUnifiedSkillTool(collectSkills: () => UnifiedSkillEntry[]) {
	const handlers = new Map<string, (event: unknown, ctx: unknown) => unknown>();
	let registeredTool: { description: string } | undefined;
	const api = {
		on: (name: string, handler: (event: unknown, ctx: unknown) => unknown) => handlers.set(name, handler),
		events: { on: () => () => {}, emit: () => {} },
		registerTool: (tool: { description: string }) => {
			registeredTool = tool;
		},
	};
	const skillOverrides = vi.fn(
		(_cwd: string, _trusted: boolean) => (name: string) =>
			name === "s1" ? "off" : name === "s2" ? "user-invocable-only" : undefined,
	);
	const sync = registerUnifiedSkillTool(api as unknown as ExtensionAPI, {
		collectSkills,
		expand: async () => undefined,
		skillOverrides,
	});
	const ctx = {
		cwd: tmp,
		hasUI: false,
		isProjectTrusted: () => false,
		model: { contextWindow: 200_000 },
	} as unknown as ExtensionContext;
	return { sync, ctx, skillOverrides, getRegisteredTool: () => registeredTool };
}

function withSkillsEnabled(fn: () => void): void {
	const saved = process.env.NYCODE_SUBAGENT_NO_SKILLS;
	delete process.env.NYCODE_SUBAGENT_NO_SKILLS;
	try {
		fn();
	} finally {
		if (saved === undefined) delete process.env.NYCODE_SUBAGENT_NO_SKILLS;
		else process.env.NYCODE_SUBAGENT_NO_SKILLS = saved;
	}
}

it("resolves skillOverrides once per sync pass across many local skills and applies overrides", () => {
	withSkillsEnabled(() => {
		const localEntries: UnifiedSkillEntry[] = Array.from({ length: 50 }, (_, i) => ({
			name: `s${i}`,
			description: `d${i}`,
			filePath: `/x/s${i}/SKILL.md`,
			isPlugin: false,
			disableModelInvocation: false,
		}));
		const pluginEntry: UnifiedSkillEntry = {
			name: "plug:one",
			description: "plugin skill",
			filePath: "/x/plug/SKILL.md",
			isPlugin: true,
			disableModelInvocation: false,
		};
		const { sync, ctx, skillOverrides, getRegisteredTool } = setupUnifiedSkillTool(() => [
			...localEntries,
			pluginEntry,
		]);

		sync(ctx);
		expect(skillOverrides).toHaveBeenCalledTimes(1);
		expect(skillOverrides).toHaveBeenCalledWith(tmp, false);

		const description = getRegisteredTool()?.description ?? "";
		expect(description).toMatch(/^\/s0\b/m);
		expect(description).not.toMatch(/^\/s1\b/m);
		expect(description).not.toMatch(/^\/s2\b/m);
		for (let i = 3; i < 50; i++) {
			expect(description).toMatch(new RegExp(`^/s${i}\\b`, "m"));
		}
		expect(description).toMatch(/^\/plug:one\b/m);

		sync(ctx);
		expect(skillOverrides).toHaveBeenCalledTimes(2);
	});
});

it("does not resolve skillOverrides when sync has only plugin entries or no entries", () => {
	withSkillsEnabled(() => {
		let entries: UnifiedSkillEntry[] = [
			{
				name: "plug:one",
				description: "plugin skill",
				filePath: "/x/plug/SKILL.md",
				isPlugin: true,
				disableModelInvocation: false,
			},
		];
		const { sync, ctx, skillOverrides } = setupUnifiedSkillTool(() => entries);

		sync(ctx);
		expect(skillOverrides).toHaveBeenCalledTimes(0);

		entries = [];
		sync(ctx);
		expect(skillOverrides).toHaveBeenCalledTimes(0);
	});
});
