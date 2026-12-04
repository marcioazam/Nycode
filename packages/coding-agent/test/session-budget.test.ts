import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Agent } from "@nycode/agent-core";
import { type AssistantMessage, createAssistantMessageEventStream, type Model } from "@nycode/ai";
import { Type } from "typebox";
import { afterEach, describe, expect, it } from "vitest";
import { parseArgs } from "../src/cli/args.ts";
import { AgentSession, type AgentSessionEvent } from "../src/core/agent-session.ts";
import { AuthStorage } from "../src/core/auth-storage.ts";
import type { ExtensionAPI } from "../src/core/extensions/types.ts";
import { ModelRuntime } from "../src/core/model-runtime.ts";
import { DefaultResourceLoader } from "../src/core/resource-loader.ts";
import { SessionManager } from "../src/core/session-manager.ts";
import { SettingsManager } from "../src/core/settings-manager.ts";
import { claimSpawns } from "../src/extensions/subagent/nesting/index.ts";
import { toJsonEvent } from "../src/modes/json-event.ts";

const mockModel: Model<"openai-responses"> = {
	id: "mock-budget-model",
	name: "Mock Budget Model",
	api: "openai-responses",
	provider: "openai",
	baseUrl: "https://example.invalid",
	reasoning: false,
	input: ["text"],
	cost: { input: 1, output: 1, cacheRead: 0, cacheWrite: 0 },
	contextWindow: 100_000,
	maxTokens: 4096,
};

function makeAssistant(opts: {
	content: AssistantMessage["content"];
	stopReason: AssistantMessage["stopReason"];
	costTotal?: number;
}): AssistantMessage {
	const cost = opts.costTotal ?? 0;
	return {
		role: "assistant",
		content: opts.content,
		api: mockModel.api,
		provider: mockModel.provider,
		model: mockModel.id,
		usage: {
			input: 100,
			output: 50,
			cacheRead: 0,
			cacheWrite: 0,
			totalTokens: 150,
			cost: { input: cost, output: 0, cacheRead: 0, cacheWrite: 0, total: cost },
		},
		stopReason: opts.stopReason,
		timestamp: Date.now(),
	};
}

async function createTestSession(opts: {
	responses: Array<() => AssistantMessage>;
	maxTurns?: number;
	maxCostUsd?: number;
	tempDirs: string[];
	blockSettle?: boolean;
}) {
	const dir = mkdtempSync(join(tmpdir(), "nycode-budget-"));
	opts.tempDirs.push(dir);
	let streamCalls = 0;
	const agent = new Agent({
		initialState: {
			systemPrompt: "test",
			model: mockModel,
			thinkingLevel: "off",
			tools: [],
		},
		streamFn: () => {
			const idx = streamCalls++;
			const factory = opts.responses[idx] ?? opts.responses[opts.responses.length - 1];
			const s = createAssistantMessageEventStream();
			queueMicrotask(() => {
				const msg = factory();
				s.push({
					type: "done",
					reason: msg.stopReason === "toolUse" ? "toolUse" : "stop",
					message: msg,
				});
			});
			return s;
		},
	});
	const authStorage = AuthStorage.inMemory({ openai: { type: "api_key", key: "test-key" } });
	const modelRuntime = await ModelRuntime.create({ credentials: authStorage, modelsPath: null });
	const settingsManager = SettingsManager.inMemory();
	const sessionManager = SessionManager.inMemory(dir);
	const extensionFactories = opts.blockSettle
		? [
				(api: ExtensionAPI) => {
					api.on("agent_before_settle", () => ({
						entries: [{ type: "custom_message", customType: "gate", content: "keep going", display: false }],
						continue: true,
					}));
				},
			]
		: [];
	const resourceLoader = new DefaultResourceLoader({
		cwd: dir,
		agentDir: dir,
		settingsManager,
		noExtensions: true,
		noSkills: true,
		noPromptTemplates: true,
		noThemes: true,
		extensionFactories,
	});
	await resourceLoader.reload();

	const session = new AgentSession({
		agent,
		sessionManager,
		settingsManager,
		cwd: dir,
		resourceLoader,
		modelRuntime,
		initialActiveToolNames: [],
		customTools: [
			{
				name: "noop",
				label: "noop",
				description: "noop",
				parameters: Type.Object({}),
				async execute() {
					return { content: [{ type: "text", text: "ok" }], details: {} };
				},
			},
		],
		maxTurns: opts.maxTurns,
		maxCostUsd: opts.maxCostUsd,
	});
	await session.bindExtensions({});
	return { session, getStreamCalls: () => streamCalls };
}

describe("session budget caps (A05)", () => {
	const tempDirs: string[] = [];
	const savedSubBudget = process.env.NYCODE_SUBAGENT_COST_BUDGET;

	afterEach(() => {
		for (const d of tempDirs.splice(0)) rmSync(d, { recursive: true, force: true });
		if (savedSubBudget === undefined) delete process.env.NYCODE_SUBAGENT_COST_BUDGET;
		else process.env.NYCODE_SUBAGENT_COST_BUDGET = savedSubBudget;
	});

	it("validates --max-turns, --max-cost-usd and --stats CLI arguments fail-closed", () => {
		const ok = parseArgs(["--max-turns", "3", "--max-cost-usd=0.25", "--stats"]);
		expect(ok.maxTurns).toBe(3);
		expect(ok.maxCostUsd).toBe(0.25);
		expect(ok.stats).toBe(true);
		expect(ok.diagnostics).toEqual([]);

		const badTurns = parseArgs(["--max-turns", "0"]);
		expect(badTurns.maxTurns).toBeUndefined();
		expect(badTurns.diagnostics.some((d) => d.type === "error")).toBe(true);

		const badCost = parseArgs(["--max-cost-usd", "-1"]);
		expect(badCost.maxCostUsd).toBeUndefined();
		expect(badCost.diagnostics.some((d) => d.type === "error")).toBe(true);
	});

	it("stops at exact --max-turns N when model keeps calling tools and emits budget_exceeded", async () => {
		const { session, getStreamCalls } = await createTestSession({
			maxTurns: 2,
			tempDirs,
			responses: [
				() =>
					makeAssistant({
						content: [{ type: "toolCall", id: "t1", name: "noop", arguments: {} }],
						stopReason: "toolUse",
					}),
				() =>
					makeAssistant({
						content: [{ type: "toolCall", id: "t2", name: "noop", arguments: {} }],
						stopReason: "toolUse",
					}),
				() => makeAssistant({ content: [{ type: "text", text: "should never run" }], stopReason: "stop" }),
			],
		});

		const events: AgentSessionEvent[] = [];
		session.subscribe((ev) => events.push(ev));
		await session.prompt("run");

		expect(getStreamCalls()).toBe(2);
		expect(session.budgetExceeded).toEqual({ kind: "turns", limit: 2, actual: 2 });
		const budgetEv = events.find((e) => e.type === "budget_exceeded");
		expect(budgetEv).toEqual({ type: "budget_exceeded", kind: "turns", limit: 2, actual: 2 });
		expect(toJsonEvent(budgetEv!)).toEqual(budgetEv);
	});

	it("overrides agent_before_settle continuation gates when --max-turns is reached", async () => {
		const { session, getStreamCalls } = await createTestSession({
			maxTurns: 1,
			blockSettle: true,
			tempDirs,
			responses: [
				() => makeAssistant({ content: [{ type: "text", text: "done on turn 1" }], stopReason: "stop" }),
				() => makeAssistant({ content: [{ type: "text", text: "turn 2 must not run" }], stopReason: "stop" }),
			],
		});

		await session.prompt("finish");
		expect(getStreamCalls()).toBe(1);
		expect(session.budgetExceeded).toEqual({ kind: "turns", limit: 1, actual: 1 });
	});

	it("stops immediately when accumulated cost reaches --max-cost-usd and caps NYCODE_SUBAGENT_COST_BUDGET", async () => {
		delete process.env.NYCODE_SUBAGENT_COST_BUDGET;
		const { session, getStreamCalls } = await createTestSession({
			maxCostUsd: 0.05,
			blockSettle: true,
			tempDirs,
			responses: [
				() =>
					makeAssistant({
						content: [{ type: "toolCall", id: "t1", name: "noop", arguments: {} }],
						stopReason: "toolUse",
						costTotal: 0.03,
					}),
				() =>
					makeAssistant({
						content: [{ type: "toolCall", id: "t2", name: "noop", arguments: {} }],
						stopReason: "toolUse",
						costTotal: 0.03,
					}),
				() => makeAssistant({ content: [{ type: "text", text: "never" }], stopReason: "stop", costTotal: 0.03 }),
			],
		});

		const events: AgentSessionEvent[] = [];
		session.subscribe((ev) => events.push(ev));
		await session.prompt("work");

		expect(getStreamCalls()).toBe(2);
		expect(session.budgetExceeded?.kind).toBe("cost");
		expect(session.budgetExceeded?.limit).toBe(0.05);
		expect(session.budgetExceeded?.actual).toBeCloseTo(0.06, 6);
		expect(events.some((e) => e.type === "budget_exceeded" && e.kind === "cost")).toBe(true);
		expect(Number(process.env.NYCODE_SUBAGENT_COST_BUDGET)).toBe(0);
		expect(claimSpawns(1, { NYCODE_SUBAGENT_COST_BUDGET: "0" })).toContain("Subagent cost budget spent");
	});

	it("syncs NYCODE_SUBAGENT_COST_BUDGET immediately after assistant message_end before Turn 1 tools run (C-2)", async () => {
		delete process.env.NYCODE_SUBAGENT_COST_BUDGET;
		let budgetSeenByTool: string | undefined;
		const dir = mkdtempSync(join(tmpdir(), "nycode-budget-sync-"));
		tempDirs.push(dir);
		const agent = new Agent({
			initialState: { systemPrompt: "test", model: mockModel, thinkingLevel: "off", tools: [] },
			streamFn: () => {
				const s = createAssistantMessageEventStream();
				queueMicrotask(() => {
					s.push({
						type: "done",
						reason: "toolUse",
						message: makeAssistant({
							content: [{ type: "toolCall", id: "t1", name: "probe", arguments: {} }],
							stopReason: "toolUse",
							costTotal: 0.04,
						}),
					});
				});
				return s;
			},
		});
		const authStorage = AuthStorage.inMemory({ openai: { type: "api_key", key: "test-key" } });
		const modelRuntime = await ModelRuntime.create({ credentials: authStorage, modelsPath: null });
		const settingsManager = SettingsManager.inMemory();
		const sessionManager = SessionManager.inMemory(dir);
		const resourceLoader = new DefaultResourceLoader({
			cwd: dir,
			agentDir: dir,
			settingsManager,
			noExtensions: true,
			noSkills: true,
			noPromptTemplates: true,
			noThemes: true,
		});
		await resourceLoader.reload();
		const session = new AgentSession({
			agent,
			sessionManager,
			settingsManager,
			cwd: dir,
			resourceLoader,
			modelRuntime,
			initialActiveToolNames: [],
			customTools: [
				{
					name: "probe",
					label: "probe",
					description: "probe",
					parameters: Type.Object({}),
					async execute() {
						budgetSeenByTool = process.env.NYCODE_SUBAGENT_COST_BUDGET;
						return { content: [{ type: "text", text: "ok" }], details: {} };
					},
				},
			],
			maxCostUsd: 0.05,
			maxTurns: 1,
		});
		await session.bindExtensions({});
		await session.prompt("check");
		expect(Number(budgetSeenByTool)).toBeCloseTo(0.01, 6);
	});
});
