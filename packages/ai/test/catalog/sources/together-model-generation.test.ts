import { afterEach, describe, expect, it } from "vitest";
import type { ModelsDevV2Model } from "../../../catalog/sources/models-dev.ts";
import type { Api, Model } from "../../../src/types/model-types.ts";
import { removeGeneratorRoots, requireModel, runGenerator } from "./upstream-catalog-mock.ts";

afterEach(removeGeneratorRoots);

function togetherModel(id: string, reasoning: boolean): ModelsDevV2Model {
	// models.dev lists effort levels for gpt-oss; the shared rules turn them into the full level map.
	const effort =
		id === "openai/gpt-oss-120b" ? { effort: ["low", "medium", "high"] as ("low" | "medium" | "high")[] } : {};
	return {
		id,
		type: "chat",
		name: id,
		modalities: { input: ["text"], output: ["text"] },
		capabilities: {
			tools: { supported: true },
			reasoning: reasoning ? { supported: true, toggle: true, ...effort } : { supported: false },
		},
		api: {},
	};
}

function generateTogetherModels(entries: Record<string, boolean>): Record<string, Model<Api>> {
	const models = Object.entries(entries).map(([id, reasoning]) => togetherModel(id, reasoning));
	const run = runGenerator({ togetherai: { models: Object.fromEntries(models.map((model) => [model.id, model])) } });
	expect(run.result.status, `${run.result.stdout}\n${run.result.stderr}`).toBe(0);
	expect(run.result.stderr).toBe("");
	return run.provider("together");
}

describe("Together model generation", () => {
	it("models Together reasoning controls from the Together API surface", () => {
		const models = generateTogetherModels({
			"openai/gpt-oss-120b": true,
			"deepseek-ai/DeepSeek-V4-Pro-0813": true,
			"acme/generic-reasoner": true,
			"acme/plain-chat": false,
		});

		const gptOss = requireModel(models, "openai/gpt-oss-120b");
		expect(gptOss.thinkingLevelMap).toEqual({
			off: null,
			minimal: null,
			low: "low",
			medium: "medium",
			high: "high",
			max: null,
			xhigh: null,
		});
		expect(gptOss.compat).toMatchObject({ supportsReasoningEffort: true, thinkingFormat: "openai" });

		const deepSeekV4 = requireModel(models, "deepseek-ai/DeepSeek-V4-Pro-0813");
		expect(deepSeekV4.thinkingLevelMap).toEqual({
			minimal: null,
			low: null,
			medium: null,
			high: "high",
			xhigh: null,
		});
		expect(deepSeekV4.compat).toMatchObject({ supportsReasoningEffort: true, thinkingFormat: "together" });
	});

	it("defaults other reasoning models to the toggle format and non-reasoning models to the base compat", () => {
		const models = generateTogetherModels({ "acme/generic-reasoner": true, "acme/plain-chat": false });

		const generic = requireModel(models, "acme/generic-reasoner");
		expect(generic.thinkingLevelMap).toEqual({ minimal: null, low: null, medium: null });
		expect(generic.compat).toMatchObject({ supportsReasoningEffort: false, thinkingFormat: "together" });

		const plain = requireModel(models, "acme/plain-chat");
		expect(plain.thinkingLevelMap).toBeUndefined();
		// Provider-level defaults add thinkingFormat "together"; BASE_COMPAT fields stay as authored.
		expect(plain.compat).toEqual({
			supportsStore: false,
			supportsReasoningEffort: false,
			maxTokensField: "max_tokens",
			supportsStrictMode: false,
			supportsLongCacheRetention: false,
			thinkingFormat: "together",
		});
	});
});
