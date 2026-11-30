/**
 * Separate concurrency pools for foreground, background (both queueable), and nested
 * (`depth >= 1`, strictly queue-less). When the nested pool is saturated, admission fails
 * immediately with `{ kind: "rejected_anti_deadlock", ... }` instead of blocking in a queue
 * where parents hold slots waiting on queued children.
 */

import { randomUUID } from "node:crypto";

export type PoolName = "foreground" | "background" | "nested";

export type PoolAdmissionResult =
	| { readonly kind: "admitted"; readonly slotId: string; readonly pool: PoolName }
	| { readonly kind: "queued"; readonly position: number; readonly pool: "foreground" | "background" }
	| {
			readonly kind: "rejected_anti_deadlock";
			readonly depth: number;
			readonly activeNested: number;
			readonly maxNested: number;
	  };

export interface SubagentPoolLimits {
	readonly maxForeground?: number;
	readonly maxBackground?: number;
	readonly maxNested?: number;
}

export interface PoolAcquireRequest {
	readonly depth: number;
	readonly background: boolean;
}

interface QueuedWaiter {
	readonly slotId: string;
	readonly resolve: (slotId: string) => void;
}

export class SubagentConcurrencyPool {
	private readonly limits: Record<PoolName, number>;
	private readonly active: Record<PoolName, Set<string>> = {
		foreground: new Set(),
		background: new Set(),
		nested: new Set(),
	};
	private readonly queues: Record<"foreground" | "background", QueuedWaiter[]> = {
		foreground: [],
		background: [],
	};
	private readonly slotToPool = new Map<string, PoolName>();

	constructor(limits: SubagentPoolLimits = {}) {
		this.limits = {
			foreground: Math.max(1, limits.maxForeground ?? 4),
			background: Math.max(1, limits.maxBackground ?? 8),
			nested: Math.max(1, limits.maxNested ?? 2),
		};
	}

	/**
	 * Try to acquire a slot immediately.
	 * - `depth >= 1` routes to the queue-less `nested` pool and immediately returns
	 *   `rejected_anti_deadlock` when saturated.
	 * - `depth === 0` routes to `foreground` or `background`; if saturated, returns `queued`.
	 */
	tryAcquire(request: PoolAcquireRequest): PoolAdmissionResult {
		const pool: PoolName = request.depth >= 1 ? "nested" : request.background ? "background" : "foreground";
		if (this.active[pool].size < this.limits[pool]) {
			const slotId = `${pool}-${randomUUID().slice(0, 8)}`;
			this.active[pool].add(slotId);
			this.slotToPool.set(slotId, pool);
			return { kind: "admitted", slotId, pool };
		}
		if (pool === "nested") {
			return {
				kind: "rejected_anti_deadlock",
				depth: request.depth,
				activeNested: this.active.nested.size,
				maxNested: this.limits.nested,
			};
		}
		return {
			kind: "queued",
			position: this.queues[pool].length + 1,
			pool,
		};
	}

	/**
	 * Acquire a slot, waiting in FIFO order for `foreground`/`background` pools when full,
	 * but immediately rejecting `depth >= 1` nested spawns with `rejected_anti_deadlock`.
	 */
	acquireOrWait(request: PoolAcquireRequest): Promise<
		| { readonly kind: "admitted"; readonly slotId: string; readonly pool: PoolName }
		| {
				readonly kind: "rejected_anti_deadlock";
				readonly depth: number;
				readonly activeNested: number;
				readonly maxNested: number;
		  }
	> {
		const immediate = this.tryAcquire(request);
		if (immediate.kind !== "queued") {
			return Promise.resolve(immediate);
		}
		const pool = immediate.pool;
		const slotId = `${pool}-${randomUUID().slice(0, 8)}`;
		return new Promise((resolve) => {
			this.queues[pool].push({
				slotId,
				resolve: (admittedSlotId) => resolve({ kind: "admitted", slotId: admittedSlotId, pool }),
			});
		});
	}

	/** Release a held slot and promote the next FIFO waiter if the pool is queueable. */
	release(slotId: string): boolean {
		const pool = this.slotToPool.get(slotId);
		if (!pool) return false;
		this.slotToPool.delete(slotId);
		this.active[pool].delete(slotId);

		if (pool !== "nested") {
			const next = this.queues[pool].shift();
			if (next) {
				this.active[pool].add(next.slotId);
				this.slotToPool.set(next.slotId, pool);
				next.resolve(next.slotId);
			}
		}
		return true;
	}

	/** Snapshot of current active and queued counts across all pools. */
	stats(): {
		readonly foreground: { readonly active: number; readonly max: number; readonly queued: number };
		readonly background: { readonly active: number; readonly max: number; readonly queued: number };
		readonly nested: { readonly active: number; readonly max: number };
	} {
		return {
			foreground: {
				active: this.active.foreground.size,
				max: this.limits.foreground,
				queued: this.queues.foreground.length,
			},
			background: {
				active: this.active.background.size,
				max: this.limits.background,
				queued: this.queues.background.length,
			},
			nested: { active: this.active.nested.size, max: this.limits.nested },
		};
	}

	/** Reset all pools (for tests). */
	reset(): void {
		this.active.foreground.clear();
		this.active.background.clear();
		this.active.nested.clear();
		this.queues.foreground.length = 0;
		this.queues.background.length = 0;
		this.slotToPool.clear();
	}
}

const POOL_SLOT = Symbol.for("nycode.subagent.concurrencyPool");
const globalPoolHolder = globalThis as unknown as Record<symbol, SubagentConcurrencyPool | undefined>;

/** Process-wide shared concurrency pool (survives extension reload via Symbol.for). */
export function sharedSubagentPool(): SubagentConcurrencyPool {
	let pool = globalPoolHolder[POOL_SLOT];
	if (!pool) {
		pool = new SubagentConcurrencyPool();
		globalPoolHolder[POOL_SLOT] = pool;
	}
	return pool;
}
