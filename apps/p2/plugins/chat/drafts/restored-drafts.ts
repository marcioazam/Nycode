// State machine for claiming withdrawn drafts back into the composer (s07-p2-visual-chat-draft-claim-loss):
// retries transient failures, surfaces claim errors, and restores locally retained text if the server committed
// the deletion before the RPC response was lost.
import type { Draft } from "../../drafts/contract.ts";

const RETRY_DELAYS_MS = [500, 1500, 5000] as const;

export type RestoredDraftClaimerOptions = {
	claim: (ids: readonly number[]) => Promise<{ readonly texts: readonly string[] }>;
	restore: (texts: readonly string[]) => void;
	onError?: (error: unknown) => void;
	retryDelaysMs?: readonly number[];
};

export class RestoredDraftClaimer {
	readonly #claim: RestoredDraftClaimerOptions["claim"];
	readonly #restore: RestoredDraftClaimerOptions["restore"];
	readonly #onError: RestoredDraftClaimerOptions["onError"];
	readonly #retryDelaysMs: readonly number[];
	readonly #inFlight = new Map<number, string>();
	readonly #retained = new Map<number, string>();
	readonly #restored = new Set<number>();
	#pending: readonly Draft[] | undefined;
	#retryTimer: ReturnType<typeof setTimeout> | undefined;
	#retryAttempt = 0;
	#stopped = false;

	constructor(options: RestoredDraftClaimerOptions) {
		this.#claim = options.claim;
		this.#restore = options.restore;
		this.#onError = options.onError;
		this.#retryDelaysMs = options.retryDelaysMs ?? RETRY_DELAYS_MS;
	}

	/** Observe the latest live pending drafts, or `undefined` while the object is not live. */
	observe(pending: readonly Draft[] | undefined): void {
		if (this.#stopped) return;
		this.#pending = pending;
		if (pending === undefined) return;
		const liveIds = new Set(pending.map((item) => item.id));
		const recovered: string[] = [];
		for (const [id, text] of this.#retained) {
			if (liveIds.has(id) || this.#inFlight.has(id) || this.#restored.has(id)) continue;
			this.#retained.delete(id);
			this.#restored.add(id);
			recovered.push(text);
		}
		if (recovered.length > 0) this.#restore(recovered);
		if (this.#retained.size === 0) this.#clearRetry();
		const fresh = pending.filter(
			(item) => !this.#inFlight.has(item.id) && !this.#retained.has(item.id) && !this.#restored.has(item.id),
		);
		if (fresh.length > 0) this.#send(fresh);
	}

	/** Re-attempt claiming drafts retained after an earlier failed claim. */
	retry(): void {
		if (this.#stopped || this.#pending === undefined || this.#retained.size === 0) return;
		this.#clearRetry(false);
		const due = this.#pending.filter(
			(item) => this.#retained.has(item.id) && !this.#inFlight.has(item.id) && !this.#restored.has(item.id),
		);
		if (due.length === 0) return;
		for (const item of due) this.#retained.delete(item.id);
		this.#send(due);
	}

	/** Stop pending retries and ignore late completions after unmount or conversation switch. */
	stop(): void {
		this.#stopped = true;
		this.#clearRetry();
	}

	#send(items: readonly Draft[]): void {
		const batch = items.map((item) => ({ id: item.id, text: item.text }));
		for (const item of batch) this.#inFlight.set(item.id, item.text);
		this.#claim(batch.map((item) => item.id)).then(
			({ texts }) => {
				for (const item of batch) {
					this.#inFlight.delete(item.id);
					this.#retained.delete(item.id);
					this.#restored.add(item.id);
				}
				if (this.#retained.size === 0) this.#clearRetry();
				if (!this.#stopped && texts.length > 0) this.#restore(texts);
			},
			(error: unknown) => {
				for (const item of batch) this.#inFlight.delete(item.id);
				if (this.#stopped) return;
				this.#onError?.(error);
				const liveIds = this.#pending === undefined ? undefined : new Set(this.#pending.map((item) => item.id));
				const recovered: string[] = [];
				for (const item of batch) {
					if (this.#restored.has(item.id)) continue;
					if (liveIds !== undefined && !liveIds.has(item.id)) {
						this.#restored.add(item.id);
						recovered.push(item.text);
					} else {
						this.#retained.set(item.id, item.text);
					}
				}
				if (recovered.length > 0) this.#restore(recovered);
				if (this.#retained.size > 0) this.#scheduleRetry();
			},
		);
	}

	#scheduleRetry(): void {
		if (this.#retryTimer !== undefined || this.#retryAttempt >= this.#retryDelaysMs.length) return;
		const delay = this.#retryDelaysMs[this.#retryAttempt++];
		if (delay === undefined) return;
		this.#retryTimer = setTimeout(() => {
			this.#retryTimer = undefined;
			this.retry();
		}, delay);
	}

	#clearRetry(resetAttempts = true): void {
		if (this.#retryTimer !== undefined) {
			clearTimeout(this.#retryTimer);
			this.#retryTimer = undefined;
		}
		if (resetAttempts) this.#retryAttempt = 0;
	}
}
