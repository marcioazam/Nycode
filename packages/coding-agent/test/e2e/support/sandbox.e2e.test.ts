// R3 (docs/specs/0013-suite-e2e.md): cleanup leaves nothing behind. A process still running with the sandbox's HOME
// (a TUI that records terminal_lost after its tmux server dies, a tool's child) is killed before the rm, so it cannot
// recreate the root afterwards.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { waitFor } from "./cli.ts";
import { createSandbox, SAFE_PATH, sweepStaleSandboxes } from "./sandbox.ts";
import { startTui } from "./tmux.ts";

/** Running and not a zombie: a zombie can no longer write. */
function running(pid: number): boolean {
	try {
		const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
		return stat[stat.lastIndexOf(")") + 2] !== "Z";
	} catch {
		return false;
	}
}

test("cleanup kills the processes still writing under the sandbox HOME, then removes the root", async () => {
	const box = createSandbox();
	const crashes = join(box.agentDir, "crashes.json");
	const writer = spawn(
		"sh",
		["-c", 'while :; do mkdir -p "$HOME/.nycode/agent" && : >"$HOME/.nycode/agent/crashes.json"; sleep 0.01; done'],
		{ env: box.env(), stdio: "ignore" },
	);
	const pid = writer.pid;
	if (pid === undefined) throw new Error("the writer did not start");
	await waitFor("the writer to write under HOME", () => existsSync(crashes));
	box.cleanup();
	expect(running(pid)).toBe(false);
	expect(existsSync(box.root)).toBe(false);
});

// A worker killed by SIGKILL (an interrupted run) runs no exit handler: its root and its tmux server outlived it.
test("the sweep removes a root whose owner process is gone, with its processes; live and ownerless roots stay", async () => {
	const root = (owner: number | undefined): string => {
		const dir = mkdtempSync(join("/tmp", "nye2e-"));
		mkdirSync(join(dir, "h"));
		if (owner !== undefined) writeFileSync(join(dir, "owner"), String(owner));
		return dir;
	};
	const deadOwner = spawnSync("true").pid;
	const stale = root(deadOwner);
	const live = root(process.pid);
	const ownerless = root(undefined);
	const sleeper = spawn("sleep", ["600"], { env: { HOME: join(stale, "h"), PATH: SAFE_PATH }, stdio: "ignore" });
	const pid = sleeper.pid;
	if (pid === undefined) throw new Error("the sleeper did not start");
	try {
		await waitFor("the sleeper to run", () => running(pid));
		sweepStaleSandboxes();
		expect(existsSync(stale)).toBe(false);
		expect(running(pid)).toBe(false);
		expect(existsSync(live)).toBe(true);
		expect(existsSync(ownerless)).toBe(true);
	} finally {
		sleeper.kill("SIGKILL");
		for (const dir of [stale, live, ownerless]) rmSync(dir, { recursive: true, force: true });
	}
});

test("a new root names its owner, the worker that created it", () => {
	const box = createSandbox();
	try {
		expect(readFileSync(join(box.root, "owner"), "utf8")).toBe(String(process.pid));
	} finally {
		box.cleanup();
	}
});

// A tmux server that is ending still answers on its socket, and a new session there fails ("server exited unexpectedly").
test("each TUI of a sandbox has a tmux server of its own", () => {
	const box = createSandbox();
	const first = startTui(box);
	try {
		const second = startTui(box);
		second.close();
		expect(second.socket).not.toBe(first.socket);
	} finally {
		first.close();
		box.cleanup();
	}
});
