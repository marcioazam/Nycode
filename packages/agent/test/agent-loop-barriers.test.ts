import type { AssistantMessage, Message, Model, Usage } from "@nycode/ai";
import { createAssistantMessageEventStream } from "@nycode/ai";
import { describe, expect, it } from "vitest";
import { agentLoop } from "../src/agent-loop.ts";
import type { AgentContext, AgentLoopConfig, AgentMessage, AgentTool } from "../src/types.ts";

const dummyUsage: Usage = {
	input: 0,
	output: 0,
	cacheRead: 0,
	cacheWrite: 0,
	totalTokens: 0,
	cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
};

function createModel(): Model<"openai-responses"> {
	return {
		id: "mock",
		name: "mock",
		api: "openai-responses",
		provider: "openai",
		baseUrl: "https://example.invalid",
		reasoning: false,
		input: ["text"],
		cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
		contextWindow: 8192,
		maxTokens: 2048,
	};
}

function createAssistantMessage(
	content: AssistantMessage["content"],
	stopReason: AssistantMessage["stopReason"] = "stop",
): AssistantMessage {
	return {
		role: "assistant",
		content,
		api: "openai-responses",
		provider: "openai",
		model: "mock",
		usage: dummyUsage,
		stopReason,
		timestamp: Date.now(),
	};
}

function createUserMessage(text: string): AgentMessage {
	return { role: "user", content: text, timestamp: Date.now() };
}

function identityConverter(messages: AgentMessage[]): Message[] {
	return messages.filter((m) => m.role === "user" || m.role === "assistant" || m.role === "toolResult") as Message[];
}

const strParamSchema = {
	type: "object",
	properties: { id: { type: "string" } },
	required: ["id"],
} as const;

describe("agentLoop contiguous parallel/sequential barriers", () => {
	it("runs parallel slices concurrently while enforcing sequential tools as ordered barriers", async () => {
		const timeline: string[] = [];
		let activeParallel = 0;
		let maxParallelObserved = 0;

		const parallelTool: AgentTool<typeof strParamSchema, { id: string }> = {
			name: "read_mock",
			label: "Read",
			description: "Parallel read mock",
			parameters: strParamSchema,
			async execute(_toolCallId, params) {
				timeline.push(`start:${params.id}`);
				activeParallel++;
				maxParallelObserved = Math.max(maxParallelObserved, activeParallel);
				await new Promise((r) => setTimeout(r, 25));
				activeParallel--;
				timeline.push(`end:${params.id}`);
				return { content: [{ type: "text", text: params.id }], details: { id: params.id } };
			},
		};

		const sequentialTool: AgentTool<typeof strParamSchema, { id: string }> = {
			name: "bash_mock",
			label: "Bash",
			description: "Sequential bash mock",
			parameters: strParamSchema,
			executionMode: "sequential",
			async execute(_toolCallId, params) {
				timeline.push(`start:${params.id}`);
				expect(activeParallel).toBe(0);
				await new Promise((r) => setTimeout(r, 10));
				timeline.push(`end:${params.id}`);
				return { content: [{ type: "text", text: params.id }], details: { id: params.id } };
			},
		};

		const context: AgentContext = { messages: [], tools: [parallelTool, sequentialTool] };
		const config: AgentLoopConfig = { model: createModel(), convertToLlm: identityConverter };

		let turn = 0;
		const stream = agentLoop([createUserMessage("go")], context, config, undefined, () => {
			const s = createAssistantMessageEventStream();
			queueMicrotask(() => {
				if (turn === 0) {
					s.push({
						type: "done",
						reason: "toolUse",
						message: createAssistantMessage(
							[
								{ type: "toolCall", id: "c1", name: "read_mock", arguments: { id: "r1" } },
								{ type: "toolCall", id: "c2", name: "read_mock", arguments: { id: "r2" } },
								{ type: "toolCall", id: "c3", name: "bash_mock", arguments: { id: "b1" } },
								{ type: "toolCall", id: "c4", name: "read_mock", arguments: { id: "r3" } },
								{ type: "toolCall", id: "c5", name: "read_mock", arguments: { id: "r4" } },
								{ type: "toolCall", id: "c6", name: "bash_mock", arguments: { id: "b2" } },
							],
							"toolUse",
						),
					});
				} else {
					s.push({
						type: "done",
						reason: "stop",
						message: createAssistantMessage([{ type: "text", text: "done" }]),
					});
				}
				turn++;
			});
			return s;
		});

		const resultIds: string[] = [];
		for await (const ev of stream) {
			if (ev.type === "message_end" && ev.message.role === "toolResult") {
				resultIds.push(ev.message.toolCallId);
			}
		}

		// Both parallel slices ran concurrently (max concurrency 2).
		expect(maxParallelObserved).toBe(2);
		// Source order of emitted toolResult messages is preserved.
		expect(resultIds).toEqual(["c1", "c2", "c3", "c4", "c5", "c6"]);
		// b1 started strictly after both r1 and r2 finished.
		const b1Start = timeline.indexOf("start:b1");
		expect(timeline.indexOf("end:r1")).toBeLessThan(b1Start);
		expect(timeline.indexOf("end:r2")).toBeLessThan(b1Start);
		// r3 and r4 started strictly after b1 finished.
		const b1End = timeline.indexOf("end:b1");
		expect(timeline.indexOf("start:r3")).toBeGreaterThan(b1End);
		expect(timeline.indexOf("start:r4")).toBeGreaterThan(b1End);
		// b2 started strictly after both r3 and r4 finished.
		const b2Start = timeline.indexOf("start:b2");
		expect(timeline.indexOf("end:r3")).toBeLessThan(b2Start);
		expect(timeline.indexOf("end:r4")).toBeLessThan(b2Start);
	});

	it("preserves terminate=true only when every call across partitioned slices terminates", async () => {
		const mkTool = (
			name: string,
			executionMode: "parallel" | "sequential",
			terminate: boolean,
		): AgentTool<typeof strParamSchema> => ({
			name,
			label: name,
			description: name,
			parameters: strParamSchema,
			executionMode,
			async execute(_id, params) {
				return { content: [{ type: "text", text: params.id }], details: {}, terminate };
			},
		});

		const context: AgentContext = {
			messages: [],
			tools: [mkTool("p_term", "parallel", true), mkTool("s_term", "sequential", true)],
		};
		const config: AgentLoopConfig = { model: createModel(), convertToLlm: identityConverter };

		let streamCalls = 0;
		const stream = agentLoop([createUserMessage("go")], context, config, undefined, () => {
			streamCalls++;
			const s = createAssistantMessageEventStream();
			queueMicrotask(() => {
				s.push({
					type: "done",
					reason: "toolUse",
					message: createAssistantMessage(
						[
							{ type: "toolCall", id: "t1", name: "p_term", arguments: { id: "a" } },
							{ type: "toolCall", id: "t2", name: "s_term", arguments: { id: "b" } },
						],
						"toolUse",
					),
				});
			});
			return s;
		});

		for await (const _ev of stream) {
			// drain
		}
		expect(streamCalls).toBe(1);
	});
});
