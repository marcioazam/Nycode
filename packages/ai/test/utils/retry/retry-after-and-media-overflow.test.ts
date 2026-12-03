import { describe, expect, it, vi } from "vitest";
import { clampMaxTokensToContext } from "../../../src/api/simple-options.ts";
import { enforceProviderImageBudget } from "../../../src/api/transform-messages.ts";
import { normalizeContext } from "../../../src/index.ts";
import { fauxAssistantMessage } from "../../../src/providers/faux.ts";
import type { Message, Model } from "../../../src/types.ts";
import { isContextOverflow, isMediaPayloadRejected } from "../../../src/utils/errors/overflow.ts";
import { extractRetryAfterMs, isRetryableAssistantError, retryAssistantCall } from "../../../src/utils/retry/retry.ts";

function makeVisionModel(overrides: Partial<Model<"anthropic-messages">> = {}): Model<"anthropic-messages"> {
	return {
		id: "claude-sonnet-4-5",
		name: "Claude Sonnet 4.5",
		api: "anthropic-messages",
		provider: "anthropic",
		baseUrl: "https://api.anthropic.com",
		reasoning: true,
		input: ["text", "image"],
		cost: { input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 },
		contextWindow: 200_000,
		maxTokens: 16_384,
		...overrides,
	};
}

describe("prewarm maxTokens:0", () => {
	it("preserves maxTokens <= 0 for prewarm probes without forcing MIN_MAX_TOKENS", () => {
		const model = makeVisionModel({ contextWindow: 100_000, maxTokens: 8192 });
		expect(clampMaxTokensToContext(model, normalizeContext({ messages: [] }), 0)).toBe(0);
	});
});

describe("media payload rejections vs context overflow", () => {
	it("excludes explicit image/media size and count errors from context overflow", () => {
		const imgSizeErr = fauxAssistantMessage("", {
			stopReason: "error",
			errorMessage: "400 Bad Request: image exceeds 5 MB maximum",
		});
		const tooManyImgErr = fauxAssistantMessage("", {
			stopReason: "error",
			errorMessage: "413 Request Entity Too Large: too many images in request (max 100)",
		});
		const textOverflowErr = fauxAssistantMessage("", {
			stopReason: "error",
			errorMessage: "413 status code (no body)",
		});

		expect(isMediaPayloadRejected(imgSizeErr)).toBe(true);
		expect(isContextOverflow(imgSizeErr)).toBe(false);

		expect(isMediaPayloadRejected(tooManyImgErr)).toBe(true);
		expect(isContextOverflow(tooManyImgErr)).toBe(false);

		expect(isMediaPayloadRejected(textOverflowErr)).toBe(false);
		expect(isContextOverflow(textOverflowErr)).toBe(true);
	});
});

describe("in-band SSE throttle codes and Retry-After handling", () => {
	it.each([
		'{"type":"error","error":{"type":"throttling_exception","message":"Too many tokens"}}',
		'{"error":{"code":"rate_limit_error","message":"Rate limited"}}',
		'{"error":{"type":"model_overloaded","message":"Try later"}}',
		'{"error":{"code":529,"message":"Overloaded"}}',
	])("classifies in-band SSE throttle error as retryable: %s", (errorMessage) => {
		expect(isRetryableAssistantError(fauxAssistantMessage("", { stopReason: "error", errorMessage }))).toBe(true);
	});

	it("still treats terminal quota exhaustion as non-retryable", () => {
		const quotaErr = fauxAssistantMessage("", {
			stopReason: "error",
			errorMessage: '{"error":{"code":"insufficient_quota","message":"You exceeded your current quota"}}',
		});
		expect(isRetryableAssistantError(quotaErr)).toBe(false);
	});

	it("parses Retry-After and retry-after-ms from headers and error messages", () => {
		expect(extractRetryAfterMs(undefined, { "retry-after-ms": "1250" })).toBe(1250);
		expect(extractRetryAfterMs(undefined, { "Retry-After": "3" })).toBe(3000);
		expect(
			extractRetryAfterMs(
				undefined,
				{ "Retry-After": "Wed, 21 Oct 2026 07:28:05 GMT" },
				Date.parse("Wed, 21 Oct 2026 07:28:00 GMT"),
			),
		).toBe(5000);
		expect(extractRetryAfterMs("429 Too Many Requests: retry-after: 2.5s")).toBe(2500);
		expect(extractRetryAfterMs("429 error (retry-after-ms=750)")).toBe(750);
	});

	it("fails fast without sleeping when Retry-After exceeds maxAgentDelayMs", async () => {
		let calls = 0;
		const scheduled = vi.fn();
		const result = await retryAssistantCall(
			async () => {
				calls++;
				return fauxAssistantMessage("", {
					stopReason: "error",
					errorMessage: "429 rate_limit_error: retry-after: 120s",
				});
			},
			{ enabled: true, maxRetries: 3, baseDelayMs: 10, maxAgentDelayMs: 5_000 },
			undefined,
			{ onRetryScheduled: scheduled },
		);
		expect(calls).toBe(1);
		expect(scheduled).not.toHaveBeenCalled();
		expect(result.stopReason).toBe("error");
	});

	it("honors header retry-after-ms when within maxAgentDelayMs", async () => {
		const delays: number[] = [];
		let calls = 0;
		const result = await retryAssistantCall(
			async () => {
				calls++;
				if (calls === 1) {
					return fauxAssistantMessage("", { stopReason: "error", errorMessage: "529 overloaded" });
				}
				return fauxAssistantMessage("recovered");
			},
			{ enabled: true, maxRetries: 2, baseDelayMs: 5, maxAgentDelayMs: 2_000 },
			undefined,
			{
				getRetryHeaders: () => ({ "retry-after-ms": "25" }),
				onRetryScheduled: (_attempt, _max, delayMs) => {
					delays.push(delayMs);
				},
			},
		);
		expect(calls).toBe(2);
		expect(delays).toEqual([25]);
		expect(result.stopReason).toBe("stop");
	});
});

describe("enforceProviderImageBudget", () => {
	it("returns exact array reference when under budget and drops oldest images first when over budget", () => {
		const model = makeVisionModel({
			inputLimits: {
				maxRequestBytes: 1000,
				images: { maxPerMessage: 2, maxPerRequest: 3 },
			},
		});

		const makeImg = (label: string, size = 10) => ({
			type: "image" as const,
			mimeType: "image/png",
			data: label.padEnd(size, "x"),
		});

		const withinBudget: Message[] = [
			{ role: "user", content: [makeImg("a"), makeImg("b")], timestamp: 1 },
			{ role: "user", content: [makeImg("c")], timestamp: 2 },
		];
		expect(enforceProviderImageBudget(withinBudget, model)).toBe(withinBudget);

		const overBudget: Message[] = [
			{ role: "user", content: [makeImg("oldest1"), makeImg("oldest2")], timestamp: 1 },
			{ role: "user", content: [makeImg("msg2_drop"), makeImg("msg2_keep1"), makeImg("msg2_keep2")], timestamp: 2 },
		];
		const enforced = enforceProviderImageBudget(overBudget, model);
		expect(enforced).not.toBe(overBudget);

		const firstContent =
			enforced[0]!.role === "user" && Array.isArray(enforced[0]!.content) ? enforced[0]!.content : [];
		const secondContent =
			enforced[1]!.role === "user" && Array.isArray(enforced[1]!.content) ? enforced[1]!.content : [];

		// maxPerMessage=2 on message 2 keeps its last 2 images ("msg2_keep1", "msg2_keep2") and drops "msg2_drop"
		expect(secondContent.map((b) => (b.type === "image" ? b.data.slice(0, 10) : "omitted"))).toEqual([
			"omitted",
			"msg2_keep1",
			"msg2_keep2",
		]);
		// maxPerRequest=3 leaves room for 1 image in message 1 -> keeps "oldest2", drops "oldest1"
		expect(firstContent.map((b) => (b.type === "image" ? b.data.slice(0, 7) : "omitted"))).toEqual([
			"omitted",
			"oldest2",
		]);
	});
});
