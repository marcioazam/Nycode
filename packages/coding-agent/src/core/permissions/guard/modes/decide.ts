// The decision of a permission mode, applied after every deny of the guard.
import { analyze } from "./classify.ts";
import { scopedTarget, scopeRoots } from "./paths.ts";

export type Mode = "default" | "acceptEdits" | "auto" | "plan" | "dontAsk" | "bypassPermissions";
const ALIASES = new Map<string, Mode>([
	["default", "default"],
	["manual", "default"],
	["ask", "default"],
	["acceptedits", "acceptEdits"],
	["auto", "auto"],
	["plan", "plan"],
	["dontask", "dontAsk"],
	["dont-ask", "dontAsk"],
	["bypasspermissions", "bypassPermissions"],
]);
const RM_RECURSIVE_REASON = "rm recursivo";
const EDIT_TOOLS = new Set(["Edit", "Write", "MultiEdit"]);
const DONT_ASK_SAFE_TOOLS = new Set(["Read", "Grep", "Glob", "Find", "LS", "ls", "run"]);

export const truthy = (value: unknown): boolean =>
	["1", "true", "on", "yes"].includes(
		String(value ?? "")
			.trim()
			.toLowerCase(),
	);

/** Undefined when the mode is not set (the legacy guard); an unknown value fails closed to default. */
export function currentMode(raw: string | undefined): Mode | undefined {
	const text = (raw ?? "").trim();
	if (!text) return undefined;
	return ALIASES.get(text.toLowerCase()) ?? "default";
}

const unique = (reasons: string[]): string => [...new Set(reasons)].join("; ");

const ask = (mode: Mode, reasons: string[]): ["ask", string] => [
	"ask",
	`Confirmação necessária (modo ${mode}): ${unique(reasons)}`,
];

const dontAskDeny = (reasons: string[]): ["deny", string] => ["deny", `Denied in dontAsk mode: ${unique(reasons)}`];

export interface ModeCall {
	mode: Mode;
	tool: string;
	input: Record<string, unknown>;
	cwd: string;
	project: string;
	asks: string[];
	readDenied: (path: string) => boolean;
	bypass: boolean;
	additionalDirectories?: string[] | undefined;
	workingDirectoriesExclude?: string[] | undefined;
	/** For MCP tools: true when the tool is explicitly annotated readOnlyHint: true. */
	mcpReadOnly?: boolean | undefined;
}

/** Undefined (allow), an ask, or a dontAsk deny. `asks` are the guard's ask reasons; denies were decided before. */
export function decideMode(call: ModeCall): ["ask" | "deny", string] | undefined {
	let mode = call.mode;
	if (call.bypass) return undefined;
	if (mode === "bypassPermissions") mode = "default";
	const { asks } = call;
	if (mode === "plan") return asks.length > 0 ? ask(mode, asks) : undefined;

	const promptOrDeny = (reasons: string[]): ["ask" | "deny", string] =>
		mode === "dontAsk" ? dontAskDeny(reasons) : ask(mode, reasons);

	const roots = scopeRoots(call.cwd, call.project, call.additionalDirectories);
	const exclude =
		call.workingDirectoriesExclude && call.workingDirectoriesExclude.length > 0
			? { project: call.project, patterns: call.workingDirectoriesExclude }
			: undefined;

	if (EDIT_TOOLS.has(call.tool)) {
		const path = call.input.file_path ?? call.input.path;
		if (
			(mode === "acceptEdits" || mode === "auto") &&
			asks.length === 0 &&
			typeof path === "string" &&
			scopedTarget(path, call.cwd, roots, exclude)
		)
			return undefined;
		const why =
			mode === "acceptEdits" || mode === "auto"
				? "edição fora do escopo seguro (caminho protegido, externo, excluído ou symlink)"
				: "edição requer confirmação";
		return promptOrDeny([...asks, why]);
	}

	if (call.tool === "Bash") {
		const cmd = call.input.command;
		const kind = typeof cmd === "string" ? analyze(cmd, call.cwd, roots, call.readDenied) : undefined;
		const proven = kind === "readonly" || (kind === "edit" && mode === "acceptEdits");
		const remaining = asks.filter((r) => !(kind === "edit" && mode === "acceptEdits" && r === RM_RECURSIVE_REASON));
		if (proven && remaining.length === 0) return undefined;
		return promptOrDeny([...remaining, ...(proven ? [] : ["comando não comprovadamente seguro"])]);
	}

	if (call.tool === "PowerShell") {
		return promptOrDeny([...asks, "PowerShell requer confirmação"]);
	}

	if (mode === "dontAsk") {
		if (asks.length > 0) return dontAskDeny(asks);
		if (DONT_ASK_SAFE_TOOLS.has(call.tool)) return undefined;
		if (call.tool.startsWith("mcp__") && call.mcpReadOnly === true) return undefined;
		return dontAskDeny([`${call.tool} requer permissão explícita em permissions.allow`]);
	}

	return asks.length > 0 ? ask(mode, asks) : undefined;
}
