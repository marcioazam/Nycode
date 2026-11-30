/**
 * Context Usage Command
 *
 * Claude Code's `/context` reports how much of the model's context window the
 * current session occupies. This registers a `context` command that reads nycode's
 * live ContextUsage and renders a concise breakdown through notify. nycode exposes
 * three fields (tokens, contextWindow, percent); the used/window/free lines and
 * the percentage are built from exactly those, with the model's window as a
 * fallback when the usage snapshot does not carry one.
 */

import { join } from "node:path";
import { Type } from "typebox";
import { getAgentDir } from "../../config.ts";
import { estimateTokens } from "../../core/compaction/compaction.ts";
import type { ContextUsage, ExtensionAPI, ExtensionContext, ToolInfo } from "../../core/extensions/types.ts";
import { SessionSearchIndex } from "../../core/session-search.ts";
import { experimentalEnabled } from "../../core/settings-nycode.ts";

const fmt = (n: number): string => n.toLocaleString("en-US");

export interface ContextCategoryBreakdown {
	systemTokens: number;
	toolsTokens: number;
	skillsTokens: number;
	messagesTokens: number;
}

export function estimateContextBreakdown(
	ctx: Pick<ExtensionContext, "getSystemPrompt" | "sessionManager">,
	allTools: ReadonlyArray<Pick<ToolInfo, "name" | "description" | "parameters">>,
	activeToolNames: readonly string[],
): ContextCategoryBreakdown {
	const fullSystemPrompt = ctx.getSystemPrompt() || "";
	const skillsMatch = /<available_skills>[\s\S]*?<\/available_skills>/.exec(fullSystemPrompt);
	const skillsChars = skillsMatch ? skillsMatch[0].length : 0;
	const skillsTokens = skillsChars > 0 ? Math.ceil(skillsChars / 4) : 0;
	const systemChars = Math.max(0, fullSystemPrompt.length - skillsChars);
	const systemTokens = Math.ceil(systemChars / 4);

	const activeSet = new Set(activeToolNames);
	let toolSchemaChars = 0;
	for (const tool of allTools) {
		if (!activeSet.has(tool.name)) continue;
		toolSchemaChars += tool.name.length + (tool.description?.length ?? 0);
		toolSchemaChars += (JSON.stringify(tool.parameters ?? {}) ?? "{}").length;
	}
	const toolsTokens = Math.ceil(toolSchemaChars / 4);

	const projection = ctx.sessionManager.buildSessionProjection();
	let messagesTokens = 0;
	for (const message of projection.messages) {
		if (message.role !== "system") {
			messagesTokens += estimateTokens(message);
		}
	}

	return { systemTokens, toolsTokens, skillsTokens, messagesTokens };
}

function appendBreakdownLines(lines: string[], breakdown?: ContextCategoryBreakdown): void {
	if (!breakdown) return;
	lines.push(
		`  System:   ${fmt(breakdown.systemTokens)} tokens`,
		`  Tools:    ${fmt(breakdown.toolsTokens)} tokens`,
		`  Skills:   ${fmt(breakdown.skillsTokens)} tokens`,
		`  Messages: ${fmt(breakdown.messagesTokens)} tokens`,
	);
}

/** The breakdown text for a usage snapshot, or a friendly line when there is none.
 * `tokens` is null right after a compaction (before the next response recounts), so
 * that case reports a recalculating state instead of a bogus zero. */
export function formatContextUsage(
	usage: ContextUsage | undefined,
	modelWindow?: number,
	breakdown?: ContextCategoryBreakdown,
): string {
	if (!usage) {
		if (!breakdown) {
			return "Context usage is not available yet. It appears once the model has responded (and resets right after a compaction).";
		}
		const estimatedTotal =
			breakdown.systemTokens + breakdown.toolsTokens + breakdown.skillsTokens + breakdown.messagesTokens;
		const window = modelWindow || 0;
		const percent = window > 0 ? (estimatedTotal / window) * 100 : null;
		const percentSuffix = percent === null ? "" : ` (${percent.toFixed(1)}%)`;
		const lines = ["Context usage", `  Used:   ${fmt(estimatedTotal)} tokens${percentSuffix}`];
		if (window > 0) {
			lines.push(`  Window: ${fmt(window)} tokens`, `  Free:   ${fmt(Math.max(window - estimatedTotal, 0))} tokens`);
		}
		appendBreakdownLines(lines, breakdown);
		return lines.join("\n");
	}
	const window = usage.contextWindow || modelWindow || 0;
	if (usage.tokens === null) {
		const tail = window > 0 ? ` Window: ${fmt(window)} tokens.` : "";
		return `Context usage: recalculating the token count (e.g. right after a compaction).${tail}`;
	}
	const tokens =
		usage.tokens > 0 || !breakdown
			? usage.tokens
			: breakdown.systemTokens + breakdown.toolsTokens + breakdown.skillsTokens + breakdown.messagesTokens;
	const percent = window > 0 ? (tokens / window) * 100 : usage.percent;
	const percentSuffix = percent === null ? "" : ` (${percent.toFixed(1)}%)`;
	const lines = ["Context usage", `  Used:   ${fmt(tokens)} tokens${percentSuffix}`];
	if (window > 0) {
		lines.push(`  Window: ${fmt(window)} tokens`, `  Free:   ${fmt(Math.max(window - tokens, 0))} tokens`);
	}
	appendBreakdownLines(lines, breakdown);
	return lines.join("\n");
}

const SearchParams = Type.Object({
	query: Type.String({ description: "Words to look for in earlier sessions of this project" }),
	limit: Type.Optional(Type.Number({ description: "Most hits to return (default 10, max 50)" })),
});

/**
 * experimental.sessionSearch (Achado 15): a deferred `session_search` tool, so it costs no prompt tokens
 * until tool search loads it. Registered at session start once the setting is readable.
 */
function registerSessionSearch(nycode: ExtensionAPI): void {
	let registered = false;
	let index: SessionSearchIndex | undefined;
	nycode.on("session_start", () => {
		if (registered || !experimentalEnabled(nycode.getSettings(), process.env, "sessionSearch")) return;
		registered = true;
		nycode.registerTool({
			name: "session_search",
			label: "Session search",
			description:
				"Full-text search over the user and assistant messages of earlier sessions in this project's session directory. Returns ranked snippets with the session file and entry id.",
			parameters: SearchParams,
			exposure: "deferred",
			async execute(_id, params, _signal, _onUpdate, ctx) {
				index ??= new SessionSearchIndex(join(getAgentDir(), "cache", "session-index.sqlite"));
				const hits = index.search(ctx.sessionManager.getSessionDir(), params.query, params.limit ?? 10);
				const text = hits.length
					? hits.map((hit) => `${hit.sessionFile}#${hit.entryId} (${hit.role}): ${hit.snippet}`).join("\n")
					: "No matches in earlier sessions.";
				return { content: [{ type: "text" as const, text }], details: {} };
			},
		});
	});
	nycode.on("session_shutdown", () => {
		index?.close();
		index = undefined;
	});
}

export default function contextUsageExtension(nycode: ExtensionAPI) {
	registerSessionSearch(nycode);
	nycode.registerCommand("context", {
		description: "Show how much of the model context window this session is using",
		handler: async (
			_args,
			ctx,
		) => /* NOSONAR typescript:S7503 - nycode types a command handler as returning Promise<void> */ {
			const breakdown = estimateContextBreakdown(ctx, nycode.getAllTools(), nycode.getActiveTools());
			ctx.ui.notify(formatContextUsage(ctx.getContextUsage(), ctx.model?.contextWindow, breakdown), "info");
		},
	});
}
