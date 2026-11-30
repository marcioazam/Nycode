import assert from "node:assert/strict";
import { afterEach, describe, test } from "vitest";
import type { ExtensionAPI, ToolDefinition } from "../../src/core/extensions/types.ts";
import contextIndexExtension, {
	ContextIndexStore,
	formatIndexedReplacement,
	postReplaceToolResult,
	resolveContextIndexSettings,
	shouldSkipContextIndexToolResult,
} from "../../src/extensions/context-index/index.ts";

const storesToClose: ContextIndexStore[] = [];

function createStore(): ContextIndexStore {
	const store = new ContextIndexStore({ sessionId: `replace-${Date.now()}-${Math.random().toString(16).slice(2)}` });
	storesToClose.push(store);
	return store;
}

afterEach(() => {
	while (storesToClose.length > 0) {
		storesToClose.pop()!.closeAndCleanup();
	}
});

describe("context-index post-replace", () => {
	test("passes through payloads <= 8 KB, targeted read slices, short errors, images, and excluded tools", () => {
		const store = createStore();
		const bigText = "line with normal log output\n".repeat(500); // > 8 KB

		// Below 8 KB trigger
		assert.deepEqual(
			postReplaceToolResult(
				{
					toolName: "bash",
					toolCallId: "c1",
					input: { command: "echo ok" },
					content: [{ type: "text", text: "short output" }],
					isError: false,
				},
				() => store,
			),
			{ kind: "passthrough" },
		);

		// read with offset/limit is preserved verbatim
		assert.deepEqual(
			postReplaceToolResult(
				{
					toolName: "read",
					toolCallId: "c2",
					input: { path: "src/app.ts", offset: 1, limit: 200 },
					content: [{ type: "text", text: bigText }],
					isError: false,
				},
				() => store,
			),
			{ kind: "passthrough" },
		);

		// Short error (< 4 KB) preserved even if trigger lowered
		assert.deepEqual(
			postReplaceToolResult(
				{
					toolName: "bash",
					toolCallId: "c3",
					input: {},
					content: [{ type: "text", text: "Error: bad syntax\n".repeat(40) }],
					isError: true,
				},
				() => store,
				{ replaceTriggerBytes: 128 },
			),
			{ kind: "passthrough" },
		);

		// Images preserved verbatim
		assert.deepEqual(
			postReplaceToolResult(
				{
					toolName: "read",
					toolCallId: "c4",
					input: { path: "diagram.png" },
					content: [
						{ type: "text", text: bigText },
						{ type: "image", data: "AAAA", mimeType: "image/png" },
					],
					isError: false,
				},
				() => store,
			),
			{ kind: "passthrough" },
		);

		// Excluded tools skipped
		assert.deepEqual(
			postReplaceToolResult(
				{
					toolName: "my_custom_tool",
					toolCallId: "c5",
					input: {},
					content: [{ type: "text", text: bigText }],
					isError: false,
				},
				() => store,
				{ excludeTools: ["my_custom_tool"] },
			),
			{ kind: "passthrough" },
		);
	});

	test("indexes > 8 KB payload, returns ranked excerpt + handle, and switches to async above 256 KB", async () => {
		const store = createStore();
		const lines = Array.from({ length: 450 }, (_, i) => `INFO step ${i} completed successfully`);
		lines[210] = "FAIL src/billing/invoice.ts:144 AssertionError: expected totalCents 500 received 499";
		const payload = lines.join("\n");
		assert.ok(Buffer.byteLength(payload, "utf-8") > 8192);

		const outcome = postReplaceToolResult(
			{
				toolName: "bash",
				toolCallId: "c-sync",
				input: { command: "npm test" },
				content: [{ type: "text", text: payload }],
				isError: false,
			},
			() => store,
			{ intentQuery: "invoice totalCents AssertionError" },
		);

		assert.equal(outcome.kind, "indexed");
		if (outcome.kind === "indexed") {
			assert.equal(outcome.asyncPending, false);
			assert.match(outcome.excerpt, /AssertionError: expected totalCents/);
			const formatted = formatIndexedReplacement(outcome, "bash");
			assert.match(formatted, new RegExp(outcome.handleId));
			assert.match(formatted, /context_search/);
		}

		// > 256 KB switches to asyncPending
		const hugePayload = `${"INFO padding line for huge build output 0123456789abcdef\n".repeat(5200)}END_MARKER_42`;
		assert.ok(Buffer.byteLength(hugePayload, "utf-8") > 256 * 1024);
		const asyncOutcome = postReplaceToolResult(
			{
				toolName: "bash",
				toolCallId: "c-async",
				input: { command: "npm run build" },
				content: [{ type: "text", text: hugePayload }],
				isError: false,
			},
			() => store,
		);
		assert.equal(asyncOutcome.kind, "indexed");
		if (asyncOutcome.kind === "indexed") {
			assert.equal(asyncOutcome.asyncPending, true);
			await store.flushPending();
			const hits = store.search("END_MARKER_42", { handleId: asyncOutcome.handleId });
			assert.equal(hits.length, 1);
		}
	});

	test("falls back safely to passthrough if SQLite store fails to open", () => {
		const bigText = "log line\n".repeat(2000);
		const outcome = postReplaceToolResult(
			{
				toolName: "bash",
				toolCallId: "c-fail",
				input: {},
				content: [{ type: "text", text: bigText }],
				isError: false,
			},
			() => {
				throw new Error("simulated node:sqlite load failure");
			},
		);
		assert.deepEqual(outcome, { kind: "passthrough" });
	});

	test("extension is opt-in (default disabled) and exposes context_search when enabled", async () => {
		assert.equal(resolveContextIndexSettings(undefined, {}).enabled, false);
		assert.equal(resolveContextIndexSettings(undefined, { NYCODE_CONTEXT_INDEX: "1" }).enabled, true);

		const handlers: Record<string, Array<(event: unknown, ctx: unknown) => unknown>> = {};
		const tools: Record<string, ToolDefinition> = {};
		let activeTools = ["read", "bash"];
		const fakeApi = {
			on: (event: string, fn: (e: unknown, ctx: unknown) => unknown) => {
				handlers[event] = [...(handlers[event] ?? []), fn];
			},
			registerTool: (tool: ToolDefinition) => {
				tools[tool.name] = tool;
			},
			getSettings: () => ({ contextIndex: { enabled: true } }),
			getActiveTools: () => activeTools,
			setActiveTools: (names: string[]) => {
				activeTools = names;
			},
		};
		contextIndexExtension(fakeApi as unknown as ExtensionAPI, { env: {} });
		assert.equal(tools.context_search.defaultActive, false);
		assert.equal(tools.context_search.exposure, "deferred");

		const ctx = { sessionManager: { getSessionId: () => "ext-test-1" } };
		await handlers.input[0]!({ type: "input", text: "fix flaky_payment_test", source: "interactive" }, ctx);

		const lines = Array.from({ length: 400 }, (_, i) => `test output row ${i} ok`);
		lines[180] = "ERROR flaky_payment_test failed with E_TIMEOUT_77";
		const res = (await handlers.tool_result[0]!(
			{
				type: "tool_result",
				toolName: "bash",
				toolCallId: "call-1",
				input: { command: "vitest" },
				content: [{ type: "text", text: lines.join("\n") }],
				isError: false,
			},
			ctx,
		)) as { content: Array<{ type: string; text: string }> } | undefined;

		assert.ok(res);
		assert.ok(activeTools.includes("context_search"));
		assert.match(res.content[0]!.text, /E_TIMEOUT_77/);

		const searchOut = await tools.context_search.execute(
			"s1",
			{ query: "E_TIMEOUT_77" },
			undefined,
			undefined,
			ctx as never,
		);
		assert.match((searchOut.content[0] as { text: string }).text, /flaky_payment_test/);

		await handlers.session_shutdown[0]!({ type: "session_shutdown", reason: "quit" }, ctx);
	});

	test("skips nested tool calls (parentToolCallId) and already-indexed [context-index] receipts", async () => {
		const bigPayload = "codemode intermediate row 0123456789abcdef\n".repeat(600); // > 16 KB
		const bigReceipt = `[context-index] bash output indexed (20000 B, 500 lines, handle: ctx_bash_abc1234567).\n\n${"snippet line\n".repeat(1200)}`;

		assert.equal(
			shouldSkipContextIndexToolResult({
				parentToolCallId: "codemode-call-1",
				content: [{ type: "text", text: bigPayload }],
			}),
			true,
		);
		assert.equal(
			shouldSkipContextIndexToolResult({
				content: [{ type: "text", text: bigReceipt }],
			}),
			true,
		);
		assert.equal(
			shouldSkipContextIndexToolResult({
				content: [{ type: "text", text: bigPayload }],
			}),
			false,
		);

		let storeRequested = false;
		assert.deepEqual(
			postReplaceToolResult(
				{
					toolName: "read",
					toolCallId: "nested-1",
					parentToolCallId: "codemode-call-1",
					input: { path: "data.json" },
					content: [{ type: "text", text: bigPayload }],
					isError: false,
				},
				() => {
					storeRequested = true;
					return createStore();
				},
			),
			{ kind: "passthrough" },
		);
		assert.equal(storeRequested, false);

		assert.deepEqual(
			postReplaceToolResult(
				{
					toolName: "bash",
					toolCallId: "receipt-1",
					input: { command: "echo" },
					content: [{ type: "text", text: bigReceipt }],
					isError: false,
				},
				() => {
					storeRequested = true;
					return createStore();
				},
			),
			{ kind: "passthrough" },
		);
		assert.equal(storeRequested, false);

		// End-to-end through the extension's tool_result hook
		const handlers: Record<string, Array<(event: unknown, ctx: unknown) => unknown>> = {};
		const tools: Record<string, ToolDefinition> = {};
		let activeTools = ["read", "bash"];
		const fakeApi = {
			on: (event: string, fn: (e: unknown, ctx: unknown) => unknown) => {
				handlers[event] = [...(handlers[event] ?? []), fn];
			},
			registerTool: (tool: ToolDefinition) => {
				tools[tool.name] = tool;
			},
			getSettings: () => ({ contextIndex: { enabled: true } }),
			getActiveTools: () => activeTools,
			setActiveTools: (names: string[]) => {
				activeTools = names;
			},
		};
		contextIndexExtension(fakeApi as unknown as ExtensionAPI, { env: {} });
		const ctx = { sessionManager: { getSessionId: () => "ext-skip-test-1" } };

		const nestedRes = await handlers.tool_result[0]!(
			{
				type: "tool_result",
				toolName: "read",
				toolCallId: "nested-call-2",
				parentToolCallId: "codemode-call-9",
				input: { path: "big.json" },
				content: [{ type: "text", text: bigPayload }],
				isError: false,
			},
			ctx,
		);
		assert.equal(nestedRes, undefined);
		assert.equal(activeTools.includes("context_search"), false);

		const receiptRes = await handlers.tool_result[0]!(
			{
				type: "tool_result",
				toolName: "bash",
				toolCallId: "receipt-call-2",
				input: { command: "echo" },
				content: [{ type: "text", text: bigReceipt }],
				isError: false,
			},
			ctx,
		);
		assert.equal(receiptRes, undefined);
		assert.equal(activeTools.includes("context_search"), false);

		await handlers.session_shutdown[0]!({ type: "session_shutdown", reason: "quit" }, ctx);
	});
});
