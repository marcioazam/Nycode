/**
 * Zero-dependency transport resilience utilities for SSE and WebSocket streams:
 * - SSE chunk idle watchdog (`guardSseStream`, `StreamStallError`)
 * - Monotonic `Retry-After` deadline calculation (`computeMonotonicRetryDeadline`)
 * - UTF-8 WebSocket frame preflight check (`preflightWsPayload`)
 *
 * Keep zero internal workspace imports to preserve the `./utils/*` entry-graph budget.
 */

export const DEFAULT_MAX_WS_FRAME_BYTES = 4 * 1024 * 1024;
export const DEFAULT_SSE_IDLE_TIMEOUT_MS = 120_000;

export class StreamStallError extends Error {
	readonly idleTimeoutMs: number;

	constructor(idleTimeoutMs: number, message?: string) {
		super(message ?? `SSE stream stalled after ${idleTimeoutMs}ms without data`);
		this.name = "StreamStallError";
		this.idleTimeoutMs = idleTimeoutMs;
	}
}

export interface GuardSseStreamOptions {
	readonly idleTimeoutMs: number;
	readonly signal?: AbortSignal;
}

export interface RetryDeadline {
	readonly monotonicMs: number;
	readonly delayMs: number;
}

export type WsPreflightResult =
	| { readonly kind: "use-ws"; readonly utf8Bytes: number }
	| { readonly kind: "fallback-sse"; readonly reason: "payload-too-large" | "close-1009-before-output" };

/**
 * Wrap a ReadableStream<Uint8Array> with a per-chunk idle watchdog.
 * Each received chunk resets the stall timer; prolonged silence between chunks
 * cancels the underlying reader and errors the stream with `StreamStallError`.
 */
export function guardSseStream(
	stream: ReadableStream<Uint8Array>,
	options: GuardSseStreamOptions,
): ReadableStream<Uint8Array> {
	const { idleTimeoutMs, signal } = options;
	if (!Number.isFinite(idleTimeoutMs) || idleTimeoutMs <= 0) {
		return stream;
	}

	const reader = stream.getReader();
	let activeTimer: ReturnType<typeof setTimeout> | undefined;
	let closed = false;

	const clearActiveTimer = () => {
		if (activeTimer !== undefined) {
			clearTimeout(activeTimer);
			activeTimer = undefined;
		}
	};

	const cancelReaderSafely = () => {
		void reader.cancel().catch(() => {});
	};

	return new ReadableStream<Uint8Array>({
		async pull(controller) {
			if (closed) return;
			if (signal?.aborted) {
				closed = true;
				cancelReaderSafely();
				controller.error(new Error("Request was aborted"));
				return;
			}

			let onAbort: (() => void) | undefined;
			const racePromise = new Promise<Awaited<ReturnType<typeof reader.read>>>((resolve, reject) => {
				let settled = false;
				const finish = (fn: () => void) => {
					if (settled) return;
					settled = true;
					clearActiveTimer();
					if (onAbort) signal?.removeEventListener("abort", onAbort);
					fn();
				};

				onAbort = () => {
					closed = true;
					cancelReaderSafely();
					finish(() => reject(new Error("Request was aborted")));
				};
				signal?.addEventListener("abort", onAbort, { once: true });

				activeTimer = setTimeout(() => {
					closed = true;
					cancelReaderSafely();
					finish(() => reject(new StreamStallError(idleTimeoutMs)));
				}, idleTimeoutMs);

				reader.read().then(
					(result) => finish(() => resolve(result)),
					(err) => finish(() => reject(err)),
				);
			});

			try {
				const { done, value } = await racePromise;
				if (done) {
					closed = true;
					controller.close();
					return;
				}
				controller.enqueue(value);
			} catch (error) {
				closed = true;
				controller.error(error);
			}
		},
		async cancel(reason) {
			closed = true;
			clearActiveTimer();
			try {
				await reader.cancel(reason);
			} catch {}
			try {
				reader.releaseLock();
			} catch {}
		},
	});
}

function parseRetryAfterHeaderMs(headers: Headers, nowWallMs: number): number | undefined {
	const retryAfterMs = headers.get("retry-after-ms");
	if (retryAfterMs !== null) {
		const millis = Number(retryAfterMs);
		if (Number.isFinite(millis)) {
			return Math.max(0, millis);
		}
	}

	const retryAfter = headers.get("retry-after");
	if (!retryAfter) {
		return undefined;
	}

	const seconds = Number(retryAfter);
	if (Number.isFinite(seconds)) {
		return Math.max(0, seconds * 1000);
	}

	const parsedDate = Date.parse(retryAfter);
	if (!Number.isNaN(parsedDate)) {
		return Math.max(0, parsedDate - nowWallMs);
	}

	return undefined;
}

/**
 * Convert `retry-after-ms` / `retry-after` headers into a monotonic deadline anchored at `nowMonoMs`
 * (`performance.now()`), optionally combining monotonically with an earlier deadline so wall-clock
 * jumps or shorter subsequent headers never move an active retry deadline backward.
 */
export function computeMonotonicRetryDeadline(
	headers: Headers,
	nowMonoMs: number = performance.now(),
	maxDelayMs?: number,
	existingDeadlineMonoMs?: number,
	nowWallMs: number = Date.now(),
): RetryDeadline | undefined {
	const headerDelayMs = parseRetryAfterHeaderMs(headers, nowWallMs);
	if (headerDelayMs === undefined && existingDeadlineMonoMs === undefined) {
		return undefined;
	}

	const rawDelayMs =
		existingDeadlineMonoMs !== undefined
			? Math.max(headerDelayMs ?? 0, Math.max(0, existingDeadlineMonoMs - nowMonoMs))
			: Math.max(0, headerDelayMs ?? 0);
	const delayMs = maxDelayMs !== undefined && maxDelayMs > 0 ? Math.min(rawDelayMs, maxDelayMs) : rawDelayMs;

	return {
		monotonicMs: nowMonoMs + delayMs,
		delayMs,
	};
}

/**
 * Compute the remaining wait duration for a monotonic retry deadline using the monotonic clock.
 */
export function remainingRetryDelayMs(deadline: RetryDeadline, nowMonoMs: number = performance.now()): number {
	return Math.max(0, deadline.monotonicMs - nowMonoMs);
}

/**
 * Check UTF-8 byte length of a WebSocket payload before sending.
 * Routes frames exceeding `maxWsFrameBytes` directly to SSE.
 */
export function preflightWsPayload(
	payloadJson: string,
	maxWsFrameBytes: number = DEFAULT_MAX_WS_FRAME_BYTES,
): WsPreflightResult {
	const utf8Bytes = new TextEncoder().encode(payloadJson).byteLength;
	if (maxWsFrameBytes > 0 && utf8Bytes > maxWsFrameBytes) {
		return { kind: "fallback-sse", reason: "payload-too-large" };
	}
	return { kind: "use-ws", utf8Bytes };
}
