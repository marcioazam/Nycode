// Bounded convergence waits for the benches: a regression in the measured code must fail the bench explicitly
// instead of hanging it forever (U07-CH02-008). `until` polls a condition, `within` races a promise, `deadline`
// bounds a wait loop whose body does the work itself.

/** Waits until `done` holds (one host turn per check), throwing when `ms` passes without it. */
export async function until(done: () => boolean, what: string, ms = 10_000): Promise<void> {
	const end = performance.now() + ms;
	while (!done()) {
		if (performance.now() > end) throw new Error(`${what} did not happen within ${ms} ms`);
		await new Promise((resolve) => setImmediate(resolve));
	}
}

/** Awaits `promise`, rejecting when `ms` passes before it settles. */
export async function within<T>(promise: Promise<T>, what: string, ms = 10_000): Promise<T> {
	let timeout: ReturnType<typeof setTimeout> | undefined;
	const over = new Promise<never>((_resolve, reject) => {
		timeout = setTimeout(() => reject(new Error(`${what} did not happen within ${ms} ms`)), ms);
	});
	try {
		return await Promise.race([promise, over]);
	} finally {
		clearTimeout(timeout);
	}
}

/** A deadline `ms` ahead, for a wait loop whose body makes the progress itself: the check throws once it passed. */
export function deadline(what: string, ms = 10_000): () => void {
	const end = performance.now() + ms;
	return () => {
		if (performance.now() > end) throw new Error(`${what} did not happen within ${ms} ms`);
	};
}
