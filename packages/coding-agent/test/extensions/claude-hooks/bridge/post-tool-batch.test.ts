// PostToolBatch fires once at turn_end after the turn's tool batch (port of #537 A08).
import { describe, expect, it } from "vitest";
import type { ExtensionAPI, ExtensionContext } from "../../../../src/core/extensions/types.ts";
import { registerToolEvents } from "../../../../src/extensions/claude-hooks/bridge/tool-events.ts";
import type { HooksConfig } from "../../../../src/extensions/claude-hooks/config.ts";
import type { HookRunResult } from "../../../../src/extensions/claude-hooks/runners.ts";

type Handler = (event: unknown, ctx: ExtensionContext) => unknown;

function setup(config: HooksConfig, reply: Partial<HookRunResult> = {}) {
	const handlers = new Map<string, Handler>();
	const payloads: unknown[] = [];
	const notices: string[] = [];
	let aborted = false;
	registerToolEvents({ on: (n: string, h: Handler) => handlers.set(n, h) } as unknown as ExtensionAPI, {
		getConfig: () => config,
		getProjectDir: () => "/p",
		mcpAliases: new Map([["mcp__gh__issue", "mcp__github__issue"]]),
		boundRunner: () => async (_hook, payload) => {
			payloads.push(payload);
			return { code: 0, stdout: "", stderr: "", timedOut: false, ...reply };
		},
	});
	const ctx = {
		cwd: "/p",
		ui: { notify: (m: string) => notices.push(m) },
		abort: () => {
			aborted = true;
		},
	} as unknown as ExtensionContext;
	const turnEnd = (toolResults: Array<{ toolName: string; toolCallId: string; isError: boolean }>) =>
		handlers.get("turn_end")?.({ type: "turn_end", turnIndex: 3, toolResults, entries: [{ type: "custom" }] }, ctx);
	return { turnEnd, payloads, notices, aborted: () => aborted };
}

const batch = [
	{ toolName: "bash", toolCallId: "c1", isError: false },
	{ toolName: "mcp__gh__issue", toolCallId: "c2", isError: true },
];
const hook = (matcher?: string): HooksConfig => ({
	PostToolBatch: [{ ...(matcher ? { matcher } : {}), hooks: [{ type: "command", command: "x" }] }],
});

describe("PostToolBatch", () => {
	it("runs nothing when unconfigured or when the turn had no tools", async () => {
		const none = setup({});
		expect(await none.turnEnd(batch)).toBeUndefined();
		const empty = setup(hook());
		expect(await empty.turnEnd([])).toBeUndefined();
		expect([...none.payloads, ...empty.payloads]).toEqual([]);
	});

	it("sends the batch with Claude names and error counts", async () => {
		const t = setup(hook());
		expect(await t.turnEnd(batch)).toBeUndefined();
		expect(t.payloads).toEqual([
			{
				hook_event_name: "PostToolBatch",
				turn_index: 3,
				tool_count: 2,
				error_count: 1,
				tools: [
					{ tool_use_id: "c1", tool_name: "Bash", nycode_tool_name: "bash", is_error: false },
					{
						tool_use_id: "c2",
						tool_name: "mcp__github__issue",
						nycode_tool_name: "mcp__gh__issue",
						is_error: true,
					},
				],
			},
		]);
	});

	it("matches on Nycode or Claude tool names and skips a batch no matcher names", async () => {
		const claude = setup(hook("Bash"));
		await claude.turnEnd(batch);
		expect(claude.payloads).toHaveLength(1);
		const other = setup(hook("Write"));
		expect(await other.turnEnd(batch)).toBeUndefined();
		expect(other.payloads).toEqual([]);
	});

	it("appends feedback as one hidden custom message after the boundary's entries", async () => {
		const t = setup(hook(), {
			stdout: JSON.stringify({ hookSpecificOutput: { additionalContext: "lint the batch" } }),
		});
		const out = (await t.turnEnd(batch)) as { entries: Array<Record<string, unknown>> };
		expect(out.entries[0]).toEqual({ type: "custom" });
		expect(out.entries[1]).toMatchObject({
			type: "custom_message",
			customType: "hook-post-tool-batch",
			display: false,
		});
		expect(String(out.entries[1]?.content)).toContain("lint the batch");
	});

	it("stops the run on continue false", async () => {
		const t = setup(hook(), { stdout: JSON.stringify({ continue: false, stopReason: "enough" }) });
		await t.turnEnd(batch);
		expect(t.aborted()).toBe(true);
	});
});
