import { describe, expect, it } from "vitest";
import { fauxAssistantMessage } from "../../../src/providers/faux.ts";
import type { AssistantMessageEvent } from "../../../src/types.ts";
import { withReplaySafeStreamRetry } from "../../../src/utils/retry/stream-replay-retry.ts";
import { AssistantMessageEventStream } from "../../../src/utils/stream/event-stream.ts";

describe("withReplaySafeStreamRetry", () => {
	it("discards uncommitted prelude events on transient error or empty stop, then commits once text_delta arrives", async () => {
		const attempts: number[] = [];
		const stream = withReplaySafeStreamRetry((attempt) => {
			attempts.push(attempt);
			const s = new AssistantMessageEventStream();
			const partial = fauxAssistantMessage("");
			queueMicrotask(() => {
				s.push({ type: "start", partial });
				if (attempt === 0) {
					s.push({ type: "toolcall_start", contentIndex: 0, partial });
					s.push({
						type: "error",
						reason: "error",
						error: fauxAssistantMessage("", { stopReason: "error", errorMessage: "529 overloaded" }),
					});
					return;
				}
				if (attempt === 1) {
					// Empty stop completion
					s.push({
						type: "done",
						reason: "stop",
						message: { ...partial, content: [] },
					});
					return;
				}
				const finalMsg = fauxAssistantMessage("hello world");
				s.push({ type: "text_start", contentIndex: 0, partial });
				s.push({ type: "text_delta", contentIndex: 0, delta: "hello world", partial: finalMsg });
				s.push({ type: "text_end", contentIndex: 0, content: "hello world", partial: finalMsg });
				s.push({ type: "done", reason: "stop", message: finalMsg });
			});
			return s;
		});

		const events: AssistantMessageEvent[] = [];
		for await (const ev of stream) events.push(ev);

		expect(attempts).toEqual([0, 1, 2]);
		expect(events.map((e) => e.type)).toEqual(["start", "text_start", "text_delta", "text_end", "done"]);
	});

	it("never retries once substantive text_delta has been emitted", async () => {
		let calls = 0;
		const stream = withReplaySafeStreamRetry(() => {
			calls++;
			const s = new AssistantMessageEventStream();
			const partial = fauxAssistantMessage("part");
			queueMicrotask(() => {
				s.push({ type: "start", partial });
				s.push({ type: "text_delta", contentIndex: 0, delta: "part", partial });
				s.push({
					type: "error",
					reason: "error",
					error: fauxAssistantMessage("part", { stopReason: "error", errorMessage: "529 overloaded" }),
				});
			});
			return s;
		});

		const events: AssistantMessageEvent[] = [];
		for await (const ev of stream) events.push(ev);
		expect(calls).toBe(1);
		expect(events.at(-1)?.type).toBe("error");
	});
});
