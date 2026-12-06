// Assertion helpers shared by the API tests of this directory.

import { expect } from "vitest";
import { getEnvApiKey } from "../../src/compat/env-api-keys.ts";
import { type BuiltinProvider, getModels, getProviders, streamSimple } from "../../src/compat.ts";
import type { Api, KnownProvider, Model } from "../../src/types/model-types.ts";
import type { SimpleStreamOptions } from "../../src/types/request-options.ts";
import type { Context } from "../../src/types/tools-and-context.ts";
import { resolveApiKey } from "../live-credentials/auth-json.ts";

export function must<T>(value: T | undefined, what: string): T {
	if (value === undefined) throw new Error(`expected ${what} to be defined`);
	return value;
}

// Probe-case selection for the anthropic-messages E2E suites: one representative model per
// provider, preferring cheap current-generation Claude routes.

export interface AnthropicMessagesE2ECase {
	name: string;
	provider: BuiltinProvider;
	model: Model<"anthropic-messages">;
	apiKey: string | undefined;
}

// Async so the github-copilot token resolution (a possible OAuth refresh) only happens
// when an anthropic-messages E2E suite actually collects probe cases.
export async function collectAnthropicMessagesCases(): Promise<AnthropicMessagesE2ECase[]> {
	const githubCopilotToken = await resolveApiKey("github-copilot");
	const getE2EApiKey = (provider: KnownProvider): string | undefined => {
		if (provider === "github-copilot") {
			return githubCopilotToken;
		}
		return getEnvApiKey(provider);
	};
	return getProviders().flatMap((provider) => {
		const models = (getModels(provider) as Model<Api>[]).filter(
			(model) => model.api === "anthropic-messages",
		) as Model<"anthropic-messages">[];
		return models.map((model) => ({
			name: `${provider}/${model.id}`,
			provider,
			model,
			apiKey: getE2EApiKey(provider),
		}));
	});
}

function getProbePriority(model: Model<"anthropic-messages">): number {
	const modelId = model.id.toLowerCase();
	const cost = model.cost.input + model.cost.output;
	let priority = cost;

	// Prefer current Claude 4 Haiku routes when present: they are cheap and avoid
	// stale Claude 3.x aliases that can remain in catalogs after upstream removal.
	if (modelId.includes("haiku") && (modelId.includes("4-5") || modelId.includes("4.5"))) {
		priority -= 1000;
	} else if (modelId.includes("sonnet") && (modelId.includes("4-") || modelId.includes("4."))) {
		priority -= 750;
	} else if (modelId.includes("claude") && (modelId.includes("4-") || modelId.includes("4."))) {
		priority -= 500;
	}

	return priority;
}

export function selectOneCasePerProvider(cases: AnthropicMessagesE2ECase[]): AnthropicMessagesE2ECase[] {
	const byProvider = new Map<BuiltinProvider, AnthropicMessagesE2ECase[]>();
	for (const testCase of cases) {
		const providerCases = byProvider.get(testCase.provider) ?? [];
		providerCases.push(testCase);
		byProvider.set(testCase.provider, providerCases);
	}

	return Array.from(byProvider.values()).flatMap((providerCases) => {
		const [best] = providerCases.sort(
			(a, b) => getProbePriority(a.model) - getProbePriority(b.model) || a.model.id.localeCompare(b.model.id),
		);
		return best ? [best] : [];
	});
}

// Shared harness for the "thinking disabled" E2E suites: a deterministic pong-counting prompt
// plus a streaming run that counts thinking events.

export type SimpleOptionsWithExtras = SimpleStreamOptions & Record<string, unknown>;

export interface ThinkingDisabledRunResult {
	thinkingEventCount: number;
	thinkingCharCount: number;
	text: string;
	outputTokens: number;
	contentTypes: string[];
}

export function makeThinkingDisabledContext(): Context {
	return {
		systemPrompt: "You are a precise assistant. Follow the requested output format exactly.",
		messages: [
			{
				role: "user",
				content:
					"Before replying, carefully solve 36863 * 5279 internally. Then reply with the word pong repeated exactly 40 times, separated by single spaces. Do not add any other text.",
				timestamp: Date.now(),
			},
		],
	};
}

export function countPongs(text: string): number {
	return text.match(/\bpong\b/gi)?.length ?? 0;
}

export async function runWithoutReasoning<TApi extends Api>(
	model: Model<TApi>,
	options: SimpleOptionsWithExtras = {},
): Promise<ThinkingDisabledRunResult> {
	const s = streamSimple(model, makeThinkingDisabledContext(), {
		maxTokens: 160,
		temperature: 0,
		...options,
	});

	let thinkingEventCount = 0;
	let thinkingCharCount = 0;

	for await (const event of s) {
		if (event.type === "thinking_start" || event.type === "thinking_end") {
			thinkingEventCount += 1;
		}
		if (event.type === "thinking_delta") {
			thinkingEventCount += 1;
			thinkingCharCount += event.delta.length;
		}
	}

	const response = await s.result();
	expect(response.stopReason, response.errorMessage).toBe("stop");

	const text = response.content
		.filter((block) => block.type === "text")
		.map((block) => block.text)
		.join("")
		.trim();

	return {
		thinkingEventCount,
		thinkingCharCount,
		text,
		outputTokens: response.usage.output,
		contentTypes: response.content.map((block) => block.type),
	};
}
