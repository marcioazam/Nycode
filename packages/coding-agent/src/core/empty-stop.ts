// Detection and retry budget for an assistant turn that ended with "stop" but said and did nothing.

import type { AssistantMessage } from "@nycode/ai";

/** Retries per run of consecutive empty turns; a provider that keeps answering empty fails visibly. */
export const EMPTY_STOP_MAX_RETRIES = 2;

/** True when the empty-turn retry is switched on (`NYCODE_EMPTY_STOP_RETRY=1`, off by default until eval). */
export function emptyStopRetryEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
	return env.NYCODE_EMPTY_STOP_RETRY === "1";
}

/** A turn that ended normally with no tool call and no visible text (thinking alone does not count). */
export function isEmptyStopTurn(message: AssistantMessage): boolean {
	if (message.stopReason !== "stop") return false;
	return message.content.every((block) => block.type === "thinking" || (block.type === "text" && !block.text.trim()));
}
