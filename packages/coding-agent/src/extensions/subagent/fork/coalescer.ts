/**
 * Debounced notification coalescer for background subagent completions.
 *
 * Groups multiple completions arriving close in time (or while the parent turn is busy)
 * into a single `subagent-background` message so N background children wake the parent
 * model once instead of triggering N sequential turns.
 */

export const DEFAULT_COALESCE_DEBOUNCE_MS = 500;
export const DEFAULT_COALESCE_MAX_WAIT_MS = 1500;

export interface CoalescedNotification {
	id: string;
	agent: string;
	state: string;
	content: string;
	triggerTurn: boolean;
}

export interface NotificationCoalescerOptions {
	debounceMs?: number;
	maxWaitMs?: number;
	onFlush: (items: CoalescedNotification[]) => void;
}

/** Resolve debounce window from NYCODE_SUBAGENT_COALESCE_MS (0 disables coalescing). */
export function resolveCoalesceDebounceMs(env: Record<string, string | undefined> = process.env): number {
	const raw = env.NYCODE_SUBAGENT_COALESCE_MS;
	if (raw === undefined || raw.trim() === "") return DEFAULT_COALESCE_DEBOUNCE_MS;
	const parsed = Number(raw);
	if (!Number.isFinite(parsed) || parsed < 0) return DEFAULT_COALESCE_DEBOUNCE_MS;
	return Math.floor(parsed);
}

/** Combine 1..N notifications into one message body. A single item keeps its exact body. */
export function formatCoalescedNotifications(items: readonly CoalescedNotification[]): string {
	if (items.length === 0) return "";
	if (items.length === 1) return items[0].content;
	return items
		.map((item) => `[Subagent ${item.id} (${item.agent}): ${item.state}]\n${item.content}`)
		.join("\n\n---\n\n");
}

export class NotificationCoalescer {
	private readonly debounceMs: number;
	private readonly maxWaitMs: number;
	private readonly onFlush: (items: CoalescedNotification[]) => void;
	private pending: CoalescedNotification[] = [];
	private busy = false;
	private debounceTimer: ReturnType<typeof setTimeout> | undefined;
	private maxWaitTimer: ReturnType<typeof setTimeout> | undefined;

	constructor(options: NotificationCoalescerOptions) {
		this.debounceMs = options.debounceMs ?? DEFAULT_COALESCE_DEBOUNCE_MS;
		this.maxWaitMs = Math.max(this.debounceMs, options.maxWaitMs ?? DEFAULT_COALESCE_MAX_WAIT_MS);
		this.onFlush = options.onFlush;
	}

	get pendingCount(): number {
		return this.pending.length;
	}

	/** Mark whether the parent session is currently executing a turn. */
	setBusy(busy: boolean): void {
		this.busy = busy;
		if (!busy && this.pending.length > 0) {
			this.flush();
		}
	}

	/** Enqueue one completion. Pass `immediate: true` when no sibling background run is alive. */
	enqueue(item: CoalescedNotification, options?: { immediate?: boolean }): void {
		this.pending.push(item);

		if (this.debounceMs <= 0 && !this.busy) {
			this.flush();
			return;
		}
		if (options?.immediate && !this.busy && this.pending.length === 1) {
			this.flush();
			return;
		}
		if (this.busy) {
			this.clearTimers();
			return;
		}

		if (this.debounceTimer) clearTimeout(this.debounceTimer);
		this.debounceTimer = setTimeout(() => this.flush(), this.debounceMs);
		this.debounceTimer.unref?.();

		if (!this.maxWaitTimer) {
			this.maxWaitTimer = setTimeout(() => this.flush(), this.maxWaitMs);
			this.maxWaitTimer.unref?.();
		}
	}

	/** Deliver all buffered items immediately in a single batch. */
	flush(): void {
		this.clearTimers();
		if (this.pending.length === 0) return;
		const batch = this.pending;
		this.pending = [];
		try {
			this.onFlush(batch);
		} catch {
			// Delivery errors must never escape a timer callback.
		}
	}

	/** Cancel timers and drop pending items without delivering. */
	dispose(): void {
		this.clearTimers();
		this.pending = [];
	}

	private clearTimers(): void {
		if (this.debounceTimer) {
			clearTimeout(this.debounceTimer);
			this.debounceTimer = undefined;
		}
		if (this.maxWaitTimer) {
			clearTimeout(this.maxWaitTimer);
			this.maxWaitTimer = undefined;
		}
	}
}
