/**
 * Item 20 of the headless-lean extension (docs/specs/0002-headless-lean.md): the clock of a long top-level `-p` run. The
 * model gives a check of its finished work up to 30 minutes (`timeout: 1800`) and waits for all of it, so the caller's time
 * limit ends the run without an answer. A call that asked for more than what is left until the 20th minute of the run, and
 * for more than 10 minutes, gives the turn back at the later of the two, and a reminder says how long the run has taken. The
 * program goes on in the background with its output in a log, until the timeout that the call asked for or the end of Nycode.
 */
import { appendFileSync, mkdtempSync } from "node:fs";
import { Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { keepsRunningOnTimeout } from "../../../core/tools/shell/bash-timeout.ts";
import { killProcessTree, killProcessTreeGraceful } from "../../../process/shell.ts";
import type { AdoptBackgroundProcess, Hold } from "../../_shared/seams/background-shell.ts";
import { wrapSystemReminder } from "../../_shared/util/system-reminder.ts";

const FIRST_S = 1200;
const STEP_S = 600;

/** Seconds that a call which asked for `timeout` seconds holds the turn when the run has taken `elapsed`; undefined: all it asked for. */
export function clockSeconds(command: string, timeout: number | undefined, elapsed: number): number | undefined {
	const hold = Math.max(STEP_S, Math.ceil(FIRST_S - elapsed));
	return timeout !== undefined && timeout > hold && keepsRunningOnTimeout(command, hold) ? hold : undefined;
}

/** The process groups that end with this process. */
const kept = new Set<number>();
const endKept = () => {
	for (const pid of kept) killProcessTree(pid);
};

/**
 * Keeps `child` running for `left` more seconds at most, and never past the end of this process, with its output in a private
 * log. As in a call that holds the turn, the command is over when its shell ends: what it left in the background stays.
 */
export function keepRunning(
	{ child, initialOutput = "" }: Parameters<AdoptBackgroundProcess>[0],
	seconds: number,
	left: number,
): ReturnType<AdoptBackgroundProcess> {
	const { pid } = child;
	if (pid === undefined) throw new Error("the command has no process id");
	let logPath = "";
	let problem = "";
	const save = (chunk: Buffer | string, path = logPath) => {
		try {
			if (path) appendFileSync(path, chunk);
		} catch (err) {
			problem ||= String(err); // a full disk loses output, not the command
		}
	};
	try {
		logPath = join(mkdtempSync(join(tmpdir(), "nycode-bg-")), "output.log"); // the directory is the user's alone (0700)
	} catch (err) {
		problem = String(err);
	}
	save(initialOutput);
	for (const stream of [child.stdout, child.stderr]) {
		stream?.on("data", (chunk: Buffer) => save(chunk));
		if (stream instanceof Socket) stream.unref(); // like the process and the timer: none of them holds the end of the run
	}
	child.unref();
	const deadline = setTimeout(() => void killProcessTreeGraceful(pid), left * 1000).unref();
	if (kept.size === 0) process.on("exit", endKept);
	kept.add(pid);
	child.once("close", (code, signal) => {
		clearTimeout(deadline);
		kept.delete(pid);
		if (kept.size === 0) process.off("exit", endKept);
		if (logPath) save(`${code ?? signal}\n`, `${logPath}.rc`);
	});
	const where = problem ? `its output is not saved: ${problem}` : `log ${logPath}`;
	const read = problem ? "" : ` Then read: tail -n 50 ${logPath}; its exit code is in ${logPath}.rc.`;
	const notice = `[bash-timeout] Still running after ${seconds} s: left running in the background (pid ${pid}, ${where}), for ${Math.ceil(left / 60)} more minutes at most and not past the end of this run. Do not start another copy. To wait for it, use: while kill -0 ${pid} 2>/dev/null; do sleep 2; done (returns as soon as it ends; prefer this to a fixed sleep).${read} To stop it: kill -- -${pid}`;
	return { id: String(pid), logPath, notice };
}

/** `clockSeconds` as the hold of a call; `onHeld` runs when the turn comes back. */
export function clockHold(
	command: string,
	timeout: number | undefined,
	elapsed: number,
	onHeld: () => void,
): Hold | undefined {
	const seconds = clockSeconds(command, timeout, elapsed);
	// Git Bash does not know the process ids that the notice gives
	if (timeout === undefined || seconds === undefined || process.platform === "win32") return undefined;
	return {
		seconds,
		adopt: (input) => {
			const adopted = keepRunning(input, seconds, timeout - seconds);
			onHeld();
			return adopted;
		},
	};
}

export function clockReminder(elapsed: number): string {
	return wrapSystemReminder(
		`This run has taken ${Math.floor(elapsed / 60)} minutes so far, and the command above is still running. If the work that was asked for is done and what still runs is only a further check of it, stop that command and give your final answer now: a caller that limits the time of a run gets no answer from one that ends too late. If the work needs its result, wait for it.`,
	);
}
