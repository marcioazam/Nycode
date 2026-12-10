import { McpTimeoutError } from "../protocol/jsonrpc.ts";
import { MAX_TIMER_DELAY_MS } from "../transports/transport.ts";
import type { PendingRequest } from "./types.ts";

/**
 * Restart the request's `timeoutMs` timer and, on the first call, start its `totalTimeoutMs` timer, which
 * later calls (progress) leave running. `onTimeout` gets the error of the limit that fired. A `timeoutMs`
 * that is not finite or is ≤ 0 arms neither timer.
 */
export function armRequestTimers(entry: PendingRequest, onTimeout: (error: McpTimeoutError) => void): void {
	if (entry.timer) clearTimeout(entry.timer);
	if (!Number.isFinite(entry.timeoutMs) || entry.timeoutMs <= 0) return;
	entry.timer = startTimer(entry.timeoutMs, onTimeout);
	if (entry.totalTimer === undefined && Number.isFinite(entry.totalTimeoutMs) && entry.totalTimeoutMs > 0) {
		entry.totalTimer = startTimer(entry.totalTimeoutMs, onTimeout);
	}
}

function startTimer(ms: number, onTimeout: (error: McpTimeoutError) => void): ReturnType<typeof setTimeout> {
	// shortcut: a timeout above ~24.8 days fires then; re-arm if anyone needs longer.
	return setTimeout(() => onTimeout(new McpTimeoutError(ms)), Math.min(ms, MAX_TIMER_DELAY_MS));
}
