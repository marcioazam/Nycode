import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Agent } from "@nycode/agent-core";
import type { AssistantMessage, ToolResultMessage } from "@nycode/ai";
import { getModel, streamSimple } from "@nycode/ai/compat";
import { afterEach, describe, expect, it } from "vitest";
import { AgentSession } from "../src/core/agent-session.ts";
import { AuthStorage } from "../src/core/auth-storage.ts";
import {
	isMicrocompactEnabled,
	KEEP_RECENT_TOOL_GROUPS,
	MICROCOMPACT_CLEARED_TEXT,
	microcompactTrigger,
	planMicrocompact,
} from "../src/core/compaction/microcompact.ts";
import { SessionManager } from "../src/core/session-manager.ts";
import { SettingsManager } from "../src/core/settings-manager.ts";
import { createModelRegistry, getModelRuntime } from "./model-runtime-test-utils.ts";
import { createTestResourceLoader } from "./utilities.ts";

const ZERO_COST = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 };
const BIG = "x".repeat(4000); // ~1000 estimated tokens

function assistantWithCall(id: string, toolName: string, timestamp: number): AssistantMessage {
	return {
		role: "assistant",
		content: [{ type: "toolCall", id, name: toolName, arguments: {} }],
		api: "anthropic-messages",
		provider: "anthropic",
		model: "claude-sonnet-4-5",
		usage: { input: 100, output: 10, cacheRead: 0, cacheWrite: 0, totalTokens: 110, cost: ZERO_COST },
		stopReason: "toolUse",
		timestamp,
	};
}

function toolResult(id: string, toolName: string, text: string, isError = false): ToolResultMessage {
	return {
		role: "toolResult",
		toolCallId: id,
		toolName,
		content: [{ type: "text", text }],
		isError,
		timestamp: Date.now(),
	};
}

/** Append `count` tool groups; returns the tool result entry IDs in order. */
function appendGroups(
	manager: SessionManager,
	count: number,
	options: { toolName?: string; start?: number } = {},
): string[] {
	const ids: string[] = [];
	const start = options.start ?? 0;
	for (let i = start; i < start + count; i++) {
		manager.appendMessage(assistantWithCall(`call-${i}`, options.toolName ?? "read", 1_000 + i));
		ids.push(manager.appendMessage(toolResult(`call-${i}`, options.toolName ?? "read", BIG)));
	}
	return ids;
}

describe("planMicrocompact", () => {
	it("clears old results and keeps the newest tool groups", () => {
		const manager = SessionManager.inMemory();
		manager.appendMessage({ role: "user", content: [{ type: "text", text: "start" }], timestamp: 1 });
		const ids = appendGroups(manager, KEEP_RECENT_TOOL_GROUPS + 3);
		const edits = planMicrocompact(manager.buildSessionProjection());
		expect(edits.map((edit) => edit.targetId)).toEqual(ids.slice(0, 3));
		expect(edits.every((edit) => edit.savedTokens > 900)).toBe(true);
	});

	it("keeps errors, images, small results, ineligible tools and already cleared results", () => {
		const manager = SessionManager.inMemory();
		manager.appendMessage(assistantWithCall("e", "bash", 1));
		manager.appendMessage(toolResult("e", "bash", BIG, true));
		manager.appendMessage(assistantWithCall("i", "read", 2));
		manager.appendMessage({
			role: "toolResult",
			toolCallId: "i",
			toolName: "read",
			content: [
				{ type: "text", text: BIG },
				{ type: "image", data: "AAAA", mimeType: "image/png" },
			],
			isError: false,
			timestamp: 2,
		});
		manager.appendMessage(assistantWithCall("s", "read", 3));
		manager.appendMessage(toolResult("s", "read", "short"));
		manager.appendMessage(assistantWithCall("t", "todo", 4));
		manager.appendMessage(toolResult("t", "todo", BIG));
		manager.appendMessage(assistantWithCall("c", "read", 5));
		const cleared = manager.appendMessage(toolResult("c", "read", BIG));
		manager.appendContextEdit(cleared, { content: [{ type: "text", text: MICROCOMPACT_CLEARED_TEXT }] });
		appendGroups(manager, KEEP_RECENT_TOOL_GROUPS, { start: 10 });
		expect(planMicrocompact(manager.buildSessionProjection())).toEqual([]);
	});

	it("returns nothing when the total saving is below the minimum", () => {
		const manager = SessionManager.inMemory();
		manager.appendMessage(assistantWithCall("a", "read", 1));
		manager.appendMessage(toolResult("a", "read", "y".repeat(400)));
		appendGroups(manager, KEEP_RECENT_TOOL_GROUPS, { start: 10 });
		expect(planMicrocompact(manager.buildSessionProjection())).toEqual([]);
	});
});

describe("microcompactTrigger", () => {
	const branchAt = (timestamp: number) => {
		const manager = SessionManager.inMemory();
		manager.appendMessage(assistantWithCall("a", "read", timestamp));
		return manager.getBranch();
	};
	const base = { contextTokens: 1_000, contextWindow: 200_000, reserveTokens: 16_384 };

	it("fires on idle only after the cache TTL", () => {
		expect(microcompactTrigger({ ...base, branch: branchAt(0), now: 200_000, cacheTtlMs: 300_000 }).kind).toBe(
			"none",
		);
		expect(microcompactTrigger({ ...base, branch: branchAt(0), now: 300_001, cacheTtlMs: 300_000 })).toEqual({
			kind: "idle",
			idleMs: 300_001,
		});
	});

	it("never fires on idle for a model without a prompt cache or without a prior request", () => {
		expect(microcompactTrigger({ ...base, branch: branchAt(0), now: 10_000_000, cacheTtlMs: undefined }).kind).toBe(
			"none",
		);
		expect(microcompactTrigger({ ...base, branch: [], now: 10_000_000, cacheTtlMs: 1 }).kind).toBe("none");
	});

	it("fires on pressure just below the compaction threshold", () => {
		const threshold = base.contextWindow - base.reserveTokens;
		const line = Math.min(Math.floor(threshold * 0.9), threshold - 2000);
		const at = (contextTokens: number) =>
			microcompactTrigger({ ...base, contextTokens, branch: branchAt(0), now: 1, cacheTtlMs: 300_000 }).kind;
		expect(at(line - 1)).toBe("none");
		expect(at(line)).toBe("pressure");
	});

	it("is enabled only by NYCODE_MICROCOMPACT=1", () => {
		expect(isMicrocompactEnabled({})).toBe(false);
		expect(isMicrocompactEnabled({ NYCODE_MICROCOMPACT: "1" })).toBe(true);
	});
});

describe("AgentSession microcompact before a request", () => {
	let session: AgentSession | undefined;
	let tempDir: string | undefined;
	const previousFlag = process.env.NYCODE_MICROCOMPACT;

	afterEach(() => {
		session?.dispose();
		if (previousFlag === undefined) delete process.env.NYCODE_MICROCOMPACT;
		else process.env.NYCODE_MICROCOMPACT = previousFlag;
		if (tempDir && existsSync(tempDir)) rmSync(tempDir, { recursive: true });
	});

	async function createSession(manager: SessionManager, settings?: object): Promise<AgentSession> {
		tempDir = join(tmpdir(), `nycode-microcompact-${Date.now()}-${Math.random()}`);
		mkdirSync(tempDir, { recursive: true });
		if (settings) writeFileSync(join(tempDir, "settings.json"), JSON.stringify(settings));
		const model = getModel("anthropic", "claude-haiku-4-5")!;
		const agent = new Agent({ streamFn: streamSimple, initialState: { model, systemPrompt: "Test", tools: [] } });
		const authStorage = AuthStorage.create(join(tempDir, "auth.json"));
		await authStorage.modify("anthropic", async () => ({ type: "api_key", key: "test-key" }));
		return new AgentSession({
			agent,
			sessionManager: manager,
			settingsManager: SettingsManager.create(tempDir, tempDir),
			cwd: tempDir,
			modelRuntime: getModelRuntime(await createModelRegistry(authStorage, tempDir)),
			resourceLoader: createTestResourceLoader(),
		});
	}

	async function prepare(target: AgentSession): Promise<void> {
		await target.agent.prepareRequest?.(
			{ context: { systemPrompt: "Test", messages: [], tools: [] }, model: target.agent.state.model } as never,
			new AbortController().signal,
		);
	}

	it("clears old results through context edits after the cache went cold", async () => {
		process.env.NYCODE_MICROCOMPACT = "1";
		const manager = SessionManager.inMemory();
		manager.appendMessage({ role: "user", content: [{ type: "text", text: "start" }], timestamp: 1 });
		const ids = appendGroups(manager, KEEP_RECENT_TOOL_GROUPS + 2);
		session = await createSession(manager);
		await prepare(session);
		const edits = manager.getBranch().filter((entry) => entry.type === "context_edit");
		expect(edits.map((entry) => entry.targetId)).toEqual(ids.slice(0, 2));
		const cleared = session.agent.state.messages.filter(
			(message) => message.role === "toolResult" && contentIs(message, MICROCOMPACT_CLEARED_TEXT),
		);
		expect(cleared).toHaveLength(2);
	});

	// Context-economy audit F-04: one pruner at a time. The unified pruner here has nothing to do (its trigger
	// is out of reach), and the deterministic pass must not run next to it.
	it("stands down while the unified pruner is on", async () => {
		process.env.NYCODE_MICROCOMPACT = "1";
		const manager = SessionManager.inMemory();
		manager.appendMessage({ role: "user", content: [{ type: "text", text: "start" }], timestamp: 1 });
		appendGroups(manager, KEEP_RECENT_TOOL_GROUPS + 2);
		session = await createSession(manager, {
			compaction: { microcompact: { mode: "client", triggerTokens: 10_000_000 } },
		});
		await prepare(session);
		expect(manager.getBranch().some((entry) => entry.type === "context_edit")).toBe(false);
	});

	it("does nothing when the flag is off", async () => {
		delete process.env.NYCODE_MICROCOMPACT;
		const manager = SessionManager.inMemory();
		appendGroups(manager, KEEP_RECENT_TOOL_GROUPS + 2);
		session = await createSession(manager);
		await prepare(session);
		expect(manager.getBranch().some((entry) => entry.type === "context_edit")).toBe(false);
	});
});

function contentIs(message: ToolResultMessage, text: string): boolean {
	return message.content.length === 1 && message.content[0].type === "text" && message.content[0].text === text;
}
