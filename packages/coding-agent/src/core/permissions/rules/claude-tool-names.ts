/**
 * The one place nycode tool names and Claude tool names are paired.
 *
 * Both directions (the Claude->nycode map that resolves `allowed-tools` and declarative
 * permission rules, and the nycode->Claude map behind hook payloads and matchers) derive
 * from this one list, so a tool cannot be nameable in one direction and invisible in the
 * other.
 *
 * Canonical names are the tools reference's own spellings. `claude: null` marks a nycode
 * tool the reference has no counterpart for: it stays untranslated in payloads, and
 * no Claude name resolves to it beyond its own spelling or explicit aliases.
 */

interface ToolNamePair {
	/** Canonical Claude tool name, or null when the reference has no such tool. */
	claude: string | null;
	/** nycode's registered tool name. */
	nycode: string;
	/** Further Claude spellings accepted when reading a grant or rule. Never used for payloads. */
	aliases?: string[];
}

const TOOL_NAMES: ToolNamePair[] = [
	{ claude: "Read", nycode: "read" },
	{ claude: "Write", nycode: "write" },
	{ claude: "Edit", nycode: "edit", aliases: ["MultiEdit"] },
	{ claude: "Bash", nycode: "bash" },
	{ claude: "PowerShell", nycode: "powershell" },
	{ claude: "Grep", nycode: "grep" },
	{ claude: "Glob", nycode: "find", aliases: ["Find"] },
	{ claude: "WebFetch", nycode: "web_fetch" },
	{ claude: "WebSearch", nycode: "web_search" },
	// `Task` was renamed `Agent`; both spellings resolve, the payload reports `Agent`.
	{ claude: "Agent", nycode: "subagent", aliases: ["Task"] },
	{ claude: "Codemode", nycode: "codemode" },
	{ claude: "AskUserQuestion", nycode: "question" },
	{ claude: "ExitPlanMode", nycode: "plan_mode_complete" },
	// Custom commands were folded into skills and the reference no longer lists a
	// SlashCommand tool, so `Skill` is canonical and `SlashCommand` is the legacy name.
	{ claude: "Skill", nycode: "slash_command", aliases: ["SlashCommand"] },
	// nycode's single todo tool serves Claude's whole todo/task-list family.
	{ claude: "TodoWrite", nycode: "todo", aliases: ["TodoRead", "TaskCreate", "TaskGet", "TaskList", "TaskUpdate"] },
	// KillShell was renamed TaskStop; both resolve, the payload reports TaskStop.
	{ claude: "TaskStop", nycode: "task_stop", aliases: ["KillShell"] },
	{ claude: "Monitor", nycode: "monitor" },
	{ claude: "NotebookEdit", nycode: "notebook_edit" },
	// nycode tools the tools reference has no entry for.
	{ claude: null, nycode: "ls", aliases: ["LS"] },
	// apply_patch (experimental.applyPatch) judges each file it touches as an Edit or Write itself; this only lets a
	// rule, hook matcher or `allowed-tools` entry name the tool.
	{ claude: null, nycode: "apply_patch", aliases: ["ApplyPatch"] },
];

const fold = (name: string): string => name.trim().toLowerCase();

/** Folds tool/MCP names so hyphens and underscores compare identically (`mcp__my-srv` === `mcp__my_srv`). */
export function foldToolName(name: string): string {
	return name.trim().toLowerCase().replaceAll("-", "_");
}

/** Whether a tool name refers to an MCP tool (`mcp__<server>` or `mcp__<server>__<tool>`). */
export function isMcpToolName(name: string): boolean {
	return foldToolName(name).startsWith("mcp__");
}

/** Every Claude spelling -> nycode tool name, for reading a grant or permission rule list.
 * Includes each nycode name itself so a list written in nycode's own vocabulary still resolves. */
export const CLAUDE_TOOL_MAP: Record<string, string> = Object.fromEntries(
	TOOL_NAMES.flatMap(({ claude, nycode, aliases }) => [
		...(claude === null ? [] : [[fold(claude), nycode]]),
		...(aliases ?? []).map((alias) => [fold(alias), nycode]),
		[fold(nycode), nycode],
	]),
);

const CLAUDE_NAME_BY_TOOL: Record<string, string> = {
	...Object.fromEntries(
		TOOL_NAMES.filter((pair): pair is ToolNamePair & { claude: string } => pair.claude !== null).map(
			({ claude, nycode }) => [nycode, claude],
		),
	),
	skill: "Skill",
};

/** nycode built-in -> canonical Claude tool name for hook payloads and matchers, or
 * undefined for a nycode tool the reference has no counterpart for. MCP tools ride the
 * alias bus instead and never reach here. */
export function claudeToolName(nycodeName: string): string | undefined {
	return CLAUDE_NAME_BY_TOOL[nycodeName];
}

const ALIASES_BY_TOOL: Record<string, readonly string[]> = Object.fromEntries(
	TOOL_NAMES.map(({ nycode, aliases }) => [nycode, aliases ?? []]),
);

/** Further Claude spellings of a nycode tool (`Task` for `subagent`), so hook matchers written with them still fire. */
export function claudeToolAliases(nycodeName: string): readonly string[] {
	return ALIASES_BY_TOOL[nycodeName] ?? [];
}
