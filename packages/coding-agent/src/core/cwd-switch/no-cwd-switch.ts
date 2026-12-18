// The /cd cwd transition is wired only in interactive mode (session-selectors.ts). Where it is not (headless modes, ACP,
// SDK), switchSession would reopen the session in the old cwd and report success, so refuse it with the directory
// extension's own wording.
import { type CwdSwitchResult, hasSessionCwd } from "./transition.ts";

export const NO_CWD_SWITCH: CwdSwitchResult = {
	cancelled: true,
	piSessionCwd: { ok: false, reason: "a transição de cwd do core não está disponível neste modo; nada foi alterado" },
};

/** switchSession handler of a runner with no command-context actions bound: refuses a cwd switch, else a no-op. */
export const switchSessionWithoutActions = async (_sessionPath: string, options?: unknown): Promise<CwdSwitchResult> =>
	hasSessionCwd(options) ? NO_CWD_SWITCH : { cancelled: false };
