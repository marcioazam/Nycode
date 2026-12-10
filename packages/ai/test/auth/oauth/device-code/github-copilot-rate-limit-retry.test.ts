import { afterEach, describe, expect, it, vi } from "vitest";
import { githubCopilotProvider } from "../../../../src/providers/gateways/github-copilot.ts";
import {
	jsonResponse,
	loginGitHubCopilotForTest,
	requireModelId,
	stubGitHubCopilotLoginFetch,
} from "./github-copilot-test-support.ts";

describe("GitHub Copilot rate limit retry", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		vi.useRealTimers();
	});

	// Login fetches the model catalog through fetchWithRateLimitRetry (maxRetries 2, 5000 ms budget).
	it.each([
		["the backoff on a negative retry-after", { "Retry-After": "-5" }, 500],
		["the backoff on an unreadable retry-after", { "Retry-After": "abc" }, 500],
		["retry-after-ms", { "retry-after-ms": "1500" }, 1500],
	] as const)("waits %s before the second catalog request", async (_name, headers, expectedDelayMs) => {
		vi.useFakeTimers();

		const modelId = requireModelId(githubCopilotProvider().getModels(), 0);
		let catalogRequestCount = 0;
		stubGitHubCopilotLoginFetch({
			models: () => {
				catalogRequestCount += 1;
				return catalogRequestCount === 1
					? jsonResponse({ error: "too many requests" }, 429, headers)
					: jsonResponse({ data: [{ id: modelId, model_picker_enabled: true, policy: { state: "enabled" } }] });
			},
		});

		const loginPromise = loginGitHubCopilotForTest({
			onDeviceCode: () => {},
			onPrompt: async () => "",
		});
		await vi.advanceTimersByTimeAsync(1000);
		expect(catalogRequestCount).toBe(1);
		await vi.advanceTimersByTimeAsync(expectedDelayMs - 1);
		expect(catalogRequestCount).toBe(1);
		await vi.advanceTimersByTimeAsync(1);
		await expect(loginPromise).resolves.toBeDefined();

		expect(catalogRequestCount).toBe(2);
	});
});
