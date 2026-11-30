import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { isTransientGoalText, relocateGoalCacheBreakpoints } from "../../src/extensions/goal/prompt-cache.ts";

interface AnthropicBlock {
	type: string;
	text: string;
	cache_control?: { type: string; ttl?: string };
}

interface AnthropicPayload {
	messages: Array<{ role: string; customType?: string; content: AnthropicBlock[] }>;
}

describe("goal prompt-cache breakpoint relocation", () => {
	test("relocates Anthropic cache_control off transient /goal tail back to last stable block without duplicating", () => {
		const payload: AnthropicPayload = {
			messages: [
				{
					role: "user",
					content: [{ type: "text", text: "Fix the billing parser" }],
				},
				{
					role: "assistant",
					content: [{ type: "text", text: "Updated billing.ts and ran tests." }],
				},
				{
					role: "user",
					content: [
						{
							type: "text",
							text: "Goal not yet met (turn 3 · 1m 20s · 12.0k tokens): missing edge test\nGoal: all tests pass",
							cache_control: { type: "ephemeral", ttl: "1h" },
						},
					],
				},
			],
		};

		const result = relocateGoalCacheBreakpoints(payload) as typeof payload | undefined;
		assert.ok(result);
		assert.equal(result.messages[2]!.content[0]!.cache_control, undefined);
		assert.deepEqual(result.messages[1]!.content[0]!.cache_control, { type: "ephemeral", ttl: "1h" });

		// Calling again is a no-op (no duplication)
		assert.equal(relocateGoalCacheBreakpoints(result), undefined);

		// When the stable block already has cache_control, removes from tail without overwriting/duplicating
		const alreadyMarked: AnthropicPayload = {
			messages: [
				{
					role: "assistant",
					content: [{ type: "text", text: "stable block", cache_control: { type: "ephemeral" } }],
				},
				{
					role: "user",
					customType: "goal-continuation",
					content: [
						{
							type: "text",
							text: "Goal retry 1/3 after a failed turn",
							cache_control: { type: "ephemeral" },
						},
					],
				},
			],
		};
		const deduped = relocateGoalCacheBreakpoints(alreadyMarked) as typeof alreadyMarked | undefined;
		assert.ok(deduped);
		assert.equal(deduped.messages[1]!.content[0]!.cache_control, undefined);
		assert.deepEqual(deduped.messages[0]!.content[0]!.cache_control, { type: "ephemeral" });
	});

	test("relocates Bedrock cachePoint off transient /goal tail back to last stable message without duplicating", () => {
		const payload = {
			messages: [
				{
					role: "user",
					content: [{ text: "Implement feature X" }],
				},
				{
					role: "assistant",
					content: [{ text: "Implemented X in src/x.ts" }],
				},
				{
					role: "user",
					customType: "goal-reminder",
					content: [{ text: "[goal-reminder] Keep going" }, { cachePoint: { type: "default" } }],
				},
			],
		};

		const relocated = relocateGoalCacheBreakpoints(payload) as typeof payload | undefined;
		assert.ok(relocated);
		assert.equal(relocated.messages[2]!.content.length, 1);
		assert.deepEqual(relocated.messages[1]!.content.at(-1), { cachePoint: { type: "default" } });

		// No-op when stable message already carries cachePoint
		const withExisting = {
			messages: [
				{
					role: "assistant",
					content: [{ text: "Stable reply" }, { cachePoint: { type: "default" } }],
				},
				{
					role: "user",
					content: [{ text: "Goal check-in: still running" }, { cachePoint: { type: "default" } }],
				},
			],
		};
		const cleaned = relocateGoalCacheBreakpoints(withExisting) as typeof withExisting | undefined;
		assert.ok(cleaned);
		assert.equal(cleaned.messages[1]!.content.length, 1);
		assert.equal(
			cleaned.messages[0]!.content.filter((b) => "cachePoint" in b).length,
			1,
			"must not duplicate cachePoint on stable message",
		);
	});

	test("leaves non-transient user messages untouched", () => {
		assert.equal(isTransientGoalText("Regular user prompt"), false);
		const payload: AnthropicPayload = {
			messages: [
				{ role: "assistant", content: [{ type: "text", text: "hi" }] },
				{
					role: "user",
					content: [{ type: "text", text: "Please inspect src/index.ts", cache_control: { type: "ephemeral" } }],
				},
			],
		};
		assert.equal(relocateGoalCacheBreakpoints(payload), undefined);
		assert.deepEqual(payload.messages[1]!.content[0]!.cache_control, { type: "ephemeral" });
	});
});
