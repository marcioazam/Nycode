/**
 * Context Usage & Observational Diagnostic Command (`/context [usage|injections|guard]`).
 *
 * Strictly observe-only: adds 0 tokens to the LLM loop, never mutates requests or payloads,
 * redacts sensitive image/signature payloads in memory, and returns early in subagents.
 */

import type { AutocompleteItem } from "@nycode/tui";
import type { ContextUsage, ExtensionAPI, ExtensionCommandContext } from "../../core/extensions/types.ts";
import { computeContextBreakdown, formatBreakdownReport, type ToolSchemaInput } from "./breakdown.ts";
import { formatGuardReport, PayloadGuard } from "./payload-guard.ts";

const fmt = (n: number): string => n.toLocaleString("en-US");

const SUBCOMMANDS: readonly { readonly value: string; readonly description: string }[] = [
	{ value: "usage", description: "Show per-category token breakdown and Window/Fit bar maps" },
	{ value: "injections", description: "List prompt sections and late payload mutations" },
	{ value: "guard", description: "Inspect latest observe-only provider payload metrics and cache markers" },
];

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

function getContextCompletions(prefix: string): AutocompleteItem[] | null {
	const needle = prefix.trim().toLowerCase();
	const items = SUBCOMMANDS.filter((item) => !needle || item.value.startsWith(needle)).map((item) => ({
		value: item.value,
		label: item.value,
		description: item.description,
	}));
	return items.length > 0 ? items : null;
}

function readProjectedMessages(ctx: ExtensionCommandContext): readonly unknown[] {
	const sm = ctx.sessionManager as unknown as {
		buildSessionProjection?: () => { contextMessages?: readonly unknown[]; llmMessages?: readonly unknown[] };
		buildSessionContext?: () => { messages?: readonly unknown[] };
		getBranch?: () => readonly unknown[];
	};
	try {
		if (typeof sm.buildSessionProjection === "function") {
			const projection = sm.buildSessionProjection();
			if (Array.isArray(projection?.contextMessages)) return projection.contextMessages;
			if (Array.isArray(projection?.llmMessages)) return projection.llmMessages;
		}
		if (typeof sm.buildSessionContext === "function") {
			const context = sm.buildSessionContext();
			if (Array.isArray(context?.messages)) return context.messages;
		}
		if (typeof sm.getBranch === "function") {
			return sm
				.getBranch()
				.filter(
					(entry): entry is { type: string; message?: unknown } => typeof entry === "object" && entry !== null,
				)
				.filter((entry) => entry.type === "message" && entry.message !== undefined)
				.map((entry) => entry.message);
		}
	} catch {
		return [];
	}
	return [];
}

function collectActiveToolSchemas(nycode: ExtensionAPI): ToolSchemaInput[] {
	try {
		const active = new Set(nycode.getActiveTools());
		const all = nycode.getAllTools();
		return all
			.filter((tool) => active.size === 0 || active.has(tool.name))
			.map((tool) => ({
				name: tool.name,
				description: tool.description,
				parameters: tool.parameters,
				source: tool.sourceInfo?.source,
			}));
	} catch {
		return [];
	}
}

export default function contextUsageExtension(nycode: ExtensionAPI): void {
	if (process.env.NYCODE_SUBAGENT === "1") {
		return;
	}

	const guard = new PayloadGuard();

	nycode.on("context_with_system", (event) => {
		const activeTools = typeof nycode.getActiveTools === "function" ? nycode.getActiveTools() : [];
		guard.recordContextBaseline(event.messages, activeTools);
		// Strictly observe-only: always return undefined.
		return undefined;
	});

	nycode.on("before_provider_request", (event) => {
		guard.accept(event.payload);
		// Strictly observe-only: never mutate or replace the outgoing payload.
		return undefined;
	});

	nycode.on("session_shutdown", () => {
		guard.clear();
	});

	nycode.registerCommand("context", {
		description: "Inspect context usage breakdown, prompt injections, and provider payload guard",
		getArgumentCompletions: getContextCompletions,
		handler: async (args, ctx) => {
			const subcommand = args.trim().toLowerCase().split(/\s+/)[0] ?? "";
			const usage = ctx.getContextUsage();
			const contextWindow = usage?.contextWindow || ctx.model?.contextWindow || 0;
			const systemPrompt = typeof ctx.getSystemPrompt === "function" ? ctx.getSystemPrompt() : "";
			const messages = readProjectedMessages(ctx);
			const tools = collectActiveToolSchemas(nycode);

			if (subcommand === "guard") {
				ctx.ui.notify(formatGuardReport(guard.getLatest()), "info");
				return;
			}

			const breakdown = computeContextBreakdown({
				systemPrompt,
				tools,
				messages,
				contextWindow,
				reportedTokens: usage?.tokens,
			});

			if (subcommand === "injections") {
				const lines: string[] = ["Context injections & sections"];
				if (breakdown.sections.length === 0) {
					lines.push("  System prompt sections: (none)");
				} else {
					lines.push("  System prompt sections:");
					for (const sec of breakdown.sections) {
						lines.push(`    - [${sec.category}] ${sec.name}: ~${fmt(sec.tokens)} tok (${fmt(sec.chars)} chars)`);
					}
				}
				lines.push("", formatGuardReport(guard.getLatest()));
				ctx.ui.notify(lines.join("\n"), "info");
				return;
			}

			if (subcommand === "" || subcommand === "usage") {
				ctx.ui.notify(formatBreakdownReport(breakdown), "info");
				return;
			}

			ctx.ui.notify(`Unknown /context subcommand "${subcommand}". Use: usage, injections, guard.`, "warning");
		},
	});
}
