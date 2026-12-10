// How a run that failed outside the model stream ends: a hook or the stream function broke its no-throw contract.
// `Agent` and the low-level `agentLoop()` streams close the same way, so consumers always see `agent_end`.

import type { Api, AssistantMessage, Model, Usage } from "@nycode/ai";
import type { AgentEvent } from "./types.ts";

/** A new record on every call: hosts add token counts and costs up in place. */
function createEmptyUsage(): Usage {
	return {
		input: 0,
		output: 0,
		cacheRead: 0,
		cacheWrite: 0,
		totalTokens: 0,
		cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
	};
}

/** The events that end a failed run: an error (or aborted) assistant message, `turn_end` and `agent_end`. */
export function runFailureEvents(
	model: Pick<Model<Api>, "api" | "provider" | "id">,
	error: unknown,
	aborted: boolean,
): AgentEvent[] {
	const message: AssistantMessage = {
		role: "assistant",
		content: [{ type: "text", text: "" }],
		api: model.api,
		provider: model.provider,
		model: model.id,
		usage: createEmptyUsage(),
		stopReason: aborted ? "aborted" : "error",
		errorMessage: error instanceof Error ? error.message : String(error),
		timestamp: Date.now(),
	};
	return [
		{ type: "message_start", message },
		{ type: "message_end", message },
		{ type: "turn_end", message, toolResults: [] },
		{ type: "agent_end", messages: [message] },
	];
}
