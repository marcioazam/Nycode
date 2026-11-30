/**
 * CompletionOutbox and TurnGroupJoin:
 * - Coalesces completions of background runs launched in the same turn group (200 ms debounce /
 *   group timeout + straggler window) so N background runs wake the parent once instead of N times.
 * - Provides deterministic drain for `agent_before_settle` in headless (`-p` / `--mode json`) mode.
 */

export interface CompletionOutboxEntry {
	readonly runId: string;
	readonly agent: string;
	readonly state: string;
	readonly text: string;
	readonly turnGroupId?: string;
	readonly completedAt: number;
}

export interface TurnGroupOptions {
	/** Debounce window before flushing ungrouped or partially completed runs (default: 200 ms). */
	readonly debounceMs?: number;
	/** Hard maximum wait for a turn group before flushing partial results (default: 30_000 ms). */
	readonly groupTimeoutMs?: number;
	/** Coalescing window for late stragglers arriving after a group flushed (default: 15_000 ms). */
	readonly stragglerWindowMs?: number;
}

export interface FlushedBatch {
	readonly reason: "group_complete" | "debounce" | "group_timeout" | "straggler" | "drain";
	readonly turnGroupId?: string;
	readonly entries: readonly CompletionOutboxEntry[];
	readonly text: string;
}

interface ActiveGroup {
	readonly groupId: string;
	readonly expectedRunIds: Set<string>;
	readonly completed: CompletionOutboxEntry[];
	readonly createdAt: number;
	groupTimer?: ReturnType<typeof setTimeout>;
	stragglerTimer?: ReturnType<typeof setTimeout>;
	flushedOnce: boolean;
}

export function formatCoalescedBatch(entries: readonly CompletionOutboxEntry[]): string {
	if (entries.length === 1) return entries[0].text;
	const header = `${entries.length} background subagent runs completed:`;
	const sections = entries.map(
		(entry, index) =>
			`[${index + 1}/${entries.length}] ${entry.agent} (${entry.runId}, ${entry.state}):\n${entry.text}`,
	);
	return `${header}\n\n${sections.join("\n\n")}`;
}

/**
 * Coalesces background subagent completions per turn group and supports deterministic drain
 * at `agent_before_settle` in headless sessions.
 */
export class CompletionOutbox {
	private readonly debounceMs: number;
	private readonly groupTimeoutMs: number;
	private readonly stragglerWindowMs: number;
	private readonly onFlush: (batch: FlushedBatch) => void;
	private readonly groups = new Map<string, ActiveGroup>();
	private readonly runToGroup = new Map<string, string>();
	private readonly ungrouped: CompletionOutboxEntry[] = [];
	private debounceTimer?: ReturnType<typeof setTimeout>;

	constructor(onFlush: (batch: FlushedBatch) => void, options: TurnGroupOptions = {}) {
		this.onFlush = onFlush;
		this.debounceMs = options.debounceMs ?? 200;
		this.groupTimeoutMs = options.groupTimeoutMs ?? 30_000;
		this.stragglerWindowMs = options.stragglerWindowMs ?? 15_000;
	}

	/** Register a batch of background run IDs spawned in the same turn so their completions join together. */
	registerGroup(groupId: string, runIds: readonly string[]): void {
		if (!groupId || runIds.length === 0) return;
		let group = this.groups.get(groupId);
		if (!group) {
			group = {
				groupId,
				expectedRunIds: new Set<string>(),
				completed: [],
				createdAt: Date.now(),
				flushedOnce: false,
			};
			this.groups.set(groupId, group);
		}
		for (const id of runIds) {
			group.expectedRunIds.add(id);
			this.runToGroup.set(id, groupId);
		}
		if (!group.groupTimer && !group.flushedOnce && this.groupTimeoutMs > 0) {
			const target = group;
			target.groupTimer = setTimeout(() => {
				target.groupTimer = undefined;
				this.flushGroup(target, "group_timeout");
			}, this.groupTimeoutMs);
			target.groupTimer.unref?.();
		}
	}

	/** Add a single run ID to an existing or new turn group. */
	addRunToGroup(groupId: string, runId: string): void {
		this.registerGroup(groupId, [runId]);
	}

	/** Enqueue a completed background run into the outbox. */
	enqueue(entry: CompletionOutboxEntry): void {
		const groupId = entry.turnGroupId ?? this.runToGroup.get(entry.runId);
		if (groupId) {
			const group = this.groups.get(groupId);
			if (group) {
				group.completed.push(entry);
				group.expectedRunIds.delete(entry.runId);
				this.runToGroup.delete(entry.runId);
				if (group.expectedRunIds.size === 0) {
					this.flushGroup(group, group.flushedOnce ? "straggler" : "group_complete");
					this.groups.delete(groupId);
					return;
				}
				if (group.flushedOnce) {
					this.armStragglerTimer(group);
				}
				return;
			}
		}

		this.ungrouped.push(entry);
		this.armDebounce();
	}

	/** Number of buffered completions awaiting flush or headless drain. */
	pendingCount(): number {
		let count = this.ungrouped.length;
		for (const group of this.groups.values()) {
			count += group.completed.length;
		}
		return count;
	}

	hasPending(): boolean {
		return this.pendingCount() > 0;
	}

	/** Immediately flush all buffered completions (for `turn_end` or explicit flush). */
	flushNow(reason: FlushedBatch["reason"] = "debounce"): FlushedBatch | undefined {
		const collected = this.collectAllEntries();
		if (collected.length === 0) return undefined;
		const batch: FlushedBatch = {
			reason,
			entries: collected,
			text: formatCoalescedBatch(collected),
		};
		this.onFlush(batch);
		return batch;
	}

	/**
	 * Drain all buffered completions without invoking `onFlush`, returning them directly
	 * for headless `agent_before_settle` injection.
	 */
	drainForBeforeSettle(): FlushedBatch | undefined {
		const collected = this.collectAllEntries();
		if (collected.length === 0) return undefined;
		return {
			reason: "drain",
			entries: collected,
			text: formatCoalescedBatch(collected),
		};
	}

	/** Cancel all timers and clear state. */
	dispose(): void {
		if (this.debounceTimer) {
			clearTimeout(this.debounceTimer);
			this.debounceTimer = undefined;
		}
		for (const group of this.groups.values()) {
			if (group.groupTimer) clearTimeout(group.groupTimer);
			if (group.stragglerTimer) clearTimeout(group.stragglerTimer);
		}
		this.groups.clear();
		this.runToGroup.clear();
		this.ungrouped.length = 0;
	}

	private armDebounce(): void {
		if (this.debounceTimer) clearTimeout(this.debounceTimer);
		this.debounceTimer = setTimeout(() => {
			this.debounceTimer = undefined;
			if (this.ungrouped.length === 0) return;
			const entries = this.ungrouped.splice(0);
			this.onFlush({
				reason: "debounce",
				entries,
				text: formatCoalescedBatch(entries),
			});
		}, this.debounceMs);
		this.debounceTimer.unref?.();
	}

	private armStragglerTimer(group: ActiveGroup): void {
		if (group.stragglerTimer) clearTimeout(group.stragglerTimer);
		const delay = Math.min(this.debounceMs, this.stragglerWindowMs);
		group.stragglerTimer = setTimeout(() => {
			group.stragglerTimer = undefined;
			this.flushGroup(group, "straggler");
			if (group.expectedRunIds.size === 0) {
				this.groups.delete(group.groupId);
			}
		}, delay);
		group.stragglerTimer.unref?.();
	}

	private flushGroup(group: ActiveGroup, reason: FlushedBatch["reason"]): void {
		if (group.groupTimer) {
			clearTimeout(group.groupTimer);
			group.groupTimer = undefined;
		}
		if (group.stragglerTimer) {
			clearTimeout(group.stragglerTimer);
			group.stragglerTimer = undefined;
		}
		group.flushedOnce = true;
		if (group.completed.length === 0) return;
		const entries = group.completed.splice(0);
		this.onFlush({
			reason,
			turnGroupId: group.groupId,
			entries,
			text: formatCoalescedBatch(entries),
		});
	}

	private collectAllEntries(): CompletionOutboxEntry[] {
		if (this.debounceTimer) {
			clearTimeout(this.debounceTimer);
			this.debounceTimer = undefined;
		}
		const collected = this.ungrouped.splice(0);
		for (const [groupId, group] of this.groups.entries()) {
			if (group.groupTimer) {
				clearTimeout(group.groupTimer);
				group.groupTimer = undefined;
			}
			if (group.stragglerTimer) {
				clearTimeout(group.stragglerTimer);
				group.stragglerTimer = undefined;
			}
			if (group.completed.length > 0) {
				collected.push(...group.completed.splice(0));
				group.flushedOnce = true;
			}
			if (group.expectedRunIds.size === 0) {
				this.groups.delete(groupId);
			}
		}
		return collected;
	}
}

/** Alias exporting the turn-group joiner role explicitly. */
export const TurnGroupJoin = CompletionOutbox;
