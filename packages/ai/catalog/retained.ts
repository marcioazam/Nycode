// Models models.dev dropped on 2026-12-01 that the providers still serve and that clients, docs and tests pin by id.
// Each keeps its last generated definition; provider `finalize` rules still run on it. A catalog update that removes
// a model old clients rely on breaks them (catalog/README.md), so these stay until the provider retires the model.
// shortcut: hand-kept snapshots, not refreshed from upstream; drop an entry when its provider retires the model.
import type { ChatModel } from "./define.ts";

const SONNET_4_5 = {
	api: "anthropic-messages",
	provider: "anthropic",
	baseUrl: "https://api.anthropic.com",
	reasoning: true,
	input: ["text", "image"],
	cost: { input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 },
	contextWindow: 200000,
	maxTokens: 64000,
} as const;

const ZAI_CN = {
	api: "openai-completions",
	provider: "zai-coding-cn",
	baseUrl: "https://open.bigmodel.cn/api/coding/paas/v4",
	reasoning: true,
} as const;

/** The retained models of a provider, by provider id. */
export const RETAINED_MODELS: Readonly<Record<string, readonly ChatModel[]>> = {
	anthropic: [
		{ ...SONNET_4_5, id: "claude-sonnet-4-5", name: "Claude Sonnet 4.5 (latest)", input: ["text", "image"] },
		{ ...SONNET_4_5, id: "claude-sonnet-4-5-20250929", name: "Claude Sonnet 4.5", input: ["text", "image"] },
	],
	"google-vertex": [
		{
			id: "gemini-2.5-flash",
			name: "Gemini 2.5 Flash",
			api: "google-vertex",
			provider: "google-vertex",
			baseUrl: "https://{location}-aiplatform.googleapis.com",
			reasoning: true,
			input: ["text", "image"],
			cost: { input: 0.3, output: 2.5, cacheRead: 0.03, cacheWrite: 0 },
			contextWindow: 1048576,
			maxTokens: 65536,
		},
	],
	groq: [
		{
			id: "qwen/qwen3.6-27b",
			name: "Qwen3.6 27B",
			api: "openai-completions",
			provider: "groq",
			baseUrl: "https://api.groq.com/openai/v1",
			reasoning: true,
			input: ["text", "image"],
			cost: { input: 0.6, output: 3, cacheRead: 0.3, cacheWrite: 0 },
			contextWindow: 131072,
			maxTokens: 16384,
			thinkingLevelMap: {
				off: "none",
				minimal: null,
				low: null,
				medium: null,
				high: "default",
				xhigh: null,
				max: null,
			},
		},
	],
	"zai-coding-cn": [
		{
			...ZAI_CN,
			id: "glm-4.6v",
			name: "GLM-4.6V",
			input: ["text", "image"],
			cost: { input: 0.3, output: 0.9, cacheRead: 0.05, cacheWrite: 0 },
			contextWindow: 128000,
			maxTokens: 32768,
			compat: { thinkingFormat: "zai", zaiToolStream: true },
		},
		{
			...ZAI_CN,
			id: "glm-5.3-highspeed",
			name: "GLM-5.3 Highspeed",
			input: ["text"],
			cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
			contextWindow: 1000000,
			maxTokens: 131072,
			thinkingLevelMap: {
				off: null,
				minimal: null,
				low: "low",
				medium: null,
				high: "high",
				xhigh: null,
				max: "max",
			},
			compat: { thinkingFormat: "zai", supportsReasoningEffort: true, zaiToolStream: true },
		},
	],
};
