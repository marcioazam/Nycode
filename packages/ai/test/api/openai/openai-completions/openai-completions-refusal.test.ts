import { beforeEach, describe, expect, it, vi } from "vitest";
import { stream as streamOpenAICompletions } from "../../../../src/api/openai/openai-completions.ts";
import type { Model } from "../../../../src/types/model-types.ts";
import { classifyAssistantRetry, isRetryableAssistantError } from "../../../../src/utils/retry/retry.ts";
import { normalizeContext } from "../../../../src/utils/transcript.ts";

const mockState = vi.hoisted(() => ({
	chunks: [] as unknown[],
}));

vi.mock("openai", () => {
	class FakeOpenAI {
		chat = {
			completions: {
				create: () => {
					const chunks = mockState.chunks;
					const stream = {
						async *[Symbol.asyncIterator]() {
							for (const chunk of chunks) yield chunk;
						},
					};
					const promise = Promise.resolve(stream) as Promise<typeof stream> & {
						withResponse: () => Promise<{
							data: typeof stream;
							response: { status: number; headers: Headers };
						}>;
					};
					promise.withResponse = async () => ({
						data: stream,
						response: { status: 200, headers: new Headers() },
					});
					return promise;
				},
			},
		};
	}
	return { default: FakeOpenAI };
});

const model: Model<"openai-completions"> = {
	id: "test-model",
	name: "Test Model",
	api: "openai-completions",
	provider: "openai",
	baseUrl: "https://api.openai.com/v1",
	reasoning: false,
	input: ["text"],
	cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
	contextWindow: 128_000,
	maxTokens: 4096,
};

const context = normalizeContext({
	messages: [{ role: "user", content: "hello", timestamp: Date.now() }],
});

// Mirrors the Anthropic adapter's `refusal` stop reason: the model said no, so the turn is an error carrying its text.
describe("OpenAI completions refusals", () => {
	beforeEach(() => {
		mockState.chunks = [];
	});

	it("ends with an error carrying the streamed refusal text", async () => {
		mockState.chunks = [
			{ id: "c1", choices: [{ index: 0, delta: { role: "assistant", refusal: "I can't " } }] },
			{ id: "c1", choices: [{ index: 0, delta: { refusal: "help with that." } }] },
			{ id: "c1", choices: [{ index: 0, delta: {}, finish_reason: "stop" }] },
		];

		const message = await streamOpenAICompletions(model, context, { apiKey: "test" }).result();

		expect(message.stopReason).toBe("error");
		expect(message.errorMessage).toBe("I can't help with that.");
		expect(message.rawStopReason).toBe("stop");
	});

	it("uses a generic message when the refusal text is blank", async () => {
		mockState.chunks = [
			{ id: "c2", choices: [{ index: 0, delta: { refusal: "  " } }] },
			{ id: "c2", choices: [{ index: 0, delta: {}, finish_reason: "stop" }] },
		];

		const message = await streamOpenAICompletions(model, context, { apiKey: "test" }).result();

		expect(message.stopReason).toBe("error");
		expect(message.errorMessage).toBe("The model refused to complete the request");
	});

	it("keeps the answer when `refusal` is null or empty on every chunk", async () => {
		mockState.chunks = [
			{ id: "c3", choices: [{ index: 0, delta: { role: "assistant", content: "Hi", refusal: null } }] },
			{ id: "c3", choices: [{ index: 0, delta: { content: "!", refusal: "" } }] },
			{ id: "c3", choices: [{ index: 0, delta: {}, finish_reason: "stop" }] },
		];

		const message = await streamOpenAICompletions(model, context, { apiKey: "test" }).result();

		expect(message.stopReason).toBe("stop");
		expect(message.errorMessage).toBeUndefined();
		expect(message.content).toEqual([{ type: "text", text: "Hi!" }]);
	});

	it("is not retried when the refusal text carries a retryable status pattern", async () => {
		mockState.chunks = [
			{
				id: "c4",
				choices: [{ index: 0, delta: { role: "assistant", refusal: "Error 429: I cannot help with that" } }],
			},
			{ id: "c4", choices: [{ index: 0, delta: {}, finish_reason: "stop" }] },
		];

		const message = await streamOpenAICompletions(model, context, { apiKey: "test" }).result();

		expect(message.stopReason).toBe("error");
		expect(message.errorMessage).toBe("Error 429: I cannot help with that");
		expect(message.stopDetails).toEqual({ type: "refusal", explanation: "Error 429: I cannot help with that" });
		expect(isRetryableAssistantError(message)).toBe(false);
		expect(classifyAssistantRetry(message).kind).toBe("never");
	});
});
