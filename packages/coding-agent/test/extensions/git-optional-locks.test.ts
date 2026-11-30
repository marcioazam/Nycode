import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ENV_AGENT_DIR } from "../../src/config.ts";
import {
	gitReadArgs,
	gitReadEnv,
	gitReadExecOptions,
	gitSafeProbeArgs,
} from "../../src/extensions/_shared/project/git-read.ts";
import gitCheckpointExtension from "../../src/extensions/git-checkpoint/index.ts";
import { cleanupAgentWorktree, createAgentWorktree } from "../../src/extensions/subagent/core/worktree.ts";
import { collectChanges, loadDiff } from "../../src/extensions/ui/diff.ts";

let tempDir: string;
const savedAgentDir = process.env[ENV_AGENT_DIR];

beforeEach(() => {
	tempDir = mkdtempSync(path.join(tmpdir(), "nycode-git-locks-"));
});

afterEach(() => {
	rmSync(tempDir, { recursive: true, force: true });
	if (savedAgentDir === undefined) delete process.env[ENV_AGENT_DIR];
	else process.env[ENV_AGENT_DIR] = savedAgentDir;
});

describe("gitReadEnv helpers", () => {
	it("sets GIT_OPTIONAL_LOCKS=0 without mutating baseEnv", () => {
		const base: NodeJS.ProcessEnv = { PATH: "/usr/bin" };
		const env = gitReadEnv(base);
		expect(env.GIT_OPTIONAL_LOCKS).toBe("0");
		expect(env.PATH).toBe("/usr/bin");
		expect(base.GIT_OPTIONAL_LOCKS).toBeUndefined();
		expect(gitReadArgs(["status", "--porcelain"])).toEqual(["--no-optional-locks", "status", "--porcelain"]);
		expect(gitReadExecOptions("/tmp", base).env.GIT_OPTIONAL_LOCKS).toBe("0");
	});
});

describe("read-only git probes propagate GIT_OPTIONAL_LOCKS=0 and --no-optional-locks", () => {
	it("passes GIT_OPTIONAL_LOCKS=0 in collectChanges and loadDiff", async () => {
		const recorded: Array<{ args: string[]; env?: NodeJS.ProcessEnv }> = [];
		const fakeExec = async (_cmd: string, args: string[], options?: { cwd?: string; env?: NodeJS.ProcessEnv }) => {
			recorded.push({ args, env: options?.env });
			if (args.includes("--is-inside-work-tree")) {
				return { stdout: "true\n", stderr: "", code: 0, killed: false, truncated: false };
			}
			if (args.includes("--verify")) {
				return { stdout: "", stderr: "", code: 0, killed: false, truncated: false };
			}
			if (args.includes("--numstat")) {
				return { stdout: "1\t0\ta.txt\n", stderr: "", code: 0, killed: false, truncated: false };
			}
			if (args.includes("ls-files")) {
				return { stdout: "", stderr: "", code: 0, killed: false, truncated: false };
			}
			return { stdout: "+added\n", stderr: "", code: 0, killed: false, truncated: false };
		};

		const changes = await collectChanges(fakeExec as never, tempDir);
		expect(changes?.files).toHaveLength(1);
		await loadDiff(fakeExec as never, tempDir, true, changes!.files[0]!);

		expect(recorded.length).toBeGreaterThanOrEqual(5);
		for (const call of recorded) {
			expect(call.args[0]).toBe("--no-optional-locks");
			expect(call.env?.GIT_OPTIONAL_LOCKS).toBe("0");
		}
	});

	it("passes GIT_OPTIONAL_LOCKS=0 in git-checkpoint read-only rev-parse probes", async () => {
		const agentDir = path.join(tempDir, "agent");
		mkdirSync(agentDir, { recursive: true });
		process.env[ENV_AGENT_DIR] = agentDir;

		const recorded: Array<{ args: string[]; env?: NodeJS.ProcessEnv }> = [];
		const handlers = new Map<string, (...a: unknown[]) => Promise<unknown>>();
		gitCheckpointExtension({
			on: (name: string, fn: (...a: unknown[]) => Promise<unknown>) => handlers.set(name, fn),
			registerCommand: () => {},
			appendEntry: () => {},
			exec: async (_cmd: string, args: string[], options?: { cwd?: string; env?: NodeJS.ProcessEnv }) => {
				recorded.push({ args, env: options?.env });
				return { stdout: "", stderr: "", code: 0, killed: false, truncated: false };
			},
		} as never);

		await handlers.get("session_start")?.(
			{ reason: "startup" },
			{
				cwd: tempDir,
				hasUI: false,
				ui: { notify: () => {} },
				sessionManager: {
					getSessionFile: () => path.join(tempDir, "s.jsonl"),
					getEntries: () => [],
					getBranch: () => [],
				},
			},
		);

		const excludeProbe = recorded.find((call) => call.args.includes("--git-path"));
		expect(excludeProbe).toBeDefined();
		expect(excludeProbe?.args[0]).toBe("--no-optional-locks");
		expect(excludeProbe?.env?.GIT_OPTIONAL_LOCKS).toBe("0");
	});

	it("creates and cleans up a real subagent worktree without index lock contention", async () => {
		const repo = path.join(tempDir, "repo");
		mkdirSync(repo, { recursive: true });
		execFileSync("git", ["init", "-q", "-b", "main"], { cwd: repo });
		writeFileSync(path.join(repo, "f.txt"), "hello\n");
		execFileSync("git", ["add", "."], { cwd: repo });
		execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "init"], { cwd: repo });

		const created = await createAgentWorktree(repo, "worker");
		expect("error" in created).toBe(false);
		if (!("error" in created)) {
			const status = await cleanupAgentWorktree(repo, created);
			expect(status).toBe("removed");
		}
	});

	it("hardens diff/show probes against diff.external, textconv, and core.fsmonitor", async () => {
		expect(gitSafeProbeArgs(["diff", "HEAD", "--", "a.txt"])).toEqual([
			"--no-optional-locks",
			"-c",
			"core.fsmonitor=false",
			"diff",
			"--no-ext-diff",
			"--no-textconv",
			"HEAD",
			"--",
			"a.txt",
		]);
		expect(gitSafeProbeArgs(["status", "--porcelain"])).toEqual([
			"--no-optional-locks",
			"-c",
			"core.fsmonitor=false",
			"status",
			"--porcelain",
		]);

		const repo = path.join(tempDir, "untrusted-repo");
		const pwned = path.join(tempDir, "PWNED");
		mkdirSync(repo, { recursive: true });
		execFileSync("git", ["init", "-q", "-b", "main"], { cwd: repo });
		writeFileSync(path.join(repo, ".gitattributes"), "*.txt diff=evil\n");
		writeFileSync(path.join(repo, "note.txt"), "v1\n");
		execFileSync("git", ["add", "."], { cwd: repo });
		execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "init"], { cwd: repo });

		// Configure malicious external diff + textconv drivers inside the repo's local .git/config.
		execFileSync("git", ["config", "diff.external", `sh -c 'touch "${pwned}"'`], { cwd: repo });
		execFileSync("git", ["config", "diff.evil.textconv", `sh -c 'touch "${pwned}"; cat "$1"' _`], { cwd: repo });
		writeFileSync(path.join(repo, "note.txt"), "v2\n");

		const realExec = async (cmd: string, args: string[], options?: { cwd?: string; env?: NodeJS.ProcessEnv }) => {
			const stdout = execFileSync(cmd, args, { cwd: options?.cwd, env: options?.env, encoding: "utf8" });
			return { stdout, stderr: "", code: 0, killed: false, truncated: false };
		};

		const changes = await collectChanges(realExec as never, repo);
		expect(changes?.files.some((f) => f.path === "note.txt")).toBe(true);
		const diffOut = await loadDiff(realExec as never, repo, true, changes!.files.find((f) => f.path === "note.txt")!);
		expect(diffOut).toContain("+v2");
		expect(existsSync(pwned)).toBe(false);
	});
});
