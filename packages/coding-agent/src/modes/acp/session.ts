/**
 * In-process ACP session event adapter over AgentSession:
 * - Translates text_delta / thinking_delta to `agent_message_chunk` / `agent_thought_chunk`.
 * - Enforces monotonic `tool_call` state transitions (`pending -> in_progress -> completed`).
 * - Extracts structured edit diffs directly from `edit.ts` `details.diff` / `details.patch`
 *   (zero synchronous `readFileSync` snapshots).
 * - Resolves the active prompt turn ONLY on `agent_settled` AFTER emitting `usage_update`.
 */

import type { AgentSessionEvent } from "../../core/agent-session.ts";
import {
	type AcpSessionUpdate,
	type AcpStructuredEditDiff,
	type AcpToolCallState,
	type AcpUsageSnapshot,
	canAdvanceToolCallState,
} from "./protocol.ts";

export interface AcpPromptSettlement {
	readonly stopReason: "end_turn" | "cancelled";
}

interface ActiveTurn {
	readonly resolve: (settlement: AcpPromptSettlement) => void;
	readonly reject: (error: Error) => void;
}

/** Extract structured edit diff directly from `edit.ts` result details (no filesystem read). */
export function extractStructuredEditDiff(
	toolName: string,
	args: unknown,
	result: unknown,
): AcpStructuredEditDiff | undefined {
	if (toolName !== "edit") return undefined;
	if (typeof result !== "object" || result === null || Array.isArray(result)) return undefined;
	const details = (result as { details?: unknown }).details;
	if (typeof details !== "object" || details === null || Array.isArray(details)) return undefined;
	const rec = details as Record<string, unknown>;
	if (typeof rec.diff !== "string" || typeof rec.patch !== "string") return undefined;
	const argPath =
		typeof args === "object" && args !== null && typeof (args as Record<string, unknown>).path === "string"
			? ((args as Record<string, unknown>).path as string)
			: "";
	return {
		type: "diff",
		path: argPath,
		diff: rec.diff,
		patch: rec.patch,
		...(typeof rec.firstChangedLine === "number" ? { firstChangedLine: rec.firstChangedLine } : {}),
	};
}

export class AcpSessionEventTranslator {
	private readonly emitUpdate: (sessionId: string, update: AcpSessionUpdate) => void;
	private readonly getSessionId: () => string;
	private readonly toolStates = new Map<string, AcpToolCallState>();
	private readonly toolArgs = new Map<string, unknown>();
	private turnUsage: {
		inputTokens: number;
		outputTokens: number;
		cacheReadTokens: number;
		cacheWriteTokens: number;
		totalTokens: number;
		costUsd: number;
	} = {
		inputTokens: 0,
		outputTokens: 0,
		cacheReadTokens: 0,
		cacheWriteTokens: 0,
		totalTokens: 0,
		costUsd: 0,
	};
	private activeTurn: ActiveTurn | undefined;

	constructor(getSessionId: () => string, emitUpdate: (sessionId: string, update: AcpSessionUpdate) => void) {
		this.getSessionId = getSessionId;
		this.emitUpdate = emitUpdate;
	}

	/** Reset turn-scoped accumulators and register a waiter resolved only on `agent_settled`. */
	beginTurn(): Promise<AcpPromptSettlement> {
		this.toolStates.clear();
		this.toolArgs.clear();
		this.turnUsage = {
			inputTokens: 0,
			outputTokens: 0,
			cacheReadTokens: 0,
			cacheWriteTokens: 0,
			totalTokens: 0,
			costUsd: 0,
		};
		return new Promise<AcpPromptSettlement>((resolve, reject) => {
			this.activeTurn = { resolve, reject };
		});
	}

	/** Abort/fail a pending turn waiter (e.g. if `session.prompt()` threw before starting). */
	failTurn(error: Error): void {
		const pending = this.activeTurn;
		this.activeTurn = undefined;
		pending?.reject(error);
	}

	/** Current monotonic state for a tool call (for assertions and transition guards). */
	getToolCallState(toolCallId: string): AcpToolCallState | undefined {
		return this.toolStates.get(toolCallId);
	}

	/** Apply one monotonic tool state update, returning false if a regression was blocked. */
	advanceToolCallState(toolCallId: string, next: AcpToolCallState): boolean {
		const current = this.toolStates.get(toolCallId);
		if (!canAdvanceToolCallState(current, next)) {
			return false;
		}
		this.toolStates.set(toolCallId, next);
		return true;
	}

	/** Translate one `AgentSessionEvent` into ACP `session/update` notifications and turn settlement. */
	handleEvent(event: AgentSessionEvent): void {
		const sessionId = this.getSessionId();

		if (event.type === "message_update") {
			const delta = event.assistantMessageEvent;
			if (delta.type === "text_delta" && delta.delta) {
				this.emitUpdate(sessionId, {
					kind: "agent_message_chunk",
					sessionUpdate: "agent_message_chunk",
					content: { type: "text", text: delta.delta },
				});
			} else if (delta.type === "thinking_delta" && delta.delta) {
				this.emitUpdate(sessionId, {
					kind: "agent_thought_chunk",
					sessionUpdate: "agent_thought_chunk",
					content: { type: "text", text: delta.delta },
				});
			}
			return;
		}

		if (event.type === "message_end") {
			const msg = event.message;
			if (msg.role === "assistant" && msg.usage) {
				this.turnUsage.inputTokens += msg.usage.input || 0;
				this.turnUsage.outputTokens += msg.usage.output || 0;
				this.turnUsage.cacheReadTokens += msg.usage.cacheRead || 0;
				this.turnUsage.cacheWriteTokens += msg.usage.cacheWrite || 0;
				this.turnUsage.totalTokens = msg.usage.totalTokens || this.turnUsage.totalTokens;
				this.turnUsage.costUsd += msg.usage.cost?.total || 0;
			}
			return;
		}

		if (event.type === "tool_execution_start") {
			this.toolArgs.set(event.toolCallId, event.args);
			if (this.advanceToolCallState(event.toolCallId, "pending")) {
				this.emitUpdate(sessionId, {
					kind: "tool_call",
					sessionUpdate: "tool_call",
					toolCallId: event.toolCallId,
					title: event.toolName,
					toolName: event.toolName,
					status: "pending",
					rawInput: event.args,
				});
			}
			if (this.advanceToolCallState(event.toolCallId, "in_progress")) {
				this.emitUpdate(sessionId, {
					kind: "tool_call_update",
					sessionUpdate: "tool_call_update",
					toolCallId: event.toolCallId,
					status: "in_progress",
				});
			}
			return;
		}

		if (event.type === "tool_execution_update") {
			// Monotonic guard: late update arriving after `completed` is dropped (never regresses).
			if (this.advanceToolCallState(event.toolCallId, "in_progress")) {
				this.emitUpdate(sessionId, {
					kind: "tool_call_update",
					sessionUpdate: "tool_call_update",
					toolCallId: event.toolCallId,
					status: "in_progress",
					rawOutput: event.partialResult,
				});
			}
			return;
		}

		if (event.type === "tool_execution_end") {
			const savedArgs = this.toolArgs.get(event.toolCallId);
			this.toolArgs.delete(event.toolCallId);
			const diff = extractStructuredEditDiff(event.toolName, savedArgs, event.result);
			if (this.advanceToolCallState(event.toolCallId, "completed")) {
				this.emitUpdate(sessionId, {
					kind: "tool_call_update",
					sessionUpdate: "tool_call_update",
					toolCallId: event.toolCallId,
					status: "completed",
					rawOutput: event.result,
					...(diff !== undefined ? { diff } : {}),
				});
			}
			return;
		}

		if (event.type === "agent_settled") {
			// Always publish usage_update BEFORE resolving the active turn.
			const snapshot: AcpUsageSnapshot = { ...this.turnUsage };
			this.emitUpdate(sessionId, {
				kind: "usage_update",
				sessionUpdate: "usage_update",
				usage: snapshot,
			});
			const pending = this.activeTurn;
			this.activeTurn = undefined;
			pending?.resolve({ stopReason: event.aborted ? "cancelled" : "end_turn" });
		}
	}
}
