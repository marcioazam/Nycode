import { describe, expect, it } from "vitest";
import { transformMessages } from "../../../src/api/transform-messages.ts";
import { getModel } from "../../../src/compat.ts";
import type { AssistantMessage, Message, ToolResultMessage } from "../../../src/types/messages.ts";
import type { Model } from "../../../src/types/model-types.ts";

const targetModel: Model<"openai-responses"> = {
	id: "gpt-5",
	name: "GPT-5",
	api: "openai-responses",
	provider: "openai",
	baseUrl: "https://api.openai.com/v1",
	reasoning: true,
	input: ["text"],
	cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
	contextWindow: 400000,
	maxTokens: 128000,
};

function makeAssistantMessage(
	overrides: Partial<AssistantMessage> & Pick<AssistantMessage, "stopReason" | "content">,
): AssistantMessage {
	return {
		role: "assistant",
		api: "openai-responses",
		provider: "openai",
		model: "gpt-5",
		usage: {
			input: 1,
			output: 1,
			cacheRead: 0,
			cacheWrite: 0,
			totalTokens: 2,
			cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
		},
		timestamp: 100,
		...overrides,
	};
}

function makeToolResult(toolCallId: string, text = "ok", toolName = "bash"): ToolResultMessage {
	return {
		role: "toolResult",
		toolCallId,
		toolName,
		content: [{ type: "text", text }],
		isError: false,
		timestamp: 101,
	};
}

describe("Symmetric orphan toolResult normalization in transformMessages (Achado 29)", () => {
	it("drops orphan toolResults at conversation start, after dropped error/aborted turns, and on duplicate consumption", () => {
		const messages: Message[] = [
			// 1. Orphan toolResult before any assistant message (e.g. context compaction boundary)
			makeToolResult("call_compacted_orphan", "stale output"),
			{ role: "user", content: "run checks", timestamp: 10 },
			// 2. Aborted assistant turn with partial toolCall whose toolResult was appended
			makeAssistantMessage({
				stopReason: "aborted",
				content: [{ type: "toolCall", id: "call_aborted_1", name: "bash", arguments: { cmd: "ls" } }],
			}),
			makeToolResult("call_aborted_1", "aborted tool output"),
			// 3. Errored assistant turn with partial toolCall
			makeAssistantMessage({
				stopReason: "error",
				errorMessage: "stream cut",
				content: [{ type: "toolCall", id: "call_errored_1", name: "bash", arguments: { cmd: "pwd" } }],
			}),
			makeToolResult("call_errored_1", "errored tool output"),
			// 4. Valid assistant toolCall + paired toolResult + duplicate toolResult with same ID
			makeAssistantMessage({
				stopReason: "toolUse",
				content: [
					{ type: "toolCall", id: "call_valid_1", name: "read", arguments: { path: "a.ts" } },
					{ type: "toolCall", id: "call_unanswered_2", name: "read", arguments: { path: "b.ts" } },
				],
			}),
			makeToolResult("call_valid_1", "file a contents", "read"),
			makeToolResult("call_valid_1", "duplicate result should be dropped", "read"),
			{ role: "user", content: "continue", timestamp: 200 },
		];

		const normalized = transformMessages(messages, targetModel);

		const toolResults = normalized.filter((m): m is ToolResultMessage => m.role === "toolResult");
		expect(toolResults.map((tr) => ({ id: tr.toolCallId, isError: tr.isError }))).toEqual([
			{ id: "call_valid_1", isError: false },
			// Synthetic error result inserted for unanswered call_unanswered_2 before user turn
			{ id: "call_unanswered_2", isError: true },
		]);
		expect(toolResults[0]?.content).toEqual([{ type: "text", text: "file a contents" }]);
	});

	it("matches normalized toolCall IDs before checking orphan status", () => {
		const messages: Message[] = [
			makeAssistantMessage({
				provider: "anthropic",
				api: "anthropic-messages",
				stopReason: "toolUse",
				content: [{ type: "toolCall", id: "raw:id/1", name: "bash", arguments: {} }],
			}),
			makeToolResult("raw:id/1", "matched after id normalization"),
			makeToolResult("unmatched:id/2", "orphan"),
		];

		const normalized = transformMessages(messages, targetModel, (id) => id.replace(/[^a-zA-Z0-9_-]/g, "_"));
		const toolResults = normalized.filter((m): m is ToolResultMessage => m.role === "toolResult");
		expect(toolResults).toHaveLength(1);
		expect(toolResults[0]?.toolCallId).toBe("raw_id_1");
	});

	// Moved from test/api/anthropic/cache/anthropic-cache-prefix-and-checkpoints.test.ts: covers the
	// same-provider anthropic path where a reused toolCall id spans a dropped errored turn and a valid one.
	it("drops orphaned toolResults belonging to skipped errored/aborted assistant turns without dropping subsequent turns", () => {
		const model = getModel("anthropic", "claude-haiku-4-5");
		const usage = {
			input: 0,
			output: 0,
			cacheRead: 0,
			cacheWrite: 0,
			totalTokens: 0,
			cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
		};
		const erroredAssistant: AssistantMessage = {
			role: "assistant",
			content: [{ type: "toolCall", id: "call_dup", name: "read", arguments: { path: "a.ts" } }],
			api: model.api,
			provider: model.provider,
			model: model.id,
			usage,
			stopReason: "error",
			timestamp: 2,
		};
		const validAssistant: AssistantMessage = {
			...erroredAssistant,
			stopReason: "toolUse",
			timestamp: 4,
		};
		const transformed = transformMessages(
			[
				{ role: "user", content: "go", timestamp: 1 },
				erroredAssistant,
				{
					role: "toolResult",
					toolCallId: "call_dup",
					toolName: "read",
					content: [{ type: "text", text: "cancelled" }],
					isError: true,
					timestamp: 3,
				},
				validAssistant,
				{
					role: "toolResult",
					toolCallId: "call_dup",
					toolName: "read",
					content: [{ type: "text", text: "real contents" }],
					isError: false,
					timestamp: 5,
				},
			],
			model,
		);

		expect(transformed.map((m) => m.role)).toEqual(["user", "assistant", "toolResult"]);
		const keptResult = transformed[2];
		expect(keptResult?.role).toBe("toolResult");
		if (keptResult?.role === "toolResult") {
			expect(keptResult.content).toEqual([{ type: "text", text: "real contents" }]);
		}
	});
});
