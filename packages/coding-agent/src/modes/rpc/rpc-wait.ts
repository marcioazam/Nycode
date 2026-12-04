/** `wait` command (ADR-0030): holds a response until the run ends or an interaction is pending, with a hard cap. */

export const MAX_WAIT_MS = 60_000;
/** Live `wait` commands per process: each holds a timer, so a client cannot open them without bound. */
export const MAX_LIVE_WAITERS = 64;

export class RpcWaiters {
	private readonly waiters = new Set<(timedOut: boolean) => void>();

	get size(): number {
		return this.waiters.size;
	}

	/** Resolves `{ timedOut: false }` on `release()`, or `{ timedOut: true }` after `min(timeoutMs ?? 60000, 60000)`. */
	wait(timeoutMs: number | undefined): Promise<{ timedOut: boolean }> {
		return new Promise((resolve) => {
			const finish = (timedOut: boolean) => {
				clearTimeout(timer);
				this.waiters.delete(finish);
				resolve({ timedOut });
			};
			const timer = setTimeout(() => finish(true), Math.min(timeoutMs ?? MAX_WAIT_MS, MAX_WAIT_MS));
			this.waiters.add(finish);
		});
	}

	/** The run ended or an interaction became pending: every waiter answers now. */
	release(): void {
		for (const finish of [...this.waiters]) finish(false);
	}
}
