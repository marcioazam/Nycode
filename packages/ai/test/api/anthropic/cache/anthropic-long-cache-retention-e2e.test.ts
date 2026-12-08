import { describe, expect, it } from "vitest";
import { type BuiltinProvider, complete } from "../../../../src/compat.ts";
import type { Model } from "../../../../src/types/model-types.ts";
import type { ProviderStreamOptions } from "../../../../src/types/request-options.ts";
import { collectAnthropicMessagesCases, selectOneCasePerProvider } from "../../api-test-support.ts";

const probeCases = selectOneCasePerProvider(await collectAnthropicMessagesCases());

function withLongCacheRetention(model: Model<"anthropic-messages">): Model<"anthropic-messages"> {
	return {
		...model,
		compat: {
			...model.compat,
			supportsLongCacheRetention: true,
		},
	};
}

async function expectLongCacheRetentionAccepted(
	model: Model<"anthropic-messages">,
	apiKey: string | undefined,
): Promise<void> {
	const options: ProviderStreamOptions = {
		...(apiKey ? { apiKey } : {}),
		cacheRetention: "long",
		maxTokens: 128,
		thinkingEnabled: false,
	};
	const response = await complete(
		model,
		{
			systemPrompt: "You are a concise assistant.",
			messages: [
				{
					role: "user",
					content: "Reply with exactly: long cache retention accepted",
					timestamp: Date.now(),
				},
			],
		},
		options,
	);

	expect(response.errorMessage, response.errorMessage).toBeFalsy();
	expect(response.stopReason, response.errorMessage).not.toBe("error");
}

describe("Anthropic Messages long cache retention E2E", () => {
	it("selects one representative anthropic-messages probe per expected provider and respects compat flags", () => {
		const expectedProviders: BuiltinProvider[] = [
			"anthropic",
			"fireworks",
			"github-copilot",
			"minimax",
			"opencode",
			"openrouter",
		];
		const selectedProviders = probeCases.map((testCase) => testCase.provider);
		expect(new Set(selectedProviders).size).toBe(selectedProviders.length);
		for (const provider of expectedProviders) {
			expect(selectedProviders).toContain(provider);
		}
		for (const testCase of probeCases) {
			expect(testCase.model.api).toBe("anthropic-messages");
		}

		const anthropicCase = probeCases.find((testCase) => testCase.provider === "anthropic");
		const fireworksCase = probeCases.find((testCase) => testCase.provider === "fireworks");
		expect(anthropicCase?.model.compat?.supportsLongCacheRetention).not.toBe(false);
		if (!fireworksCase) throw new Error("Expected a fireworks probe case");
		expect(fireworksCase.model.compat?.supportsLongCacheRetention).toBe(false);
		expect(withLongCacheRetention(fireworksCase.model).compat?.supportsLongCacheRetention).toBe(true);
	});

	describe("forced long cache retention probe", () => {
		for (const testCase of probeCases) {
			const model = withLongCacheRetention(testCase.model);

			it.skipIf(!testCase.apiKey)(`${testCase.name} accepts long cache retention`, { retry: 2 }, async () => {
				await expectLongCacheRetentionAccepted(model, testCase.apiKey);
			});
		}
	});
});
