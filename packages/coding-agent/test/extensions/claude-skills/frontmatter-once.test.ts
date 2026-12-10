import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ExtensionAPI, ExtensionContext } from "../../../src/core/extensions/types.ts";
import type * as Frontmatter from "../../../src/extensions/_shared/commands/frontmatter.ts";
import { parseClaudeFrontmatter } from "../../../src/extensions/_shared/commands/frontmatter.ts";
import { setManagedSettingsPath } from "../../../src/extensions/_shared/settings/managed-settings.ts";
import skillsExtension, { discoverableSkillPaths } from "../../../src/extensions/claude-skills/index.ts";
import { collectLocalSkillEntries, type FrontmatterMemo } from "../../../src/extensions/claude-skills/skill-tool.ts";

vi.mock("../../../src/extensions/_shared/commands/frontmatter.ts", async (importOriginal) => {
	const mod = await importOriginal<typeof Frontmatter>();
	return { ...mod, parseClaudeFrontmatter: vi.fn(mod.parseClaudeFrontmatter) };
});

const parseSpy = vi.mocked(parseClaudeFrontmatter);
const countParses = (content: string): number => parseSpy.mock.calls.filter(([arg]) => arg === content).length;

const NAMED_CONTENT = [
	"---",
	"name: custom-named",
	"description: Dir skill with explicit name and paths",
	"paths:",
	"  - src/**/*.ts",
	"  - test/**/*.ts",
	"disable-model-invocation: true",
	"---",
	"Body of custom-named skill.",
	"",
].join("\n");

const UNNAMED_CONTENT = [
	"---",
	"description: Dir skill using directory name",
	"---",
	"Body of unnamed-dir skill.",
	"",
].join("\n");

const DIRECT_CONTENT = [
	"---",
	"name: direct-one",
	"description: Direct markdown skill",
	"---",
	"Body of direct skill.",
	"",
].join("\n");

const NOTES_CONTENT = "Just plain markdown notes without frontmatter description.\n";

const BROKEN_CONTENT = [
	"---",
	"name: [unclosed",
	"allowed-tools: [bad: yaml: :",
	"---",
	"Body of broken skill.",
	"",
].join("\n");

function writeSkillFixtures(root: string): void {
	mkdirSync(join(root, "named-dir"), { recursive: true });
	writeFileSync(join(root, "named-dir", "SKILL.md"), NAMED_CONTENT);
	mkdirSync(join(root, "unnamed-dir"), { recursive: true });
	writeFileSync(join(root, "unnamed-dir", "SKILL.md"), UNNAMED_CONTENT);
	writeFileSync(join(root, "direct-skill.md"), DIRECT_CONTENT);
	writeFileSync(join(root, "notes.md"), NOTES_CONTENT);
	mkdirSync(join(root, "broken-dir"), { recursive: true });
	writeFileSync(join(root, "broken-dir", "SKILL.md"), BROKEN_CONTENT);
}

function setupExtension(cwd: string) {
	const handlers = new Map<string, Array<(event: unknown, ctx: unknown) => unknown>>();
	const api = {
		on: (name: string, handler: (event: unknown, ctx: unknown) => unknown) => {
			const list = handlers.get(name) ?? [];
			list.push(handler);
			handlers.set(name, list);
		},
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
		cwd,
		hasUI: false,
		isIdle: () => true,
		ui: { notify: () => {}, confirm: async () => true },
		sessionManager: { getEntries: () => [], getBranch: () => [] },
		isProjectTrusted: () => false,
	} as unknown as ExtensionContext;
	const emit = (name: string, event: unknown = {}): unknown => {
		let last: unknown;
		for (const handler of handlers.get(name) ?? []) {
			last = handler(event, ctx);
		}
		return last;
	};
	return { emit };
}

describe("claude-skills frontmatter-once parsing and per-pass memo", () => {
	const tmp = mkdtempSync(join(tmpdir(), "claude-skills-frontmatter-once-"));
	const skillsRoot = join(tmp, "skills-root");
	const agentDir = join(tmp, "agent");
	const managedFile = join(tmp, "managed", "managed-settings.json");
	const savedAgentDir = process.env.NYCODE_CODING_AGENT_DIR;
	const savedNoSkills = process.env.NYCODE_SUBAGENT_NO_SKILLS;

	beforeAll(() => {
		process.env.NYCODE_CODING_AGENT_DIR = agentDir;
		delete process.env.NYCODE_SUBAGENT_NO_SKILLS;
		setManagedSettingsPath(managedFile);
		writeSkillFixtures(skillsRoot);
		writeSkillFixtures(join(agentDir, "skills"));
	});

	afterAll(() => {
		setManagedSettingsPath(undefined);
		if (savedAgentDir === undefined) delete process.env.NYCODE_CODING_AGENT_DIR;
		else process.env.NYCODE_CODING_AGENT_DIR = savedAgentDir;
		if (savedNoSkills === undefined) delete process.env.NYCODE_SUBAGENT_NO_SKILLS;
		else process.env.NYCODE_SUBAGENT_NO_SKILLS = savedNoSkills;
		rmSync(tmp, { recursive: true, force: true });
	});

	beforeEach(() => {
		parseSpy.mockClear();
	});

	it("collectLocalSkillEntries parses each valid skill file once and returns expected entries", () => {
		const entries = collectLocalSkillEntries([skillsRoot]);
		const byName = new Map(entries.map((entry) => [entry.name, entry]));

		expect(entries).toHaveLength(4);
		expect(byName.get("custom-named")).toMatchObject({
			name: "custom-named",
			description: "Dir skill with explicit name and paths",
			paths: ["src/**/*.ts", "test/**/*.ts"],
			disableModelInvocation: true,
			filePath: join(skillsRoot, "named-dir", "SKILL.md"),
			isPlugin: false,
		});
		expect(byName.get("unnamed-dir")).toMatchObject({
			name: "unnamed-dir",
			description: "Dir skill using directory name",
			disableModelInvocation: false,
			filePath: join(skillsRoot, "unnamed-dir", "SKILL.md"),
			isPlugin: false,
		});
		expect(byName.get("unnamed-dir")?.paths).toBeUndefined();
		expect(byName.get("direct-one")).toMatchObject({
			name: "direct-one",
			description: "Direct markdown skill",
			disableModelInvocation: false,
			filePath: join(skillsRoot, "direct-skill.md"),
			isPlugin: false,
		});
		expect(byName.get("notes")).toMatchObject({
			name: "notes",
			description: "Just plain markdown notes without frontmatter description.",
			disableModelInvocation: false,
			filePath: join(skillsRoot, "notes.md"),
			isPlugin: false,
		});
		expect(byName.has("broken-dir")).toBe(false);

		expect(countParses(NAMED_CONTENT)).toBe(1);
		expect(countParses(UNNAMED_CONTENT)).toBe(1);
		expect(countParses(DIRECT_CONTENT)).toBe(1);
		expect(countParses(NOTES_CONTENT)).toBe(1);
		expect(countParses(BROKEN_CONTENT)).toBe(1);
	});

	it("discoverableSkillPaths matches cold output and skips parsing memoized files", () => {
		const memo: FrontmatterMemo = new Map();
		collectLocalSkillEntries([skillsRoot], memo);
		expect(memo.has(join(skillsRoot, "named-dir", "SKILL.md"))).toBe(true);
		expect(memo.has(join(skillsRoot, "unnamed-dir", "SKILL.md"))).toBe(true);
		expect(memo.has(join(skillsRoot, "direct-skill.md"))).toBe(true);
		expect(memo.has(join(skillsRoot, "notes.md"))).toBe(true);
		expect(memo.has(join(skillsRoot, "broken-dir", "SKILL.md"))).toBe(false);

		parseSpy.mockClear();
		const withMemo = discoverableSkillPaths([skillsRoot], [], memo);
		expect(countParses(NAMED_CONTENT)).toBe(0);
		expect(countParses(UNNAMED_CONTENT)).toBe(0);
		expect(countParses(DIRECT_CONTENT)).toBe(0);
		expect(countParses(NOTES_CONTENT)).toBe(0);

		const withoutMemo = discoverableSkillPaths([skillsRoot]);
		expect(withMemo).toEqual(withoutMemo);
		expect(withMemo).toContain(join(skillsRoot, "named-dir"));
		expect(withMemo).toContain(join(skillsRoot, "unnamed-dir"));
		expect(withMemo).toContain(join(skillsRoot, "direct-skill.md"));
		expect(withMemo).toContain(join(skillsRoot, "broken-dir"));
		expect(withMemo).not.toContain(join(skillsRoot, "notes.md"));
	});

	it("invalidates a memoized entry when the file changes on disk", () => {
		const staleCase = join(tmp, "stale-case");
		const shadowRoot = join(staleCase, "shadow");
		const skillRoot = join(staleCase, "skills");
		const shadowContent = "---\nname: taken-name\ndescription: Shadowing skill\n---\nShadow body.\n";
		const initialContent = "---\nname: original\ndescription: Original skill\n---\nBody.\n";
		const updatedContent =
			"---\nname: taken-name\ndescription: Rewritten skill that now collides with shadow\n---\nUpdated body.\n";

		mkdirSync(join(shadowRoot, "taken-name"), { recursive: true });
		writeFileSync(join(shadowRoot, "taken-name", "SKILL.md"), shadowContent);
		mkdirSync(join(skillRoot, "changing"), { recursive: true });
		const changingFile = join(skillRoot, "changing", "SKILL.md");
		writeFileSync(changingFile, initialContent);

		const memo: FrontmatterMemo = new Map();
		collectLocalSkillEntries([shadowRoot, skillRoot], memo);
		expect(discoverableSkillPaths([skillRoot], [shadowRoot], memo)).toEqual([join(skillRoot, "changing")]);

		writeFileSync(changingFile, updatedContent);
		parseSpy.mockClear();

		const withMemo = discoverableSkillPaths([skillRoot], [shadowRoot], memo);
		expect(withMemo).toEqual([]);
		expect(countParses(updatedContent)).toBe(1);
		expect(countParses(shadowContent)).toBe(0);
		expect(withMemo).toEqual(discoverableSkillPaths([skillRoot], [shadowRoot]));
	});

	it("shares the per-pass memo from session_start to resources_discover and drains it afterwards", () => {
		const warm = setupExtension(tmp);
		warm.emit("session_start", {});

		parseSpy.mockClear();
		const warmResult = warm.emit("resources_discover", {});
		expect(countParses(NAMED_CONTENT)).toBe(0);
		expect(countParses(UNNAMED_CONTENT)).toBe(0);
		expect(countParses(DIRECT_CONTENT)).toBe(0);
		expect(countParses(NOTES_CONTENT)).toBe(0);

		parseSpy.mockClear();
		const cold = setupExtension(tmp);
		const coldResult = cold.emit("resources_discover", {});
		expect(warmResult).toEqual(coldResult);
		expect(parseSpy.mock.calls.length).toBeGreaterThan(0);

		parseSpy.mockClear();
		const secondResult = warm.emit("resources_discover", {});
		expect(secondResult).toEqual(coldResult);
		expect(parseSpy.mock.calls.length).toBeGreaterThan(0);
	});
});
