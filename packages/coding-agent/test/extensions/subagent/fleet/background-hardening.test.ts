import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { ExtensionAPI } from "../../../../src/core/extensions/types.ts";
import { setSubagentStartHookRunner } from "../../../../src/extensions/_shared/events/subagent-hooks.ts";
import { runBackgroundMode } from "../../../../src/extensions/subagent/core/modes.ts";
import type { SubagentDetails } from "../../../../src/extensions/subagent/core/types.ts";
import {
	activeBackgroundRuns,
	type BackgroundRun,
	backgroundRun,
	MAX_BACKGROUND_RUNS,
	resetBackgroundRuns,
	resumeBackgroundRun,
	startBackgroundRun,
} from "../../../../src/extensions/subagent/fleet/background.ts";
import { activeAutoBatchSlots, reserveAutoBatchSlot } from "../../../../src/extensions/subagent/fleet/detach.ts";
import { ensureFleetDir, readRecord, removeFleetDir } from "../../../../src/extensions/subagent/fleet/store.ts";
import type { AgentConfig } from "../../../../src/extensions/subagent/registry/agents.ts";
import { backgroundCompletionText } from "../../../../src/extensions/subagent/registry/registry-text.ts";
import { fleetTestEnv } from "../fleet-fixtures/fleet-env.ts";

const { tmp } = fleetTestEnv("bg-hardening-");

async function waitFor<T>(label: string, probe: () => T | undefined | false, timeoutMs = 5000): Promise<T> {
	const deadline = Date.now() + timeoutMs;
	for (;;) {
		const value = probe();
		if (value) return value;
		if (Date.now() > deadline) throw new Error(`timeout waiting for ${label}`);
		await new Promise((resolve) => setTimeout(resolve, 25));
	}
}

describe("fleet/background hardening (S02G3R3-002, S02G3R3-001, S02G3R3-003, S02G2R1-S1-F)", () => {
	const releases: Array<() => void> = [];
	const savedTmpDir = process.env.TMPDIR;

	afterEach(() => {
		process.env.TMPDIR = savedTmpDir;
		setSubagentStartHookRunner(undefined);
		for (const release of releases.splice(0)) release();
		resetBackgroundRuns();
		removeFleetDir();
		delete process.env.NYCODE_SUBAGENT_DEPTH;
		delete process.env.NYCODE_SUBAGENT;
	});

	// S02G3R3-002: a child killed by an external signal (SIGKILL / OOM) produces code=null on close.
	// It must NOT collapse to exitCode 0 and mark the persistent fleet record as "done".
	it("records an externally SIGKILLed background child as failed with non-zero exitCode in registry and fleet record (S02G3R3-002)", async () => {
		const fleetDir = ensureFleetDir();
		expect(fleetDir).toBeTruthy();

		let resolveDone!: (run: BackgroundRun) => void;
		const finished = new Promise<BackgroundRun>((resolve) => {
			resolveDone = resolve;
		});

		const id = startBackgroundRun(
			"worker",
			"long task",
			{
				command: process.execPath,
				args: ["-e", "setTimeout(() => {}, 30000)"],
				cwd: tmp,
			},
			(run) => resolveDone(run),
		);
		expect(id).toBeTruthy();

		const pid = await waitFor("child pid in fleet record", () => readRecord(fleetDir!, id!)?.pid);
		process.kill(pid, "SIGKILL");

		const run = await finished;
		expect(run.state).toBe("failed");
		expect(run.exitCode).not.toBe(0);
		expect(run.exitCode).toBe(1);

		const record = readRecord(fleetDir!, id!);
		expect(record).toBeDefined();
		expect(record!.state).toBe("failed");
		expect(record!.exitCode).not.toBe(0);
	});

	// S02G3R3-001: on async spawn failure (ENOENT), Node emits 'error' then 'close' with code -2.
	// The trailing 'close' handler must not overwrite exitCode to -2 or wipe run.stderr.
	it("preserves exitCode 1 and ENOENT stderr after the trailing close event fires (S02G3R3-001)", async () => {
		const fleetDir = ensureFleetDir();
		expect(fleetDir).toBeTruthy();

		let resolveDone!: (run: BackgroundRun) => void;
		const finished = new Promise<BackgroundRun>((resolve) => {
			resolveDone = resolve;
		});

		const id = startBackgroundRun(
			"worker",
			"missing binary",
			{
				command: join(tmp, "definitely-missing-binary"),
				args: [],
				cwd: tmp,
			},
			(run) => resolveDone(run),
		);
		expect(id).toBeTruthy();

		const run = await finished;
		// Allow the trailing 'close' event (code -2 on Node 24) to fire and settle.
		await new Promise((resolve) => setTimeout(resolve, 100));

		const stored = backgroundRun(id!);
		expect(stored).toBeDefined();
		expect(stored!.state).toBe("failed");
		expect(stored!.exitCode).toBe(1);
		expect(stored!.stderr).toMatch(/ENOENT/);
		expect(backgroundCompletionText(run)).toMatch(/ENOENT/);

		const record = readRecord(fleetDir!, id!);
		expect(record).toBeDefined();
		expect(record!.state).toBe("failed");
		expect(record!.exitCode).toBe(1);
		expect(record!.error).toMatch(/ENOENT/);
	});

	// S02G3R3-003: resumeBackgroundRun and startBackgroundRun must count activeAutoBatchSlots()
	// toward the shared MAX_BACKGROUND_RUNS concurrency cap.
	it("enforces shared auto-batch slots cap in resumeBackgroundRun and startBackgroundRun (S02G3R3-003)", async () => {
		let resolveFirst!: (run: BackgroundRun) => void;
		const firstDone = new Promise<BackgroundRun>((resolve) => {
			resolveFirst = resolve;
		});

		const id = startBackgroundRun(
			"worker",
			"initial task",
			{
				command: process.execPath,
				args: ["-e", "process.exit(0)", "initial task"],
				cwd: tmp,
			},
			(run) => resolveFirst(run),
		);
		expect(id).toBeTruthy();
		await firstDone;
		expect(activeBackgroundRuns()).toBe(0);

		for (let i = 0; i < MAX_BACKGROUND_RUNS; i++) {
			const release = reserveAutoBatchSlot(0);
			expect(release).toBeTypeOf("function");
			releases.push(release!);
		}
		expect(activeAutoBatchSlots()).toBe(MAX_BACKGROUND_RUNS);

		expect(resumeBackgroundRun(id!, "follow-up task", () => {})).toBe("at-capacity");
		expect(
			startBackgroundRun(
				"worker",
				"extra",
				{ command: process.execPath, args: ["-e", "process.exit(0)"], cwd: tmp },
				() => {},
			),
		).toBeNull();
	});

	// S02G2R1-S1-F: when mkdtempSync for nycode-bg-session- throws, startBackgroundRun must not throw
	// synchronously before registration and leak the prompt temp dir and git worktree/branch.
	it("cleans up prompt temp dir and git worktree when session temp-dir creation fails (S02G2R1-S1-F)", async () => {
		const repoDir = fs.mkdtempSync(join(tmp, "repo-"));
		execFileSync("git", ["init", "-q"], { cwd: repoDir });
		execFileSync("git", ["config", "user.email", "test@example.com"], { cwd: repoDir });
		execFileSync("git", ["config", "user.name", "Test User"], { cwd: repoDir });
		fs.writeFileSync(join(repoDir, "README.md"), "hello\n");
		execFileSync("git", ["add", "README.md"], { cwd: repoDir });
		execFileSync("git", ["commit", "-q", "-m", "init"], { cwd: repoDir });

		const osTmpDir = process.env.TMPDIR!;
		const promptDirsBefore = new Set(fs.readdirSync(osTmpDir).filter((n) => n.startsWith("nycode-subagent-")));

		// After prompt temp file and git worktree are created, point TMPDIR to a missing directory
		// so fs.mkdtempSync(path.join(os.tmpdir(), "nycode-bg-session-")) throws synchronously.
		setSubagentStartHookRunner(async () => {
			process.env.TMPDIR = join(tmp, "missing-bg-session-tmp");
			return [];
		});

		const deliveredMessages: string[] = [];
		const fakeNycode = {
			events: {
				emit: () => {},
			},
			sendMessage: (msg: { content: string }) => {
				deliveredMessages.push(msg.content);
			},
		} as unknown as ExtensionAPI;

		const agent: AgentConfig = {
			name: "wt-worker",
			description: "worktree worker",
			systemPrompt: "You are a worker agent.",
			source: "user",
			filePath: join(tmp, "wt-worker.md"),
			isolation: "worktree",
		};

		const result = await runBackgroundMode(
			{ agent: "wt-worker", task: "do work", background: true },
			{
				agents: [agent],
				defaultCwd: repoDir,
				nycode: fakeNycode,
				deliver: (fn) => fn(fakeNycode, false),
				makeDetails: () => () => ({}) as unknown as SubagentDetails,
				skillRoots: [],
				availableModels: [],
				projectApproved: true,
			},
		);

		expect(result.content.length).toBeGreaterThan(0);

		// Wait for deferred failure completion + async worktree cleanup to settle.
		await waitFor("failure completion notice", () => deliveredMessages.length > 0);

		expect(deliveredMessages[0]).toMatch(/ENOENT/);
		expect(activeBackgroundRuns()).toBe(0);

		// Prompt temp directory must have been removed.
		const promptDirsAfter = fs.readdirSync(osTmpDir).filter((n) => n.startsWith("nycode-subagent-"));
		expect(promptDirsAfter.filter((d) => !promptDirsBefore.has(d))).toEqual([]);

		// Temporary git worktree and agent/* branch must have been cleaned up.
		const worktreeList = execFileSync("git", ["worktree", "list", "--porcelain"], {
			cwd: repoDir,
			encoding: "utf8",
		});
		const worktreePaths = worktreeList
			.split("\n")
			.filter((line) => line.startsWith("worktree "))
			.map((line) => line.slice("worktree ".length));
		expect(worktreePaths).toHaveLength(1);

		const agentBranches = execFileSync("git", ["branch", "--list", "agent/*"], {
			cwd: repoDir,
			encoding: "utf8",
		}).trim();
		expect(agentBranches).toBe("");
	});

	it("updates --model, clears stale routing env, and records new runtime on direct resumeBackgroundRun (H-044)", async () => {
		const fleetDir = ensureFleetDir();
		if (!fleetDir) throw new Error("expected fleetDir");
		const echoChild = join(tmp, "echo-resume-child.mjs");
		fs.writeFileSync(
			echoChild,
			`const payload = { args: process.argv.slice(2), parentModel: process.env.NYCODE_SUBAGENT_PARENT_MODEL ?? null, keepHook: process.env.KEEP_HOOK ?? null };
process.stdout.write(JSON.stringify({ type: "message_end", message: { role: "assistant", content: [{ type: "text", text: JSON.stringify(payload) }], stopReason: "stop" } }) + "\\n");
`,
		);

		let done1: (run: BackgroundRun) => void = () => {};
		const firstPromise = new Promise<BackgroundRun>((resolve) => {
			done1 = resolve;
		});
		const id = startBackgroundRun(
			"worker",
			"first brief",
			{
				command: process.execPath,
				args: [echoChild, "--mode", "json", "-p", "--no-session", "--model", "anthropic3/old:low", "first brief"],
				cwd: tmp,
				env: { NYCODE_SUBAGENT_PARENT_MODEL: "anthropic3/old", KEEP_HOOK: "1" },
			},
			(run) => done1(run),
		);
		if (!id) throw new Error("expected run id");
		const firstRun = await firstPromise;
		expect(firstRun.state).toBe("done");

		let done2: (run: BackgroundRun) => void = () => {};
		const secondPromise = new Promise<BackgroundRun>((resolve) => {
			done2 = resolve;
		});
		const outcome = resumeBackgroundRun(id, "second brief", (run) => done2(run), {
			request: { model: "anthropic/claude-opus-5-5", effort: "high" },
		});
		expect(outcome).toBe("resumed");
		const secondRun = await secondPromise;
		expect(secondRun.state).toBe("done");
		const parsed: {
			args: string[];
			parentModel: string | null;
			keepHook: string | null;
		} = JSON.parse(secondRun.output ?? "{}");
		expect(parsed.args.filter((a) => a === "--model")).toEqual(["--model"]);
		expect(parsed.args[parsed.args.indexOf("--model") + 1]).toBe("anthropic/claude-opus-5-5:high");
		expect(parsed.args.at(-1)).toBe("Task: second brief");
		expect(parsed.parentModel).toBeNull();
		expect(parsed.keepHook).toBe("1");

		const record = readRecord(fleetDir, id);
		expect(record?.model).toBe("anthropic/claude-opus-5-5");
		expect(record?.effort).toBe("high");
	});
});
