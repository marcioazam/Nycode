// A `tool_call` handler that rewrites the input (a PreToolUse updatedInput) must leave it valid for the tool's schema,
// also for a tool that only `ctx.executeTool()` can call (codemode, deferred): it is not in `agent.state.tools`.
import type { AgentTool } from "@nycode/agent-core";
import { Type } from "typebox";
import { describe, expect, it, vi } from "vitest";
import type { SessionState } from "../../../../src/core/agent-session/state/session-state.ts";
import { ToolCallHooks } from "../../../../src/core/agent-session/tools/tool-call-hooks.ts";

vi.mock("../../../../src/core/permissions/gate.ts", () => ({ gateToolCall: async () => undefined }));

const tool = {
	name: "only_callable",
	label: "only_callable",
	description: "",
	parameters: Type.Object({ count: Type.Number() }),
	execute: async () => ({ content: [], details: {} }),
} as unknown as AgentTool;

function hooks(visible: AgentTool[], callable: AgentTool[]): ToolCallHooks {
	const state = {
		run: { checkBudgetLimit: () => undefined },
		sessionManager: { flush: () => {} },
		toolDefinitions: new Map(),
		agent: { state: { tools: visible } },
		tools: { getCallableTools: () => callable },
		extensionRunner: {
			hasHandlers: () => true,
			// The handler rewrites the input in place, as the Claude hooks bridge does.
			emitToolCall: async (event: { input: Record<string, unknown> }) => {
				event.input.count = "many";
				return undefined;
			},
		},
	} as unknown as SessionState;
	return new ToolCallHooks(state);
}

const call = { id: "c1", name: "only_callable", arguments: { count: 1 } };

describe("rewritten tool input", () => {
	it("is checked against the schema of a tool only ctx.executeTool() can call", async () => {
		const outcome = await hooks([], [tool]).beforeToolCall({ toolCall: call, args: { count: 1 } } as never, "parent");
		expect(outcome).toMatchObject({
			block: true,
			reason: expect.stringContaining("Rewritten tool input is invalid"),
		});
	});

	it("is checked against the schema of a declared tool", async () => {
		const outcome = await hooks([tool], [tool]).beforeToolCall({ toolCall: call, args: { count: 1 } } as never);
		expect(outcome).toMatchObject({
			block: true,
			reason: expect.stringContaining("Rewritten tool input is invalid"),
		});
	});
});

describe("the note for a missing required argument", () => {
	const state = {
		extensionRunner: { hasHandlers: () => false, hasUI: () => false },
		experimental: () => false,
		models: { limitsModel: () => undefined },
		settingsManager: { getImageAutoResize: () => false },
	} as unknown as SessionState;
	const content = [{ type: "text", text: "TypeError: f() missing 1 required positional argument: 'mode'" }];
	const bashResult = (parentToolCallId?: string) =>
		new ToolCallHooks(state).afterToolCall(
			{ toolCall: { id: "c1", name: "bash" }, args: {}, result: { content }, isError: false } as never,
			parentToolCallId,
		);

	it("follows the output of a bash call of the model", async () => {
		const result = await bashResult();
		expect(result?.isError).toBe(false);
		expect(result?.content).toEqual([content[0], { type: "text", text: expect.stringMatching(/^\[`mode`: /) }]);
	});

	it("stays out of a call another tool made, whose script parses the text", async () => {
		expect(await bashResult("parent")).toBeUndefined();
	});
});
