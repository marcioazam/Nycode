/**
 * Client-side stepped microcompaction over SessionManager's append-only ContextEditEntry,
 * plus helpers for resolving Anthropic server-side context_management options.
 */

import type { AnthropicContextManagementConfig, ToolResultMessage } from "@nycode/ai";
import { contentText } from "@nycode/ai";
import type { SessionEntry, SessionManager, SessionProjection } from "../session-manager.ts";
import { buildSessionProjection } from "../session-manager.ts";
import type { ContextManagementSettings, MicrocompactSettings } from "../settings-schema.ts";
import { estimateProjectedContextTokens, estimateTokens } from "./compaction.ts";

export const CLEARED_TOOL_RESULT_MARKER =
	"[Old tool result content cleared — re-read file or re-run command if needed]";

export const DEFAULT_MICROCOMPACT_KEEP_RECENT_TOOL_USES = 5;
export const DEFAULT_MICROCOMPACT_MIN_SAVED_TOKENS = 20_000;
export const DEFAULT_MICROCOMPACT_TRIGGER_TOKENS = 100_000;
export const DEFAULT_MICROCOMPACT_COOLDOWN_TURNS = 4;
export const DEFAULT_MICROCOMPACT_WARM_CACHE_PRESSURE_RATIO = 0.75;
export const DEFAULT_ANTHROPIC_PREFIX_TTL_MS = 5 * 60 * 1000;

export const DEFAULT_MICROCOMPACT_ELIGIBLE_TOOLS: ReadonlySet<string> = new Set([
	"read",
	"bash",
	"powershell",
	"grep",
	"find",
	"ls",
	"web_fetch",
	"web_search",
]);

export const DEFAULT_MICROCOMPACT_EXCLUDE_TOOLS: readonly string[] = ["question", "plan_mode_complete", "memory"];

export type MicrocompactMode = "off" | "auto" | "server" | "client";

export interface MicrocompactConfig {
	mode: MicrocompactMode;
	triggerTokens: number;
	keepRecentToolUses: number;
	minSavedTokens: number;
	cooldownTurns: number;
	eligibleTools: ReadonlySet<string>;
	excludeTools: ReadonlySet<string>;
	includeMcpTools: boolean;
	warmCachePressureRatio: number;
	/** Allow clearing below triggerTokens when prompt cache TTL has already expired. */
	allowBelowTriggerWhenCacheExpired: boolean;
}

export interface MicrocompactEvaluationContext {
	api?: string;
	provider?: string;
	contextWindow?: number;
	/** Milliseconds since the previous assistant response refreshed the cache. */
	idleMs?: number;
	/** Prompt cache TTL in milliseconds (e.g. 5m or 1h). Defaults to 5m on Anthropic. */
	prefixTtlMs?: number;
	now?: number;
	turnsSinceLastEdit?: number;
	/** True when server-side Anthropic context_management is active for this session. */
	serverContextManagementActive?: boolean;
}

export interface MicrocompactEditTarget {
	entryId: string;
	toolCallId: string;
	toolName: string;
	estimatedTokensBefore: number;
	estimatedTokensAfter: number;
	savedTokens: number;
	replacementText: string;
}

export interface MicrocompactPlan {
	reason: "cache_expired" | "threshold_pressure";
	contextTokensBefore: number;
	savedTokensEstimate: number;
	edits: MicrocompactEditTarget[];
}

export interface MicrocompactApplyResult {
	appliedCount: number;
	savedTokensEstimate: number;
	editEntryIds: string[];
	reason: MicrocompactPlan["reason"];
}

function parseMicrocompactMode(raw: string | undefined): MicrocompactMode | undefined {
	switch (raw?.trim().toLowerCase()) {
		case "off":
		case "auto":
		case "server":
		case "client":
			return raw.trim().toLowerCase() as MicrocompactMode;
		default:
			return undefined;
	}
}

/** Resolve effective client-side microcompaction configuration from settings and env. */
export function resolveMicrocompactConfig(
	settings?: MicrocompactSettings,
	env: NodeJS.ProcessEnv = process.env,
): MicrocompactConfig {
	const mode = parseMicrocompactMode(env.NYCODE_MICROCOMPACT) ?? settings?.mode ?? "off";
	const excludeTools = new Set(settings?.excludeTools ?? DEFAULT_MICROCOMPACT_EXCLUDE_TOOLS);
	return {
		mode,
		triggerTokens: settings?.triggerTokens ?? DEFAULT_MICROCOMPACT_TRIGGER_TOKENS,
		keepRecentToolUses: settings?.keepRecentToolUses ?? DEFAULT_MICROCOMPACT_KEEP_RECENT_TOOL_USES,
		minSavedTokens: settings?.minSavedTokens ?? DEFAULT_MICROCOMPACT_MIN_SAVED_TOKENS,
		cooldownTurns: settings?.cooldownTurns ?? DEFAULT_MICROCOMPACT_COOLDOWN_TURNS,
		eligibleTools: DEFAULT_MICROCOMPACT_ELIGIBLE_TOOLS,
		excludeTools,
		includeMcpTools: settings?.includeMcpTools ?? false,
		warmCachePressureRatio: settings?.warmCachePressureRatio ?? DEFAULT_MICROCOMPACT_WARM_CACHE_PRESSURE_RATIO,
		allowBelowTriggerWhenCacheExpired: true,
	};
}

/** Build Anthropic wire `contextManagement` request config when enabled for Anthropic API models. */
export function buildAnthropicContextManagementConfig(options: {
	api?: string;
	microcompact?: MicrocompactSettings;
	contextManagement?: ContextManagementSettings;
	env?: NodeJS.ProcessEnv;
}): AnthropicContextManagementConfig | undefined {
	if (options.api !== "anthropic-messages") return undefined;
	const env = options.env ?? process.env;
	const mode = parseMicrocompactMode(env.NYCODE_MICROCOMPACT) ?? options.microcompact?.mode ?? "off";
	const cm = options.contextManagement;
	const serverEnabled = cm?.enabled ?? (mode === "server" || mode === "auto");
	if (!serverEnabled || mode === "off" || mode === "client") return undefined;

	const triggerTokens =
		cm?.triggerTokens ?? options.microcompact?.triggerTokens ?? DEFAULT_MICROCOMPACT_TRIGGER_TOKENS;
	const keepToolUses =
		cm?.keepToolUses ?? options.microcompact?.keepRecentToolUses ?? DEFAULT_MICROCOMPACT_KEEP_RECENT_TOOL_USES;
	const clearAtLeastTokens =
		cm?.clearAtLeastTokens ?? options.microcompact?.minSavedTokens ?? DEFAULT_MICROCOMPACT_MIN_SAVED_TOKENS;
	const excludeTools = cm?.excludeTools ??
		options.microcompact?.excludeTools ?? [...DEFAULT_MICROCOMPACT_EXCLUDE_TOOLS];

	const config: AnthropicContextManagementConfig = {
		clearToolUses: {
			triggerTokens,
			keepToolUses,
			clearAtLeastTokens,
			...(excludeTools.length > 0 ? { excludeTools } : {}),
			...(cm?.clearToolInputs !== undefined ? { clearToolInputs: cm.clearToolInputs } : {}),
		},
	};
	if (cm?.clearThinkingKeepTurns !== undefined) {
		config.clearThinking = { keepTurns: cm.clearThinkingKeepTurns };
	}
	if (cm?.serverCompaction === true) {
		config.compact = { triggerTokens: Math.max(triggerTokens, 150_000) };
	}
	return config;
}

function lastAssistantTimestamp(entries: readonly SessionEntry[]): number | undefined {
	for (let i = entries.length - 1; i >= 0; i--) {
		const entry = entries[i];
		if (entry.type === "message" && entry.message.role === "assistant") {
			return entry.message.timestamp;
		}
	}
	return undefined;
}

function countTurnsSinceLastContextEdit(entries: readonly SessionEntry[]): {
	hasPriorEdit: boolean;
	turnsSinceLastEdit: number;
} {
	let turns = 0;
	for (let i = entries.length - 1; i >= 0; i--) {
		const entry = entries[i];
		if (entry.type === "context_edit") {
			return { hasPriorEdit: true, turnsSinceLastEdit: turns };
		}
		if (entry.type === "message" && entry.message.role === "assistant") {
			turns += 1;
		}
	}
	return { hasPriorEdit: false, turnsSinceLastEdit: turns };
}

function isEligibleTool(toolName: string, config: MicrocompactConfig): boolean {
	if (config.excludeTools.has(toolName)) return false;
	if (config.eligibleTools.has(toolName)) return true;
	return config.includeMcpTools && toolName.startsWith("mcp__");
}

function isAlreadyCleared(message: ToolResultMessage): boolean {
	return contentText(message.content, "").trim() === CLEARED_TOOL_RESULT_MARKER;
}

/**
 * Compute a stepped microcompaction plan over the current active branch projection.
 * Returns `null` when microcompaction should not run (warm Anthropic cache below 75%,
 * below threshold, cooldown active, or savings below `minSavedTokens`).
 */
export function planMicrocompaction(
	branchEntries: SessionEntry[],
	config: MicrocompactConfig,
	evalCtx: MicrocompactEvaluationContext = {},
	precomputedProjection?: SessionProjection,
): MicrocompactPlan | null {
	if (config.mode === "off" || config.mode === "server") return null;

	const projection = precomputedProjection ?? buildSessionProjection(branchEntries);
	const contextTokens = estimateProjectedContextTokens(projection, branchEntries).tokens;

	const isAnthropic = evalCtx.api === "anthropic-messages" || evalCtx.provider === "anthropic";
	const now = evalCtx.now ?? Date.now();
	const lastTs = lastAssistantTimestamp(branchEntries);
	const idleMs = evalCtx.idleMs ?? (lastTs !== undefined ? Math.max(0, now - lastTs) : undefined);
	const prefixTtlMs = evalCtx.prefixTtlMs ?? (isAnthropic ? DEFAULT_ANTHROPIC_PREFIX_TTL_MS : undefined);
	const cacheWarm = idleMs !== undefined && prefixTtlMs !== undefined && idleMs < prefixTtlMs;
	const cacheExpired = idleMs !== undefined && prefixTtlMs !== undefined && idleMs >= prefixTtlMs;

	if (isAnthropic && cacheWarm) {
		const ratio = evalCtx.contextWindow && evalCtx.contextWindow > 0 ? contextTokens / evalCtx.contextWindow : 0;
		if (ratio < config.warmCachePressureRatio) return null;
		if (config.mode === "auto" && evalCtx.serverContextManagementActive === true) return null;
	}

	const meetsTrigger = contextTokens >= config.triggerTokens;
	if (!meetsTrigger && !(cacheExpired && config.allowBelowTriggerWhenCacheExpired)) {
		return null;
	}

	const reason: MicrocompactPlan["reason"] = cacheExpired ? "cache_expired" : "threshold_pressure";

	if (reason !== "cache_expired") {
		if (evalCtx.turnsSinceLastEdit !== undefined) {
			if (evalCtx.turnsSinceLastEdit < config.cooldownTurns) return null;
		} else {
			const editHistory = countTurnsSinceLastContextEdit(branchEntries);
			if (editHistory.hasPriorEdit && editHistory.turnsSinceLastEdit < config.cooldownTurns) return null;
		}
	}

	const editedTargetIds = new Set<string>();
	for (const entry of branchEntries) {
		if (entry.type === "context_edit") editedTargetIds.add(entry.targetId);
	}

	const activeToolResults: Array<{ entryId: string; message: ToolResultMessage }> = [];
	for (const projected of projection.entries) {
		if (projected.sourceEntry.type !== "message") continue;
		const projectedMsg = projected.messages[0];
		if (!projectedMsg || projectedMsg.role !== "toolResult") continue;
		activeToolResults.push({ entryId: projected.sourceEntry.id, message: projectedMsg });
	}

	const cutoff = Math.max(0, activeToolResults.length - config.keepRecentToolUses);
	if (cutoff === 0) return null;

	const replacementTokens = Math.ceil(CLEARED_TOOL_RESULT_MARKER.length / 4);
	const edits: MicrocompactEditTarget[] = [];
	let savedTokensEstimate = 0;

	for (let i = 0; i < cutoff; i++) {
		const { entryId, message } = activeToolResults[i];
		if (editedTargetIds.has(entryId) || isAlreadyCleared(message)) continue;
		if (!isEligibleTool(message.toolName, config)) continue;
		const tokensBefore = estimateTokens(message);
		const savedTokens = tokensBefore - replacementTokens;
		if (savedTokens <= 0) continue;
		edits.push({
			entryId,
			toolCallId: message.toolCallId,
			toolName: message.toolName,
			estimatedTokensBefore: tokensBefore,
			estimatedTokensAfter: replacementTokens,
			savedTokens,
			replacementText: CLEARED_TOOL_RESULT_MARKER,
		});
		savedTokensEstimate += savedTokens;
	}

	if (edits.length === 0 || savedTokensEstimate < config.minSavedTokens) {
		return null;
	}

	return {
		reason,
		contextTokensBefore: contextTokens,
		savedTokensEstimate,
		edits,
	};
}

/** Apply a microcompaction plan via SessionManager's append-only `appendContextEdit`. */
export function applyMicrocompaction(
	sessionManager: Pick<SessionManager, "appendContextEdit">,
	plan: MicrocompactPlan,
): MicrocompactApplyResult {
	const editEntryIds: string[] = [];
	for (const edit of plan.edits) {
		const id = sessionManager.appendContextEdit(edit.entryId, { content: edit.replacementText });
		editEntryIds.push(id);
	}
	return {
		appliedCount: editEntryIds.length,
		savedTokensEstimate: plan.savedTokensEstimate,
		editEntryIds,
		reason: plan.reason,
	};
}
