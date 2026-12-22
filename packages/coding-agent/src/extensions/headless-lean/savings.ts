/**
 * Item 15 of the headless-lean extension (harness.headless.savings, docs/specs/0002-headless-lean.md): the transforms
 * that save turns and prompt tokens in a top-level headless Anthropic request. A line names the common programs that
 * are not on PATH at start (the model otherwise spends a turn to find out) and two `<rules>` lines leave the prompt.
 * Transforms only: ./index.ts decides when they run, and the cache refresh lives there too.
 */
import { accessSync, constants, statSync } from "node:fs";
import { delimiter, join, resolve } from "node:path";
import { getAgentDir } from "../../config.ts";
import type { ExtensionAPI, ExtensionContext } from "../../core/extensions/types.ts";
import { SettingsManager } from "../../core/settings/settings-manager.ts";
import { getShellEnv } from "../../process/shell.ts";
import { applySessionEnvDelta } from "../_shared/hooks/slots.ts";

type Block = { type?: string; text?: string; cache_control?: unknown };

const PROGRAMS = [
	"python3",
	"python",
	"pip",
	"git",
	"gcc",
	"make",
	"file",
	"xxd",
	"strings",
	"ps",
	"pgrep",
	"pkill",
	"bc",
	"sqlite3",
];
// A prefix that only exports variables (not PATH) cannot change which programs `bash` finds.
const EXPORTS_ONLY = /^(?:export(?: (?!PATH=)[A-Za-z_]\w*=[\w./:-]*)+)?$/;

// From bashToolSystemPromptContribution (core/tools/shell/bash.ts) and editToolSystemPromptContribution.guidelines[1]
// (core/tools/file-mutation/edit.ts, the tool description says the same); a test pins both to those guidelines.
export const SAVINGS_DROPPED_RULES = new Set([
	"- You can inspect NYCODE_* environment variables for current model and session details.",
	"- Each edits[].oldText must exactly and uniquely match the original file (or set replaceAll: true to replace every occurrence). Keep matches short and non-overlapping; merge nearby changes without including large unchanged regions.",
]);

function isProgram(file: string): boolean {
	try {
		accessSync(file, constants.X_OK);
		return statSync(file).isFile();
	} catch {
		return false;
	}
}

/** `Not on PATH at start: ...` for the programs found in no PATH entry; undefined without a PATH or when none is missing. */
export function missingProgramsLine(cwd: string, path: string | undefined): string | undefined {
	if (path === undefined) return undefined;
	// Bash expands a leading ~ when it searches PATH (outside POSIX mode) and this scan does not: stay silent
	const entries = path.split(delimiter);
	if (entries.some((dir) => dir.startsWith("~"))) return undefined;
	// an empty entry is the current directory, as in Bash; `findExecutableOnPath` skips those, and a false "missing" is worse than no line
	const dirs = entries.map((dir) => resolve(cwd, dir));
	const missing = PROGRAMS.filter((name) => !dirs.some((dir) => isProgram(join(dir, name))));
	return missing.length > 0 ? `Not on PATH at start: ${missing.join(", ")}` : undefined;
}

/** The line for this session, undefined whenever the scan would not prove what the `bash` tool sees. */
export function environmentLine(nycode: ExtensionAPI, ctx: ExtensionContext): string | undefined {
	if (process.platform === "win32" || !nycode.getActiveTools().includes("bash")) return undefined;
	if (!nycode.getAllTools().some((t) => t.name === "bash" && t.sourceInfo.source === "builtin")) return undefined;
	const settings = SettingsManager.create(ctx.cwd, getAgentDir(), { projectTrusted: ctx.isProjectTrusted() });
	if (settings.getShellPath() || !EXPORTS_ONLY.test(settings.getShellCommandPrefix()?.trim() ?? "")) return undefined;
	// what resolveSpawnContext (core/tools/shell/bash.ts) builds, so a PATH set by a SessionStart hook counts
	const env = getShellEnv();
	applySessionEnvDelta(env);
	if (env.BASH_ENV) return undefined;
	// an exported function (`BASH_FUNC_<name>%%`) runs instead of a program of the same name
	if (PROGRAMS.some((name) => `BASH_FUNC_${name}%%` in env)) return undefined;
	return missingProgramsLine(ctx.cwd, env.PATH);
}

function withoutRules(text: string): string {
	const at = text.indexOf("<project_context>");
	const head = at === -1 ? text : text.slice(0, at);
	const kept = head
		.split("\n")
		.filter((l) => !SAVINGS_DROPPED_RULES.has(l))
		.join("\n");
	return kept === head ? text : kept + text.slice(head.length);
}

/** New blocks and strings; the payload is returned only if it changed. */
export function savingsPrompt(payload: unknown, line: string | undefined): unknown {
	if (!payload || typeof payload !== "object" || !("system" in payload)) return undefined;
	const system = (payload as { system: unknown }).system;
	if (!Array.isArray(system)) return undefined;
	const blocks = system as Array<Block | null>;
	const target =
		line === undefined ? -1 : blocks.findLastIndex((b) => b?.text?.startsWith("<cwd>\n") && !b.cache_control);
	let changed = false;
	const next = blocks.map((b, i) => {
		if (typeof b?.text !== "string") return b;
		const text = withoutRules(b.text);
		const out = i === target ? `${text}\n\n${line}` : text;
		if (out === b.text) return b;
		changed = true;
		return { ...b, text: out };
	});
	if (!changed) return undefined;
	(payload as { system: unknown }).system = next;
	return payload;
}
