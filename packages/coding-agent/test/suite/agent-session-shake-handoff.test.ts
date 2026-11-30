// Audit finding 10: shake spills old large tool results before LLM compaction; handoff asks the
// summary in the warm live prefix.
import { readFileSync } from "node:fs";
import type { AgentMessage } from "@nycode/agent-core";
import { fauxAssistantMessage, type Message, type ToolResultMessage } from "@nycode/ai";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type CompactionPreparation, compact } from "../../src/core/compaction/index.ts";
import { findShakeTargets, SHAKE_MIN_TOKENS } from "../../src/core/compaction/tool-result-pruning.ts";
import { createHarness } from "./harness.ts";

afterEach(() => vi.unstubAllEnvs());

function toolResult(text: string): ToolResultMessage {
	return {
		role: "toolResult",
		toolCallId: `c${Math.random()}`,
		toolName: "bash",
		content: [{ type: "text", text }],
		isError: false,
		timestamp: 0,
	};
}

describe("findShakeTargets", () => {
	it("picks large text results outside the recent window only", () => {
		const big = toolResult("x".repeat(SHAKE_MIN_TOKENS * 4 + 40));
		const small = toolResult("short");
		const recentBig = toolResult("y".repeat(SHAKE_MIN_TOKENS * 4 + 40));
		const messages: AgentMessage[] = [big, small, recentBig];
		expect(findShakeTargets(messages, SHAKE_MIN_TOKENS)).toEqual([big]);
		expect(findShakeTargets(messages, 0)).toEqual([big, recentBig]);
	});

	it("skips results with images", () => {
		const withImage: ToolResultMessage = {
			...toolResult("x".repeat(SHAKE_MIN_TOKENS * 4 + 40)),
			content: [
				{ type: "text", text: "x".repeat(SHAKE_MIN_TOKENS * 4 + 40) },
				{ type: "image", data: "AAAA", mimeType: "image/png" },
			],
		};
		expect(findShakeTargets([withImage], 0)).toEqual([]);
	});
});

describe("shake at the compaction threshold (NYCODE_SHAKE=1)", () => {
	it("spills the old result to disk and skips the summary call", async () => {
		vi.stubEnv("NYCODE_SHAKE", "1");
		const harness = await createHarness({
			settings: { compaction: { enabled: true, reserveTokens: 1000, keepRecentTokens: 200 } },
		});
		try {
			const model = harness.session.model;
			if (!model) throw new Error("no model");
			const window = model.contextWindow;
			const hugeText = "z".repeat(window * 4);
			harness.sessionManager.appendMessage({ role: "user", content: "run it", timestamp: 1 });
			harness.sessionManager.appendMessage({
				...fauxAssistantMessage("ok"),
				content: [{ type: "toolCall", id: "big", name: "bash", arguments: { command: "cat big" } }],
				stopReason: "toolUse",
			});
			harness.sessionManager.appendMessage({ ...toolResult(hugeText), toolCallId: "big" });
			harness.sessionManager.appendMessage({ ...fauxAssistantMessage("done"), timestamp: 2 });
			// Recent turns after the big result fill the keepRecentTokens window.
			harness.sessionManager.appendMessage({ role: "user", content: "r".repeat(2000), timestamp: 3 });
			harness.sessionManager.appendMessage({ ...fauxAssistantMessage("noted"), timestamp: 4 });
			harness.session.agent.state.messages = harness.sessionManager.buildSessionProjection().messages;
			harness.setResponses([fauxAssistantMessage("next")]);

			await harness.session.prompt("continue");

			expect(harness.eventsOfType("compaction_end")).toEqual([]);
			const shaken = harness.session.agent.state.messages.find(
				(m): m is ToolResultMessage => m.role === "toolResult" && m.toolCallId === "big",
			);
			const notice = shaken?.content[0]?.type === "text" ? shaken.content[0].text : "";
			expect(notice).toMatch(/^\[Old tool output moved out of context/);
			const path = /Full text: (\S+)/.exec(notice)?.[1];
			expect(readFileSync(path as string, "utf8")).toBe(hugeText);
			expect(harness.faux.state.callCount).toBe(1);
		} finally {
			harness.cleanup();
		}
	});
});

describe("handoff summary in the warm prefix", () => {
	const preparation = (messages: AgentMessage[]): CompactionPreparation => ({
		firstKeptEntryId: "kept",
		messagesToSummarize: messages,
		turnPrefixMessages: [],
		isSplitTurn: false,
		tokensBefore: 100,
		fileOps: { read: new Set(), written: new Set(), edited: new Set() },
		settings: { enabled: true, reserveTokens: 100, keepRecentTokens: 100 },
	});
	const prefix: Message[] = [
		{ role: "system", content: [{ type: "text", text: "live system" }], timestamp: 0 } as unknown as Message,
		{ role: "user", content: "do the work", timestamp: 0 },
	];

	it("sends the live prefix with the prompt cache kept", async () => {
		const harness = await createHarness();
		try {
			const model = harness.session.model;
			if (!model) throw new Error("no model");
			const seen: Array<{ messages: Message[]; cacheRetention?: string }> = [];
			const streamFn = vi.fn(
				async (_m: unknown, context: { messages: Message[] }, options: { cacheRetention?: string }) => {
					seen.push({ messages: context.messages, cacheRetention: options.cacheRetention });
					return { result: async () => fauxAssistantMessage("## Goal\nwarm summary") };
				},
			);
			const result = await compact(
				preparation([{ role: "user", content: "do the work", timestamp: 0 }]),
				model,
				"key",
				undefined,
				undefined,
				undefined,
				undefined,
				streamFn as never,
				undefined,
				undefined,
				undefined,
				undefined,
				prefix,
			);
			expect(result.summary).toContain("warm summary");
			expect(seen).toHaveLength(1);
			expect(seen[0].cacheRetention).toBe("short");
			expect(seen[0].messages.slice(0, 2)).toEqual(prefix);
		} finally {
			harness.cleanup();
		}
	});

	it("falls back to the standalone summary when the warm request calls a tool", async () => {
		const harness = await createHarness();
		try {
			const model = harness.session.model;
			if (!model) throw new Error("no model");
			const retentions: Array<string | undefined> = [];
			const streamFn = vi.fn(async (_m: unknown, _c: unknown, options: { cacheRetention?: string }) => {
				retentions.push(options.cacheRetention);
				const message =
					retentions.length === 1
						? {
								...fauxAssistantMessage("x"),
								content: [{ type: "toolCall", id: "t", name: "read", arguments: {} }],
							}
						: fauxAssistantMessage("## Goal\ncold summary");
				return { result: async () => message };
			});
			const result = await compact(
				preparation([{ role: "user", content: "do the work", timestamp: 0 }]),
				model,
				"key",
				undefined,
				undefined,
				undefined,
				undefined,
				streamFn as never,
				undefined,
				undefined,
				undefined,
				undefined,
				prefix,
			);
			expect(result.summary).toContain("cold summary");
			expect(retentions).toEqual(["short", "none"]);
		} finally {
			harness.cleanup();
		}
	});
});
