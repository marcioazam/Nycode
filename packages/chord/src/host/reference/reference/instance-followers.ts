// The readers of a binding's object's named queries (slice 14 §3.2): each is told when the object has another live
// instance than the one it was told of last (a restart's successor), so it reads that one's rows.

/** A binding's instance followers, and the instance they were told of last. */
export class InstanceFollowers {
	readonly #followers = new Set<() => void>();
	/** The instance they were told of last, held weakly: an ended instance is kept by nothing here. */
	#told: WeakRef<object> | undefined;

	/**
	 * Calls `moved` whenever `told` is given another live instance than the last one, until the returned release;
	 * `instance`, the one live now, counts as told when none was yet.
	 */
	follow(moved: () => void, instance: unknown): () => void {
		this.#followers.add(moved);
		if (this.#told === undefined && typeof instance === "object" && instance !== null) {
			this.#told = new WeakRef(instance);
		}
		return () => void this.#followers.delete(moved);
	}

	/** Tells the followers of `instance` when it is another live one (not of none: they keep their rows). */
	told(instance: unknown): void {
		if (this.#followers.size === 0) return;
		// A live instance is an object (an attempt, a remote object's binding).
		if (typeof instance !== "object" || instance === null || instance === this.#told?.deref()) return;
		this.#told = new WeakRef(instance);
		for (const moved of [...this.#followers]) moved();
	}
}
