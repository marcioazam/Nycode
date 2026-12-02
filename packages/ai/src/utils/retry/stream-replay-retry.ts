import type { AssistantMessage, AssistantMessageEvent } from "../../types.ts";
import { AssistantMessageEventStream } from "../stream/event-stream.ts";
import { isRetryableAssistantError } from "./retry.ts";

function isSubstantiveEvent(event: AssistantMessageEvent): boolean {
	switch (event.type) {
		case "text_delta":
			return event.delta.length > 0;
		case "thinking_delta":
			return event.delta.length > 0;
		case "toolcall_delta":
			return event.delta.length > 0;
		case "text_end":
			return event.content.length > 0;
		case "thinking_end":
			return event.content.length > 0;
		case "toolcall_end":
			return Object.keys(event.toolCall.arguments ?? {}).length > 0;
		default:
			return false;
	}
}

function hasVisibleAssistantOutput(message: AssistantMessage): boolean {
	return message.content.some((block) => {
		if (block.type === "text") return block.text.trim().length > 0;
		if (block.type === "thinking") return block.thinking.trim().length > 0 || Boolean(block.redacted);
		if (block.type === "toolCall") return true;
		return false;
	});
}

export interface ReplaySafeStreamRetryOptions {
	/** Max retries before any substantive output has been committed (default 2, capped at 2). */
	maxPreContentRetries?: number;
	/** Retry when the provider returns `stop` with 0 visible text/thinking/toolCalls (default true). */
	retryEmptyCompletion?: boolean;
	signal?: AbortSignal;
}

/**
 * Buffer non-substantive stream prelude events (`start`, empty `toolcall_start`/`thinking_start`)
 * until the first real content delta arrives. If a transient error or empty completion occurs
 * before committing, discard the buffered prelude and retry cleanly without duplicating UI events.
 */
export function withReplaySafeStreamRetry(
	produceStream: (attempt: number) => AssistantMessageEventStream,
	options: ReplaySafeStreamRetryOptions = {},
): AssistantMessageEventStream {
	const maxRetries = Math.min(2, Math.max(0, options.maxPreContentRetries ?? 2));
	const retryEmpty = options.retryEmptyCompletion ?? true;
	const out = new AssistantMessageEventStream();

	void (async () => {
		for (let attempt = 0; ; attempt++) {
			const upstream = produceStream(attempt);
			const buffered: AssistantMessageEvent[] = [];
			let committed = false;
			let terminalEvent: Extract<AssistantMessageEvent, { type: "done" | "error" }> | undefined;

			for await (const event of upstream) {
				if (event.type === "done" || event.type === "error") {
					terminalEvent = event;
					break;
				}
				if (!committed && isSubstantiveEvent(event)) {
					committed = true;
					for (const queued of buffered) out.push(queued);
					buffered.length = 0;
				}
				if (committed) out.push(event);
				else buffered.push(event);
			}

			const finalMessage =
				terminalEvent?.type === "done"
					? terminalEvent.message
					: terminalEvent?.type === "error"
						? terminalEvent.error
						: await upstream.result();

			const canRetry =
				!committed &&
				attempt < maxRetries &&
				!options.signal?.aborted &&
				((finalMessage.stopReason === "error" && isRetryableAssistantError(finalMessage)) ||
					(retryEmpty && finalMessage.stopReason === "stop" && !hasVisibleAssistantOutput(finalMessage)));

			if (canRetry) {
				continue;
			}

			if (!committed) {
				for (const queued of buffered) out.push(queued);
			}
			if (finalMessage.stopReason === "error" || finalMessage.stopReason === "aborted") {
				out.push({ type: "error", reason: finalMessage.stopReason, error: finalMessage });
			} else {
				out.push({
					type: "done",
					reason:
						finalMessage.stopReason === "toolUse"
							? "toolUse"
							: finalMessage.stopReason === "length"
								? "length"
								: "stop",
					message: finalMessage,
				});
			}
			return;
		}
	})();

	return out;
}
