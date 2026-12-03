import { describe, expect, it } from "vitest";
import { buildCatalog } from "../../../../catalog/build.ts";
import mistral from "../../../../catalog/providers/labs/mistral.ts";
import { getEffortThinkingLevelMap } from "../../../../catalog/reasoning.ts";
import type { CatalogSources } from "../../../../catalog/sources/index.ts";

const sources: CatalogSources = {
	modelsDev: {},
	modelsDevDecisions: {},
	openRouter: { chat: [], images: [], classifiers: [] },
	aiGateway: { chat: [], classifiers: [] },
	nvidiaModelIds: new Map(),
};

describe("Mistral catalog", () => {
	it("adds Mistral Medium 3.5 when models.dev does not list it, with the none/high effort levels", () => {
		const chat = buildCatalog([mistral], sources, true).mistral?.chat ?? [];
		const medium = chat.find((model) => model.id === "mistral-medium-3.5");
		expect(medium?.thinkingLevelMap).toEqual(
			getEffortThinkingLevelMap([{ type: "effort", values: ["none", "high"] }]),
		);
		expect(medium?.thinkingLevelMap).toEqual({
			off: "none",
			minimal: null,
			low: null,
			medium: null,
			high: "high",
			xhigh: null,
			max: null,
		});
	});
});
