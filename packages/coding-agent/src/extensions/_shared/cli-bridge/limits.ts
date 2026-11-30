/**
 * Session cost / wall-time / idle-time guardrails and prompt-cache busting tracker
 * for optional external CLI bridges.
 */

export interface CliBridgeLimits {
	readonly maxSessionCostUsd: number;
	readonly maxWallMinutes: number;
	readonly idleTimeoutMs: number;
	readonly allowProjectConfig: false;
}

export type CliBridgeGuardVerdict =
	| { readonly kind: "continue" }
	| { readonly kind: "stop"; readonly reason: "cost_limit" | "wall_timeout" | "idle_timeout" };

export const DEFAULT_CLI_BRIDGE_LIMITS: CliBridgeLimits = Object.freeze({
	maxSessionCostUsd: 10,
	maxWallMinutes: 30,
	idleTimeoutMs: 120_000,
	allowProjectConfig: false,
});

/** Deterministic limit evaluator enforcing cost, wall-clock, and idle caps on a CLI bridge session. */
export class CliBridgeLimitController {
	private readonly limits: CliBridgeLimits;
	private readonly startedAtMs: number;
	private lastActivityMs: number;
	private totalCostUsd = 0;

	constructor(limits: CliBridgeLimits = DEFAULT_CLI_BRIDGE_LIMITS, startedAtMs: number = Date.now()) {
		this.limits = limits;
		this.startedAtMs = startedAtMs;
		this.lastActivityMs = startedAtMs;
	}

	recordCost(deltaUsd: number): void {
		if (Number.isFinite(deltaUsd) && deltaUsd > 0) {
			this.totalCostUsd += deltaUsd;
		}
	}

	recordActivity(nowMs: number = Date.now()): void {
		if (Number.isFinite(nowMs) && nowMs > this.lastActivityMs) {
			this.lastActivityMs = nowMs;
		}
	}

	getTotalCostUsd(): number {
		return this.totalCostUsd;
	}

	evaluate(nowMs: number = Date.now()): CliBridgeGuardVerdict {
		if (this.totalCostUsd >= this.limits.maxSessionCostUsd) {
			return { kind: "stop", reason: "cost_limit" };
		}
		const wallLimitMs = this.limits.maxWallMinutes * 60_000;
		if (nowMs - this.startedAtMs >= wallLimitMs) {
			return { kind: "stop", reason: "wall_timeout" };
		}
		if (nowMs - this.lastActivityMs >= this.limits.idleTimeoutMs) {
			return { kind: "stop", reason: "idle_timeout" };
		}
		return { kind: "continue" };
	}
}

export interface CacheBustNotice {
	readonly kind: "cache_bust_detected";
	readonly turnIndex: number;
	readonly droppedMessages: number;
	readonly reason: "ephemeral_messages_dropped" | "prefix_mutated";
	readonly suspectExtensions: readonly string[];
}

/**
 * Tracks persisted message count and prefix fingerprint across consecutive turns to detect
 * extensions that inject ephemeral non-persisted messages between turns and silently bust the prompt cache.
 */
export class CacheBustTracker {
	private lastPersistedCount: number | undefined;
	private lastPrefixFingerprint: string | undefined;
	private readonly recorded: CacheBustNotice[] = [];

	/** Record the persisted message count and prefix hash at the end of a turn. */
	recordTurnEnd(persistedMessageCount: number, prefixFingerprint: string): void {
		this.lastPersistedCount = persistedMessageCount;
		this.lastPrefixFingerprint = prefixFingerprint;
	}

	/**
	 * Compare the next turn's actual message count and prefix fingerprint against the prior turn_end.
	 * Returns a {@link CacheBustNotice} when ephemeral messages were dropped or the cached prefix mutated.
	 */
	observeNextTurnStart(
		turnIndex: number,
		actualMessageCount: number,
		prefixFingerprint: string,
		suspectExtensions: readonly string[] = [],
	): CacheBustNotice | undefined {
		if (this.lastPersistedCount === undefined || this.lastPrefixFingerprint === undefined) {
			return undefined;
		}
		if (actualMessageCount < this.lastPersistedCount) {
			const notice: CacheBustNotice = {
				kind: "cache_bust_detected",
				turnIndex,
				droppedMessages: this.lastPersistedCount - actualMessageCount,
				reason: "ephemeral_messages_dropped",
				suspectExtensions: [...suspectExtensions],
			};
			this.recorded.push(notice);
			return notice;
		}
		if (prefixFingerprint !== this.lastPrefixFingerprint) {
			const notice: CacheBustNotice = {
				kind: "cache_bust_detected",
				turnIndex,
				droppedMessages: 0,
				reason: "prefix_mutated",
				suspectExtensions: [...suspectExtensions],
			};
			this.recorded.push(notice);
			return notice;
		}
		return undefined;
	}

	notices(): readonly CacheBustNotice[] {
		return [...this.recorded];
	}

	reset(): void {
		this.lastPersistedCount = undefined;
		this.lastPrefixFingerprint = undefined;
		this.recorded.length = 0;
	}
}
