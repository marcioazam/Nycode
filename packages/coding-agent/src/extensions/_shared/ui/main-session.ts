/**
 * The main interactive session: someone is at the UI and this is not a subagent.
 * Shared by bash-main-guard and `run wait` (run/tool.ts).
 */
export function isMainInteractive(hasUI: boolean | undefined, env: Record<string, string | undefined>): boolean {
	return hasUI === true && env.NYCODE_SUBAGENT !== "1" && !(Number(env.NYCODE_SUBAGENT_DEPTH) > 0);
}
