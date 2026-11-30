// K11: the permission gate in front of every tool call. The native engine (the TypeScript guard) decides here;
// `permissions.engine` only accepts "native". An engine that throws or a value other than "native" denies the call
// (C-F8-12).
import { join } from "node:path";
import { getAgentDir } from "../../config.ts";
import { checkoutRoot } from "../../extensions/_shared/project/project-root.ts";
import { consumeLastPermissionSteerNote } from "../../extensions/_shared/ui/permission-steer.ts";
import { claudePreCall } from "../../extensions/hooks/claude-tools.ts";
import type { ExtensionContext, ToolCallEventResult } from "../extensions/types.ts";
import { isBypassOn, permissionStateToken } from "./bypass-state.ts";
import { globalPermissionsEngine } from "./global-settings.ts";
import { appendGuardAudit } from "./guard/audit.ts";
import { decide, type GuardVerdict } from "./guard/decide.ts";

/** The tools the embedded guard judges: its hook matcher in settings-defaults.ts is `Bash|run|Edit|Write|Read|Grep`. */
const GUARDED_TOOLS = new Set(["Bash", "PowerShell", "run", "Edit", "Write", "Read", "Grep"]);

/** What the gate needs from the session: a way to reach the UI. The engine comes from the global settings.json only. */
export interface GateHost {
	runner: { createContext(): ExtensionContext };
}

type NativeOutcome = { kind: "pass" } | { kind: "ask"; reason: string } | { kind: "block"; reason: string };

/** Why no engine can decide, or undefined for "native". The removed "script" engine is refused by name: fail closed. */
function engineUnavailable(engine: string): string | undefined {
	if (engine === "native") return undefined;
	return engine === "script"
		? 'permissions.engine "script" was removed (the guard.py engine is gone); set "native" or delete the key; call denied'
		: `permissions.engine "${engine}" is not known (use "native"); call denied`;
}

/** The native engine's outcome for one call; throws when the engine does, and the caller denies the call. */
function nativeOutcome(toolName: string, input: unknown, cwd: string): NativeOutcome {
	const call = claudePreCall(toolName, input, cwd);
	const tool = toolName === "powershell" ? "PowerShell" : (call.name ?? (toolName === "run" ? "run" : undefined));
	if (tool === undefined || !GUARDED_TOOLS.has(tool)) return { kind: "pass" };
	const rawInput = input !== null && typeof input === "object" ? (input as Record<string, unknown>) : {};
	const guardInput = tool === "run" ? rawInput : (call.input ?? {});
	const verdict = decide({
		tool,
		// `run` is judged by its own action (a `start` with a command already came as Bash)
		input: guardInput,
		mode: process.env.NYCODE_PERMISSION_MODE,
		cwd,
		project: checkoutRoot(cwd),
		bypass: isBypassOn(),
		child: process.env.NYCODE_SUBAGENT === "1",
	});
	if (verdict.kind === "allow") return { kind: "pass" };
	auditVerdict(verdict, tool, guardInput, cwd);
	return { kind: verdict.kind === "ask" ? "ask" : "block", reason: verdict.reason };
}

/** The command or path a call acts on, for the audit trail. */
function auditSubject(input: Record<string, unknown>): string {
	for (const key of ["command", "file_path", "path"]) if (typeof input[key] === "string") return input[key];
	return "";
}

/** Records an ask or deny in `<agentDir>/audit/guard/`. Best effort: the trail is diagnostic, so a full disk or a
 * read-only agent dir must not turn every call into a denial. */
function auditVerdict(
	verdict: Exclude<GuardVerdict, { kind: "allow" }>,
	tool: string,
	input: Record<string, unknown>,
	cwd: string,
): void {
	try {
		appendGuardAudit(
			{
				ts: new Date().toISOString(),
				decision: verdict.kind,
				tool,
				ruleIds: verdict.ruleIds ?? [],
				reason: verdict.reason,
				cwd,
				subject: auditSubject(input),
			},
			join(getAgentDir(), "audit", "guard"),
		);
	} catch {
		// see the doc comment: the verdict stands without its audit line
	}
}

const STATE_CHANGED = "Permission mode changed during confirmation; retry under the current mode.";

/** NYCODE_GUARD_FAIL_OPEN=1, set by whoever launches nycode, lets calls through when the engine itself fails. */
const failOpen = (): boolean => process.env.NYCODE_GUARD_FAIL_OPEN === "1";

const failure = (error: unknown): string =>
	`The permission engine failed, call denied: ${error instanceof Error ? error.message : String(error)}`;

/**
 * Decides a `tool_call` before the extension handlers see it. Returns undefined to let the call continue, or the block.
 * `ask` confirms with the user as the `hooks` extension does for a guard verdict; without a UI the block stands.
 */
export async function gateToolCall(
	toolName: string,
	input: unknown,
	host: GateHost,
): Promise<ToolCallEventResult | undefined> {
	try {
		const engine = globalPermissionsEngine();
		const unavailable = engineUnavailable(engine);
		if (unavailable !== undefined) return { block: true, reason: unavailable };
		const ctx = host.runner.createContext();
		const outcome = nativeOutcome(toolName, input, ctx.cwd);
		if (outcome.kind === "pass") return undefined;
		if (outcome.kind === "block") return { block: true, reason: outcome.reason };
		// The answer holds only for the permission state it was asked under: a mode or bypass change while the prompt
		// was open (TOCTOU) blocks the call, and the model retries it under the current state.
		const asked = permissionStateToken();
		if (ctx.hasUI && (await ctx.ui.confirm(`Allow ${toolName}?`, outcome.reason))) {
			if (asked === permissionStateToken()) return undefined;
			return { block: true, reason: STATE_CHANGED };
		}
		const steerNote = ctx.hasUI ? consumeLastPermissionSteerNote() : undefined;
		if (steerNote) {
			return { block: true, reason: `${outcome.reason}\nUser feedback: ${steerNote}` };
		}
		// A declined prompt without inline steering ends the run, with the user there to say what next; without a UI the model sees the reason.
		return ctx.hasUI
			? { block: true, reason: outcome.reason, terminate: true }
			: { block: true, reason: outcome.reason };
	} catch (error) {
		if (failOpen()) return undefined;
		return { block: true, reason: failure(error) };
	}
}
