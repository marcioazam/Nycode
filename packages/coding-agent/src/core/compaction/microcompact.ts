/**
 * Deterministic microcompact (ZCode audit finding 08).
 *
 * Problem: most of a long coding session's context is old `read`/`bash`/`grep` output the model
 * processed many turns ago. Waiting until the window is nearly full means paying a full LLM summary.
 *
 * Microcompact replaces the content of old, large, successful text tool results with a short marker
 * through `context_edit` entries (reversible: the raw JSONL keeps the original). It runs only when
 * the rewrite is cheap for the prompt cache: after the provider cache has expired (idle longer than
 * its TTL), or just below the compaction threshold, where a full compaction would rewrite the whole
 * prefix anyway. The last KEEP_RECENT_TOOL_GROUPS assistant tool-call groups stay intact, as do
 * errors and results with images.
 */

import type { AgentMessage } from "@nycode/agent-core";
import type { SessionEntry, SessionProjection } from "../session-manager.ts";
import { estimateTokens } from "./compaction.ts";

export const MICROCOMPACT_CLEARED_TEXT = "[Old tool result content cleared]";
export const KEEP_RECENT_TOOL_GROUPS = 5;
/** Smallest total saving worth a context edit (and, under pressure, a prefix rewrite). */
export const MIN_TOTAL_SAVED_TOKENS = 256;
/** Results this small are left alone: clearing them saves less than the edit entry costs to read. */
const MIN_RESULT_TOKENS = 64;
/** Pressure line: min(90% of the compaction threshold, threshold - PRESSURE_MARGIN_TOKENS). */
const PRESSURE_RATIO = 0.9;
const PRESSURE_MARGIN_TOKENS = 2000;

const ELIGIBLE_TOOLS = new Set([
	"read",
	"bash",
	"powershell",
	"grep",
	"find",
	"ls",
	"edit",
	"write",
	"web_fetch",
	"web_search",
]);

/** One planned context edit: replace the content of `targetId` with the cleared marker. */
export interface MicrocompactEdit {
	targetId: string;
	savedTokens: number;
}

/** Why microcompact may run now. */
export type MicrocompactTrigger =
	| { kind: "idle"; idleMs: number }
	| { kind: "pressure"; tokens: number }
	| { kind: "none" };

/** Whether microcompact is enabled: `NYCODE_MICROCOMPACT=1` (default off until evaluated). */
export function isMicrocompactEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
	return env.NYCODE_MICROCOMPACT === "1";
}

/**
 * Decide whether the cache state or context pressure makes a rewrite cheap now.
 * `cacheTtlMs` undefined means the model has no prompt cache: idle never matters, only pressure.
 */
export function microcompactTrigger(params: {
	branch: SessionEntry[];
	now: number;
	cacheTtlMs: number | undefined;
	contextTokens: number;
	contextWindow: number;
	reserveTokens: number;
}): MicrocompactTrigger {
	const threshold = params.contextWindow - params.reserveTokens;
	if (threshold > 0) {
		const pressureLine = Math.min(Math.floor(threshold * PRESSURE_RATIO), threshold - PRESSURE_MARGIN_TOKENS);
		if (params.contextTokens >= pressureLine) return { kind: "pressure", tokens: params.contextTokens };
	}
	if (params.cacheTtlMs === undefined) return { kind: "none" };
	const lastRequestAt = lastProviderRequestAt(params.branch);
	if (lastRequestAt === undefined) return { kind: "none" };
	const idleMs = params.now - lastRequestAt;
	return idleMs > params.cacheTtlMs ? { kind: "idle", idleMs } : { kind: "none" };
}

/** Time of the newest request that refreshed the provider cache: an assistant response or a cache-warming usage entry. */
function lastProviderRequestAt(branch: SessionEntry[]): number | undefined {
	for (let i = branch.length - 1; i >= 0; i--) {
		const entry = branch[i];
		if (entry.type === "message" && entry.message.role === "assistant") return entry.message.timestamp;
		if (entry.type === "usage") return new Date(entry.timestamp).getTime();
	}
	return undefined;
}

/** Plan the context edits for `projection`; empty when the total saving is below MIN_TOTAL_SAVED_TOKENS. */
export function planMicrocompact(projection: SessionProjection): MicrocompactEdit[] {
	const protectedCallIds = recentToolCallIds(projection.messages);
	const markerTokens = Math.ceil(MICROCOMPACT_CLEARED_TEXT.length / 4);
	const edits: MicrocompactEdit[] = [];
	let total = 0;
	for (const entry of projection.entries) {
		if (entry.sourceEntry.type !== "message" || entry.messages.length !== 1) continue;
		const message = entry.messages[0];
		if (message.role !== "toolResult" || message.isError || protectedCallIds.has(message.toolCallId)) continue;
		if (!ELIGIBLE_TOOLS.has(message.toolName)) continue;
		if (message.content.some((block) => block.type !== "text")) continue;
		if (
			message.content.length === 1 &&
			message.content[0].type === "text" &&
			message.content[0].text === MICROCOMPACT_CLEARED_TEXT
		) {
			continue;
		}
		const tokens = estimateTokens(message);
		if (tokens < MIN_RESULT_TOKENS) continue;
		const savedTokens = tokens - markerTokens;
		edits.push({ targetId: entry.sourceEntry.id, savedTokens });
		total += savedTokens;
	}
	return total >= MIN_TOTAL_SAVED_TOKENS ? edits : [];
}

/** Tool call IDs of the newest KEEP_RECENT_TOOL_GROUPS assistant messages that called tools. */
function recentToolCallIds(messages: AgentMessage[]): Set<string> {
	const ids = new Set<string>();
	let groups = 0;
	for (let i = messages.length - 1; i >= 0 && groups < KEEP_RECENT_TOOL_GROUPS; i--) {
		const message = messages[i];
		if (message.role !== "assistant") continue;
		const calls = message.content.filter((block) => block.type === "toolCall");
		if (calls.length === 0) continue;
		for (const call of calls) ids.add(call.id);
		groups++;
	}
	return ids;
}
