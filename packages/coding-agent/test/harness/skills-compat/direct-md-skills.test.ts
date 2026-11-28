// Regression (S02G3R2-001): direct `.md` file skills are discovered and registered by
// skills-compat alongside directory skills, so `/skill:<name>` must dynamically expand
// both shapes (regular `.md` files, symlinks to `.md` files, and `<dir>/SKILL.md`).
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ExtensionAPI, InputEventResult } from "../../../src/core/extensions/types.ts";
import skillsExtension, { discoverableSkillPaths } from "../../../src/extensions/skills-compat/index.ts";

const tmp = mkdtempSync(join(tmpdir(), "direct-md-skills-"));
const savedAgentDir = process.env.NYCODE_CODING_AGENT_DIR;
const agentDir = join(tmp, "agent");
const skillsDir = join(agentDir, "skills");
const externalDir = join(tmp, "external");

beforeAll(() => {
	process.env.NYCODE_CODING_AGENT_DIR = agentDir;
	mkdirSync(skillsDir, { recursive: true });
	mkdirSync(externalDir, { recursive: true });
	writeFileSync(
		join(skillsDir, "review.md"),
		"---\nname: review\ndescription: direct file skill\n---\nargs=$ARGUMENTS\n",
	);
	writeFileSync(join(skillsDir, "plain.md"), "---\ndescription: filename fallback skill\n---\nplain=$ARGUMENTS\n");
	writeFileSync(
		join(externalDir, "target.md"),
		"---\nname: linked-review\ndescription: symlinked file skill\n---\nlinked=$ARGUMENTS\n",
	);
	symlinkSync(join(externalDir, "target.md"), join(skillsDir, "linked-review.md"));
	mkdirSync(join(skillsDir, "dir-review"), { recursive: true });
	writeFileSync(
		join(skillsDir, "dir-review", "SKILL.md"),
		"---\nname: dir-review\ndescription: directory skill\n---\nargs=$ARGUMENTS\n",
	);
});

afterAll(() => {
	if (savedAgentDir === undefined) delete process.env.NYCODE_CODING_AGENT_DIR;
	else process.env.NYCODE_CODING_AGENT_DIR = savedAgentDir;
	rmSync(tmp, { recursive: true, force: true });
});

function setup() {
	const handlers = new Map<string, (event: unknown, ctx: unknown) => unknown>();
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
		hasUI: false,
		isIdle: () => true,
		ui: { notify: () => {}, confirm: async () => true },
		sessionManager: { getEntries: () => [], getBranch: () => [] },
		isProjectTrusted: () => false,
	};
	return { handlers, ctx };
}

async function invoke(
	handlers: Map<string, (event: unknown, ctx: unknown) => unknown>,
	ctx: unknown,
	text: string,
): Promise<InputEventResult | undefined> {
	const handler = handlers.get("input");
	expect(handler).toBeDefined();
	return Promise.resolve(handler?.({ type: "input", text, source: "interactive" }, ctx)) as Promise<
		InputEventResult | undefined
	>;
}

describe("direct .md file skills", () => {
	it("expands direct .md file skills just like directory-shaped skills", async () => {
		const discovered = discoverableSkillPaths([skillsDir]);
		expect(discovered).toContain(join(skillsDir, "review.md"));
		expect(discovered).toContain(join(skillsDir, "dir-review"));

		const { handlers, ctx } = setup();
		await handlers.get("session_start")?.({}, ctx);

		const fileResult = await invoke(handlers, ctx, "/skill:review hello");
		expect(fileResult).toBeDefined();
		expect(fileResult?.action).toBe("transform");
		if (fileResult?.action === "transform") {
			expect(fileResult.text).toContain("args=hello");
			expect(fileResult.text).not.toContain("$ARGUMENTS");
			expect(fileResult.text).toContain(`location="${join(skillsDir, "review.md")}"`);
			expect(fileResult.text).toContain(`References are relative to ${skillsDir}.`);
		}

		const dirResult = await invoke(handlers, ctx, "/skill:dir-review hello");
		expect(dirResult?.action).toBe("transform");
		if (dirResult?.action === "transform") {
			expect(dirResult.text).toContain("args=hello");
			expect(dirResult.text).not.toContain("$ARGUMENTS");
		}
	});

	it("expands symlinked direct .md file skills and filename-fallback skills", async () => {
		const { handlers, ctx } = setup();
		await handlers.get("session_start")?.({}, ctx);

		const linkedResult = await invoke(handlers, ctx, "/skill:linked-review world");
		expect(linkedResult?.action).toBe("transform");
		if (linkedResult?.action === "transform") {
			expect(linkedResult.text).toContain("linked=world");
			expect(linkedResult.text).not.toContain("$ARGUMENTS");
		}

		const plainResult = await invoke(handlers, ctx, "/skill:plain foo");
		expect(plainResult?.action).toBe("transform");
		if (plainResult?.action === "transform") {
			expect(plainResult.text).toContain("plain=foo");
			expect(plainResult.text).not.toContain("$ARGUMENTS");
		}
	});
});
