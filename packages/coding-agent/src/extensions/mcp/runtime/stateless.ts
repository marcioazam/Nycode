/**
 * What the runtime does for servers on MCP 2026-07-28, the stateless revision: start a stdio server
 * again with that revision after it rejected `initialize`, and follow tool list changes through a
 * `subscriptions/listen` stream. Ported from upstream's `extensions/mcp/runtime.ts` (v1.8.0).
 */

import { setTimeout as sleep } from "node:timers/promises";
import { type McpClient, McpInitializeRejectedError, McpTimeoutError } from "@nycode/mcp";
import type { McpServerEntry } from "../config.ts";

/**
 * Delays before reopening the tool change subscription of a server on MCP 2026-07-28 after it ended,
 * by the number of ends in a row. A subscription open longer than the last delay resets the count;
 * after the last delay, tool changes are not followed until the next connection.
 */
const LISTEN_RETRY_DELAYS_MS = [1_000, 5_000, 30_000];

/**
 * Bounds `server/discover` of a stdio server started again after it rejected `initialize`. It already
 * answered once; a legacy server that ignores the request must not hold up the error.
 */
export const RESTART_CONNECT_TIMEOUT_MS = 10_000;

/**
 * Whether to start a stdio server once more with the stateless revision: one that only speaks it may
 * exit after rejecting `initialize` (rmcp servers do), or refuse it on that process. Not with a pinned
 * `protocol`, not twice, and not after a timeout: that server ignores requests it does not know.
 */
export function shouldRestartStateless(
	entry: McpServerEntry,
	error: unknown,
	alreadyRestarted: boolean,
): error is McpInitializeRejectedError {
	return (
		entry.config.protocol === undefined &&
		!alreadyRestarted &&
		!("url" in entry.config) &&
		error instanceof McpInitializeRejectedError &&
		!(error.discoverError instanceof McpTimeoutError)
	);
}

/**
 * Servers on MCP 2026-07-28 send tool list changes only on a `subscriptions/listen` stream. Keep one
 * open while `current()` holds, reopen it when it ends, and call `refresh` after reopening: changes in
 * between were missed.
 */
export async function watchToolChanges(
	client: McpClient,
	current: () => boolean,
	refresh: () => void,
	signal: AbortSignal,
): Promise<void> {
	const lastDelay = LISTEN_RETRY_DELAYS_MS[LISTEN_RETRY_DELAYS_MS.length - 1] ?? 0;
	let ends = 0;
	for (let opened = 0; current(); opened++) {
		const openedAt = Date.now();
		try {
			const subscription = await client.listen({ toolsListChanged: true }, { signal });
			if (!subscription.notifications.toolsListChanged) {
				subscription.close();
				return;
			}
			if (opened > 0) refresh();
			await subscription.closed;
		} catch {
			// A failed subscription is reopened below, like one that ended.
		}
		ends = Date.now() - openedAt > lastDelay ? 1 : ends + 1;
		const delay = LISTEN_RETRY_DELAYS_MS[ends - 1];
		if (delay === undefined || !current()) return;
		await sleep(delay, undefined, { signal }).catch(() => undefined);
	}
}
