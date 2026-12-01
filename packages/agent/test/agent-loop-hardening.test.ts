import {
	type AssistantMessage,
	createAssistantMessageEventStream,
	type Message,
	type Model,
	type ToolResultMessage,
	type UserMessage,
} from "@nycode/ai";
import { bool, obj, str } from "@nycode/schema";
import { describe, expect, it } from "vitest";
import { agentLoop, OUTPUT_TOKEN_CONTINUE_PROMPT } from "../src/agent-loop.ts";
import type { AgentContext, AgentEvent, AgentLoopConfig, AgentMessage, AgentTool } from "../src/types.ts";

function createUsage() {
	return {
		input: 0,
		output: 0,
		cacheRead: 0,
		cacheWrite: 0,
		totalTokens: 0,
		cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
	};
}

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
		usage: createUsage(),
		stopReason,
		timestamp: Date.now(),
	};
}

function createUserMessage(text: string): UserMessage {
	return {
		role: "user",
		content: text,
		timestamp: Date.now(),
	};
}

function identityConverter(messages: AgentMessage[]): Message[] {
	return messages.filter(
		(m) => m.role === "system" || m.role === "user" || m.role === "assistant" || m.role === "toolResult",
	) as Message[];
}

describe("Achado 23 — mixed-batch grouping, identical tool-call streak warning & length continuation", () => {
	it("runs contiguous parallel runs concurrently while serializing sequential tools in source order", async () => {
		const schema = obj({ id: str() });
		let activeParallel = 0;
		let maxParallelBeforeEdit = 0;
		let maxParallelAfterEdit = 0;
		let editCompleted = false;
		const timeline: string[] = [];

		const readTool: AgentTool<typeof schema, { id: string }> = {
			name: "read_file",
			label: "Read",
			description: "Parallel read",
			parameters: schema,
			executionMode: "parallel",
			async execute(_callId, params) {
				activeParallel++;
				if (!editCompleted) {
					maxParallelBeforeEdit = Math.max(maxParallelBeforeEdit, activeParallel);
				} else {
					maxParallelAfterEdit = Math.max(maxParallelAfterEdit, activeParallel);
				}
				timeline.push(`start:read:${params.id}`);
				await new Promise((r) => setTimeout(r, 25));
				timeline.push(`end:read:${params.id}`);
				activeParallel--;
				return { content: [{ type: "text", text: `read:${params.id}` }], details: { id: params.id } };
			},
		};

		const editTool: AgentTool<typeof schema, { id: string }> = {
			name: "edit_file",
			label: "Edit",
			description: "Sequential edit",
			parameters: schema,
			executionMode: "sequential",
			async execute(_callId, params) {
				// No parallel read may still be active when sequential edit starts
				expect(activeParallel).toBe(0);
				timeline.push(`start:edit:${params.id}`);
				await new Promise((r) => setTimeout(r, 10));
				editCompleted = true;
				timeline.push(`end:edit:${params.id}`);
				return { content: [{ type: "text", text: `edit:${params.id}` }], details: { id: params.id } };
			},
		};

		const context: AgentContext = { messages: [], tools: [readTool, editTool] };
		const config: AgentLoopConfig = { model: createModel(), convertToLlm: identityConverter };
		let turn = 0;
		const stream = agentLoop([createUserMessage("mixed batch")], context, config, undefined, () => {
			const s = createAssistantMessageEventStream();
			queueMicrotask(() => {
				if (turn === 0) {
					const msg = createAssistantMessage(
						[
							{ type: "toolCall", id: "c1", name: "read_file", arguments: { id: "1" } },
							{ type: "toolCall", id: "c2", name: "read_file", arguments: { id: "2" } },
							{ type: "toolCall", id: "c3", name: "edit_file", arguments: { id: "e1" } },
							{ type: "toolCall", id: "c4", name: "read_file", arguments: { id: "3" } },
							{ type: "toolCall", id: "c5", name: "read_file", arguments: { id: "4" } },
						],
						"toolUse",
					);
					s.push({ type: "done", reason: "toolUse", message: msg });
				} else {
					s.push({
						type: "done",
						reason: "stop",
						message: createAssistantMessage([{ type: "text", text: "ok" }]),
					});
				}
				turn++;
			});
			return s;
		});

		const events: AgentEvent[] = [];
		for await (const ev of stream) events.push(ev);

		expect(maxParallelBeforeEdit).toBe(2);
		expect(maxParallelAfterEdit).toBe(2);
		const toolResults = events
			.filter((ev): ev is Extract<AgentEvent, { type: "message_end" }> => ev.type === "message_end")
			.map((ev) => ev.message)
			.filter((m): m is ToolResultMessage => m.role === "toolResult");
		expect(toolResults.map((r) => r.toolCallId)).toEqual(["c1", "c2", "c3", "c4", "c5"]);
	});

	it("emits non-blocking <system-reminder> on >=3 identical canonical tool calls and exempts polling", async () => {
		const inspectSchema = obj({ a: str(), b: str() });
		const subagentSchema = obj({ a: str(), b: str(), status: bool() });
		const inspectTool: AgentTool<typeof inspectSchema, object> = {
			name: "inspect",
			label: "Inspect",
			description: "Inspect",
			parameters: inspectSchema,
			async execute() {
				return { content: [{ type: "text", text: "same-output" }], details: {} };
			},
		};
		const subagentTool: AgentTool<typeof subagentSchema, object> = {
			name: "subagent",
			label: "Subagent",
			description: "Subagent",
			parameters: subagentSchema,
			async execute() {
				return { content: [{ type: "text", text: "still-running" }], details: {} };
			},
		};

		const context: AgentContext = { messages: [], tools: [inspectTool, subagentTool] };
		const config: AgentLoopConfig = {
			model: createModel(),
			convertToLlm: identityConverter,
			loopWarningThreshold: 3,
			maxLoopWarnings: 2,
		};

		let turn = 0;
		const stream = agentLoop([createUserMessage("loop check")], context, config, undefined, () => {
			const s = createAssistantMessageEventStream();
			queueMicrotask(() => {
				if (turn === 0) {
					// 3 identical calls with reordered keys {a,b} vs {b,a} -> warning on 3rd!
					const msg = createAssistantMessage(
						[
							{ type: "toolCall", id: "t1", name: "inspect", arguments: { a: "1", b: "2" } },
							{ type: "toolCall", id: "t2", name: "inspect", arguments: { b: "2", a: "1" } },
							{ type: "toolCall", id: "t3", name: "inspect", arguments: { a: "1", b: "2" } },
						],
						"toolUse",
					);
					s.push({ type: "done", reason: "toolUse", message: msg });
				} else if (turn === 1) {
					// Polling subagent { status: true } 3x -> exempt, no warning!
					const msg = createAssistantMessage(
						[
							{ type: "toolCall", id: "p1", name: "subagent", arguments: { a: "x", b: "y", status: true } },
							{ type: "toolCall", id: "p2", name: "subagent", arguments: { a: "x", b: "y", status: true } },
							{ type: "toolCall", id: "p3", name: "subagent", arguments: { a: "x", b: "y", status: true } },
						],
						"toolUse",
					);
					s.push({ type: "done", reason: "toolUse", message: msg });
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

		const results: ToolResultMessage[] = [];
		for await (const ev of stream) {
			if (ev.type === "message_end" && ev.message.role === "toolResult") {
				results.push(ev.message);
			}
		}

		expect(results).toHaveLength(6);
		expect(JSON.stringify(results[0]?.content)).not.toContain("<system-reminder>");
		expect(JSON.stringify(results[1]?.content)).not.toContain("<system-reminder>");
		expect(JSON.stringify(results[2]?.content)).toContain("<system-reminder>");
		expect(JSON.stringify(results[2]?.content)).toContain("Repeated identical tool call");
		for (const pollRes of results.slice(3)) {
			expect(JSON.stringify(pollRes.content)).not.toContain("<system-reminder>");
		}
	});

	it("continues up to maxOutputTokenContinuations when stopReason is length without toolCalls", async () => {
		const context: AgentContext = { messages: [], tools: [] };
		const config: AgentLoopConfig = {
			model: createModel(),
			convertToLlm: identityConverter,
			maxOutputTokenContinuations: 2,
		};

		const seenPrompts: string[] = [];
		let call = 0;
		const stream = agentLoop([createUserMessage("write long essay")], context, config, undefined, (_m, llmCtx) => {
			const lastMsg = llmCtx.messages.at(-1);
			if (lastMsg?.role === "user") {
				seenPrompts.push(typeof lastMsg.content === "string" ? lastMsg.content : JSON.stringify(lastMsg.content));
			}
			const s = createAssistantMessageEventStream();
			queueMicrotask(() => {
				if (call < 2) {
					s.push({
						type: "done",
						reason: "length",
						message: createAssistantMessage([{ type: "text", text: `part-${call + 1}` }], "length"),
					});
				} else {
					s.push({
						type: "done",
						reason: "stop",
						message: createAssistantMessage([{ type: "text", text: "part-3-complete" }], "stop"),
					});
				}
				call++;
			});
			return s;
		});

		const finalMessages = await stream.result();
		expect(call).toBe(3);
		expect(seenPrompts.some((p) => p.includes(OUTPUT_TOKEN_CONTINUE_PROMPT))).toBe(true);
		const assistantTexts = finalMessages
			.filter((m): m is AssistantMessage => m.role === "assistant")
			.flatMap((m) => m.content.filter((b) => b.type === "text").map((b) => b.text));
		expect(assistantTexts).toEqual(["part-1", "part-2", "part-3-complete"]);
	});
});
