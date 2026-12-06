import type { Api, Model } from "@nycode/ai/compat";
import { describe, expect, it } from "vitest";
import {
	hasDefaultModelProvider,
	isUnknownModel,
	llamaCppPostLoginGuidance,
} from "../../../../src/modes/interactive/mode-ui/provider-auth/login-guidance.ts";

describe("hasDefaultModelProvider", () => {
	it("accepts a provider with a default model", () => {
		expect(hasDefaultModelProvider("anthropic")).toBe(true);
	});

	it("refuses an unknown provider", () => {
		expect(hasDefaultModelProvider("no-such-provider")).toBe(false);
	});

	it("refuses keys inherited from Object.prototype", () => {
		expect(hasDefaultModelProvider("constructor")).toBe(false);
		expect(hasDefaultModelProvider("toString")).toBe(false);
		expect(hasDefaultModelProvider("hasOwnProperty")).toBe(false);
	});
});

describe("isUnknownModel", () => {
	it("detects the unknown placeholder model", () => {
		expect(isUnknownModel({ provider: "unknown", id: "unknown", api: "unknown" } as Model<Api>)).toBe(true);
		expect(isUnknownModel({ provider: "anthropic", id: "unknown", api: "unknown" } as Model<Api>)).toBe(false);
		expect(isUnknownModel(undefined)).toBe(false);
	});
});

describe("llamaCppPostLoginGuidance", () => {
	it("reports an error when no llama.cpp model is available", () => {
		expect(llamaCppPostLoginGuidance("Logged in", 0).error).toContain("No llama.cpp models");
	});

	it("points at /model when models are available", () => {
		expect(llamaCppPostLoginGuidance("Logged in", 2).status).toContain("/model");
	});
});
