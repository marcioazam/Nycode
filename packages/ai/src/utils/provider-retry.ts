import type { ProviderResponse } from "../types.ts";
import { headersToRecord } from "./headers.ts";
import {
	CONTENT_FILTER_GUIDANCE,
	getContentFilterGuidance,
	isOfflineRetryDisabled,
	isPureConnectionErrorText,
	MAX_CONNECTION_RETRY_DELAY_MS,
	type RetryDecision,
} from "./retry.ts";

export { CONTENT_FILTER_GUIDANCE, getContentFilterGuidance, type RetryDecision };

const DEFAULT_MAX_RETRY_DELAY_MS = 60_000;
const RETRY_WAIT_JITTER_RATIO = 0.2;
const RETRY_WAIT_JITTER_MAX_MS = 5_000;

export function retryWaitJitterSpreadMs(waitMs: number): number {
	if (!Number.isFinite(waitMs) || waitMs <= 0) return 0;
	return Math.min(waitMs * RETRY_WAIT_JITTER_RATIO, RETRY_WAIT_JITTER_MAX_MS);
}

const WEBSOCKET_OVERSIZE_PATTERN =
	/WebsocketMessageTooLarge|websocket_message_too_large|message.?too.?(?:big|large)|frame.?too.?large|payload.?too.?large|close\s*code\s*1009\b/i;

const FATAL_PROVIDER_BODY_PATTERN =
	/ContextWindowExceeded|context_length_exceeded|context.?window.?exceeded|maximum context length|prompt is too long|input is too long|insufficient_quota|out of budget|quota exceeded|GoUsageLimitError|FreeUsageLimitError|Monthly usage limit reached|"code"\s*:\s*"?1308(?![0-9])|invalid_api_key|authentication_error|invalid_grant|auth.?denial|invalid_json_schema|schema.?validation.?failed|invalid_function_parameters/i;

export interface ProviderRetryTelemetryInfo {
	readonly attempt: number;
	readonly delayMs: number;
	readonly decision: RetryDecision;
	readonly statusCode?: number;
}

export interface ProviderRetryOptions {
	maxRetries?: number;
	maxRetryDelayMs?: number;
	/**
	 * Optional wall-clock window in ms for pure network/connection drops in long-running
	 * sessions (`/goal`). Strictly disabled when `NYCODE_OFFLINE=1` or `signal?.aborted`.
	 */
	maxConnectionRetryDurationMs?: number;
	signal?: AbortSignal;
	/** HTTP statuses that fail at once although the default policy would retry them. */
	noRetryStatuses?: readonly number[];
	/** Reactive 1-shot hook invoked on HTTP 401; return `true` when credentials were recovered. */
	onUnauthorized?: (signal?: AbortSignal) => Promise<boolean>;
	/** Optional 1-shot transport switch invoked when `RetryDecision` is `fallback-http`. */
	onFallbackHttp?: (reason: string) => void | Promise<void>;
	/** Optional observer invoked before each scheduled retry sleep. */
	onRetry?: (info: ProviderRetryTelemetryInfo) => void;
	/**
	 * Called for each attempt that failed with an HTTP status, before the retry decision. SDKs reject non-2xx
	 * responses, so this is the only place their status and headers reach the caller's `onResponse`.
	 */
	onErrorResponse?: (response: ProviderResponse) => void | Promise<void>;
}

export interface ProviderError extends Error {
	status: number | undefined;
	headers: Headers | undefined;
}

function isProviderError(error: unknown): error is ProviderError {
	// Trust boundary: SDK/transport error objects have unverified runtime properties.
	if (!(error instanceof Error) || !("status" in error) || !("headers" in error)) return false;
	return (
		(error.status === undefined || typeof error.status === "number") &&
		(error.headers === undefined || error.headers instanceof Headers)
	);
}

function isWebSocketMessageTooLargeError(error: unknown): string | undefined {
	if (!(error instanceof Error)) return undefined;
	// Trust boundary: WebSocket close/error metadata from runtime socket implementations.
	const closeCode = "closeCode" in error ? error.closeCode : undefined;
	const code = "code" in error ? error.code : undefined;
	if (closeCode === 1009 || code === 1009 || code === "WebsocketMessageTooLarge") {
		return error.message || "WebSocket message exceeded frame size limit (1009)";
	}
	if (WEBSOCKET_OVERSIZE_PATTERN.test(error.message) || mentionsWebSocket1009(error.message)) {
		return error.message;
	}
	return undefined;
}

/** True when a line names a WebSocket and later the 1009 close code; linear, unlike `websocket[^\n]*1009`. */
function mentionsWebSocket1009(message: string): boolean {
	for (const line of message.split("\n")) {
		const at = line.toLowerCase().indexOf("websocket");
		if (at >= 0 && /\b1009\b/.test(line.slice(at))) return true;
	}
	return false;
}

function validateServerRetryDelayMs(
	delayMs: number,
	maxRetryDelayMs: number | undefined,
	providerErrorMessage: string,
): number {
	const maxDelayMs = maxRetryDelayMs ?? DEFAULT_MAX_RETRY_DELAY_MS;
	if (maxDelayMs > 0 && delayMs > maxDelayMs) {
		throw new Error(
			`Server requested ${Math.ceil(delayMs / 1000)}s retry delay (max: ${Math.ceil(maxDelayMs / 1000)}s). ${providerErrorMessage}`,
		);
	}
	return Math.max(0, delayMs);
}

/** The wait for a server-directed delay: positive jitter so clients told the same delay do not retry in lockstep. */
function jitteredServerDelayMs(delayMs: number, maxRetryDelayMs: number | undefined): number {
	const maxDelayMs = maxRetryDelayMs ?? DEFAULT_MAX_RETRY_DELAY_MS;
	const jittered = delayMs + Math.random() * retryWaitJitterSpreadMs(delayMs);
	return maxDelayMs > 0 ? Math.min(jittered, maxDelayMs) : jittered;
}

function computeBackoffDelayMs(retryIndex: number, capSeconds: number = 8): number {
	const exponentialDelay = Math.min(0.5 * 2 ** Math.max(0, retryIndex), capSeconds) * 1000;
	return exponentialDelay * (1 - Math.random() * 0.25);
}

function readServerRetryDelayMs(
	headers: Headers | undefined,
	maxRetryDelayMs: number | undefined,
	providerErrorMessage: string,
): number | undefined {
	const retryAfterMs = headers?.get("retry-after-ms");
	if (retryAfterMs) {
		const value = Number.parseFloat(retryAfterMs);
		if (Number.isFinite(value)) return validateServerRetryDelayMs(value, maxRetryDelayMs, providerErrorMessage);
	}

	const retryAfter = headers?.get("retry-after");
	if (retryAfter) {
		const seconds = Number.parseFloat(retryAfter);
		const delayMs = Number.isNaN(seconds) ? Date.parse(retryAfter) - Date.now() : seconds * 1000;
		if (Number.isFinite(delayMs)) return validateServerRetryDelayMs(delayMs, maxRetryDelayMs, providerErrorMessage);
	}

	return undefined;
}

export interface ClassifyProviderErrorOptions {
	readonly retryIndex?: number;
	readonly maxRetryDelayMs?: number;
	readonly noRetryStatuses?: readonly number[];
	readonly extendedConnectionBackoff?: boolean;
}

/**
 * Classify a thrown provider/transport error into an explicit tagged `RetryDecision`.
 */
export function classifyProviderError(error: unknown, options?: ClassifyProviderErrorOptions): RetryDecision {
	const wsOversizeReason = isWebSocketMessageTooLargeError(error);
	if (wsOversizeReason !== undefined) {
		return { kind: "fallback-http", reason: wsOversizeReason };
	}

	if (error instanceof Error) {
		const contentFilterGuidance = getContentFilterGuidance(error.message);
		if (contentFilterGuidance !== undefined) {
			return { kind: "content-filter", guidance: contentFilterGuidance };
		}
	}

	if (!isProviderError(error)) {
		if (error instanceof Error && isPureConnectionErrorText(error.message)) {
			const capSeconds = options?.extendedConnectionBackoff ? MAX_CONNECTION_RETRY_DELAY_MS / 1000 : 8;
			return { kind: "backoff", delayMs: computeBackoffDelayMs(options?.retryIndex ?? 0, capSeconds) };
		}
		return { kind: "never", reason: "unrecognized-error" };
	}

	const shouldRetry = error.headers?.get("x-should-retry");
	if (shouldRetry === "false") {
		return { kind: "never", reason: "x-should-retry-false" };
	}
	if (error.status !== undefined && options?.noRetryStatuses?.includes(error.status)) {
		return { kind: "never", reason: `no-retry-status-${error.status}` };
	}
	if (shouldRetry !== "true" && FATAL_PROVIDER_BODY_PATTERN.test(error.message)) {
		return { kind: "never", reason: "fatal-provider-error" };
	}

	const retryableStatus =
		shouldRetry === "true" ||
		error.status === undefined ||
		error.status === 408 ||
		error.status === 409 ||
		error.status === 429 ||
		error.status >= 500;
	if (!retryableStatus) {
		return { kind: "never", reason: error.status !== undefined ? `http-${error.status}` : "non-retryable" };
	}

	const serverDelayMs = readServerRetryDelayMs(error.headers, options?.maxRetryDelayMs, error.message);
	if (serverDelayMs !== undefined) {
		return { kind: "server-directed", delayMs: serverDelayMs };
	}

	const capSeconds = options?.extendedConnectionBackoff ? MAX_CONNECTION_RETRY_DELAY_MS / 1000 : 8;
	return { kind: "backoff", delayMs: computeBackoffDelayMs(options?.retryIndex ?? 0, capSeconds) };
}

function createAbortError(): Error {
	const error = new Error("Request aborted");
	error.name = "AbortError";
	return error;
}

function abortableSleep(ms: number, signal?: AbortSignal): Promise<void> {
	return new Promise((resolve, reject) => {
		if (signal?.aborted) {
			reject(createAbortError());
			return;
		}

		const onAbort = () => {
			clearTimeout(timeout);
			reject(createAbortError());
		};
		const timeout = setTimeout(
			() => {
				signal?.removeEventListener("abort", onAbort);
				resolve();
			},
			Math.max(0, ms),
		);
		signal?.addEventListener("abort", onAbort, { once: true });
	});
}

function isConnectionDropError(error: unknown): boolean {
	if (isProviderError(error)) {
		return error.status === undefined;
	}
	return error instanceof Error && isPureConnectionErrorText(error.message);
}

/**
 * Reproduce the retry behavior used by the OpenAI and Anthropic SDKs while making
 * their backoff sleep interruptible and enforcing structured `RetryDecision` semantics.
 */
export async function retryProviderRequest<T>(
	request: () => Promise<T>,
	options: ProviderRetryOptions = {},
): Promise<T> {
	const maxRetries = options.maxRetries ?? 0;
	let retriesRemaining = maxRetries;
	let retryIndex = 0;
	let attemptedUnauthorizedRecovery = false;
	let attemptedFallbackHttp = false;
	const startedAt = Date.now();
	const connectionWindowMs =
		options.maxConnectionRetryDurationMs !== undefined &&
		options.maxConnectionRetryDurationMs > 0 &&
		!isOfflineRetryDisabled(options.signal)
			? options.maxConnectionRetryDurationMs
			: 0;

	for (;;) {
		try {
			// Each retry is a fresh SDK request, so X-Stainless-Retry-Count remains zero.
			return await request();
		} catch (error) {
			if (options.signal?.aborted) throw createAbortError();
			if (isProviderError(error) && error.status !== undefined) {
				const headers = error.headers ? headersToRecord(error.headers) : {};
				await options.onErrorResponse?.({ status: error.status, headers });
			}

			if (
				!attemptedUnauthorizedRecovery &&
				options.onUnauthorized &&
				isProviderError(error) &&
				error.status === 401
			) {
				attemptedUnauthorizedRecovery = true;
				const recovered = await options.onUnauthorized(options.signal);
				if (options.signal?.aborted) throw createAbortError();
				if (recovered) {
					continue;
				}
				throw error;
			}

			const canExtendConnectionRetry =
				retriesRemaining <= 0 &&
				connectionWindowMs > 0 &&
				!isOfflineRetryDisabled(options.signal) &&
				isConnectionDropError(error);

			const decision = classifyProviderError(error, {
				retryIndex,
				maxRetryDelayMs: options.maxRetryDelayMs,
				noRetryStatuses: options.noRetryStatuses,
				extendedConnectionBackoff: canExtendConnectionRetry,
			});

			switch (decision.kind) {
				case "fallback-http": {
					if (!attemptedFallbackHttp && options.onFallbackHttp) {
						attemptedFallbackHttp = true;
						await options.onFallbackHttp(decision.reason);
						options.onRetry?.({
							attempt: retryIndex + 1,
							delayMs: 0,
							decision,
							statusCode: isProviderError(error) ? error.status : undefined,
						});
						continue;
					}
					throw error;
				}
				case "never":
				case "content-filter":
					throw error;
				case "server-directed":
				case "backoff": {
					if (retriesRemaining <= 0) {
						if (!canExtendConnectionRetry) {
							throw error;
						}
						const cappedDelayMs = Math.min(decision.delayMs, MAX_CONNECTION_RETRY_DELAY_MS);
						if (Date.now() - startedAt + cappedDelayMs > connectionWindowMs) {
							throw error;
						}
						retryIndex += 1;
						options.onRetry?.({
							attempt: retryIndex,
							delayMs: cappedDelayMs,
							decision:
								decision.kind === "backoff"
									? { kind: "backoff", delayMs: cappedDelayMs }
									: { kind: "server-directed", delayMs: cappedDelayMs },
							statusCode: isProviderError(error) ? error.status : undefined,
						});
						await abortableSleep(cappedDelayMs, options.signal);
						continue;
					}

					// Keep exact compatibility with existing callers that pass non-ProviderError objects.
					if (!isProviderError(error) && connectionWindowMs <= 0) {
						throw error;
					}

					retriesRemaining -= 1;
					retryIndex += 1;
					const waitMs =
						decision.kind === "server-directed"
							? jitteredServerDelayMs(decision.delayMs, options.maxRetryDelayMs)
							: decision.delayMs;
					options.onRetry?.({
						attempt: retryIndex,
						delayMs: waitMs,
						decision,
						statusCode: isProviderError(error) ? error.status : undefined,
					});
					await abortableSleep(waitMs, options.signal);
					break;
				}
			}
		}
	}
}
