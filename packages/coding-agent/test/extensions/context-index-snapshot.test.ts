import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { ExtensionAPI } from "../../src/core/extensions/types.ts";
import contextIndexExtension, {
	DEFAULT_STATE_BUDGET_BYTES,
	renderStateSnapshot,
	type SnapshotCandidate,
	selectSnapshotCandidates,
} from "../../src/extensions/context-index/index.ts";

describe("context-index post-compaction state snapshot", () => {
	test("strictly caps UTF-8 byte length <= 2048 even with dense multi-byte text", () => {
		const candidates: SnapshotCandidate[] = [];
		for (let i = 1; i <= 80; i++) {
			const summary = `Erro crítico #${i}: verificação falhou em src/módulo_${i}/arquivo.ts:${i * 10} — テスト文字 ${"x".repeat(60)}`;
			candidates.push({
				seq: i,
				kind: i % 2 === 0 ? "open_error" : "edited_file",
				summary,
				score: 5.0,
				bytes: Buffer.byteLength(summary, "utf-8"),
			});
		}

		const block = renderStateSnapshot(candidates, { budgetBytes: DEFAULT_STATE_BUDGET_BYTES, indexedHandles: 3 });
		assert.ok(block.startsWith("<context_mode_state>\n"));
		assert.ok(block.endsWith("\n</context_mode_state>"));
		assert.ok(
			Buffer.byteLength(block, "utf-8") <= DEFAULT_STATE_BUDGET_BYTES,
			`expected <= 2048 bytes, got ${Buffer.byteLength(block, "utf-8")}`,
		);
		assert.match(block, /context_search/);
	});

	test("section decay 0.7**k ensures section diversity instead of letting one section monopolize budget", () => {
		const candidates: SnapshotCandidate[] = [
			...Array.from({ length: 12 }, (_, idx) => {
				const summary = `error detail ${idx} ${"a".repeat(90)}`;
				return {
					seq: idx + 1,
					kind: "open_error" as const,
					summary,
					score: 4.0,
					bytes: Buffer.byteLength(summary, "utf-8"),
				};
			}),
			{
				seq: 20,
				kind: "edited_file",
				summary: "edit src/core/router.ts",
				score: 3.0,
				bytes: Buffer.byteLength("edit src/core/router.ts", "utf-8"),
			},
			{
				seq: 21,
				kind: "user_goal",
				summary: "fix auth regression without breaking cache",
				score: 3.0,
				bytes: Buffer.byteLength("fix auth regression without breaking cache", "utf-8"),
			},
			{
				seq: 22,
				kind: "recent_command",
				summary: "npm run check",
				score: 2.5,
				bytes: Buffer.byteLength("npm run check", "utf-8"),
			},
		];

		const { selected } = selectSnapshotCandidates(candidates, 900);
		const kinds = new Set(selected.map((item) => item.kind));
		assert.ok(kinds.has("open_error"));
		assert.ok(kinds.has("edited_file"));
		assert.ok(kinds.has("user_goal"));
		assert.ok(kinds.has("recent_command"));
	});

	test("delivers <context_mode_state> exactly once immediately after session_compact", async () => {
		const handlers: Record<string, Array<(event: unknown, ctx: unknown) => unknown>> = {};
		const fakeApi = {
			on: (event: string, fn: (e: unknown, ctx: unknown) => unknown) => {
				handlers[event] = [...(handlers[event] ?? []), fn];
			},
			registerTool: () => {},
			getSettings: () => ({ contextIndex: { enabled: true } }),
			getActiveTools: () => ["read", "bash"],
			setActiveTools: () => {},
		};
		contextIndexExtension(fakeApi as unknown as ExtensionAPI, { env: {} });
		const ctx = { sessionManager: { getSessionId: () => "snap-test-1" } };

		await handlers.input[0]!({ type: "input", text: "stabilize lint check", source: "interactive" }, ctx);
		await handlers.tool_result[0]!(
			{
				type: "tool_result",
				toolName: "bash",
				toolCallId: "t1",
				input: { command: "npm run check" },
				content: [{ type: "text", text: "src/foo.ts:12 TS2322 type mismatch" }],
				isError: true,
			},
			ctx,
		);

		const makePromptEvent = () => {
			const sections: Record<string, string> = {};
			return {
				type: "before_agent_start",
				get systemPrompt() {
					return Object.entries(sections)
						.map(([k, v]) => `<${k}>\n${v}\n</${k}>`)
						.join("\n");
				},
				systemPromptOptions: { sections },
			};
		};

		// Before compaction: no snapshot injected
		const beforeCompact = makePromptEvent();
		await handlers.before_agent_start[0]!(beforeCompact, ctx);
		assert.equal(beforeCompact.systemPromptOptions.sections.context_mode_state, undefined);

		// Compact triggers single-shot delivery
		await handlers.session_compact[0]!({ type: "session_compact" }, ctx);
		const afterCompact1 = makePromptEvent();
		await handlers.before_agent_start[0]!(afterCompact1, ctx);
		const sectionBody = afterCompact1.systemPromptOptions.sections.context_mode_state;
		assert.ok(sectionBody);
		assert.match(sectionBody, /TS2322 type mismatch/);
		assert.ok(Buffer.byteLength(afterCompact1.systemPrompt, "utf-8") <= DEFAULT_STATE_BUDGET_BYTES);

		// Subsequent turn does NOT re-inject (preserves prompt cache)
		const afterCompact2 = makePromptEvent();
		await handlers.before_agent_start[0]!(afterCompact2, ctx);
		assert.equal(afterCompact2.systemPromptOptions.sections.context_mode_state, undefined);

		await handlers.session_shutdown[0]!({ type: "session_shutdown", reason: "quit" }, ctx);
	});
});
