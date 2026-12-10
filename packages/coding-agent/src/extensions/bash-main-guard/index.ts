/**
 * The main interactive session never blocks: the turn must not stay stuck while the user waits. Only there
 * (`ctx.hasUI`, not a subagent) the `bash` default timeout drops to `bash.mainGuard.timeoutSec` (120 s) and the cap to
 * `capSec` (600 s), the numbers of Claude Code's Bash, and `run wait` is shortened to 30 s (Codex hands control back
 * within 30 s). A call that would hold the turn (a `sleep` of 30 s or more, a polling loop, a timeout above the cap)
 * runs in the background instead (`run_in_background: true`, notified on finish); where it may not
 * (`canRunInBackground`: no background run can start, a sandbox is on, an extension replaced the tool, a script made
 * the call), it is refused with the way out that exists there (`run start` with `await: true` while the run extension
 * is loaded, `nohup <cmd> > log 2>&1 &` without it).
 * `bash.mainGuard.enabled: false` turns all of it off. Subagents and `-p` have nobody waiting: they keep the core
 * policy (600 s / 1800 s, seam K8).
 */

import type { ExtensionAPI } from "../../core/extensions/types.ts";
import { resolveNycodeSettings } from "../../core/settings/settings-nycode.ts";
import { backgroundShell, canRunInBackground } from "../_shared/seams/background-shell.ts";
import { isMainInteractive } from "../_shared/ui/main-session.ts";
import { SLEEP_LIMIT_S, waitsInForeground } from "./foreground-wait.ts";

/** `run wait` limit of the main interactive session, in seconds. */
export const MAIN_WAIT_S = 30;
/** Way out a refusal names: `run start` while the run extension is loaded; without it, a background list (`cmd &`),
 * which the guard lets through. */
const BACKGROUND =
	"Rode em segundo plano: run start {command, await: true} avisa quando terminar (não faça polling nem sleep); run tail mostra o log.";
const BACKGROUND_NOHUP =
	"Rode em segundo plano: nohup <cmd> > log 2>&1 & devolve o controle na hora; leia o log depois, sem laço de espera.";

/** Timeout to apply, or the request when it is above the cap. */
export function decide(
	timeout: unknown,
	lim: { def: number; max: number },
): { kind: "timeout"; timeout: number } | { kind: "over"; requested: number } {
	if (typeof timeout !== "number" || !Number.isFinite(timeout) || timeout <= 0)
		return { kind: "timeout", timeout: lim.def };
	if (timeout > lim.max) return { kind: "over", requested: timeout };
	return { kind: "timeout", timeout };
}

export default function bashMainGuardExtension(
	nycode: ExtensionAPI,
	env: Record<string, string | undefined> = process.env,
): void {
	nycode.on("tool_call", (event, ctx) => {
		if (!isMainInteractive(ctx?.hasUI, env)) return undefined;
		const settings = resolveNycodeSettings(nycode.getSettings(), env);
		const guard = settings.bash.mainGuard;
		if (!guard.enabled) return undefined;
		if (event.toolName === "run") {
			const input = event.input as { action?: string; timeout_s?: number };
			if (input.action === "wait")
				input.timeout_s = Math.min(
					typeof input.timeout_s === "number" && input.timeout_s > 0 ? input.timeout_s : MAIN_WAIT_S,
					MAIN_WAIT_S,
				);
			return undefined;
		}
		if (event.toolName !== "bash" && event.toolName !== "powershell") return undefined;
		const input = event.input as { command?: string; timeout?: number; run_in_background?: boolean };
		// A default above the cap would be refused by its own rule: the cap wins.
		const d = decide(input.timeout, { def: Math.min(guard.timeoutSec, guard.capSec), max: guard.capSec });
		const waits = waitsInForeground(String(input.command ?? ""));
		const explicit = input.run_in_background === true;
		// Only a call that asks for the background or would hold the turn needs the answer: plain calls skip the tool list.
		const background =
			(explicit || waits || d.kind === "over") &&
			canRunInBackground(
				{
					hasUI: ctx.hasUI,
					sandboxMode: settings.sandbox.mode,
					builtinTool: nycode
						.getAllTools()
						.some((tool) => tool.name === event.toolName && tool.sourceInfo.source === "builtin"),
					nested: event.parentToolCallId !== undefined,
				},
				env,
			);
		// Already in the background: nothing waits in the foreground. Where the guard may not send it there, the request
		// follows the foreground rules below, as before: a wait or a timeout above the cap is refused once, with the way out
		// (the bash tool would throw, or a script would read a start as a result); anything else keeps its flag.
		if (explicit && background) return undefined;
		if (!waits && d.kind === "timeout") {
			input.timeout = d.timeout;
			return undefined;
		}
		// The rewritten input goes through the schema and the permission gate again (tool-call-hooks.ts).
		if (background) {
			input.run_in_background = true;
			return undefined;
		}
		const why =
			d.kind === "over" && !waits
				? `timeout de ${Math.round(d.requested)}s acima do teto de ${guard.capSec}s`
				: `este comando espera em primeiro plano (sleep de ${SLEEP_LIMIT_S}s ou mais, ou laço de consulta) e prende o turno`;
		return { block: true, reason: `bash: ${why}. ${backgroundShell.get() ? BACKGROUND : BACKGROUND_NOHUP}` };
	});
}
