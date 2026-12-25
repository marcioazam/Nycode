/**
 * Seam for Claude Code's `run_in_background` on the bash/powershell tools: the run extension registers the starter
 * (its registry owns the process, the Run section and the finish notice), and the shell tool calls it at execute
 * time, after every permission check and hook has seen the real command.
 */
import type { ChildProcess } from "node:child_process";
import type { OsSandboxSettings } from "../../../core/permissions/os-sandbox.ts";
import { getActiveSandboxRuntime } from "../../../core/sandbox/runtime.ts";
import { sharedSlot } from "./shared-slot.ts";

interface StartBackgroundOptions {
	shell?: "bash" | "powershell";
	env?: NodeJS.ProcessEnv;
	/** The command as the caller asked for it, which names the run (the command that runs may carry a prefix). */
	label?: string;
}

interface AdoptBackgroundProcessInput {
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
	/** What the model reads about the process, instead of the text about the run registry. */
	notice?: string;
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

/** After `seconds` a foreground command gives the turn back and goes on by itself, with its output in a log. */
export interface Hold {
	seconds: number;
	/** Takes the process over then; without it the command runs from the start inside the script of `wrapForBackground`. */
	adopt?: AdoptBackgroundProcess;
}
/**
 * The hold of a foreground command of a session without a UI; undefined: the command stops at its own timeout. `timeout` is
 * the one that the call asked for, in seconds and under the cap. Set by headless-lean (items 18 and 20).
 */
export type HoldTurn = (command: string, hasUI: boolean, timeout: number | undefined) => Hold | undefined;
export const holdTurn = sharedSlot<HoldTurn>("hold-turn");
/** `holdTurn` for one call. A sandbox around the shell ends with it, and so does all that the shell started. */
export const heldTurn = (
	command: string,
	hasUI: boolean,
	sandbox: OsSandboxSettings | (() => OsSandboxSettings | undefined) | undefined,
	timeout: number | undefined,
) =>
	((typeof sandbox === "function" ? sandbox() : sandbox)?.mode ?? "off") === "off" &&
	getActiveSandboxRuntime()?.isEnabled() !== true
		? holdTurn.get()?.(command, hasUI, timeout)
		: undefined;

/** Claude Code: background tasks are off under CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1, and without a UI no later turn
 * could receive the finish notice. */
export const backgroundAllowed = (hasUI: boolean | undefined, env: NodeJS.ProcessEnv = process.env): boolean =>
	hasUI === true && env.CLAUDE_CODE_DISABLE_BACKGROUND_TASKS !== "1";

/**
 * A bash or powershell call may be sent to the background (`run_in_background`): it goes to the built-in tool (an
 * extension's replacement may not start a background run), the model made it (a script's nested call would read the
 * start as a finished command), the run extension registered its starter, background tasks are allowed (the bash
 * tool's own check), and no sandbox wraps the shell: `sandbox.mode` wraps only the foreground shell, and under
 * `sandbox.enabled` a background run loses the seccomp filter of the foreground one (run/shell.ts).
 */
export const canRunInBackground = (
	call: { hasUI: boolean | undefined; sandboxMode: OsSandboxSettings["mode"]; builtinTool: boolean; nested: boolean },
	env: NodeJS.ProcessEnv = process.env,
): boolean =>
	call.builtinTool &&
	!call.nested &&
	call.sandboxMode === "off" &&
	getActiveSandboxRuntime()?.isEnabled() !== true &&
	backgroundShell.get() !== undefined &&
	backgroundAllowed(call.hasUI, env);
