import { describe, expect, it } from "vitest";
import { sessionMetadata } from "../../../../src/extensions/antigravity-acp/acp/protocol/connection.ts";

describe("sessionMetadata", () => {
	it("returns {} when nativeWorkflows is true (thin mode)", () => {
		expect(sessionMetadata(true)).toEqual({});
	});

	it("returns {} when nativeWorkflows is true even with a systemPrompt", () => {
		expect(sessionMetadata(true, "some prompt")).toEqual({});
	});

	it("returns { antigravity: { enabledTools: [], systemPrompt: { append } } } when nativeWorkflows is false and systemPrompt is provided", () => {
		const result = sessionMetadata(false, "You are a coding assistant.");
		expect(result).toEqual({
			antigravity: {
				enabledTools: [],
				systemPrompt: { append: "You are a coding assistant." },
			},
		});
	});

	it("returns { antigravity: { enabledTools: [] } } when nativeWorkflows is false and no systemPrompt", () => {
		const result = sessionMetadata(false);
		expect(result).toEqual({
			antigravity: {
				enabledTools: [],
			},
		});
	});

	it("returns { antigravity: { enabledTools: [] } } when nativeWorkflows is false and systemPrompt is empty string", () => {
		const result = sessionMetadata(false, "");
		expect(result).toEqual({
			antigravity: {
				enabledTools: [],
			},
		});
	});

	it("does not include disabledTools in any path", () => {
		const thin = JSON.stringify(sessionMetadata(true));
		const fullWithPrompt = JSON.stringify(sessionMetadata(false, "x"));
		const fullNoPrompt = JSON.stringify(sessionMetadata(false));
		expect(thin).not.toContain("disabledTools");
		expect(fullWithPrompt).not.toContain("disabledTools");
		expect(fullNoPrompt).not.toContain("disabledTools");
	});
});
