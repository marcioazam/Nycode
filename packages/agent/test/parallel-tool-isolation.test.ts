import type { AssistantMessage, Model, Usage } from "@nycode/ai";
import { EventStream } from "@nycode/ai";
import { Type } from "typebox";
import { describe, expect, it } from "vitest";
import { runAgentLoop } from "../src/agent-loop.ts";
import type { AgentContext, AgentLoopConfig, AgentMessage, AgentTool, StreamFn } from "../src/types.ts";

const mockModel: Model<"openai-completions"> = {
	id: "mock-model",
	name: "Mock",
	api: "openai-completions",
	provider: "openai",
	baseUrl: "https://example.invalid",
	reasoning: false,
	input: ["text"],
	cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
	contextWindow: 128_000,
	maxTokens: 4096,
};

const zeroUsage: Usage = {
	input: 0,
	output: 0,
	cacheRead: 0,
	cacheWrite: 0,
	totalTokens: 0,
	cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
};

function makeAssistantStream(message: AssistantMessage): ReturnType<StreamFn> {
	const stream = new EventStream<any, AssistantMessage>(
		(e) => e.type === "done" || e.type === "error",
		(e) => (e.type === "done" ? e.message : e.error),
	);
	queueMicrotask(() => {
		stream.push({ type: "start", partial: message });
		stream.push({ type: "done", reason: message.stopReason === "toolUse" ? "toolUse" : "stop", message });
	});
	return stream as unknown as ReturnType<StreamFn>;
}

describe("parallel tool-call isolation", () => {
	it("gives each parallel tool call its own AbortSignal and does not abort siblings when one tool throws", async () => {
		const observedSignals: Array<AbortSignal | undefined> = [];
		const completedIds: string[] = [];

		const failFastTool: AgentTool<any> = {
			name: "fail_fast",
			label: "fail_fast",
			description: "Fails quickly",
			parameters: Type.Object({}),
			async execute(_id, _params, signal) {
				observedSignals.push(signal);
				await new Promise((r) => setTimeout(r, 15));
				throw new Error("boom in tool A");
			},
		};

		const slowOkTool: AgentTool<any> = {
			name: "slow_ok",
			label: "slow_ok",
			description: "Completes after delay",
			parameters: Type.Object({ tag: Type.String() }),
			async execute(id, params: { tag: string }, signal) {
				observedSignals.push(signal);
				await new Promise((r) => setTimeout(r, 80));
				if (signal?.aborted) throw new Error("sibling was unexpectedly aborted");
				completedIds.push(id);
				return { content: [{ type: "text", text: `ok:${params.tag}` }], details: {} };
			},
		};

		let turn = 0;
		const streamFn: StreamFn = () => {
			turn++;
			if (turn === 1) {
				return makeAssistantStream({
					role: "assistant",
					api: "openai-completions",
					provider: "openai",
					model: "mock-model",
					usage: zeroUsage,
					stopReason: "toolUse",
					timestamp: Date.now(),
					content: [
						{ type: "toolCall", id: "c1", name: "fail_fast", arguments: {} },
						{ type: "toolCall", id: "c2", name: "slow_ok", arguments: { tag: "B" } },
						{ type: "toolCall", id: "c3", name: "slow_ok", arguments: { tag: "C" } },
					],
				});
			}
			return makeAssistantStream({
				role: "assistant",
				api: "openai-completions",
				provider: "openai",
				model: "mock-model",
				usage: zeroUsage,
				stopReason: "stop",
				timestamp: Date.now(),
				content: [{ type: "text", text: "done" }],
			});
		};

		const context: AgentContext = {
			messages: [],
			tools: [failFastTool, slowOkTool],
		};
		const config: AgentLoopConfig = {
			model: mockModel,
			convertToLlm: (msgs) => msgs as any,
			toolExecution: "parallel",
		};
		const turnController = new AbortController();
		const prompts: AgentMessage[] = [{ role: "user", content: "run tools", timestamp: Date.now() }];

		const result = await runAgentLoop(prompts, context, config, () => {}, turnController.signal, streamFn);
		const toolResults = result.filter((m) => m.role === "toolResult");

		expect(toolResults).toHaveLength(3);
		expect(toolResults.map((r) => r.toolCallId)).toEqual(["c1", "c2", "c3"]);
		expect(toolResults[0].isError).toBe(true);
		expect(toolResults[1].isError).toBe(false);
		expect(toolResults[2].isError).toBe(false);
		expect(completedIds.sort()).toEqual(["c2", "c3"]);
		// Each call received its own distinct child AbortSignal, never the raw parent signal reference.
		expect(observedSignals).toHaveLength(3);
		expect(new Set(observedSignals).size).toBe(3);
		for (const s of observedSignals) {
			expect(s).toBeDefined();
			expect(s).not.toBe(turnController.signal);
			expect(s?.aborted).toBe(false);
		}
	});

	it("propagates a parent turn abort one-way to all running sibling tool calls", async () => {
		const abortedBySibling: string[] = [];
		const turnController = new AbortController();

		const waitAbortTool: AgentTool<any> = {
			name: "wait_abort",
			label: "wait_abort",
			description: "Waits for abort",
			parameters: Type.Object({}),
			execute(id, _params, signal) {
				return new Promise((resolve) => {
					const onAbort = () => {
						abortedBySibling.push(id);
						resolve({ content: [{ type: "text", text: "aborted" }], details: {}, isError: true });
					};
					if (signal?.aborted) onAbort();
					else signal?.addEventListener("abort", onAbort, { once: true });
				});
			},
		};

		let turn = 0;
		const streamFn: StreamFn = () => {
			turn++;
			if (turn === 1) {
				setTimeout(() => turnController.abort("user cancel"), 25);
				return makeAssistantStream({
					role: "assistant",
					api: "openai-completions",
					provider: "openai",
					model: "mock-model",
					usage: zeroUsage,
					stopReason: "toolUse",
					timestamp: Date.now(),
					content: [
						{ type: "toolCall", id: "a1", name: "wait_abort", arguments: {} },
						{ type: "toolCall", id: "a2", name: "wait_abort", arguments: {} },
					],
				});
			}
			return makeAssistantStream({
				role: "assistant",
				api: "openai-completions",
				provider: "openai",
				model: "mock-model",
				usage: zeroUsage,
				stopReason: "aborted",
				timestamp: Date.now(),
				content: [],
			});
		};

		const context: AgentContext = { messages: [], tools: [waitAbortTool] };
		const config: AgentLoopConfig = {
			model: mockModel,
			convertToLlm: (msgs) => msgs as any,
			toolExecution: "parallel",
		};
		const prompts: AgentMessage[] = [{ role: "user", content: "go", timestamp: Date.now() }];

		await runAgentLoop(prompts, context, config, () => {}, turnController.signal, streamFn);
		expect(abortedBySibling.sort()).toEqual(["a1", "a2"]);
	});
});
