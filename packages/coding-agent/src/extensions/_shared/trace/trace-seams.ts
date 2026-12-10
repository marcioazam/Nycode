/**
 * Trace context the diagnostics extension publishes for the processes and servers a tool call reaches.
 *
 * Diagnostics owns the span trail; the subagent extension, the bash tool and the MCP adapter live in other module
 * graphs, so they reach it through process-wide slots (see `sharedSlot`). Each slot maps a toolCallId to the W3C
 * `traceparent` of that call's `execute_tool` span, or undefined when there is none (diagnostics off, unknown id).
 */

import { sharedSlot } from "../seams/shared-slot.ts";

export type TraceparentLookup = (toolCallId: string) => string | undefined;

/** For child processes (subagent, bash, powershell): set whenever diagnostics run. */
export const toolTraceparent = sharedSlot<TraceparentLookup>("diag-traceparent");

/**
 * For remote servers (MCP `params._meta.traceparent`): answers only while OTLP trace export is configured, since a
 * trace id sent to a third-party server is only useful when the spans it belongs to reach a collector.
 */
export const remoteTraceparent = sharedSlot<TraceparentLookup>("diag-remote-traceparent");

/** `{ TRACEPARENT }` of the tool span in flight, for a child's environment; empty when there is none. */
export function traceparentEnv(toolCallId: string | undefined): Record<string, string> {
	if (!toolCallId) return {};
	try {
		const tp = toolTraceparent.get()?.(toolCallId);
		return tp ? { TRACEPARENT: tp } : {};
	} catch {
		// A broken lookup in another extension never fails the tool that starts the process.
		return {};
	}
}
