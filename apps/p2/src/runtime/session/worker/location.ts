// Where the session works now (`SessionLocation`) and how plugins follow its moves.
import type { ExecutionEnv } from "@nycode/durable/env";
import { RemoteExecutionEnv } from "@nycode/env";
import type { Location } from "../../environments/location.ts";
import type { SessionInit } from "../session-worker.ts";

/**
 * Where the session works now. A worker starts at its spawn location (`SessionInit`) and follows `Sessions.relocate`
 * in place (`Harness.relocate`): plugins read `value` at each use instead of the spawn parameters, and subscribe to
 * reopen what they keep for a location (prompt files, workspace watches). Listeners run once the move is committed:
 * the Harness's environments and the conversations' agent cwds are already at the new location.
 *
 * During a move the Harness's environments switch before the location is committed, so `value` may still name the
 * old location while `Harness.environments` already resolves on the new machine. Decide what depends on the machine
 * from the environment itself (`isLocalEnvironment`), and key what is kept for a location by `version`: it changes
 * when a move is committed, so anything opened before (also during the switch) is older and opened again.
 */
export class SessionLocation {
	#value: Location;
	#version = 0;
	readonly #listeners = new Set<(location: Location) => void>();
	constructor(value: Location) {
		this.#value = value;
	}
	get value(): Location {
		return this.#value;
	}
	/** Counts committed moves. */
	get version(): number {
		return this.#version;
	}
	subscribe(listener: (location: Location) => void): () => void {
		this.#listeners.add(listener);
		return () => this.#listeners.delete(listener);
	}
	/** The next move, or rejects when `signal` aborts first. */
	next(signal: AbortSignal): Promise<Location> {
		return new Promise((resolve, reject) => {
			if (signal.aborted) return reject(signal.reason);
			const done = (): void => {
				stop();
				signal.removeEventListener("abort", abort);
			};
			const abort = (): void => {
				done();
				reject(signal.reason);
			};
			const stop = this.subscribe((location) => {
				done();
				resolve(location);
			});
			signal.addEventListener("abort", abort, { once: true });
		});
	}
	/** Commits a move (the Harness, after switching its environments and the conversations). */
	set(next: Location): void {
		this.#value = next;
		this.#version++;
		for (const listener of [...this.#listeners]) {
			try {
				listener(next);
			} catch (error) {
				console.error("p2 worker: a location listener failed:", error);
			}
		}
	}
}

/**
 * Whether `env` runs on this machine (not an SSH environment; attachments need no copy there). Decided from the
 * environment, not from `SessionLocation.value`, which lags behind the environments during a move.
 */
export const isLocalEnvironment = (env: ExecutionEnv): boolean => !(env instanceof RemoteExecutionEnv);

/** The spawn location of `session`. */
export const spawnLocation = (session: SessionInit): Location => ({ cwd: session.cwd, env: session.env ?? null });
