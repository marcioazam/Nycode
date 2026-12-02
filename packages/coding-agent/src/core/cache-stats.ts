import type { AnthropicContextManagementDiagnostic, AssistantMessage } from "@nycode/ai";
import type { SessionEntry } from "./session-manager.ts";

/**
 * Prompt-cache TTL: idle gaps longer than this are worth mentioning as the
 * likely cause of a miss. Anthropic's default cache TTL is 5 minutes.
 */
export const CACHE_TTL_MS = 5 * 60 * 1000;

/** Per-turn misses at or below this are cache breakpoint granularity noise. */
const NOISE_FLOOR_TOKENS = 1024;

/** Probable cause of a prompt-cache miss on a turn. */
export type CacheMissCause =
	| "ttl_expired"
	| "model_changed"
	| "system_prompt_changed"
	| "tools_changed"
	| "thinking_changed"
	| "prefix_mutated";

/** A counted cache miss on a single assistant message. */
export interface CacheMiss {
	/** Prompt tokens that were in the previous turn's prompt but not read from cache. */
	missedTokens: number;
	/** Extra dollars paid vs. a full cache hit; 0 when pricing is unknown. */
	missedCost: number;
	/** Milliseconds since the previous request (which last refreshed the cache). */
	idleMs: number;
	/** True when the model changed relative to the previous request. */
	modelChanged: boolean;
	/** Classified cause of this cache miss. */
	cause: CacheMissCause;
}

export interface CacheWasteTotals {
	missedTokens: number;
	missedCost: number;
	/** Number of counted misses (turns above the noise floor). */
	missCount: number;
	/** Number of intentional context rewrites (compaction, branch summary, context_edit, or server context_management edits). */
	expectedRebuilds: number;
	/** Cause of the most recent counted miss, if any. */
	lastMissCause?: CacheMissCause;
}

export interface PromptCacheSummary extends CacheWasteTotals {
	/** Cumulative cache hit rate across assistant turns (0..1), or undefined when no cacheable tokens were seen. */
	hitRate?: number;
}

/** Minimal pricing lookup, satisfied by ModelRuntime. Cost is $/million tokens. */
export interface ModelPriceSource {
	getModel(provider: string, modelId: string): { cost: { cacheRead: number } } | undefined;
}

/** The last request seen by the scan; everything in its prompt should be cached. */
interface PreviousRequest {
	promptTokens: number;
	modelKey: string;
	timestamp: number;
	/**
	 * Sticky: some earlier request in this scan segment reported cache activity.
	 * Distinguishes a total miss on a cache-read-only provider (OpenAI-style,
	 * writes unreported) from a provider that never reports caching at all.
	 */
	reportedCache: boolean;
}

/**
 * Compute the cache miss for one assistant message relative to the previous
 * request. Returns undefined when nothing is counted: first turn, after a
 * reset, no cache activity ever reported (provider without cache support), or
 * miss below the noise floor.
 */
function detectMiss(
	prev: PreviousRequest | undefined,
	message: AssistantMessage,
	models: ModelPriceSource,
): CacheMiss | undefined {
	const usage = message.usage;
	const promptTokens = usage.input + usage.cacheRead + usage.cacheWrite;
	// A zero-cache turn only counts when cache activity was reported before:
	// on cache-read-only providers that is a total miss, while on providers
	// that never report caching it means nothing.
	if (!prev || promptTokens <= 0 || (usage.cacheRead + usage.cacheWrite === 0 && !prev.reportedCache)) {
		return undefined;
	}

	const missedTokens = Math.min(prev.promptTokens, promptTokens) - usage.cacheRead;
	if (missedTokens <= NOISE_FLOOR_TOKENS) return undefined;

	// Extra cost = missed tokens billed at the actual paid rate (input/cacheWrite,
	// incl. write premium) instead of the cache-read rate. Missed tokens can only
	// land in the input or cacheWrite buckets, so the paid rate comes straight
	// from this message's own cost breakdown.
	const paidTokens = usage.input + usage.cacheWrite;
	const paidPerToken = paidTokens > 0 ? (usage.cost.input + usage.cost.cacheWrite) / paidTokens : 0;
	const readPerToken =
		usage.cacheRead > 0
			? usage.cost.cacheRead / usage.cacheRead
			: (models.getModel(message.provider, message.model)?.cost.cacheRead ?? 0) / 1_000_000;

	const idleMs = Math.max(0, message.timestamp - prev.timestamp);
	const modelChanged = `${message.provider}/${message.model}` !== prev.modelKey;
	const cause: CacheMissCause = modelChanged
		? "model_changed"
		: idleMs >= CACHE_TTL_MS
			? "ttl_expired"
			: "prefix_mutated";

	return {
		missedTokens,
		missedCost: missedTokens * Math.max(0, paidPerToken - readPerToken),
		idleMs,
		modelChanged,
		cause,
	};
}

function asPreviousRequest(message: AssistantMessage, reportedCache: boolean): PreviousRequest | undefined {
	const usage = message.usage;
	const promptTokens = usage.input + usage.cacheRead + usage.cacheWrite;
	if (promptTokens <= 0) return undefined;
	return {
		promptTokens,
		modelKey: `${message.provider}/${message.model}`,
		timestamp: message.timestamp,
		reportedCache: reportedCache || usage.cacheRead + usage.cacheWrite > 0,
	};
}

/** Whether an assistant message had server-side Anthropic context_management edits applied. */
function hasAppliedContextManagementEdits(message: AssistantMessage): boolean {
	if (!message.diagnostics || message.diagnostics.length === 0) return false;
	for (const diagnostic of message.diagnostics) {
		if (diagnostic.type !== "anthropic_context_management") continue;
		const typed = diagnostic as AnthropicContextManagementDiagnostic;
		if (Array.isArray(typed.appliedEdits) && typed.appliedEdits.length > 0) return true;
		const detailsEdits = diagnostic.details?.appliedEdits;
		if (Array.isArray(detailsEdits) && detailsEdits.length > 0) return true;
	}
	return false;
}

function scan(
	entries: readonly SessionEntry[],
	models: ModelPriceSource,
): {
	prev: PreviousRequest | undefined;
	totals: CacheWasteTotals;
	misses: Map<AssistantMessage, CacheMiss>;
	promptTokensTotal: number;
	cacheReadTotal: number;
} {
	let prev: PreviousRequest | undefined;
	const totals: CacheWasteTotals = { missedTokens: 0, missedCost: 0, missCount: 0, expectedRebuilds: 0 };
	const misses = new Map<AssistantMessage, CacheMiss>();
	let promptTokensTotal = 0;
	let cacheReadTotal = 0;

	for (const entry of entries) {
		if (entry.type === "compaction" || entry.type === "branch_summary" || entry.type === "context_edit") {
			// The context legitimately changed (compaction, branch summary, or local microcompact);
			// the next turn's prompt is intentionally rewritten rather than an unexpected miss.
			// Model switches are NOT exempt: they re-bill the full prompt and should be counted.
			if (prev !== undefined) {
				totals.expectedRebuilds += 1;
				prev = undefined;
			}
			continue;
		}
		if (entry.type === "usage" && entry.kind === "cache_warm") {
			const promptTokens = entry.usage.input + entry.usage.cacheRead + entry.usage.cacheWrite;
			if (promptTokens > 0) {
				prev = {
					promptTokens,
					modelKey: `${entry.provider}/${entry.model}`,
					timestamp: Date.parse(entry.timestamp),
					reportedCache: true,
				};
			}
		} else if (entry.type === "message" && entry.message.role === "assistant") {
			const u = entry.message.usage;
			const turnPrompt = u.input + u.cacheRead + u.cacheWrite;
			if (turnPrompt > 0) {
				promptTokensTotal += turnPrompt;
				cacheReadTotal += u.cacheRead;
			}
			const reportedCacheBefore = prev?.reportedCache ?? false;
			if (hasAppliedContextManagementEdits(entry.message)) {
				if (prev !== undefined) {
					totals.expectedRebuilds += 1;
					prev = undefined;
				}
			}
			const miss = detectMiss(prev, entry.message, models);
			if (miss) {
				totals.missedTokens += miss.missedTokens;
				totals.missedCost += miss.missedCost;
				totals.missCount += 1;
				totals.lastMissCause = miss.cause;
				misses.set(entry.message, miss);
			}
			prev = asPreviousRequest(entry.message, reportedCacheBefore) ?? prev;
		}
	}
	return { prev, totals, misses, promptTokensTotal, cacheReadTotal };
}

/**
 * Cumulative cache waste across a session: prompt tokens that should have been
 * cache reads (they were in the previous turn's prompt) but were re-billed.
 */
export function computeCacheWaste(entries: readonly SessionEntry[], models: ModelPriceSource): CacheWasteTotals {
	return scan(entries, models).totals;
}

/** Cumulative prompt-cache hit rate, waste totals, and most recent miss cause. */
export function computePromptCacheSummary(
	entries: readonly SessionEntry[],
	models: ModelPriceSource,
): PromptCacheSummary {
	const scanned = scan(entries, models);
	return {
		...scanned.totals,
		hitRate: scanned.promptTokensTotal > 0 ? scanned.cacheReadTotal / scanned.promptTokensTotal : undefined,
	};
}

/**
 * All counted cache misses across a session, keyed by the assistant message
 * (by reference) that paid for them. Used to re-derive transcript notices when
 * rebuilding the chat from entries (resume, post-compaction rebuild).
 */
export function collectCacheMisses(
	entries: SessionEntry[],
	models: ModelPriceSource,
): Map<AssistantMessage, CacheMiss> {
	return scan(entries, models).misses;
}

/**
 * Detect a cache miss on a just-completed assistant message.
 * `entries` must not yet contain `message` (message_end fires before persistence).
 */
export function detectCacheMiss(
	entries: SessionEntry[],
	message: AssistantMessage,
	models: ModelPriceSource,
): CacheMiss | undefined {
	if (hasAppliedContextManagementEdits(message)) return undefined;
	return detectMiss(scan(entries, models).prev, message, models);
}

/**
 * Prompt tokens the next request re-reads uncached if the user switches to `nextModelKey`
 * (`provider/model`) now, or undefined when the switch loses no warm cache. The prompt cache is per model.
 */
export function modelSwitchCacheLoss(
	entries: readonly SessionEntry[],
	nextModelKey: string,
	now: number,
): number | undefined {
	for (let i = entries.length - 1; i >= 0; i--) {
		const entry = entries[i];
		if (entry.type !== "message" || entry.message.role !== "assistant") continue;
		const last = asPreviousRequest(entry.message, false);
		// shortcut: assumes the 5 min messages TTL, so a switch after an idle cache warmer kept it alive gets no notice; read cache_warm usage entries if that matters.
		if (!last?.reportedCache || last.modelKey === nextModelKey || now - last.timestamp >= CACHE_TTL_MS) {
			return undefined;
		}
		return last.promptTokens > NOISE_FLOOR_TOKENS ? last.promptTokens : undefined;
	}
	return undefined;
}
