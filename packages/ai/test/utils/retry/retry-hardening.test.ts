import { describe, expect, it } from "vitest";
import { fauxAssistantMessage } from "../../../src/providers/faux.ts";
import {
	classifyAssistantRetry,
	extractRetryAfterMs,
	isRetryableAssistantError,
	jitterDelayMs,
	type RetryPolicy,
	retryAssistantCall,
} from "../../../src/utils/retry/retry.ts";

const NOW = Date.parse("Sun, 06 Nov 1994 08:49:30 GMT");

describe("extractRetryAfterMs header validation (RFC 9110 §10.2.3)", () => {
	it.each([
		["-5"],
		["-5.5"],
		["-0.001"],
		["abc"],
		["2030-01-01T00:00:00Z"],
		["Jan 5 2030"],
		["12/25/2099"],
		["5 minutes"],
	])("ignores the invalid Retry-After value %j", (value) => {
		expect(extractRetryAfterMs(undefined, { "retry-after": value }, NOW)).toBeUndefined();
	});

	it("falls back to the error text hint when the header is invalid", () => {
		expect(extractRetryAfterMs("rate limited, retry-after: 3", { "retry-after": "-5" }, NOW)).toBe(3000);
	});

	it.each([
		["Sun, 06 Nov 1994 08:49:37 GMT", 7000],
		["Sunday, 06-Nov-94 08:49:37 GMT", 7000],
		["Sun, 06 Nov 1994 08:49:00 GMT", 0],
		["7", 7000],
		["1.5", 1500],
	])("still accepts the valid Retry-After value %j", (value, expected) => {
		expect(extractRetryAfterMs(undefined, { "retry-after": value }, NOW)).toBe(expected);
	});
});

describe("extractRetryAfterMs asctime dates", () => {
	it("accepts the asctime HTTP-date form (no zone, read as local time)", () => {
		const now = Date.parse("Sun Nov  6 08:49:30 1994");
		expect(extractRetryAfterMs(undefined, { "retry-after": "Sun Nov  6 08:49:37 1994" }, now)).toBe(7000);
	});
});

describe("HTTP 408 Request Timeout is retryable (RFC 9110 §15.5.9)", () => {
	it.each([
		"Request failed with status 408",
		"408 status code (no body)",
		'{"error":{"code":408,"message":"gateway gave up waiting"}}',
		'{"error":{"code":"408","message":"gateway gave up waiting"}}',
	])("retries %j", (errorMessage) => {
		const message = fauxAssistantMessage("", { stopReason: "error", errorMessage });
		expect(isRetryableAssistantError(message)).toBe(true);
		expect(classifyAssistantRetry(message).kind).toBe("backoff");
	});

	it.each([
		"request id 4080",
		"error 14081 occurred",
		'{"error":{"code":4081,"message":"bad input"}}',
	])("does not retry the number inside %j", (errorMessage) => {
		const message = fauxAssistantMessage("", { stopReason: "error", errorMessage });
		expect(isRetryableAssistantError(message)).toBe(false);
	});
});

describe("retry backoff jitter", () => {
	const policy: RetryPolicy = { enabled: true, maxRetries: 3, baseDelayMs: 100, maxAgentDelayMs: 300 };

	async function scheduledDelays(random: () => number, headers?: Record<string, string>): Promise<readonly number[]> {
		const delays: number[] = [];
		let calls = 0;
		await retryAssistantCall(
			async () =>
				++calls < 4
					? fauxAssistantMessage("", { stopReason: "error", errorMessage: "overloaded" })
					: fauxAssistantMessage("ok"),
			policy,
			undefined,
			{
				getRetryHeaders: () => headers,
				onRetryScheduled: (_attempt, _max, delayMs) => {
					delays.push(delayMs);
				},
			},
			random,
		);
		return delays;
	}

	it("shrinks a delay by at most 25 percent, like the Anthropic and OpenAI SDKs", () => {
		expect(jitterDelayMs(1000, () => 0)).toBe(1000);
		expect(jitterDelayMs(1000, () => 0.5)).toBe(875);
		expect(jitterDelayMs(1000, () => 1)).toBe(750);
		expect(jitterDelayMs(0, () => 0.5)).toBe(0);
	});

	it("draws one value per retry and keeps the exponential cap as the upper bound", async () => {
		expect(await scheduledDelays(() => 0)).toEqual([100, 200, 300]);
		expect(await scheduledDelays(() => 1)).toEqual([75, 150, 225]);
	});

	it("never goes below a server-requested delay", async () => {
		expect(await scheduledDelays(() => 1, { "retry-after-ms": "250" })).toEqual([250, 250, 250]);
	});
});
