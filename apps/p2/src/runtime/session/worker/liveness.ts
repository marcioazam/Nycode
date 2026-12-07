// What keeps the worker process alive: the liveness counts `workerMain` watches to tell an idle worker.
import type { Context } from "@nycode/chord/context";
import { BACKGROUND_CONTEXT } from "@nycode/chord/context";
import type { Watchable, WatchCall, WatchHandle } from "@nycode/chord/watch";

/**
 * What keeps the worker process alive besides held references (Chord's own count): its Durable tasks, calls under way
 * (`call`), viewers plugins count themselves, conversations whose prompt cache is kept warm, and the relocation fence.
 * A JSON watchable of those counts (`workerMain`'s `busy`): the worker is idle when every count is zero.
 */
export class Liveness implements Watchable<Readonly<Record<string, number>>> {
	#relocating = false;
	#stopping = false;
	#counts: Readonly<Record<string, number>> = { activeCalls: 0, viewers: 0, durableTasks: 0, cacheWarming: 0 };
	readonly #listeners = new Set<() => void>();
	get value(): Readonly<Record<string, number>> {
		return this.#counts;
	}
	/** A watch of the counts (only `workerMain` watches): it gets the newest counts at each change. */
	async watch(): Promise<WatchHandle<Readonly<Record<string, number>>>> {
		let listener:
			| ((call: WatchCall<Readonly<Record<string, number>>>, context: Context) => Promise<void>)
			| undefined;
		const notify = (): void => {
			void listener?.(
				{ kind: "value", value: this.#counts, ops: [["r", this.#counts]], retired: false },
				BACKGROUND_CONTEXT,
			);
		};
		const closed = Promise.withResolvers<{ kind: "ended" }>();
		const counts = this;
		return {
			get value() {
				return counts.#counts;
			},
			start: (fn) => {
				listener = fn;
				this.#listeners.add(notify);
			},
			stop: async () => {
				this.#listeners.delete(notify);
				closed.resolve({ kind: "ended" });
				return { kind: "ended" };
			},
			closed: closed.promise,
		};
	}
	#set(kind: string, count: number): void {
		this.#counts = { ...this.#counts, [kind]: count };
		for (const listener of [...this.#listeners]) listener();
	}
	add(kind: "activeCalls" | "viewers" | "cacheWarming", delta: number): void {
		this.#set(kind, (this.#counts[kind] ?? 0) + delta);
	}
	setDurableTasks(count: number): void {
		if (this.#counts.durableTasks !== count) this.#set("durableTasks", count);
	}
	/**
	 * Whether the worker process is shutting down (set before its host closes). Disposal code tells a stop, after which
	 * Durable resumes interrupted work in the next worker, from a plugin removed by a reload, whose work must end now.
	 */
	get stopping(): boolean {
		return this.#stopping;
	}
	stop(): void {
		this.#stopping = true;
	}
	/** Whether admissions are fenced for a relocation (`WorkerBoundary.prepare` accepted, not yet moved or cancelled). */
	get relocating(): boolean {
		return this.#relocating;
	}
	/**
	 * Fence new admissions before checking Durable state; a failed check releases the fence. The fence counts as an
	 * active call, so the worker cannot stop idle between the server's prepare and its relocate.
	 */
	freeze(): boolean {
		if (this.#relocating || (this.#counts.activeCalls ?? 0) > 0) return false;
		this.#relocating = true;
		this.add("activeCalls", 1);
		return true;
	}
	unfreeze(): void {
		if (!this.#relocating) return;
		this.#relocating = false;
		this.add("activeCalls", -1);
	}
	/** Runs `fn` as one active call. */
	async call<T>(fn: () => Promise<T>): Promise<T> {
		if (this.#relocating) throw new Error("Working directory is changing; wait before sending another message");
		this.add("activeCalls", 1);
		try {
			return await fn();
		} finally {
			this.add("activeCalls", -1);
		}
	}
}
