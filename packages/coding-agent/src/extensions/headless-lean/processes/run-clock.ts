/**
 * Item 20 of the headless-lean extension (docs/specs/0002-headless-lean.md): the clock of a long top-level `-p` run. The
 * model gives a check of its finished work up to 30 minutes (`timeout: 1800`) and waits for all of it, so the caller's time
 * limit ends the run without an answer. A call that asked for more than what is left until the 20th minute of the run gives
 * the turn back then (the program goes on in the background, `wrapForBackground`), and a reminder says how long the run has
 * taken. After that minute a call holds the turn for at most 10 minutes. The reminder goes in a user message, like item 17's.
 */
import { keepsRunningOnTimeout } from "../../../core/tools/shell/bash-timeout.ts";
import { wrapSystemReminder } from "../../_shared/util/system-reminder.ts";

const FIRST_S = 1200;
const STEP_S = 600;

/** Seconds that a call which asked for `timeout` seconds holds the turn when the run has taken `elapsed`; undefined: all it asked for. */
export function clockSeconds(command: string, timeout: number | undefined, elapsed: number): number | undefined {
	const hold = Math.max(STEP_S, Math.ceil(FIRST_S - elapsed));
	return timeout !== undefined && timeout > hold && keepsRunningOnTimeout(command, hold) ? hold : undefined;
}

/** The reminder after a `bash` result that `clockSeconds` cut short; undefined for any other result. */
export function clockReminder(output: string, elapsed: number): string | undefined {
	const held = Number(/\[bash-timeout\] Still running after (\d+) s:/.exec(output)?.[1] ?? 0);
	if (held < STEP_S || elapsed < FIRST_S) return undefined;
	return wrapSystemReminder(
		`This run has taken ${Math.floor(elapsed / 60)} minutes so far, and the command above is still running. If the work that was asked for is done and what still runs is only a further check of it, stop that command and give your final answer now: a caller that limits the time of a run gets no answer from one that ends too late. If the work needs its result, wait for it.`,
	);
}
