/**
 * Bounded fan-out for parallel subagent runs: the task cap the tool advertises and the
 * worker pool that honours the per-depth concurrency (nesting/index.ts).
 */

export const MAX_PARALLEL_TASKS = 8;
export const DEFAULT_PREFIX_STAGGER_MS = 5_000;

export function resolvePrefixStaggerMs(env: NodeJS.ProcessEnv = process.env): number {
	const raw = env.NYCODE_SUBAGENT_PREFIX_STAGGER_MS;
	if (raw === undefined || raw.trim() === "") return DEFAULT_PREFIX_STAGGER_MS;
	const parsed = Number(raw);
	if (!Number.isFinite(parsed) || parsed < 0) return DEFAULT_PREFIX_STAGGER_MS;
	return Math.floor(parsed);
}

export interface PrefixStaggerCallbacks {
	/** Signal that this item received its first assistant response (or exited) to release same-prefix peers. */
	onFirstResponse: () => void;
}

interface PrefixGate {
	promise: Promise<void>;
	release: () => void;
}

function createPrefixGate(): PrefixGate {
	let released = false;
	let resolveGate!: () => void;
	const promise = new Promise<void>((resolve) => {
		resolveGate = resolve;
	});
	return {
		promise,
		release: () => {
			if (released) return;
			released = true;
			resolveGate();
		},
	};
}

function waitForGateOrTimeout(gate: Promise<void>, timeoutMs: number, signal?: AbortSignal): Promise<void> {
	if (signal?.aborted) return Promise.resolve();
	return new Promise<void>((resolve) => {
		let settled = false;
		const finish = () => {
			if (settled) return;
			settled = true;
			clearTimeout(timer);
			if (signal) signal.removeEventListener("abort", finish);
			resolve();
		};
		const timer = setTimeout(finish, timeoutMs);
		if (signal) signal.addEventListener("abort", finish, { once: true });
		void gate.then(finish);
	});
}

export async function mapWithConcurrencyLimit<TIn, TOut>(
	items: TIn[],
	concurrency: number,
	fn: (item: TIn, index: number) => Promise<TOut>,
): Promise<TOut[]> {
	if (items.length === 0) return [];
	const limit = Math.max(1, Math.min(concurrency, items.length));
	const results: TOut[] = new Array(items.length);
	let nextIndex = 0;
	const workers = new Array(limit).fill(null).map(async () => {
		while (true) {
			const current = nextIndex++;
			if (current >= items.length) return;
			results[current] = await fn(items[current], current); // NOSONAR typescript:S9382 - each worker of the pool runs its items one at a time
		}
	});
	await Promise.all(workers);
	return results;
}

/**
 * Bounded fan-out with prompt-cache prefix stagger: the first item for each `groupKey` starts
 * immediately and warms the shared prefix cache; subsequent items sharing the same `groupKey`
 * wait until the leader signals `onFirstResponse()` (or exits) or `staggerMs` elapses, whichever
 * happens first. Items in different groups never block each other. `staggerMs <= 0` disables stagger.
 */
export async function mapWithConcurrencyAndPrefixStagger<TIn, TOut>(
	items: TIn[],
	concurrency: number,
	getGroupKey: (item: TIn, index: number) => string,
	staggerMs: number,
	fn: (item: TIn, index: number, callbacks: PrefixStaggerCallbacks) => Promise<TOut>,
	signal?: AbortSignal,
): Promise<TOut[]> {
	if (items.length === 0) return [];
	if (staggerMs <= 0) {
		return mapWithConcurrencyLimit(items, concurrency, (item, index) =>
			fn(item, index, { onFirstResponse: () => {} }),
		);
	}
	const limit = Math.max(1, Math.min(concurrency, items.length));
	const results: TOut[] = new Array(items.length);
	const groupGates = new Map<string, PrefixGate>();
	let nextIndex = 0;
	const workers = new Array(limit).fill(null).map(async () => {
		while (true) {
			const current = nextIndex++;
			if (current >= items.length) return;
			const item = items[current];
			const groupKey = getGroupKey(item, current);
			const existingGate = groupGates.get(groupKey);
			if (!existingGate) {
				const gate = createPrefixGate();
				groupGates.set(groupKey, gate);
				try {
					results[current] = await fn(item, current, { onFirstResponse: gate.release }); // NOSONAR typescript:S9382 - each worker runs its claimed item sequentially
				} finally {
					gate.release();
				}
			} else {
				await waitForGateOrTimeout(existingGate.promise, staggerMs, signal); // NOSONAR typescript:S9382 - stagger wait before launching follower
				results[current] = await fn(item, current, { onFirstResponse: () => {} }); // NOSONAR typescript:S9382 - each worker runs its claimed item sequentially
			}
		}
	});
	await Promise.all(workers);
	return results;
}
