// timeoutMs bounds the wait for response headers only, as in the OpenAI SDK (`fetchWithTimeout` clears its timer once
// `fetch` resolves) and the Mistral adapter: a stream that outlives it must not be cut.

import { describe, expect, it, vi } from "vitest";
import { stream as streamOpenAICodexResponses } from "../../../../src/api/openai-codex/openai-codex-responses.ts";
import { normalizeContext } from "../../../../src/utils/transcript.ts";
import { buildCodexModel, buildSSEPayload, mockToken } from "./openai-codex-stream-test-support.ts";

describe("openai-codex SSE timeoutMs", () => {
	it("does not abort the response body after the headers arrived within timeoutMs", async () => {
		const encoder = new TextEncoder();
		let bodySignalAborted = false;
		vi.stubGlobal(
			"fetch",
			vi.fn(async (_input: string | URL, init?: RequestInit) => {
				const stream = new ReadableStream<Uint8Array>({
					start(controller) {
						// Like undici: aborting the request signal errors the body that is still being read.
						init?.signal?.addEventListener("abort", () => {
							bodySignalAborted = true;
							controller.error(init.signal?.reason);
						});
						setTimeout(() => {
							if (bodySignalAborted) return;
							controller.enqueue(encoder.encode(buildSSEPayload({ status: "completed" })));
							controller.close();
						}, 150);
					},
				});
				return new Response(stream, { status: 200, headers: { "content-type": "text/event-stream" } });
			}),
		);

		const result = await streamOpenAICodexResponses(
			buildCodexModel("gpt-5.1-codex"),
			normalizeContext({ systemPrompt: "s", messages: [{ role: "user", content: "hi", timestamp: Date.now() }] }),
			{ apiKey: mockToken(), transport: "sse", timeoutMs: 30 },
		).result();

		expect(bodySignalAborted).toBe(false);
		expect(result.stopReason).toBe("stop");
	});
});
