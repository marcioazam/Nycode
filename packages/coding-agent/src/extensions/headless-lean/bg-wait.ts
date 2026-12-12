/**
 * H18 (experiment toggle NYCODE_HEADLESS_BG_WAIT=1): at the end of a top-level headless run, wait for a command that the
 * bash timeout fallback (`wrapForBackground`, bash-timeout.ts) left running in the background, then let the model see the
 * outcome. Mirrors Claude Code's `-p` behavior of waiting for background work (10 minutes from the move).
 */
import { closeSync, fstatSync, openSync, readSync } from "node:fs";

export interface BackgroundEntry {
	pid: number;
	log: string;
	/** `Date.now()` when the notice was seen. */
	movedAt: number;
	reported: boolean;
}

export interface BackgroundResult {
	pid: number;
	log: string;
	finished: boolean;
}

export interface WaitDeps {
	isAlive: (pid: number) => boolean;
	sleep: (ms: number) => Promise<void>;
	now: () => number;
	/** Longest wait since the move to the background; default 600 s. */
	capMs?: number;
	pollMs?: number;
}

export const BG_WAIT_CAP_MS = 600_000;
const TAIL_CHARS = 4_000;
// The wording printed by wrapForBackground; bg-wait.test.ts pins it. `[^\s)]+` stops the log path at the closing paren.
const NOTICE =
	/\[bash-timeout\] Still running after \d+ s: left running in the background \(pid (\d+), log ([^\s)]+)\)\./g;

/** The last background notice in a bash result text. */
export function parseBackgroundNotice(text: string): { pid: number; log: string } | undefined {
	const last = [...text.matchAll(NOTICE)].pop();
	return last?.[1] && last[2] ? { pid: Number(last[1]), log: last[2] } : undefined;
}

/** `kill(pid, 0)`: ESRCH means gone, EPERM means alive but not ours. */
export function isProcessAlive(pid: number): boolean {
	try {
		process.kill(pid, 0);
		return true;
	} catch (error) {
		return (error as NodeJS.ErrnoException).code === "EPERM";
	}
}

export const realWaitDeps: WaitDeps = {
	isAlive: isProcessAlive,
	sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
	now: Date.now,
};

/** Resolves once every entry has exited or is past `movedAt + capMs`. */
export async function waitForBackground(entries: BackgroundEntry[], deps: WaitDeps): Promise<BackgroundResult[]> {
	const cap = deps.capMs ?? BG_WAIT_CAP_MS;
	const poll = deps.pollMs ?? 1_000;
	for (;;) {
		const now = deps.now();
		const waiting = entries.filter((e) => now < e.movedAt + cap && deps.isAlive(e.pid));
		if (waiting.length === 0) break;
		const nearestDeadline = Math.min(...waiting.map((e) => e.movedAt + cap));
		await deps.sleep(Math.min(poll, nearestDeadline - now));
	}
	return entries.map((e) => ({ pid: e.pid, log: e.log, finished: !deps.isAlive(e.pid) }));
}

/** The last `TAIL_CHARS` characters of a log; reads only the file's end (a log can be huge). */
export function readLogTail(log: string): string {
	try {
		const fd = openSync(log, "r");
		try {
			const size = fstatSync(fd).size;
			const length = Math.min(size, TAIL_CHARS * 4);
			const buffer = Buffer.alloc(length);
			readSync(fd, buffer, 0, length, size - length);
			return buffer.toString("utf8").slice(-TAIL_CHARS);
		} finally {
			closeSync(fd);
		}
	} catch {
		return "(log not readable)";
	}
}

/** The text of the `bg-wait` message: one block per command, no instruction to the model. */
export function outcomeMessage(results: BackgroundResult[], readTail: (log: string) => string = readLogTail): string {
	return results
		.map(
			(r) =>
				`[bash-background] You ended your turn while a command you left running in the background was still running.\npid ${r.pid}, log ${r.log}: ${r.finished ? "finished" : "still running after waiting 600 s since it moved to the background"}\nLast output:\n${readTail(r.log)}`,
		)
		.join("\n\n");
}
