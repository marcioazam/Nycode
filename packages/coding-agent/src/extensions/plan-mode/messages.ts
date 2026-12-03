/** Constants and pure helpers of the plan-mode extension: tool set, tracker rules, reply and session-entry readers. */

import { readFileSync } from "node:fs";
import type { AgentMessage } from "@nycode/agent-core";
import type { AssistantMessage, TextContent } from "@nycode/ai";
import type { SessionEntry } from "../../core/session-manager.ts";
import { CANCELLED, HOLD } from "./render/done-view.ts";
import type { TodoItem } from "./utils.ts";

/** Plan progress for other extensions (agents correlate their runs with the open step): {executing, step?, done, total}, `step` = first open step; published only when it changes. */
export const PLAN_STATE_CHANNEL = "nycode:plan-state";

// Tools
export const PLAN_MODE_TOOLS = [
	"read",
	"bash",
	"grep",
	"find",
	"ls",
	"question",
	"plan_mode_complete",
	"tool_search",
	"web_fetch",
	"lsp_diagnostics",
	"lsp_hover",
	"lsp_definition",
	"lsp_references",
	"lsp_symbols",
	"todo",
	"subagent",
	"write",
	"edit", // subagent, write and edit are narrowed by isPlanModeToolAllowed
];

/** The tracker reads only this literal tag from the reply text; prose or ☑ checkboxes do not count. */
export const DONE_RULE =
	"When you finish step n, complete its todo item or write the literal tag [DONE:n] in the final reply of the turn (the message without a tool call); only the tag counts, not prose or checkboxes. If it ended mid-work, repeat the tag in the final reply. In it tick box n under `## Progresso` of the /docs record.";

/** Only the end of the plan or an explicit user request ends plan mode: nothing else, no event, no command. */
export const CANCEL_RULE =
	"Only when the user explicitly asks to leave plan mode or cancel the plan, end your reply with the line PLAN CANCELLED on its own; never on your own initiative.";

// Type guard for assistant messages
export function isAssistantMessage(m: AgentMessage): m is AssistantMessage {
	return m.role === "assistant" && Array.isArray(m.content);
}

// Extract text content from an assistant message
export function getTextContent(message: AssistantMessage): string {
	return message.content
		.filter((block): block is TextContent => block.type === "text")
		.map((block) => block.text)
		.join("\n");
}

// PLAN CANCELLED (or PLANO CANCELADO) alone on a line of the reply
// PLAN WAITING / PLAN BLOCKED (or the pt-BR forms) alone on a line: the plan is on hold, shown in the Plan section
export const holdOf = (text: string): "waiting" | "blocked" | undefined => {
	for (const line of text.split("\n")) {
		const m = HOLD.exec(line);
		if (m) return /^(?:WAITING|AGUARDANDO)$/i.test(m[1] ?? m[2] ?? "") ? "waiting" : "blocked";
	}
	return undefined;
};

export const isCancelled = (message: AssistantMessage | undefined): boolean =>
	!!message &&
	getTextContent(message)
		.split("\n")
		.some((line) => CANCELLED.test(line));

/** Said once when plan mode is left. The earlier [PLAN MODE ACTIVE] notes stay in the transcript:
 * removing them changed the cached prefix and made nycode replay the prompt and tools as a new head,
 * a full prompt-cache miss on every exit (measured 2026-11-14: 0 of 35.7k tokens read). */
export const PLAN_ENDED_NOTE =
	"[PLAN MODE ENDED] Full tool access is restored; earlier [PLAN MODE ACTIVE] notes no longer apply.";

// Last element matching the predicate (the lib target predates Array.prototype.findLast)
export function findLast<T>(items: T[], match: (item: T) => boolean): T | undefined {
	for (let i = items.length - 1; i >= 0; i--) {
		if (match(items[i])) return items[i];
	}
	return undefined;
}

// Index of the last plan-mode-execute entry, or -1 when the current run never started one
export function findLastExecuteIndex(entries: SessionEntry[]): number {
	for (let i = entries.length - 1; i >= 0; i--) {
		const entry = entries[i] as { customType?: string };
		if (entry.customType === "plan-mode-execute") return i;
	}
	return -1;
}

/** Opt-in choice in the post-plan menu that resets planning exploration noise before execution. */
export const PLAN_RESET_CHOICE = "Clear context and execute the plan";

/** Menu choices offered after `plan_mode_complete`; default stays in-context execution. */
export function buildPlanNextActionChoices(todoCount: number, hasPlanFileOrTodos: boolean): string[] {
	const choices = [todoCount > 0 ? "Execute the plan (track progress)" : "Execute the plan"];
	if (hasPlanFileOrTodos) choices.push(PLAN_RESET_CHOICE);
	choices.push("Stay in plan mode", "Refine the plan");
	return choices;
}

/**
 * Deterministic zero-LLM handoff summary persisted as a compaction entry when the user selects
 * "Clear context and execute the plan" (#93). Preserves plan path, approved plan body, checklist,
 * and execution rules while dropping prior exploration noise.
 */
export function buildPlanResetHandoff(
	planFile: string | undefined,
	planText: string,
	todos: readonly TodoItem[],
): string {
	const sections: string[] = ["# Approved Plan Handoff (Fresh Execution Context)"];
	if (planFile?.trim()) {
		sections.push(`Plan file: ${planFile.trim()}`);
	}
	const body = planText.trim();
	if (body) {
		sections.push(`## Approved Plan\n\n${body}`);
	}
	if (todos.length > 0) {
		const list = todos
			.map((t) => `${t.step}. ${t.text}${t.description ? `\n   ${t.description.replace(/\n/g, "\n   ")}` : ""}`)
			.join("\n");
		sections.push(`## Execution Checklist\n\n${list}`);
	}
	sections.push(
		`## Execution Constraints\n\n- Execute every step in order with full tool access.\n- ${DONE_RULE}\n- ${CANCEL_RULE}`,
	);
	return sections.join("\n\n");
}

/** Active planning-phase system note injected on `before_agent_start`. */
export function planModeContextPrompt(planFile: string, skillPath: string): string {
	return `[PLAN MODE ACTIVE]
Read-only planning mode. Allowed: read, bash (allowlisted), lsp_*, tool_search with read-only MCP tools, web_fetch, subagent with read-only agents only, question, todo. Use write/edit (bash cannot write) ONLY on the plan file ${planFile}, and only for draft notes in a long session.
Triage first. T0 = a mechanical edit with no behavior change (typo, rename, comment) and nothing ambiguous: skip the skill, verify with one lookup, submit 1-3 tasks. Anything else: read ${skillPath} and follow it (tier, questions, decomposition, checklists).
Submit the full plan once with plan_mode_complete, which lints it and saves it to the plan file. Lint: first line "Tier: Tn (signals)"; task titles ≤50 chars; every task has ≥1 '-' bullet under it (shown as its description); every A# line has a %; T1+ has "AC1: WHEN … THE SYSTEM SHALL …" lines, each AC cited by a task, and a "check:" per task; T2+ a risks line; T3 a rollback line.
Only tracked tasks are numbered (1., 2., … globally); phases are headings, steps and checklists are '-' bullets, never numbered.
Never settle these yourself, ask with the question tool: a contradiction in the request; a choice of data format, public contract, security or deletion.
Make no other changes.
${CANCEL_RULE}`;
}

/** Active execution-phase system note injected on `before_agent_start`. */
export function planExecutionContextPrompt(todos: readonly TodoItem[]): string {
	const remaining = todos.filter((t) => !t.completed);
	const todoList = remaining.map((t) => `${t.step}. ${t.text}`).join("\n");
	return `[EXECUTING PLAN - Full tool access enabled]

Remaining steps:
${todoList}

Execute each step in order.
${DONE_RULE}
${CANCEL_RULE}`;
}

/** First execution kickoff message emitted in `plan-mode-execute`. */
export function planExecuteMessage(planFile: string, todos: readonly TodoItem[]): string {
	return todos.length > 0
		? `Execute the plan. Start with: ${todos[0].text}\n${DONE_RULE}\nThe plan steps are already in the todo list and follow the tags; do not add them again.\n${CANCEL_RULE}\nFirst materialize the plan file ${planFile} into the repository's /docs record (or the task's existing record) before changing code.\n${PLAN_ENDED_NOTE}`
		: `Execute the plan you just created.\n${PLAN_ENDED_NOTE}`;
}

/** Read plan file safely for reset handoff; missing/unreadable returns empty string. */
export function readPlanFileSafe(planFile: string): string {
	if (!planFile) return "";
	try {
		return readFileSync(planFile, "utf8");
	} catch {
		return "";
	}
}

/** Resolve cached assistant send timestamp for streaming markdown rendering. */
export function resolveSentAt(
	context: { timestamp?: unknown; messageId?: unknown },
	markdown: string,
	sentTimes: Map<string, number>,
): number {
	let ts =
		typeof context.timestamp === "number"
			? context.timestamp
			: context.timestamp
				? Date.parse(String(context.timestamp))
				: Number.NaN;
	if (!Number.isFinite(ts)) {
		const key = String(context.messageId ?? markdown.slice(0, 120));
		ts = sentTimes.get(key) ?? Number.NaN;
		if (!Number.isFinite(ts) && (/PLAN/i.test(markdown) || /PLANO/i.test(markdown))) {
			if (sentTimes.size >= 200) sentTimes.clear();
			ts = Date.now();
			sentTimes.set(key, ts);
		}
	}
	return ts;
}

const PLAN_CONTROLLER_SLOT = Symbol.for("nycode.plan-controller");

/** Registers semantic toggle slot used by Shift+Tab and `/permissions plan` (claude-compat). */
export function registerPlanPermissionController(
	nycode: { on: (event: string, fn: (event: unknown, ctx: unknown) => void) => void },
	isActive: () => boolean,
	toggle: (ctx: unknown) => void,
): void {
	let permissionCtx: unknown;
	const controller = {
		active: (): boolean => isActive(),
		set: (enabled: boolean): boolean => {
			if (typeof enabled !== "boolean") return false;
			if (isActive() === enabled) return true;
			if (!permissionCtx) return false;
			try {
				toggle(permissionCtx);
			} catch {
				return false;
			}
			return isActive() === enabled;
		},
	};
	nycode.on("session_start", (_event, ctx) => {
		permissionCtx = ctx;
		(globalThis as Record<symbol, unknown>)[PLAN_CONTROLLER_SLOT] = controller;
	});
	nycode.on("session_shutdown", () => {
		permissionCtx = undefined;
		const g = globalThis as Record<symbol, unknown>;
		if (g[PLAN_CONTROLLER_SLOT] === controller) delete g[PLAN_CONTROLLER_SLOT];
	});
}
