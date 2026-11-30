/**
 * Context Index Extension (clean-room implementation).
 *
 * Opt-in via `NYCODE_CONTEXT_INDEX=1` or `settings.contextIndex.enabled = true`
 * (defaults to `false`). Indexes large `tool_result` outputs in a per-session
 * SQLite FTS5 store, exposes `context_search` once indexed handles exist, and
 * emits a bounded `<context_mode_state>` snapshot once right after compaction.
 */

import { Type } from "typebox";
import type { ExtensionAPI, ExtensionContext } from "../../core/extensions/types.ts";
import type { Settings } from "../../core/settings-manager.ts";
import { addPromptSection } from "../_shared/commands/prompt-options.ts";
import { capForContext } from "../_shared/web/output-guard.ts";
import { DEFAULT_REPLACE_TRIGGER_BYTES, formatIndexedReplacement, postReplaceToolResult } from "./post-replace.ts";
import { ContextIndexStore, type ContextIndexStoreOptions } from "./schema.ts";
import { DEFAULT_STATE_BUDGET_BYTES, renderStateSnapshot, renderStateSnapshotBody } from "./state-snapshot.ts";

export {
	DEFAULT_REPLACE_TRIGGER_BYTES,
	formatIndexedReplacement,
	type PostReplaceInput,
	type PostReplaceOptions,
	postReplaceToolResult,
	type ReplaceOutcome,
	SHORT_ERROR_SKIP_BYTES,
	SYNC_INDEX_MAX_BYTES,
} from "./post-replace.ts";
export {
	assertNoSymlink,
	ContextIndexStore,
	type ContextIndexStoreOptions,
	type ContextSearchHit,
	DEFAULT_CHUNK_MAX_BYTES,
	type IndexedSourceMeta,
	type SnapshotCandidate,
	type SnapshotEntryKind,
	splitIntoChunks,
} from "./schema.ts";
export {
	DEFAULT_STATE_BUDGET_BYTES,
	type RenderSnapshotOptions,
	renderStateSnapshot,
	renderStateSnapshotBody,
	SECTION_DECAY,
	type SnapshotSelectionResult,
	selectSnapshotCandidates,
} from "./state-snapshot.ts";

export interface ContextIndexSettings {
	enabled: boolean;
	replaceTriggerBytes: number;
	excludeTools: string[];
	stateBudgetBytes: number;
}

interface RawContextIndexSettings {
	enabled?: unknown;
	replaceTriggerBytes?: unknown;
	excludeTools?: unknown;
	stateBudgetBytes?: unknown;
}

function parseEnvBoolean(raw: string | undefined): boolean | undefined {
	if (raw === undefined) return undefined;
	const value = raw.trim().toLowerCase();
	if (value === "1" || value === "true" || value === "yes" || value === "on") return true;
	if (value === "0" || value === "false" || value === "no" || value === "off") return false;
	return undefined;
}

/** Resolve opt-in context-index settings from env (`NYCODE_CONTEXT_INDEX`) and `settings.contextIndex`. */
export function resolveContextIndexSettings(
	settings: Settings | undefined,
	env: Readonly<Record<string, string | undefined>> = process.env,
): ContextIndexSettings {
	const raw = (settings as { contextIndex?: RawContextIndexSettings } | undefined)?.contextIndex;
	const envEnabled = parseEnvBoolean(env.NYCODE_CONTEXT_INDEX);
	const enabled = envEnabled ?? (typeof raw?.enabled === "boolean" ? raw.enabled : false);
	const replaceTriggerBytes =
		typeof raw?.replaceTriggerBytes === "number" &&
		Number.isSafeInteger(raw.replaceTriggerBytes) &&
		raw.replaceTriggerBytes >= 512
			? raw.replaceTriggerBytes
			: DEFAULT_REPLACE_TRIGGER_BYTES;
	const stateBudgetBytes =
		typeof raw?.stateBudgetBytes === "number" &&
		Number.isSafeInteger(raw.stateBudgetBytes) &&
		raw.stateBudgetBytes >= 256
			? raw.stateBudgetBytes
			: DEFAULT_STATE_BUDGET_BYTES;
	const excludeTools =
		Array.isArray(raw?.excludeTools) && raw.excludeTools.every((item) => typeof item === "string" && item.length > 0)
			? [...raw.excludeTools]
			: [];
	return { enabled, replaceTriggerBytes, excludeTools, stateBudgetBytes };
}

export const CONTEXT_INDEX_RECEIPT_PREFIX = "[context-index]";

/**
 * Decide whether a `tool_result` event must bypass context-index:
 * - nested tool calls (`parentToolCallId` set, e.g. invoked from `codemode` scripts) must stay intact;
 * - receipts already formatted with `[context-index]` must not be re-indexed in a loop.
 */
export function shouldSkipContextIndexToolResult(event: {
	parentToolCallId?: string;
	content: readonly { type: string; text?: string }[];
}): boolean {
	if (event.parentToolCallId) return true;
	const text = event.content
		.filter((part): part is { type: "text"; text: string } => part.type === "text" && typeof part.text === "string")
		.map((part) => part.text)
		.join("\n")
		.trimStart();
	return text.startsWith(CONTEXT_INDEX_RECEIPT_PREFIX);
}

export interface ContextIndexExtensionOptions {
	storeOptions?: ContextIndexStoreOptions;
	env?: Readonly<Record<string, string | undefined>>;
}

export default function contextIndexExtension(nycode: ExtensionAPI, options: ContextIndexExtensionOptions = {}): void {
	let store: ContextIndexStore | undefined;
	let storeFailed = false;
	let intentQuery = "";
	let compactPending = false;
	let toolPromoted = false;

	const currentConfig = (): ContextIndexSettings =>
		resolveContextIndexSettings(nycode.getSettings?.(), options.env ?? process.env);

	const getOrCreateStore = (ctx?: Pick<ExtensionContext, "sessionManager">): ContextIndexStore | undefined => {
		if (store) return store;
		if (storeFailed) return undefined;
		try {
			const sid = (ctx?.sessionManager as { getSessionId?: () => string } | undefined)?.getSessionId?.();
			store = new ContextIndexStore({
				...options.storeOptions,
				sessionId: options.storeOptions?.sessionId ?? sid ?? "session",
			});
			return store;
		} catch {
			storeFailed = true;
			return undefined;
		}
	};

	const promoteSearchTool = (): void => {
		if (toolPromoted) return;
		const active = nycode.getActiveTools?.() ?? [];
		if (!active.includes("context_search")) {
			nycode.setActiveTools?.([...active, "context_search"]);
		}
		toolPromoted = true;
	};

	nycode.registerTool({
		name: "context_search",
		label: "Context Search",
		description:
			"Search indexed large tool outputs from the current session using hybrid FTS5 (porter + trigram RRF). Optionally scope to a single handleId.",
		exposure: "deferred",
		defaultActive: false,
		annotations: { readOnlyHint: true },
		parameters: Type.Object({
			query: Type.String({ description: "Search query (keywords, symbol names, or error substrings)" }),
			handleId: Type.Optional(Type.String({ description: "Optional handleId from an indexed tool result" })),
			limit: Type.Optional(
				Type.Number({ description: "Maximum matching chunks to return (1-20)", minimum: 1, maximum: 20 }),
			),
		}),
		async execute(_toolCallId, params) {
			if (!currentConfig().enabled) {
				return {
					content: [{ type: "text", text: "context-index is disabled in this session." }],
					details: { hits: 0 },
				};
			}
			if (!store || store.sourceCount() === 0) {
				return {
					content: [{ type: "text", text: "No tool outputs have been indexed in this session yet." }],
					details: { hits: 0 },
				};
			}
			const hits = store.search(params.query, {
				handleId: params.handleId,
				limit: params.limit ?? 8,
			});
			if (hits.length === 0) {
				return {
					content: [{ type: "text", text: `No matches found for "${params.query}".` }],
					details: { hits: 0 },
				};
			}
			const rendered = hits
				.map(
					(hit, idx) =>
						`${idx + 1}. [${hit.handleId} · ${hit.sourceTool} L${hit.lineStart}-L${hit.lineEnd} · score=${hit.rrfScore.toFixed(4)}]\n${hit.snippet}`,
				)
				.join("\n\n");
			return {
				content: [{ type: "text", text: capForContext(rendered) }],
				details: { hits: hits.length },
			};
		},
	});

	nycode.on("input", (event, ctx) => {
		if (!currentConfig().enabled) return;
		if (event.source === "extension") return;
		const text = event.text.trim();
		if (!text) return;
		intentQuery = text;
		const activeStore = getOrCreateStore(ctx);
		activeStore?.recordEvent("user_goal", text.slice(0, 220), 4.0);
	});

	nycode.on("tool_result", (event, ctx) => {
		const cfg = currentConfig();
		if (!cfg.enabled) return;
		if (shouldSkipContextIndexToolResult(event)) return;

		const activeStore = getOrCreateStore(ctx);
		if (activeStore) {
			if (event.isError) {
				const firstLine =
					event.content
						.filter((part) => part.type === "text")
						.map((part) => part.text)
						.join(" ")
						.split("\n")[0]
						?.slice(0, 220) ?? "tool error";
				activeStore.recordEvent("open_error", `${event.toolName}: ${firstLine}`, 5.0);
			} else if ((event.toolName === "edit" || event.toolName === "write") && typeof event.input.path === "string") {
				activeStore.recordEvent("edited_file", `${event.toolName} ${event.input.path}`, 3.5);
			} else if (event.toolName === "bash" && typeof event.input.command === "string") {
				activeStore.recordEvent("recent_command", event.input.command.slice(0, 180), 2.5);
			}
		}

		const outcome = postReplaceToolResult(event, () => activeStore, {
			replaceTriggerBytes: cfg.replaceTriggerBytes,
			excludeTools: cfg.excludeTools,
			intentQuery,
		});

		switch (outcome.kind) {
			case "passthrough":
				return;
			case "indexed":
				promoteSearchTool();
				return {
					content: [{ type: "text", text: formatIndexedReplacement(outcome, event.toolName) }],
				};
		}
	});

	nycode.on("session_compact", () => {
		if (!currentConfig().enabled) return;
		compactPending = true;
	});

	nycode.on("before_agent_start", (event) => {
		const cfg = currentConfig();
		if (!cfg.enabled || !compactPending) return;
		compactPending = false;
		const candidates = store?.listEvents() ?? [];
		const indexedHandles = store?.sourceCount() ?? 0;
		if (candidates.length === 0 && indexedHandles === 0) return;

		const body = renderStateSnapshotBody(candidates, {
			budgetBytes: cfg.stateBudgetBytes,
			indexedHandles,
		});
		if (addPromptSection(event, "context_mode_state", body)) return;

		const block = renderStateSnapshot(candidates, {
			budgetBytes: cfg.stateBudgetBytes,
			indexedHandles,
		});
		return {
			message: {
				customType: "context-mode-state",
				content: block,
				display: false,
			},
		};
	});

	nycode.on("session_shutdown", () => {
		store?.closeAndCleanup();
		store = undefined;
		storeFailed = false;
		compactPending = false;
		toolPromoted = false;
		intentQuery = "";
	});
}
