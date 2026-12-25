/**
 * Item 18 of the headless-lean extension (docs/specs/0002-headless-lean.md): the wait of a top-level `-p` run for a program
 * that may not end by itself. The model bounds it (`timeout 590 node vm.js`) and then waits in the foreground for the whole
 * bound. With a bound over 120 s the turn comes back after 120 s, with what the program has written, and the program goes on
 * in the background (`wrapForBackground`, core/tools/shell/bash-timeout.ts).
 */
import { BACKGROUND_MIN_TIMEOUT_S, keepsRunningOnTimeout } from "../../../core/tools/shell/bash-timeout.ts";
import type { Hold } from "../../_shared/seams/background-shell.ts";

/** `timeout 590 cmd`, `timeout -k 5 10m cmd`. */
const BOUND = /(?:^|[\s;&|(])timeout\s+(?:-\S+\s+(?:\d+\s+)?)*(\d+)([smh]?)\s/g;
const UNIT_S: Record<string, number> = { "": 1, s: 1, m: 60, h: 3600 };

/** The longest `timeout N` that the model wrote in front of a program of `command`, in seconds; 0 without one. */
export function boundSeconds(command: string): number {
	return Math.max(0, ...[...command.matchAll(BOUND)].map(([, n, unit]) => Number(n) * (UNIT_S[unit ?? ""] ?? 1)));
}

/** How `command` holds the turn of a run without a UI; undefined: until it ends or its own timeout stops it. */
export function longRunHold(command: string): Hold | undefined {
	return boundSeconds(command) > BACKGROUND_MIN_TIMEOUT_S && keepsRunningOnTimeout(command, BACKGROUND_MIN_TIMEOUT_S)
		? { seconds: BACKGROUND_MIN_TIMEOUT_S }
		: undefined;
}
