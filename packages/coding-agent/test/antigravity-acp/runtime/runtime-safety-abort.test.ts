import path from "node:path";
import { isRetryableAssistantError, normalizeContext } from "@nycode/ai";
import { Type } from "typebox";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AcpSessionStore } from "../../../src/extensions/antigravity-acp/acp/setup/session-store.ts";
import { PiMcpBridge } from "../../../src/extensions/antigravity-acp/mcp/bridge.ts";
import { piToolFingerprint } from "../../../src/extensions/antigravity-acp/mcp/projection.ts";
import {
	PERMISSION_RESULT_KIND,
	PERMISSION_TOOL_NAME,
} from "../../../src/extensions/antigravity-acp/runtime/runtime.ts";
import { must } from "../must.ts";
import { drain, model, sessionInstructions, setup, tools, turn, user } from "./safety-support.ts";

describe("abort cleanup", () => {
	it.each([
		"use bridge",
		"permission",
	])("answers parked requests on abort and keeps a healthy process: %s", async (text) => {
		const { runtime } = setup();
		const controller = new AbortController();
		const first = await drain(
			runtime.stream(
				model,
				{ tools, messages: [user(text)] },
				{ sessionId: "abort", apiKey: "test-key", signal: controller.signal },
			),
		);
		expect(first.stopReason).toBe("toolUse");
		controller.abort();
		await vi.waitFor(
			async () => {
				const snapshot = await runtime.snapshot();
				expect(snapshot.processes[0]?.waitingForTools).toBe(0);
				expect(snapshot.processes[0]?.waitingForPermission).toBe(false);
			},
			{ timeout: 3000 },
		);
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect((await runtime.snapshot()).processes[0]?.alive).toBe(true);
		const next = await turn(runtime, [user("hello")], "abort");
		expect(next.stopReason).toBe("stop");
	});

	it("cancels a parked turn before applying a new permission policy", async () => {
		const { runtime } = setup();
		await drain(
			runtime.stream(
				model,
				{ tools, messages: [user("use bridge")] },
				{ sessionId: "mode-running", apiKey: "test-key" },
			),
		);
		await runtime.setPermissionMode("default");
		expect((await runtime.snapshot()).bindings).toBe(0);
		expect((await turn(runtime, [user("next")], "mode-running")).stopReason).toBe("stop");
		expect((await runtime.snapshot()).processes[0]?.confirmedPermissionMode).toBe("default");
	});

	it("keeps a Pi call parked beyond the former two-minute deadline", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"], shouldAdvanceTime: true });
		const { runtime } = setup();
		try {
			const first = await drain(
				runtime.stream(
					model,
					{ tools, messages: [user("use bridge")] },
					{ sessionId: "long-tool", apiKey: "test-key" },
				),
			);
			const call = first.content.find((block) => block.type === "toolCall");
			if (call?.type !== "toolCall") throw new Error("missing tool");
			vi.advanceTimersByTime(130_000);
			expect((await runtime.snapshot()).processes[0]?.waitingForTools).toBe(1);
			const second = await drain(
				runtime.stream(
					model,
					{
						tools,
						messages: [
							user("use bridge"),
							first,
							{
								role: "toolResult",
								toolCallId: call.id,
								toolName: call.name,
								content: [{ type: "text", text: "long tool result" }],
								isError: false,
								timestamp: 2,
							},
						],
					},
					{ sessionId: "long-tool", apiKey: "test-key" },
				),
			);
			expect(second.content).toEqual([{ type: "text", text: "long tool result" }]);
		} finally {
			vi.useRealTimers();
			await runtime.close();
		}
	});

	it("resumes a bridge call and a permission request raised by the same inference together", async () => {
		const { runtime } = setup(undefined, "default");
		const messages = [user("bridge and permission")];
		const first = await drain(runtime.stream(model, { tools, messages }, { sessionId: "mixed", apiKey: "test-key" }));
		expect(first.stopReason).toBe("toolUse");
		const calls = first.content.filter((block) => block.type === "toolCall");
		const echo = calls.find((block) => block.name === "echo");
		const permission = calls.find((block) => block.name === PERMISSION_TOOL_NAME);
		if (echo?.type !== "toolCall" || permission?.type !== "toolCall")
			throw new Error(`expected echo and permission calls, got ${JSON.stringify(calls)}`);

		// Pi answers both calls at once, faster than the provider's tool batching window.
		const second = await Promise.race([
			drain(
				runtime.stream(
					model,
					{
						tools,
						messages: [
							...messages,
							first,
							{
								role: "toolResult",
								toolCallId: echo.id,
								toolName: echo.name,
								content: [{ type: "text", text: "echoed" }],
								isError: false,
								timestamp: 2,
							},
							{
								role: "toolResult",
								toolCallId: permission.id,
								toolName: PERMISSION_TOOL_NAME,
								content: [{ type: "text", text: "Allowed" }],
								isError: false,
								timestamp: 3,
								details: {
									kind: PERMISSION_RESULT_KIND,
									requestId: permission.id,
									optionId: "allow-once",
									cancelled: false,
								},
							},
						],
					},
					{ sessionId: "mixed", apiKey: "test-key" },
				),
			),
			new Promise<never>((_, reject) => setTimeout(() => reject(new Error("continuation hung")), 3000)),
		]);
		expect(second.stopReason).toBe("stop");
		expect(second.content).toEqual([{ type: "text", text: "echoed|allow-once" }]);
		// The batching timer of the first slice must not end a later slice.
		await new Promise((resolve) => setTimeout(resolve, 150));
		expect((await runtime.snapshot()).processes[0]?.waitingForTools).toBe(0);
	});

	it("releases partially parked calls and rejects new calls after abort", async () => {
		const { runtime } = setup();
		const internals = runtime as unknown as {
			requestPiTool(binding: unknown, invocation: unknown): Promise<{ isError?: boolean }>;
		};
		const release = vi.fn();
		const binding = {
			session: { sessionId: "unit" },
			connection: { holdPromptWatchdog: () => release },
			writer: {
				finished: false,
				toolCall: () => {
					throw new Error("writer failed");
				},
			},
			permission: undefined,
			pendingTools: new Map(),
			abortRequested: false,
			toolBatchTimer: undefined,
		};
		expect(await internals.requestPiTool(binding, { id: "one", name: "echo", arguments: {} })).toMatchObject({
			isError: true,
		});
		expect(release).toHaveBeenCalledTimes(1);
		expect(binding.pendingTools.size).toBe(0);
		binding.abortRequested = true;
		expect(await internals.requestPiTool(binding, { id: "two", name: "echo", arguments: {} })).toMatchObject({
			isError: true,
		});
		expect(release).toHaveBeenCalledTimes(1);
	});

	it("cancels late or partially exposed permissions without leaving a timer", async () => {
		vi.useFakeTimers();
		try {
			const { runtime } = setup();
			const internals = runtime as unknown as {
				requestPermission(binding: unknown, request: unknown): Promise<unknown>;
			};
			const binding = {
				session: { sessionId: "unit" },
				abortRequested: false,
				permission: undefined,
				writer: {
					finished: true,
					toolCall: vi.fn(() => {
						throw new Error("cannot expose");
					}),
					done: vi.fn(),
				},
			};
			const request = { sessionId: "unit", options: [], toolCall: { toolCallId: "native" } };
			const cancelled = { outcome: { outcome: "cancelled" } };
			expect(await internals.requestPermission(binding, request)).toEqual(cancelled);
			expect(binding.writer.toolCall).not.toHaveBeenCalled();
			binding.writer.finished = false;
			expect(await internals.requestPermission(binding, request)).toEqual(cancelled);
			expect(binding.permission).toBeUndefined();
			expect(vi.getTimerCount()).toBe(0);
			binding.abortRequested = true;
			expect(await internals.requestPermission(binding, request)).toEqual(cancelled);
			expect(binding.writer.toolCall).toHaveBeenCalledTimes(1);
		} finally {
			vi.useRealTimers();
		}
	});

	it("does not kill a newer turn with an old continuation grace timer", async () => {
		vi.useFakeTimers();
		let complete!: () => void;
		let pending: Promise<void> | undefined;
		try {
			const { runtime } = setup();
			const internals = runtime as unknown as {
				awaitContinuation(binding: unknown, signal?: AbortSignal): Promise<void>;
			};
			const binding = {
				session: { sessionId: "unit" },
				abortRequested: false,
				pendingTools: new Map(),
				turnCompletion: new Promise<void>((resolve) => {
					complete = resolve;
				}),
				connection: { cancel: vi.fn(async () => undefined), close: vi.fn(async () => undefined) },
			};
			const controller = new AbortController();
			pending = internals.awaitContinuation(binding, controller.signal);
			controller.abort();
			expect(binding.connection.cancel).toHaveBeenCalledTimes(1);
			binding.turnCompletion = new Promise<void>(() => undefined);
			vi.advanceTimersByTime(1500);
			expect(binding.connection.close).not.toHaveBeenCalled();
		} finally {
			complete?.();
			await pending;
			vi.useRealTimers();
		}
	});

	it("rejects an idle continuation without aborting idle or newer turns", async () => {
		const { runtime } = setup();
		const internals = runtime as unknown as {
			awaitContinuation(binding: unknown, signal?: AbortSignal): Promise<void>;
		};
		let complete!: () => void;
		const binding = {
			turnCompletion: undefined as Promise<void> | undefined,
			abortRequested: false,
			session: { sessionId: "unit" },
			connection: { cancel: vi.fn(async () => undefined), close: vi.fn(async () => undefined) },
		};
		await expect(internals.awaitContinuation(binding, AbortSignal.abort())).rejects.toMatchObject({
			code: "protocol",
		});
		expect(binding.abortRequested).toBe(false);
		expect(binding.connection.cancel).not.toHaveBeenCalled();
		binding.turnCompletion = new Promise<void>((resolve) => {
			complete = resolve;
		});
		const controller = new AbortController();
		const pending = internals.awaitContinuation(binding, controller.signal);
		binding.turnCompletion = new Promise<void>(() => undefined);
		controller.abort();
		complete();
		await pending;
		expect(binding.connection.cancel).not.toHaveBeenCalled();
		expect(binding.connection.close).not.toHaveBeenCalled();
	});

	it("clears parked Pi tools when the ACP turn ends early and completes the next toolResult turn without hanging", async () => {
		const { runtime, entries } = setup("early-tool-turn-end");
		const first = await drain(
			runtime.stream(model, { tools, messages: [user("bridge")] }, { sessionId: "early-end", apiKey: "test-key" }),
		);
		expect(first.stopReason).toBe("toolUse");
		const call = first.content.find((block) => block.type === "toolCall");
		if (call?.type !== "toolCall") throw new Error("missing tool");

		await vi.waitFor(
			async () => {
				expect((await runtime.snapshot()).processes[0]?.waitingForTools).toBe(0);
			},
			{ timeout: 2000 },
		);

		const second = await Promise.race([
			drain(
				runtime.stream(
					model,
					{
						tools,
						messages: [
							user("bridge"),
							first,
							{
								role: "toolResult",
								toolCallId: call.id,
								toolName: call.name,
								content: [{ type: "text", text: "late tool result" }],
								isError: false,
								timestamp: 2,
							},
						],
					},
					{ sessionId: "early-end", apiKey: "test-key" },
				),
			),
			new Promise<never>((_, reject) =>
				setTimeout(() => reject(new Error("stream hung after early ACP turn end")), 2000),
			),
		]);
		expect(second.stopReason).toBe("stop");
		const prompts = entries().filter((entry) => entry.method === "session/prompt");
		expect(prompts).toHaveLength(2);
		expect(JSON.stringify(prompts[1]?.prompt)).toContain("late tool result");
	});

	it("fails the Pi stream instead of hanging if runQueued resolves without finishing the writer", async () => {
		const { runtime } = setup();
		vi.spyOn(runtime as unknown as { runQueued: () => Promise<void> }, "runQueued").mockResolvedValue(undefined);
		const message = await Promise.race([
			turn(runtime, [user("hello")], "unfinished-writer"),
			new Promise<never>((_, reject) =>
				setTimeout(() => reject(new Error("stream hung with unfinished writer")), 1000),
			),
		]);
		expect(message.stopReason).toBe("error");
		expect(message.errorMessage).toContain("without completing");
	});
});

describe("quota exhaustion", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	function quotaSetup() {
		const fixture = setup();
		const store = new AcpSessionStore(path.join(fixture.root, "sessions.json"));
		return { store, ...setup("quota-exhausted", "yolo", store) };
	}

	it.each([0, 429])("ends the turn with a relative reset time (%i milliseconds)", async (milliseconds) => {
		// A valid ISO reset timestamp may contain .429Z; it is not an HTTP 429 error.
		vi.spyOn(Date, "now").mockReturnValue(Date.UTC(2026, 10, 5, 21, 50, 0, milliseconds));
		const { runtime, store } = quotaSetup();
		const message = await turn(runtime, [user("relative")], "quota");
		expect(message.stopReason).toBe("error");
		expect(message.errorMessage).toMatch(/^Antigravity quota exceeded for \S+\. Resets at \S+\.$/u);
		expect(message.errorMessage).not.toMatch(/\b429\b|rate limit|try again in|reset in/iu);
		const resetAt = Date.parse(
			must(
				must(/Resets at (\S+)\.$/u.exec(must(message.errorMessage, "error message")), "reset match")[1],
				"reset time",
			),
		);
		expect(Math.abs(resetAt - (Date.now() + 231 * 60_000))).toBeLessThan(60_000);
		const snapshot = await runtime.snapshot();
		expect(snapshot.bindings).toBe(1);
		expect(snapshot.processes[0]?.alive).toBe(true);
		expect(store.get("quota")?.messageCount ?? 0).toBe(0);
	});

	it("converts the absolute reset date to ISO", async () => {
		const { runtime } = quotaSetup();
		const message = await turn(runtime, [user("absolute")], "quota");
		expect(message.stopReason).toBe("error");
		expect(message.errorMessage).toContain("Resets at 2026-10-02T14:00:00.000Z.");
	});

	it("ends without a reset clause when Antigravity gives none", async () => {
		const { runtime } = quotaSetup();
		const message = await turn(runtime, [user("no reset")], "quota");
		expect(message.stopReason).toBe("error");
		expect(message.errorMessage).toMatch(/^Antigravity quota exceeded for .+\.$/u);
		expect(message.errorMessage).not.toContain("Resets at");
	});

	it("treats a refusal carrying the quota message as an error", async () => {
		const { runtime } = quotaSetup();
		const message = await turn(runtime, [user("refusal")], "quota");
		expect(message.stopReason).toBe("error");
		expect(message.errorMessage).toMatch(/quota exceeded/u);
	});

	it("fails a turn stuck on 429 RESOURCE_EXHAUSTED retries without Pi retrying it", async () => {
		const fixture = setup();
		const store = new AcpSessionStore(path.join(fixture.root, "sessions.json"));
		const { runtime } = setup("resource-exhausted", "yolo", store);
		const message = await turn(runtime, [user("Reply with exactly: PONG")], "exhausted");
		expect(message.stopReason).toBe("error");
		expect(message.errorMessage).toMatch(/^Antigravity quota exceeded:/u);
		expect(isRetryableAssistantError(message)).toBe(false);
		expect(store.get("exhausted")?.messageCount ?? 0).toBe(0);
	});

	it("leaves a normal reply that quotes the wording untouched", async () => {
		const { runtime } = quotaSetup();
		const message = await turn(runtime, [user("quoted")], "quota");
		expect(message.stopReason).toBe("stop");
		expect(message.content).toEqual([
			expect.objectContaining({
				type: "text",
				text: expect.stringContaining("You have reached your current quota"),
			}),
		]);
	});
});

describe("context handoff transport", () => {
	it("sends active text/images and bounded labelled results through the ACP child", async () => {
		const { runtime, entries } = setup();
		const image = { type: "image" as const, data: "aGVsbG8=", mimeType: "image/png" };
		const context = normalizeContext({
			messages: [
				{ role: "system", content: "BASE_RULE", sections: { rule: "OLD_RULE" }, timestamp: 0 },
				{ role: "user", content: [{ type: "text", text: "ACTIVE_REQUEST" }, image], timestamp: 1 },
				{
					role: "assistant",
					content: [{ type: "toolCall", id: "external-call", name: "read", arguments: { path: "a.ts" } }],
					api: model.api,
					provider: "other-provider",
					model: "external",
					usage: {
						input: 0,
						output: 0,
						cacheRead: 0,
						cacheWrite: 0,
						totalTokens: 0,
						cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
					},
					stopReason: "toolUse",
					timestamp: 2,
				},
				{
					role: "toolResult",
					toolCallId: "external-call",
					toolName: "read",
					content: [{ type: "text", text: `${"x".repeat(40_000)}RESULT_TAIL` }],
					isError: false,
					timestamp: 3,
				},
				{ role: "system", content: "NEW_RULE", sections: { rule: "UPDATED_RULE" }, timestamp: 4 },
			],
		});
		const response = await drain(
			runtime.stream({ ...model, input: ["text", "image"] }, context, { sessionId: "handoff", apiKey: "test-key" }),
		);
		expect(response.stopReason).toBe("stop");
		const prompts = entries().filter((entry) => entry.method === "session/prompt");
		expect(prompts).toHaveLength(1);
		const prompt = must(prompts[0], "prompt entry").prompt as Array<{
			type: string;
			resource?: { text?: string };
			text?: string;
		}>;
		expect(prompt).toContainEqual({ type: "text", text: "ACTIVE_REQUEST" });
		expect(prompt).toContainEqual(image);
		const reconstruction = must(must(must(prompt[0], "first block").resource, "resource").text, "resource text");
		// Instructions travel in the session metadata (latest section wins), never in the reconstruction.
		const instructions = must(sessionInstructions(entries()).at(-1), "instructions");
		expect(instructions).toContain("BASE_RULE");
		expect(instructions).toContain("NEW_RULE");
		expect(instructions).toContain("UPDATED_RULE");
		expect(instructions).not.toContain("OLD_RULE");
		expect(reconstruction).not.toContain("BASE_RULE");
		expect(reconstruction).not.toContain("UPDATED_RULE");
		expect(reconstruction).toContain("[tool call read id=external-call]");
		expect(reconstruction).toContain("## Tool result (read id=external-call)");
		expect(reconstruction).toContain("RESULT_TAIL");
		expect(reconstruction.slice(reconstruction.indexOf("# Prior conversation")).length).toBeLessThanOrEqual(32_000);
	});
});

describe("tool projection diagnostics", () => {
	it.each([undefined, "no-mcp"])("reports omitted tools and their reasons (agent=%s)", async (scenario) => {
		const { runtime } = setup(scenario);
		const writer = runtime.stream(
			model,
			{ tools: [{ name: "unsupported", description: "bad", parameters: Type.String() }], messages: [user("hello")] },
			{ sessionId: "omissions", apiKey: "test-key" },
		);
		await drain(writer);
		expect((await runtime.snapshot()).processes[0]?.omittedTools).toEqual([
			{ name: "unsupported", reason: expect.stringContaining(scenario ? "MCP over HTTP" : "not_object") },
		]);
	});

	it("revalidates changed tools before a continuation early return", async () => {
		const { runtime, connections, entries } = setup();
		const first = await drain(
			runtime.stream(
				model,
				{ tools, messages: [user("use bridge")] },
				{ sessionId: "changed-tools", apiKey: "test-key" },
			),
		);
		const call = first.content.find((block) => block.type === "toolCall");
		if (call?.type !== "toolCall") throw new Error("missing tool");
		const next = await drain(
			runtime.stream(
				model,
				{
					tools: [...tools, { name: "unprojectable", description: "bad", parameters: Type.String() }],
					messages: [
						user("use bridge"),
						first,
						{
							role: "toolResult",
							toolCallId: call.id,
							toolName: call.name,
							content: [{ type: "text", text: "result" }],
							isError: false,
							timestamp: 2,
						},
					],
				},
				{ sessionId: "changed-tools", apiKey: "test-key" },
			),
		);
		expect(next.stopReason).toBe("stop");
		expect(connections).toHaveLength(2);
		expect((await runtime.snapshot()).processes[0]?.omittedTools[0]?.name).toBe("unprojectable");
		const prompts = entries().filter((entry) => entry.method === "session/prompt");
		expect(prompts).toHaveLength(2);
		expect(prompts[1]?.prompt).toContainEqual({ type: "text", text: "use bridge" });
		expect(JSON.stringify(prompts[1]?.prompt)).toContain(`tool call echo id=${call.id}`);
	});

	it("keeps tools beyond 64, excludes the permission broker and fingerprints descriptions/omissions", () => {
		const active = Array.from({ length: 67 }, (_, i) => ({
			name: `t${i}`,
			description: "tool",
			parameters: Type.Object({}),
		}));
		const bridge = new PiMcpBridge({
			tools: [...active, { name: PERMISSION_TOOL_NAME, description: "broker", parameters: Type.Object({}) }],
			onCall: async () => ({ content: [] }),
		});
		expect(bridge.omissions).toEqual([]);
		expect(bridge.fingerprint).toBe(piToolFingerprint(active));
		expect(piToolFingerprint(active)).not.toBe(piToolFingerprint(active.slice(0, 64)));
		const invalid = new PiMcpBridge({
			tools: [
				...active,
				must(active[0], "active tool"),
				{ name: "bad", description: "bad", parameters: Type.String() },
			],
			onCall: async () => ({ content: [] }),
		});
		expect(invalid.omissions).toEqual([
			{ name: "t0", reason: "duplicate or invalid projected name" },
			{ name: "bad", reason: expect.stringContaining("not_object") },
		]);
		expect(piToolFingerprint(tools)).not.toBe(
			piToolFingerprint([{ ...must(tools[0], "first tool"), description: "changed" }]),
		);
		expect(piToolFingerprint(tools)).not.toBe(
			piToolFingerprint([...tools, { name: "bad", description: "bad", parameters: Type.String() }]),
		);
	});
});
