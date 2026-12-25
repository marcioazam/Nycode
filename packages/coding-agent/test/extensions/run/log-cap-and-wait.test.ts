import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { RunRegistry } from "../../../src/extensions/run/registry.ts";
import {
	adoptRunningProcess,
	maxRunLogBytes,
	readNew,
	startShell,
	stopRun,
} from "../../../src/extensions/run/shell.ts";

const tempDirs: string[] = [];
const prevMaxLog = process.env.NYCODE_RUN_MAX_LOG_BYTES;
const prevRunsDir = process.env.NYCODE_RUNS_DIR;

function makeTempDir(prefix: string): string {
	const dir = mkdtempSync(join(tmpdir(), prefix));
	tempDirs.push(dir);
	return dir;
}

afterEach(() => {
	if (prevMaxLog === undefined) delete process.env.NYCODE_RUN_MAX_LOG_BYTES;
	else process.env.NYCODE_RUN_MAX_LOG_BYTES = prevMaxLog;
	if (prevRunsDir === undefined) delete process.env.NYCODE_RUNS_DIR;
	else process.env.NYCODE_RUNS_DIR = prevRunsDir;
	while (tempDirs.length > 0) {
		try {
			const dir = tempDirs.pop();
			if (dir) rmSync(dir, { recursive: true, force: true });
		} catch {}
	}
});

describe("Finding 11: Run log cap, event-driven waitFor, and adoptRunningProcess", () => {
	it("resolves waitFor immediately on finish without 100ms polling delay", async () => {
		const reg = new RunRegistry();
		const rec = reg.add({ name: "fast", command: "true", cwd: process.cwd() });

		const start = Date.now();
		const waiter = reg.waitFor(rec.id, 5_000);
		setTimeout(() => reg.finish(rec, { exitCode: 0 }), 10);
		const done = await waiter;
		const elapsed = Date.now() - start;

		expect(done?.state).toBe("done");
		expect(done?.exitCode).toBe(0);
		expect(elapsed).toBeLessThan(80);
	});

	// BUG-AH: a run's process is detached and unref'd by design, so while the agent waits on it in -p nothing but the
	// wait holds Node's event loop. process.getActiveResourcesInfo() lists only what keeps the loop alive (an unref'd
	// timer is not in it); both counts are taken synchronously around the call, so no other timer can interleave.
	it("holds the event loop while a wait is pending and releases it when the wait settles", async () => {
		const reg = new RunRegistry();
		const rec = reg.add({ name: "slow", command: "sleep 9", cwd: process.cwd() });
		const holding = () => process.getActiveResourcesInfo().filter((kind) => kind === "Timeout").length;
		const before = holding();
		const waiter = reg.waitFor(rec.id, 60_000);
		expect(holding()).toBe(before + 1);
		reg.finish(rec, { exitCode: 0 });
		expect((await waiter)?.state).toBe("done");
		expect(holding()).toBe(before);
	});

	// The ref'd timer would hold -p for up to timeout_s (1800 s at most) if a settled wait left it behind, so the abort
	// path must clear it too. The abort listener runs synchronously inside abort(), before the await.
	it("releases the event loop when a pending wait is aborted", async () => {
		const reg = new RunRegistry();
		const rec = reg.add({ name: "slow", command: "sleep 9", cwd: process.cwd() });
		const holding = () => process.getActiveResourcesInfo().filter((kind) => kind === "Timeout").length;
		const before = holding();
		const controller = new AbortController();
		const waiter = reg.waitFor(rec.id, 60_000, controller.signal);
		expect(holding()).toBe(before + 1);
		controller.abort();
		expect((await waiter)?.state).toBe("running");
		expect(holding()).toBe(before);
	});

	it.skipIf(process.platform !== "linux")("a run is ended before the agent when memory runs out", async () => {
		process.env.NYCODE_RUNS_DIR = makeTempDir("run-oom-");
		const own = Number(readFileSync("/proc/self/oom_score_adj", "utf8"));
		const reg = new RunRegistry();
		const rec = startShell(reg, { command: "cat /proc/self/oom_score_adj", cwd: tmpdir() });
		await reg.waitFor(rec.id, 5_000);
		expect(readFileSync(rec.logPath as string, "utf8").trim()).toBe(String(Math.min(1000, own + 500)));
	});

	it("stops a running shell when its log exceeds NYCODE_RUN_MAX_LOG_BYTES", async () => {
		const dir = makeTempDir("nycode-run-cap-");
		process.env.NYCODE_RUNS_DIR = dir;
		process.env.NYCODE_RUN_MAX_LOG_BYTES = "4096";
		expect(maxRunLogBytes()).toBe(4096);

		const reg = new RunRegistry();
		const rec = startShell(reg, {
			command: "sleep 10",
			cwd: dir,
		});
		try {
			// Simulate log overflow past 4096 bytes.
			if (!rec.logPath) throw new Error("expected logPath");
			writeFileSync(rec.logPath, "x".repeat(5000));
			readNew(reg, rec);
			expect(rec.stopRequested).toBe(true);
			expect(rec.stopReason).toContain("NYCODE_RUN_MAX_LOG_BYTES");
			const finished = await reg.waitFor(rec.id, 5_000);
			expect(finished?.state).toBe("stopped");
		} finally {
			if (rec.state === "running") stopRun(reg, rec, { termMs: 100, killMs: 100 });
		}
	});

	it("adopts an already-running child process and captures its output to log + tail", async () => {
		const dir = makeTempDir("nycode-adopt-");
		process.env.NYCODE_RUNS_DIR = dir;
		const reg = new RunRegistry();
		const child = spawn(process.execPath, ["-e", "console.log('after-adopt');"], {
			cwd: dir,
			stdio: ["ignore", "pipe", "pipe"],
		});
		const rec = adoptRunningProcess(reg, child, {
			command: "node -e ...",
			cwd: dir,
			existingOutput: "before-adopt\n",
		});
		const finished = await reg.waitFor(rec.id, 5_000);
		expect(finished?.state).toBe("done");
		expect(finished?.exitCode).toBe(0);
		expect(finished?.tail).toContain("before-adopt");
		expect(finished?.tail).toContain("after-adopt");
		if (!rec.logPath) throw new Error("expected logPath");
		const persisted = readFileSync(rec.logPath, "utf8");
		expect(persisted).toContain("before-adopt");
		expect(persisted).toContain("after-adopt");
	});
});
