// Finding 17 (ohmypi audit): shared/exclusive barriers in parallel batches and tool-not-found suggestions.
import {
	type AssistantMessage,
	createAssistantMessageEventStream,
	type Message,
	type Model,
	type ToolResultMessage,
} from "@nycode/ai";
import { obj, str } from "@nycode/schema";
import { describe, expect, it } from "vitest";
import { agentLoop } from "../src/agent-loop.ts";
import { formatToolNotFoundMessage, suggestToolNames } from "../src/tool-not-found.ts";
import type { AgentMessage, AgentTool, ToolConcurrency } from "../src/types.ts";

const model: Model<"openai-responses"> = {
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

function assistant(content: AssistantMessage["content"], stopReason: AssistantMessage["stopReason"]): AssistantMessage {
	const usage = {
		input: 0,
		output: 0,
		cacheRead: 0,
		cacheWrite: 0,
		totalTokens: 0,
		cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
	};
	return {
		role: "assistant",
		content,
		api: "openai-responses",
		provider: "openai",
		model: "mock",
		usage,
		stopReason,
		timestamp: 0,
	};
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const schema = obj({ value: str() });

function loggingTool(name: string, concurrency: ToolConcurrency | undefined, log: string[]): AgentTool<typeof schema> {
	return {
		name,
		label: name,
		description: name,
		parameters: schema,
		concurrency,
		async execute(_id, params) {
			log.push(`start:${params.value}`);
			await sleep(params.value.startsWith("slow") ? 40 : 5);
			log.push(`end:${params.value}`);
			return { content: [{ type: "text", text: params.value }], details: undefined };
		},
	};
}

/** Run one batch of calls `[toolName, value]` and return the tool results. */
async function runBatch(tools: AgentTool<any>[], calls: Array<[string, string]>): Promise<ToolResultMessage[]> {
	let callIndex = 0;
	const stream = agentLoop(
		[{ role: "user", content: "go", timestamp: 0 }],
		{ messages: [], tools },
		{ model, convertToLlm: (messages: AgentMessage[]) => messages as Message[] },
		undefined,
		() => {
			const s = createAssistantMessageEventStream();
			queueMicrotask(() => {
				const message =
					callIndex === 0
						? assistant(
								calls.map(([name, value], i) => ({
									type: "toolCall" as const,
									id: `c${i}`,
									name,
									arguments: { value },
								})),
								"toolUse",
							)
						: assistant([{ type: "text", text: "done" }], "stop");
				s.push({ type: "done", reason: callIndex === 0 ? "toolUse" : "stop", message });
				callIndex++;
			});
			return s;
		},
	);
	for await (const _event of stream) {
		// drain
	}
	return (await stream.result()).filter((m): m is ToolResultMessage => m.role === "toolResult");
}

describe("parallel batch barriers", () => {
	it("runs shared calls together", async () => {
		const log: string[] = [];
		await runBatch(
			[loggingTool("read", undefined, log)],
			[
				["read", "slow-a"],
				["read", "b"],
			],
		);
		expect(log.slice(0, 2)).toEqual(["start:slow-a", "start:b"]);
	});

	it("starts an exclusive call after every earlier call and holds later calls back", async () => {
		const log: string[] = [];
		const results = await runBatch(
			[loggingTool("read", "shared", log), loggingTool("edit", "exclusive", log)],
			[
				["read", "slow-a"],
				["edit", "e"],
				["read", "c"],
			],
		);
		expect(log).toEqual(["start:slow-a", "end:slow-a", "start:e", "end:e", "start:c", "end:c"]);
		expect(results.map((r) => r.toolCallId)).toEqual(["c0", "c1", "c2"]);
	});

	it("keeps the batch going when an exclusive call fails", async () => {
		const log: string[] = [];
		const failing: AgentTool<typeof schema> = {
			...loggingTool("edit", "exclusive", log),
			async execute() {
				throw new Error("boom");
			},
		};
		const results = await runBatch(
			[loggingTool("read", "shared", log), failing],
			[
				["edit", "x"],
				["read", "c"],
			],
		);
		expect(results[0]?.isError).toBe(true);
		expect(results[1]?.isError).toBe(false);
	});
});

describe("tool not found", () => {
	it("suggests a registered tool with the same last segment", () => {
		expect(formatToolNotFoundMessage("web_search", ["read", "mcp__brave__web_search"])).toBe(
			"Tool web_search not found. Did you mean mcp__brave__web_search?",
		);
	});

	it("suggests close spellings and keeps at most three", () => {
		expect(suggestToolNames("raed", ["read", "bash", "edit"])).toEqual(["read"]);
		expect(suggestToolNames("x", ["x1", "x2", "x3", "x4"])).toHaveLength(3);
	});

	it("keeps the plain message when nothing is close", () => {
		expect(formatToolNotFoundMessage("deploy_production", ["read", "bash"])).toBe("Tool deploy_production not found");
	});

	it("reaches the model through the loop", async () => {
		const results = await runBatch([loggingTool("read", undefined, [])], [["raed", "x"]]);
		expect(results[0]?.content).toEqual([{ type: "text", text: "Tool raed not found. Did you mean read?" }]);
	});
});
