/**
 * Kill a detached child and everything it spawned. `sh -c 'a; b'` forks, and so does
 * a child Nycode running a build, so signalling the direct child alone leaves a grandchild
 * alive holding stdout/stderr. One copy for hooks and both subagent runners: the three
 * private copies had drifted, and only the hooks one handled Windows, so a subagent
 * cancel there killed the direct child only.
 */

import { type ChildProcess, spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import * as path from "node:path";

/**
 * Read a process's monotonic start-time token (`starttime`, field 22 of `/proc/<pid>/stat` on Linux)
 * so delayed `SIGKILL` escalation can verify the PID was not recycled by the OS after exit.
 */
export function readProcessStartTime(pid: number | undefined, procRoot = "/proc"): string | undefined {
	if (!pid || pid <= 0) return undefined;
	try {
		const stat = readFileSync(path.join(procRoot, String(pid), "stat"), "utf-8");
		const commEnd = stat.lastIndexOf(")");
		if (commEnd === -1) return undefined;
		// Fields after `(comm)` start at field 3 (`state`); `starttime` is field 22 -> index 19 (0-based).
		const fields = stat
			.slice(commEnd + 1)
			.trim()
			.split(/\s+/);
		return fields[19] || undefined;
	} catch {
		return undefined;
	}
}

export function killProcessTree(
	child: ChildProcess,
	signal: NodeJS.Signals,
	platform: NodeJS.Platform = process.platform,
	expectedStartTime?: string,
): void {
	if (expectedStartTime !== undefined && child.pid) {
		const currentStartTime = readProcessStartTime(child.pid);
		if (currentStartTime !== undefined && currentStartTime !== expectedStartTime) {
			return;
		}
	}
	if (platform === "win32") {
		// Windows has no process groups: taskkill /T ends the whole tree, and it has no
		// graceful signal, so SIGTERM and SIGKILL both force. By absolute path, so a
		// writable PATH entry cannot stand in for it. If taskkill itself cannot start, or
		// there is no pid to hand it, the direct kill with the requested signal is all
		// that is left (Node maps either signal to TerminateProcess there).
		const taskkill = path.join(process.env.SystemRoot ?? String.raw`C:\Windows`, "System32", "taskkill.exe");
		if (child.pid)
			spawn(taskkill, ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore", windowsHide: true }).on(
				"error",
				() => child.kill(signal),
			);
		else child.kill(signal);
		return;
	}
	try {
		// Negative pid targets the whole process group, which `detached` gave the child.
		// A child that never spawned has no pid and no group; the direct kill is all there is.
		if (child.pid) {
			process.kill(-child.pid, signal);
			return;
		}
	} catch {
		// Group already reaped, or the platform refused it; fall through to the direct kill.
	}
	try {
		child.kill(signal);
	} catch {
		// already gone
	}
}
