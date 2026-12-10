import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parseArgs } from "../../src/cli/args/args.ts";
import { enterWorktreeOrStartBackground } from "../../src/cli/startup/launch.ts";
import { ProjectTrustStore } from "../../src/core/trust/trust-manager.ts";

const startCwd = process.cwd();
let root: string;
let repoDir: string;
let agentDir: string;

function git(cwd: string, ...args: string[]): void {
	execFileSync("git", args, {
		cwd,
		env: {
			...process.env,
			GIT_AUTHOR_NAME: "Test",
			GIT_AUTHOR_EMAIL: "test@example.com",
			GIT_COMMITTER_NAME: "Test",
			GIT_COMMITTER_EMAIL: "test@example.com",
		},
		stdio: "ignore",
	});
}

beforeEach(() => {
	root = mkdtempSync(join(tmpdir(), "nycode-launch-"));
	repoDir = join(root, "repo");
	agentDir = join(root, "agent");
	mkdirSync(repoDir);
	mkdirSync(agentDir);
	git(repoDir, "init", "-b", "main");
	writeFileSync(join(repoDir, ".gitignore"), ".env.local\n.nycode/\n");
	writeFileSync(join(repoDir, ".worktreeinclude"), ".env.local\n");
	writeFileSync(join(repoDir, ".env.local"), "LOCAL_PORT=3000\n");
	git(repoDir, "add", ".");
	git(repoDir, "commit", "-m", "init");
	new ProjectTrustStore(agentDir).set(repoDir, true);
});

afterEach(() => {
	// The worktree path moves the process into the new worktree.
	process.chdir(startCwd);
	rmSync(root, { recursive: true, force: true });
});

function enterWorktree(...flags: string[]): Promise<string> {
	const args = ["--worktree", ...flags];
	return enterWorktreeOrStartBackground(parseArgs(args), args, repoDir, agentDir);
}

describe("enterWorktreeOrStartBackground", () => {
	it("copies the .worktreeinclude files of a trusted project into the new worktree", async () => {
		const dir = await enterWorktree();

		expect(dir).not.toBe(repoDir);
		expect(existsSync(join(dir, ".env.local"))).toBe(true);
	});

	// L10-03: these flags clear the trust only in applyStartupFlags, which runs after the worktree is prepared.
	it.each([
		"--no-approve",
		"--safe-mode",
		"--restricted",
	])("treats the project as untrusted under %s and copies nothing", async (flag) => {
		const dir = await enterWorktree(flag);

		expect(dir).not.toBe(repoDir);
		expect(existsSync(join(dir, ".env.local"))).toBe(false);
	});
});
