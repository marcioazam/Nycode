// K03: the trust prompt lists what trusting the folder would activate (MCP servers, hooks, skills, context files).
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { ProjectTrustContext } from "../src/core/extensions/types.ts";
import { resolveProjectTrusted } from "../src/core/project-trust.ts";
import { describeTrustActivation, ProjectTrustStore } from "../src/core/trust-manager.ts";

const tempDirs: string[] = [];
let savedHome: string | undefined;

function makeProject(): { agentDir: string; project: string } {
	const root = realpathSync(mkdtempSync(join(tmpdir(), "nycode-trust-disclosure-")));
	tempDirs.push(root);
	savedHome = process.env.HOME;
	process.env.HOME = join(root, "home");
	const agentDir = join(root, "agent");
	const project = join(root, "project");
	mkdirSync(agentDir, { recursive: true });
	mkdirSync(join(project, ".nycode", "skills", "deploy-helper"), { recursive: true });
	writeFileSync(join(project, ".nycode", "skills", "deploy-helper", "SKILL.md"), "---\nname: deploy-helper\n---\n");
	return { agentDir, project };
}

afterEach(() => {
	if (savedHome === undefined) delete process.env.HOME;
	else process.env.HOME = savedHome;
	savedHome = undefined;
	for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** The text of the trust prompt `resolveProjectTrusted` shows for `project`. */
async function promptText(agentDir: string, project: string): Promise<string> {
	let title = "";
	const ctx = {
		cwd: project,
		mode: "interactive",
		hasUI: true,
		ui: {
			select: async (prompt: string) => {
				title = prompt;
				return undefined;
			},
		},
	} as unknown as ProjectTrustContext;
	await resolveProjectTrusted({ cwd: project, trustStore: new ProjectTrustStore(agentDir), projectTrustContext: ctx });
	return title;
}

describe("trust disclosure", () => {
	it("lists the MCP server command, the hook, the skill and the context files in the prompt", async () => {
		const { agentDir, project } = makeProject();
		writeFileSync(
			join(project, ".mcp.json"),
			JSON.stringify({ mcpServers: { files: { command: "npx", args: ["some-pkg", "--root", "."] } } }),
		);
		writeFileSync(
			join(project, ".nycode", "mcp.json"),
			JSON.stringify({ mcpServers: { docs: { url: "https://example.com/mcp" } } }),
		);
		mkdirSync(join(project, ".claude"), { recursive: true });
		writeFileSync(
			join(project, ".claude", "settings.json"),
			JSON.stringify({
				hooks: { PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "./scripts/check.sh" }] }] },
			}),
		);
		writeFileSync(join(project, "AGENTS.md"), "# rules\n");
		writeFileSync(join(project, "CLAUDE.md"), "# rules\n");

		const text = await promptText(agentDir, project);
		expect(text).toContain("Trust project folder?");
		expect(text).toContain("files: npx some-pkg --root .");
		expect(text).toContain("docs: https://example.com/mcp");
		expect(text).toContain("PreToolUse: ./scripts/check.sh");
		expect(text).toContain("deploy-helper");
		expect(text).toContain("AGENTS.md");
		expect(text).toContain("CLAUDE.md");
	});

	it("does not throw on a malformed mcp.json and names the file as unreadable", async () => {
		const { agentDir, project } = makeProject();
		writeFileSync(join(project, ".mcp.json"), "{ not json");
		expect(() => describeTrustActivation(project)).not.toThrow();
		const text = await promptText(agentDir, project);
		expect(text).toContain(`${join(project, ".mcp.json")} (unreadable)`);
	});

	it("caps a section at 20 entries and truncates long command lines at 200 characters", () => {
		const { project } = makeProject();
		const servers: Record<string, unknown> = {};
		for (let i = 0; i < 25; i++) servers[`s${i}`] = { command: "x".repeat(300) };
		writeFileSync(join(project, ".mcp.json"), JSON.stringify({ mcpServers: servers }));
		const mcp = describeTrustActivation(project).filter((entry) => entry.kind === "mcp");
		expect(mcp).toHaveLength(25);
		for (const entry of mcp) expect(entry.text.length).toBeLessThanOrEqual(210);
	});

	it("says '... and N more' after 20 entries in the prompt", async () => {
		const { agentDir, project } = makeProject();
		const servers: Record<string, unknown> = {};
		for (let i = 0; i < 25; i++) servers[`s${i}`] = { command: "node" };
		writeFileSync(join(project, ".mcp.json"), JSON.stringify({ mcpServers: servers }));
		const text = await promptText(agentDir, project);
		expect(text).toContain("s19: node");
		expect(text).not.toContain("s20: node");
		expect(text).toContain("... and 5 more");
	});

	it("lists nothing for a folder without activating resources", () => {
		const root = realpathSync(mkdtempSync(join(tmpdir(), "nycode-trust-empty-")));
		tempDirs.push(root);
		expect(describeTrustActivation(root)).toEqual([]);
	});
});
