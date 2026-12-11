// R3 (docs/specs/0013-suite-e2e.md): cleanup leaves nothing behind. A process still running with the sandbox's HOME
// (a TUI that records terminal_lost after its tmux server dies, a tool's child) is killed before the rm, so it cannot
// recreate the root afterwards.
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { waitFor } from "./cli.ts";
import { createSandbox } from "./sandbox.ts";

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
