// Regression tests for S07R1-1: repeated tool-call IDs across rounds (such as Mistral's fallback `toolcall0`)
// must correlate each tool result, live slot and nested-call cache to its own assistant round, never across rounds.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { AssistantMessage, ToolResultMessage } from "@nycode/ai";
import { fauxAssistantMessage } from "@nycode/ai/providers/faux";
import type { ConversationView, EntryId, LiveState } from "@nycode/durable";
import { buildTranscript } from "../../../src/web/chat/transcript.ts";
import { wholeView } from "../../fixtures/transcript/whole-view.ts";

const conversation = { id: 1 } as ConversationView["conversation"];
type NestedSlot = NonNullable<LiveState["nestedTools"]>[number];

function assistantEntry(
	id: number,
	timestamp: number,
	callId: string,
	toolName = "bash",
	args: Record<string, string> = {},
): ConversationView["entries"][number] {
	return {
		id: id as EntryId,
		conversationId: conversation.id,
		kind: "nycode.assistant",
		model: [
			{
				...fauxAssistantMessage([]),
				content: [{ type: "toolCall", id: callId, name: toolName, arguments: args }],
				stopReason: "toolUse",
				timestamp,
			} satisfies AssistantMessage,
		],
	};
}

function resultEntry(
	id: number,
	timestamp: number,
	callId: string,
	toolName: string,
	output: string,
	isError = false,
): ConversationView["entries"][number] {
	const result: ToolResultMessage = {
		role: "toolResult",
		toolCallId: callId,
		toolName,
		content: [{ type: "text", text: output }],
		isError,
		timestamp,
	};
	return {
		id: id as EntryId,
		conversationId: conversation.id,
		kind: "nycode.tool-result",
		model: [result],
	};
}

test("S07R1-1: repeated fallback tool-call ids attach each round's own result and status", () => {
	const view: ConversationView = {
		conversation,
		entries: [
			assistantEntry(1, 100, "toolcall0", "bash", { command: "false" }),
			resultEntry(2, 110, "toolcall0", "bash", "first failed", true),
			assistantEntry(3, 200, "toolcall0", "bash", { command: "echo ok" }),
			resultEntry(4, 210, "toolcall0", "bash", "second succeeded", false),
		],
		docs: {},
	};

	const assistantItems = buildTranscript(wholeView(view)).items.filter((item) => item.type === "assistant");
	assert.equal(assistantItems.length, 2);

	const firstTool = assistantItems[0]?.tools[0];
	const secondTool = assistantItems[1]?.tools[0];
	assert.equal(firstTool?.output, "first failed");
	assert.equal(firstTool?.status, "error");
	assert.equal(secondTool?.output, "second succeeded");
	assert.equal(secondTool?.status, "done");
});

test("S07R1-1: an earlier unanswered call does not steal a later round's result or live slot", () => {
	const view: ConversationView = {
		conversation,
		entries: [
			assistantEntry(10, 1000, "toolcall0", "bash", { command: "aborted" }),
			assistantEntry(11, 2000, "toolcall0", "bash", { command: "running-now" }),
		],
		docs: {
			"nycode.live": {
				run: { taskId: 1, inputs: [] },
				tools: [{ callId: "toolcall0", name: "bash", taskId: 1, status: "running", output: "live output" }],
			} as unknown as LiveState,
		} as ConversationView["docs"],
	};

	const assistantItems = buildTranscript(wholeView(view)).items.filter((item) => item.type === "assistant");
	assert.equal(assistantItems.length, 2);
	assert.equal(assistantItems[0]?.tools[0]?.status, "interrupted");
	assert.equal(assistantItems[0]?.tools[0]?.output, "");
	assert.equal(assistantItems[1]?.tools[0]?.status, "running");
	assert.equal(assistantItems[1]?.tools[0]?.output, "live output");
});

test("S07R1-1: repeated tool-call id does not inherit nested calls cached from an earlier round", () => {
	const first = assistantEntry(20, 3000, "toolcall0", "codemode", { code: "first" });
	const nestedSlot = {
		callId: "toolcall0/nested-1",
		parentCallId: "toolcall0",
		parentTaskId: 1,
		taskId: 2,
		name: "bash",
		arguments: { command: "echo hi" },
		status: "done",
		summary: { isError: false, durationMs: 5 },
	} as unknown as NestedSlot;

	// Round 1 runs with live nested calls, populating seenCalls.
	buildTranscript(
		wholeView({
			conversation,
			entries: [first],
			docs: {
				"nycode.live": {
					run: { taskId: 1, inputs: [] },
					tools: [{ callId: "toolcall0", name: "codemode", taskId: 1, status: "running" }],
					nestedTools: [nestedSlot],
				} as unknown as LiveState,
			} as ConversationView["docs"],
		}),
	);

	// Round 1 finishes and round 2 reuses `toolcall0` with no nested calls.
	const second = assistantEntry(22, 4000, "toolcall0", "bash", { command: "pwd" });
	const settled = buildTranscript(
		wholeView({
			conversation,
			entries: [
				first,
				resultEntry(21, 3100, "toolcall0", "codemode", "round 1 done"),
				second,
				resultEntry(23, 4100, "toolcall0", "bash", "round 2 done"),
			],
			docs: {},
		}),
	).items.filter((item) => item.type === "assistant");

	assert.equal(settled.length, 2);
	assert.equal(settled[0]?.tools[0]?.calls?.length, 1);
	assert.equal(settled[1]?.tools[0]?.calls, undefined);
});
