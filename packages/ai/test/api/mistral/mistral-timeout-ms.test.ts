import { describe, expect, it, vi } from "vitest";
import { stream as streamMistral } from "../../../src/api/mistral/mistral-conversations.ts";
import { getModel, normalizeContext } from "../../../src/compat.ts";
import type { FetchFunction } from "../../../src/types/request-options.ts";

const model = getModel("mistral", "mistral-large-latest");
const context = normalizeContext({ messages: [{ role: "user", content: "hello", timestamp: 1 }] });

function sseResponse(): Response {
	const done = {
		id: "r",
		model: "mistral-large-latest",
		choices: [{ index: 0, finish_reason: "stop", delta: {} }],
		usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
	};
	return new Response(`data: ${JSON.stringify(done)}\n\ndata: [DONE]\n\n`, {
		headers: { "content-type": "text/event-stream" },
	});
}

/** Answers after `delayMs`, or rejects when the request signal aborts first. */
function slowFetch(delayMs: number): FetchFunction {
	return (_url, init) =>
		new Promise<Response>((resolve, reject) => {
			const timer = setTimeout(() => resolve(sseResponse()), delayMs);
			init?.signal?.addEventListener(
				"abort",
				() => {
					clearTimeout(timer);
					reject(init.signal?.reason);
				},
				{ once: true },
			);
		});
}

// Same reading as the Codex adapter (`normalizeTimeoutMs`): 0 means no deadline, a negative value is an error.
describe("Mistral timeoutMs", () => {
	it("treats 0 as no deadline", async () => {
		const message = await streamMistral(model, context, {
			apiKey: "test",
			fetch: slowFetch(30),
			timeoutMs: 0,
		}).result();
		expect(message.stopReason).toBe("stop");
	});

	it("rejects a negative value without sending the request", async () => {
		const fetch = vi.fn<FetchFunction>(async () => sseResponse());
		const message = await streamMistral(model, context, { apiKey: "test", fetch, timeoutMs: -1 }).result();
		expect(message.stopReason).toBe("error");
		expect(message.errorMessage).toBe("Invalid timeoutMs: -1");
		expect(fetch).not.toHaveBeenCalled();
	});

	it("rejects a value that is not finite", async () => {
		const message = await streamMistral(model, context, {
			apiKey: "test",
			fetch: async () => sseResponse(),
			timeoutMs: Number.NaN,
		}).result();
		expect(message.errorMessage).toBe("Invalid timeoutMs: NaN");
	});

	it("still bounds the wait for headers with a positive value", async () => {
		const message = await streamMistral(model, context, {
			apiKey: "test",
			fetch: slowFetch(5000),
			timeoutMs: 20,
		}).result();
		expect(message.errorMessage).toBe("Mistral response headers timed out after 20ms");
	});

	it("keeps a positive deadline that the response beats", async () => {
		const message = await streamMistral(model, context, {
			apiKey: "test",
			fetch: slowFetch(10),
			timeoutMs: 2000,
		}).result();
		expect(message.stopReason).toBe("stop");
	});
});
