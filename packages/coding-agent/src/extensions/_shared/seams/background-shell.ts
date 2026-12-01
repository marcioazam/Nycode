/**
 * Seam for Claude Code's `run_in_background` on the bash/powershell tools: the run extension registers the starter
 * (its registry owns the process, the Run section and the finish notice), and the shell tool calls it at execute
 * time, after every permission check and hook has seen the real command.
 */
import type { ChildProcess } from "node:child_process";
import { sharedSlot } from "./shared-slot.ts";

export interface StartBackgroundOptions {
	shell?: "bash" | "powershell";
	env?: NodeJS.ProcessEnv;
}

export interface AdoptBackgroundProcessInput {
	child: ChildProcess;
	command: string;
	cwd: string;
	shell?: "bash" | "powershell";
	initialOutput?: string;
	logPath?: string;
}

export interface AdoptedBackgroundProcess {
	id: string;
	logPath: string;
	tail?: string;
}

export type AdoptBackgroundProcess = (input: AdoptBackgroundProcessInput) => AdoptedBackgroundProcess;

export type StartBackground = ((
	command: string,
	cwd: string,
	options?: StartBackgroundOptions,
) => { id: string; logPath: string }) & {
	adopt?: AdoptBackgroundProcess;
};

export const backgroundShell = sharedSlot<StartBackground>("background-shell");
export const backgroundShellAdopt = sharedSlot<AdoptBackgroundProcess>("background-shell-adopt");

/** Resolve the process adoption hook from either its dedicated slot or `backgroundShell.get()?.adopt`. */
export const getBackgroundShellAdopt = (): AdoptBackgroundProcess | undefined =>
	backgroundShellAdopt.get() ?? backgroundShell.get()?.adopt;

/** Optional seam for interactive `send-now` to move long-running foreground tools to background before aborting. */
export type DetachLongRunningWork = () => Promise<boolean | number> | boolean | number;
export const sendNowDetach = sharedSlot<DetachLongRunningWork>("send-now-detach");

/** Claude Code: background tasks are off under CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1, and without a UI no later turn
 * could receive the finish notice. */
export const backgroundAllowed = (hasUI: boolean | undefined, env: NodeJS.ProcessEnv = process.env): boolean =>
	hasUI === true && env.CLAUDE_CODE_DISABLE_BACKGROUND_TASKS !== "1";
