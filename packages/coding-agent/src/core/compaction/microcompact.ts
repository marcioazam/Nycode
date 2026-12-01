/**
 * Client-side stepped microcompaction over SessionManager's append-only ContextEditEntry,
 * plus helpers for resolving Anthropic server-side context_management options.
 *
 * The unified pruner of old tool results is the settings-driven stepped plan (`planMicrocompaction`,
 * `compaction.microcompact.mode` or `NYCODE_MICROCOMPACT=client|auto`): it runs only when the rewrite is paid back
 * (cache expired, pressure, or savings above the rewritten suffix) and the session leaves a pointer to the raw
 * text (`clearedNotice`). While it is on, the older eval-gated passes stand down (`isUnifiedPruningActive`):
 * the env opt-in deterministic pass below (`planMicrocompact`, `NYCODE_MICROCOMPACT=1`), shake,
 * `experimental.pruneToolResults` and read-supersede. Context-economy audit F-04.
 */

import type { AgentMessage } from "@nycode/agent-core";
import type { AnthropicContextManagementConfig, ToolResultMessage } from "@nycode/ai";
import { contentText } from "@nycode/ai";
import type { SessionEntry, SessionManager, SessionProjection } from "../session-manager.ts";
import { buildSessionProjection } from "../session-manager.ts";
import type { ContextManagementSettings, MicrocompactSettings } from "../settings-schema.ts";
import { estimateProjectedContextTokens, estimateTokens } from "./compaction.ts";

export const CLEARED_TOOL_RESULT_MARKER =
	"[Old tool result content cleared — re-read file or re-run command if needed]";

/** Every cleared-result text starts with this, with or without a pointer. */
const CLEARED_TOOL_RESULT_PREFIX = "[Old tool result content cleared";

/** What a pruned result shows the model when its raw text was kept on disk: the size and where to read it. */
export function clearedNotice(tokens: number, path: string): string {
	return `${CLEARED_TOOL_RESULT_PREFIX} (~${tokens} tokens). Full text: ${path} — read it if you need it again.]`;
}

/** Estimated size of a {@link clearedNotice}: what a pruned result still costs. */
const CLEARED_NOTICE_TOKENS = 40;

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
	/** `pays_rewrite`: warm cache below pressure, but the tokens removed outweigh the suffix written again. */
	reason: "cache_expired" | "threshold_pressure" | "pays_rewrite";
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

/** True when the unified pruner owns old tool results, so the other client-side passes stand down. */
export function isUnifiedPruningActive(settings?: MicrocompactSettings, env: NodeJS.ProcessEnv = process.env): boolean {
	const mode = parseMicrocompactMode(env.NYCODE_MICROCOMPACT) ?? settings?.mode ?? "off";
	return mode === "client" || mode === "auto";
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
	return contentText(message.content, "").startsWith(CLEARED_TOOL_RESULT_PREFIX);
}

/**
 * Compute a stepped microcompaction plan over the current active branch projection.
 * Returns `null` when microcompaction should not run: below threshold, cooldown active, savings below
 * `minSavedTokens`, or a warm Anthropic cache below 75% whose rewritten suffix outweighs the savings.
 *
 * The warm-cache rule: pruning rewrites everything after the earliest pruned result (1.25x of input instead of
 * the 0.05x of a cache read) and saves the removed tokens on every later request. With savings equal to the
 * rewritten suffix the rewrite is paid back after about 24 requests, so smaller savings never run on a warm cache.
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

	let mustPayRewrite = false;
	if (isAnthropic && cacheWarm) {
		if (config.mode === "auto" && evalCtx.serverContextManagementActive === true) return null;
		const ratio = evalCtx.contextWindow && evalCtx.contextWindow > 0 ? contextTokens / evalCtx.contextWindow : 0;
		mustPayRewrite = ratio < config.warmCachePressureRatio;
	}

	const meetsTrigger = contextTokens >= config.triggerTokens;
	if (!meetsTrigger && !(cacheExpired && config.allowBelowTriggerWhenCacheExpired)) {
		return null;
	}

	const reason: MicrocompactPlan["reason"] = cacheExpired
		? "cache_expired"
		: mustPayRewrite
			? "pays_rewrite"
			: "threshold_pressure";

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

	const activeToolResults: Array<{ entryId: string; message: ToolResultMessage; tokensAfter: number }> = [];
	// Newest first, so each result knows how many tokens follow it; put back in conversation order below.
	let tokensAfter = 0;
	for (let i = projection.entries.length - 1; i >= 0; i--) {
		const projected = projection.entries[i];
		const projectedMsg = projected.messages[0];
		if (projected.sourceEntry.type === "message" && projectedMsg?.role === "toolResult") {
			activeToolResults.push({ entryId: projected.sourceEntry.id, message: projectedMsg, tokensAfter });
		}
		for (const message of projected.messages) tokensAfter += estimateTokens(message);
	}
	activeToolResults.reverse();

	const cutoff = Math.max(0, activeToolResults.length - config.keepRecentToolUses);
	if (cutoff === 0) return null;

	const replacementTokens = CLEARED_NOTICE_TOKENS;
	const edits: MicrocompactEditTarget[] = [];
	let savedTokensEstimate = 0;
	let tokensAfterEarliestEdit = 0;

	for (let i = 0; i < cutoff; i++) {
		const { entryId, message } = activeToolResults[i];
		if (editedTargetIds.has(entryId) || isAlreadyCleared(message)) continue;
		if (!isEligibleTool(message.toolName, config)) continue;
		const tokensBefore = estimateTokens(message);
		const savedTokens = tokensBefore - replacementTokens;
		if (savedTokens <= 0) continue;
		if (edits.length === 0) tokensAfterEarliestEdit = activeToolResults[i].tokensAfter;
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
	// The suffix written again is what follows the earliest pruned result, minus what the later edits remove.
	const rewrittenTokens = tokensAfterEarliestEdit - (savedTokensEstimate - edits[0].savedTokens);
	if (mustPayRewrite && savedTokensEstimate < rewrittenTokens) return null;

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

/*
 * Deterministic microcompact (ZCode audit finding 08).
 *
 * Problem: most of a long coding session's context is old `read`/`bash`/`grep` output the model
 * processed many turns ago. Waiting until the window is nearly full means paying a full LLM summary.
 *
 * Microcompact replaces the content of old, large, successful text tool results with a short marker
 * through `context_edit` entries (reversible: the raw JSONL keeps the original). It runs only when
 * the rewrite is cheap for the prompt cache: after the provider cache has expired (idle longer than
 * its TTL), or just below the compaction threshold, where a full compaction would rewrite the whole
 * prefix anyway. The last KEEP_RECENT_TOOL_GROUPS assistant tool-call groups stay intact, as do
 * errors and results with images.
 */

export const MICROCOMPACT_CLEARED_TEXT = "[Old tool result content cleared]";
export const KEEP_RECENT_TOOL_GROUPS = 5;
/** Smallest total saving worth a context edit (and, under pressure, a prefix rewrite). */
export const MIN_TOTAL_SAVED_TOKENS = 256;
/** Results this small are left alone: clearing them saves less than the edit entry costs to read. */
const MIN_RESULT_TOKENS = 64;
/** Pressure line: min(90% of the compaction threshold, threshold - PRESSURE_MARGIN_TOKENS). */
const PRESSURE_RATIO = 0.9;
const PRESSURE_MARGIN_TOKENS = 2000;

const ELIGIBLE_TOOLS = new Set([
	"read",
	"bash",
	"powershell",
	"grep",
	"find",
	"ls",
	"edit",
	"write",
	"web_fetch",
	"web_search",
]);

/** One planned context edit: replace the content of `targetId` with the cleared marker. */
export interface MicrocompactEdit {
	targetId: string;
	savedTokens: number;
}

/** Why microcompact may run now. */
export type MicrocompactTrigger =
	| { kind: "idle"; idleMs: number }
	| { kind: "pressure"; tokens: number }
	| { kind: "none" };

/** Whether microcompact is enabled: `NYCODE_MICROCOMPACT=1` (default off until evaluated). */
export function isMicrocompactEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
	return env.NYCODE_MICROCOMPACT === "1";
}

/**
 * Decide whether the cache state or context pressure makes a rewrite cheap now.
 * `cacheTtlMs` undefined means the model has no prompt cache: idle never matters, only pressure.
 */
export function microcompactTrigger(params: {
	branch: SessionEntry[];
	now: number;
	cacheTtlMs: number | undefined;
	contextTokens: number;
	contextWindow: number;
	reserveTokens: number;
}): MicrocompactTrigger {
	const threshold = params.contextWindow - params.reserveTokens;
	if (threshold > 0) {
		const pressureLine = Math.min(Math.floor(threshold * PRESSURE_RATIO), threshold - PRESSURE_MARGIN_TOKENS);
		if (params.contextTokens >= pressureLine) return { kind: "pressure", tokens: params.contextTokens };
	}
	if (params.cacheTtlMs === undefined) return { kind: "none" };
	const lastRequestAt = lastProviderRequestAt(params.branch);
	if (lastRequestAt === undefined) return { kind: "none" };
	const idleMs = params.now - lastRequestAt;
	return idleMs > params.cacheTtlMs ? { kind: "idle", idleMs } : { kind: "none" };
}

/** Time of the newest request that refreshed the provider cache: an assistant response or a cache-warming usage entry. */
function lastProviderRequestAt(branch: SessionEntry[]): number | undefined {
	for (let i = branch.length - 1; i >= 0; i--) {
		const entry = branch[i];
		if (entry.type === "message" && entry.message.role === "assistant") return entry.message.timestamp;
		if (entry.type === "usage") return new Date(entry.timestamp).getTime();
	}
	return undefined;
}

/** Plan the context edits for `projection`; empty when the total saving is below MIN_TOTAL_SAVED_TOKENS. */
export function planMicrocompact(projection: SessionProjection): MicrocompactEdit[] {
	const protectedCallIds = recentToolCallIds(projection.messages);
	const markerTokens = Math.ceil(MICROCOMPACT_CLEARED_TEXT.length / 4);
	const edits: MicrocompactEdit[] = [];
	let total = 0;
	for (const entry of projection.entries) {
		if (entry.sourceEntry.type !== "message" || entry.messages.length !== 1) continue;
		const message = entry.messages[0];
		if (message.role !== "toolResult" || message.isError || protectedCallIds.has(message.toolCallId)) continue;
		if (!ELIGIBLE_TOOLS.has(message.toolName)) continue;
		if (message.content.some((block) => block.type !== "text")) continue;
		if (
			message.content.length === 1 &&
			message.content[0].type === "text" &&
			message.content[0].text === MICROCOMPACT_CLEARED_TEXT
		) {
			continue;
		}
		const tokens = estimateTokens(message);
		if (tokens < MIN_RESULT_TOKENS) continue;
		const savedTokens = tokens - markerTokens;
		edits.push({ targetId: entry.sourceEntry.id, savedTokens });
		total += savedTokens;
	}
	return total >= MIN_TOTAL_SAVED_TOKENS ? edits : [];
}

/** Tool call IDs of the newest KEEP_RECENT_TOOL_GROUPS assistant messages that called tools. */
function recentToolCallIds(messages: AgentMessage[]): Set<string> {
	const ids = new Set<string>();
	let groups = 0;
	for (let i = messages.length - 1; i >= 0 && groups < KEEP_RECENT_TOOL_GROUPS; i--) {
		const message = messages[i];
		if (message.role !== "assistant") continue;
		const calls = message.content.filter((block) => block.type === "toolCall");
		if (calls.length === 0) continue;
		for (const call of calls) ids.add(call.id);
		groups++;
	}
	return ids;
}
