import { describe, expect, it } from "vitest";
import { sessionModels } from "../../../src/extensions/antigravity-acp/acp/protocol/session-state.ts";
import { projectModels, resolveAcpModelId } from "../../../src/extensions/antigravity-acp/models.ts";
import { must } from "../must.ts";

// Regression: agy 1.5.2 lists thought_level only for the current family, so Neon/Hydrogen xhigh vanished.
const family = (id: string, levels: string[]) =>
	levels.map((level) => ({ modelId: `${id}-${level}`, name: `${id} (${level})` }));
const state = {
	configOptions: [
		{
			id: "model",
			name: "Model",
			category: "model",
			type: "select",
			currentValue: "gemini-4-carbon",
			options: [
				{ value: "gemini-4-carbon", name: "Gemini 4 Carbon" },
				{ value: "gemini-4-neon", name: "Gemini 4 Neon" },
				{ value: "gemini-x", name: "Gemini X" },
			],
		},
		{
			id: "thinking_level",
			name: "Thinking Level",
			category: "thought_level",
			type: "select",
			currentValue: "medium",
			options: [
				{ value: "low", name: "Low" },
				{ value: "medium", name: "Medium" },
				{ value: "high", name: "High" },
			],
		},
	],
	// gemini-x is absent from the legacy list: it keeps the cross-product fallback.
	models: {
		currentModelId: "gemini-4-carbon-medium",
		availableModels: [
			...family("gemini-4-carbon", ["medium", "high", "low"]),
			...family("gemini-4-neon", ["high", "xhigh", "medium", "low"]),
		],
	},
} as unknown as Parameters<typeof sessionModels>[0];

describe("thought_level discovery regression", () => {
	const available = must(sessionModels(state), "session models").availableModels;

	it("keeps a family's xhigh tier that thought_level does not list, and invents none for other families", () => {
		const ids = available.map((model) => model.modelId);
		expect(ids).toContain("gemini-4-neon-xhigh");
		expect(ids).not.toContain("gemini-4-carbon-xhigh");
		expect(ids.filter((id) => id.startsWith("gemini-x-"))).toEqual([
			"gemini-x-low",
			"gemini-x-medium",
			"gemini-x-high",
		]);
	});

	it("resolves max/xhigh to the real xhigh variant", () => {
		const neon = must(
			projectModels(available).find((model) => model.id === "gemini-4-neon"),
			"gemini-4-neon",
		);
		expect(resolveAcpModelId(neon, "xhigh")).toBe("gemini-4-neon-xhigh");
		expect(resolveAcpModelId(neon, "max")).toBe("gemini-4-neon-xhigh");
	});

	it("projects Claude without effort IDs as reasoning models and GPT-OSS as fixed", () => {
		const models = projectModels([
			{ modelId: "claude-opus-5.5", name: "Claude Opus 5.5" },
			{ modelId: "claude-sonnet-5.5", name: "Claude Sonnet 5.5" },
			{ modelId: "gpt-oss-120b", name: "GPT-OSS 120B (Medium)" },
		]);
		for (const id of ["claude-opus-5.5", "claude-sonnet-5.5"]) {
			const claude = must(
				models.find((model) => model.id === id),
				"claude model",
			);
			expect(claude.reasoning).toBe(true);
			expect(resolveAcpModelId(claude, "low")).toBe(id);
			expect(resolveAcpModelId(claude, "high")).toBe(id);
		}
		expect(
			must(
				models.find((model) => model.id === "gpt-oss-120b"),
				"gpt-oss-120b",
			).reasoning,
		).toBe(false);
	});

	it("groups Claude effort-qualified variants into one model", () => {
		const grouped = projectModels(
			["low", "medium", "high"].map((level) => ({
				modelId: `claude-sonnet-5.5-${level}`,
				name: `Claude Sonnet 5.5 (${must(level[0], "level initial").toUpperCase()}${level.slice(1)})`,
			})),
		);
		expect(grouped).toHaveLength(1);
	});
});
