import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { removeAfterExit } from "./teardown.ts";

type Exit = { code: number | null; signal: NodeJS.Signals | null };

// Stands for a CLI still finishing its shutdown after tmux kill-server: it creates a file in the agent dir every 50 ms
// and exits 3 when the dir is gone under it. Its script names the private root, as the CLI names it in --session-dir.
// The test environment scrubs PATH, so the writer gets its own: without sleep it would spin instead of pacing.
async function startWriter(root: string, iterations: number): Promise<{ exited: Promise<Exit> }> {
	const agent = join(root, "dequeue", "agent");
	mkdirSync(agent, { recursive: true });
	const script = `i=0; while [ "$i" -lt ${iterations} ]; do : > "${agent}/f$i" || exit 3; i=$((i+1)); sleep 0.05 || exit 4; done`;
	const child = spawn("sh", ["-c", script], { stdio: "ignore", env: { PATH: "/usr/bin:/bin" } });
	const exited = new Promise<Exit>((resolve) => child.on("exit", (code, signal) => resolve({ code, signal })));
	// whatever the outcome, no writer and no directory outlive the test
	onTestFinished(() => {
		if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
		rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
	});
	const end = Date.now() + 5_000;
	while (!existsSync(join(agent, "f1"))) {
		if (Date.now() > end) throw new Error("the writer never started");
		await new Promise((r) => setTimeout(r, 20));
	}
	// wrapped: an async function returning a bare promise would wait for the writer to exit
	return { exited };
}

test("removes the e2e directory only after the processes still writing into it exit", async () => {
	const root = mkdtempSync(join("/tmp", "nye-td-"));
	const { exited } = await startWriter(root, 20);
	await removeAfterExit(root, 10_000);
	expect(await exited).toEqual({ code: 0, signal: null });
	expect(existsSync(root)).toBe(false);
});

test("kills a process that outlives the grace period, then removes the directory", async () => {
	const root = mkdtempSync(join("/tmp", "nye-td-"));
	const { exited } = await startWriter(root, 1_000_000);
	await removeAfterExit(root, 300);
	expect(await exited).toEqual({ code: null, signal: "SIGKILL" });
	expect(existsSync(root)).toBe(false);
});

test("refuses to remove the directory when pgrep cannot answer", async () => {
	// An unclosed bracket is an invalid pgrep pattern (exit 2): no answer must never read as "nothing is running".
	const root = mkdtempSync(join("/tmp", "nye-td-["));
	onTestFinished(() => rmSync(root, { recursive: true, force: true }));
	await expect(removeAfterExit(root, 300)).rejects.toThrow(/pgrep/);
	expect(existsSync(root)).toBe(true);
});
