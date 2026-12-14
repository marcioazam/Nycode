import { describe, expect, it } from "vitest";
import { buildCatalog } from "../../../../catalog/build.ts";
import zai from "../../../../catalog/providers/labs-cn/zai.ts";
import type { CatalogSources } from "../../../../catalog/sources/index.ts";
import { must } from "../../catalog-test-support.ts";

type SourceModel = NonNullable<CatalogSources["modelsDev"][string]["models"]>[string];

// models.dev no longer lists GLM-5.2 and the highspeed variants, so the quirks that applied to them are checked on a
// synthetic source instead of the live catalog.
function glmModel(id: string, price: { input: number; output: number; cacheRead: number }): SourceModel {
	return {
		id,
		type: "chat",
		name: id,
		modalities: { input: ["text"], output: ["text"] },
		capabilities: {
			tools: { supported: true },
			reasoning: { supported: true, effort: ["high", "max"] },
		},
		limit: { context: 1000000, output: 131072 },
		cost: {
			text: {
				input: { price: price.input, cache: { read: price.cacheRead, write: 0 } },
				output: { price: price.output },
			},
		},
		api: {},
	};
}

const apiPrice = { input: 1.4, output: 4.4, cacheRead: 0.26 };
const sources: CatalogSources = {
	modelsDev: {
		"zai-coding-plan": {
			models: {
				"glm-5.2": glmModel("glm-5.2", { input: 0, output: 0, cacheRead: 0 }),
				"glm-5.2-highspeed": glmModel("glm-5.2-highspeed", { input: 0, output: 0, cacheRead: 0 }),
				"glm-5.3-highspeed": glmModel("glm-5.3-highspeed", { input: 0, output: 0, cacheRead: 0 }),
			},
		},
		zai: { models: { "glm-5.2": glmModel("glm-5.2", apiPrice) } },
	},
	modelsDevDecisions: {},
	openRouter: { chat: [], images: [], classifiers: [] },
	aiGateway: { chat: [], classifiers: [] },
	nvidiaModelIds: new Map(),
};

describe("Z.AI Coding Plan catalog", () => {
	const chat = buildCatalog([zai], sources, true).zai?.chat ?? [];

	it("maps GLM-5.2 thinking off to none and keeps the effort levels", () => {
		for (const id of ["glm-5.2", "glm-5.2-highspeed"]) {
			const model = must(
				chat.find((candidate) => candidate.id === id),
				id,
			);
			expect(model).toMatchObject({ compat: { supportsReasoningEffort: true } });
			expect(model.thinkingLevelMap).toEqual({
				off: "none",
				minimal: null,
				low: null,
				medium: null,
				high: "high",
				xhigh: null,
				max: "max",
			});
		}
	});

	it("uses API-equivalent reference costs for Coding Plan models", () => {
		expect(chat.find((model) => model.id === "glm-5.2")?.cost).toEqual({
			input: 1.4,
			output: 4.4,
			cacheRead: 0.26,
			cacheWrite: 0,
		});
	});

	it("keeps zero costs for Coding Plan models without a matching API price", () => {
		const zeroCost = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };

		expect(chat.find((model) => model.id === "glm-5.2-highspeed")?.cost).toEqual(zeroCost);
		expect(chat.find((model) => model.id === "glm-5.3-highspeed")?.cost).toEqual(zeroCost);
	});
});
