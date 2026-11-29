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
import type { ContextUsage, ExtensionAPI } from "../../core/extensions/types.ts";
import { SessionSearchIndex } from "../../core/session-search.ts";
import { experimentalEnabled } from "../../core/settings-nycode.ts";

const fmt = (n: number): string => n.toLocaleString("en-US");

/** The breakdown text for a usage snapshot, or a friendly line when there is none.
 * `tokens` is null right after a compaction (before the next response recounts), so
 * that case reports a recalculating state instead of a bogus zero. */
export function formatContextUsage(usage: ContextUsage | undefined, modelWindow?: number): string {
	if (!usage) {
		return "Context usage is not available yet. It appears once the model has responded (and resets right after a compaction).";
	}
	const window = usage.contextWindow || modelWindow || 0;
	if (usage.tokens === null) {
		const tail = window > 0 ? ` Window: ${fmt(window)} tokens.` : "";
		return `Context usage: recalculating the token count (e.g. right after a compaction).${tail}`;
	}
	const tokens = usage.tokens;
	const percent = usage.percent ?? (window > 0 ? (tokens / window) * 100 : null);
	const percentSuffix = percent === null ? "" : ` (${percent.toFixed(1)}%)`;
	const lines = ["Context usage", `  Used:   ${fmt(tokens)} tokens${percentSuffix}`];
	if (window > 0) {
		lines.push(`  Window: ${fmt(window)} tokens`, `  Free:   ${fmt(Math.max(window - tokens, 0))} tokens`);
	}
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
			ctx.ui.notify(formatContextUsage(ctx.getContextUsage(), ctx.model?.contextWindow), "info");
		},
	});
}
