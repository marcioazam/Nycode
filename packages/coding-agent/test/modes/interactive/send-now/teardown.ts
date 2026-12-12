import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Pids of the processes whose command line contains `marker`; pgrep never reports itself. */
function pidsWith(marker: string): number[] {
	const r = spawnSync("pgrep", ["-f", "--", marker], { encoding: "utf8" });
	// pgrep exits 1 when nothing matches; a missing binary or a bad pattern must not read as "nothing is running"
	if (r.error || (r.status !== 0 && r.status !== 1)) {
		throw new Error(`pgrep failed for ${marker}: ${r.error?.message ?? `exit ${r.status} ${r.stderr.trim()}`}`);
	}
	return r.stdout
		.split("\n")
		.map(Number)
		.filter((pid) => pid > 0 && pid !== process.pid);
}

async function exitedBy(marker: string, deadline: number): Promise<boolean> {
	for (;;) {
		if (pidsWith(marker).length === 0) return true;
		if (Date.now() >= deadline) return false;
		await sleep(100);
	}
}

/**
 * Removes an e2e's private directory once no process that names it on its command line still runs. tmux kill-server
 * returns before the CLIs it hangs up finish their shutdown, and a CLI still writing its agent dir made the teardown's
 * rmSync fail with ENOTEMPTY (CI of #595, 2026-12-12). After `graceMs` the processes left are this run's own (the path
 * comes from mkdtemp and only its CLIs name it): they get SIGKILL. `pgrep -f` takes the root as a regex: a mkdtemp
 * suffix is [A-Za-z0-9], so the e2e's root matches literally; a root with regex syntax that pgrep rejects throws.
 */
export async function removeAfterExit(root: string, graceMs = 20_000): Promise<void> {
	if (!(await exitedBy(root, Date.now() + graceMs))) {
		for (const pid of pidsWith(root)) {
			try {
				process.kill(pid, "SIGKILL");
			} catch (error) {
				if ((error as NodeJS.ErrnoException).code !== "ESRCH") throw error;
			}
		}
		await exitedBy(root, Date.now() + 5_000);
	}
	rmSync(root, { recursive: true, maxRetries: 10, retryDelay: 100 });
}
