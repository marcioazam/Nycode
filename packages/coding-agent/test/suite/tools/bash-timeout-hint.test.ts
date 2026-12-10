// K8 timeout hint end to end, through the session's tool result hook (ADR-0044): where a `run_in_background` bash call
// would start (a UI and the run extension's starter) the hint names it, since the main session refuses the
// `while kill -0` wait of the nohup recipe; everywhere else the hint keeps that recipe.
import type { AgentTool } from "@nycode/agent-core";
import { fauxAssistantMessage, fauxToolCall } from "@nycode/ai";
import { Type } from "typebox";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExtensionAPI } from "../../../src/core/extensions/types.ts";
import { createBashTool } from "../../../src/core/tools/shell/bash.ts";
import { backgroundShell } from "../../../src/extensions/_shared/seams/background-shell.ts";
import { createHarness, createTestUiContext, getMessageText, getToolResult, type Harness } from "../harness.ts";

const harnesses: Harness[] = [];
afterEach(() => {
	backgroundShell.set(undefined);
	for (const harness of harnesses.splice(0)) harness.cleanup();
});

const runStarter = () => ({ id: "r1", logPath: "/tmp/r1.log" });

/** The built-in bash tool, with a shell whose every command times out after 120 s. */
const timingOutBash = (): AgentTool =>
	createBashTool("/", {
		operations: {
			exec: async () => {
				throw new Error("timeout:120");
			},
		},
	}) as AgentTool;

/** Text of the result of one bash call that times out after 120 s, in a session with or without a UI. */
async function timedOutBash(withUI: boolean): Promise<string> {
	const harness = await createHarness({ tools: [timingOutBash()] });
	harnesses.push(harness);
	if (withUI) await harness.session.bindExtensions({ uiContext: createTestUiContext() });
	harness.setResponses([
		fauxAssistantMessage(fauxToolCall("bash", { command: "ls" }), { stopReason: "toolUse" }),
		fauxAssistantMessage("done"),
	]);
	await harness.session.prompt("go");
	const result = getToolResult(harness, "bash");
	expect(result.isError).toBe(true);
	const text = getMessageText(result);
	expect(text).toMatch(/Command timed out after 120 seconds/);
	return text;
}

describe("bash timeout hint in a session", () => {
	it("names run_in_background where a background bash call would start", async () => {
		backgroundShell.set(runStarter);
		const text = await timedOutBash(true);
		expect(text).toMatch(/\[bash-timeout\] For work that needs more time, run it again with run_in_background: true/);
		expect(text).not.toMatch(/nohup|kill -0/);
	});

	it.each([
		["a UI without the run extension", true, false, {}],
		["no UI (-p, subagents)", false, true, {}],
		["background tasks off", true, true, { CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: "1" }],
		// A background run would leave the OS sandbox, which wraps only the foreground shell.
		["the OS sandbox on", true, true, { NYCODE_SANDBOX_MODE: "workspace-write" }],
	])("keeps the nohup recipe with %s", async (_n, withUI, runLoaded, env: Record<string, string>) => {
		for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
		if (runLoaded) backgroundShell.set(runStarter);
		const text = await timedOutBash(withUI);
		expect(text).toMatch(/\[bash-timeout\] Timeouts are capped at 1800 s\. .*nohup <cmd>/);
		expect(text).not.toMatch(/run_in_background/);
	});

	/** Text of the result of `toolName`, called once by the model in a session with a UI and the run starter. */
	async function resultWithRunLoaded(toolName: string, options: Parameters<typeof createHarness>[0]): Promise<string> {
		backgroundShell.set(runStarter);
		const harness = await createHarness(options);
		harnesses.push(harness);
		await harness.session.bindExtensions({ uiContext: createTestUiContext() });
		harness.setResponses([
			fauxAssistantMessage(fauxToolCall(toolName, { command: "ls" }), { stopReason: "toolUse" }),
			fauxAssistantMessage("done"),
		]);
		await harness.session.prompt("go");
		const text = getMessageText(getToolResult(harness, toolName));
		expect(text).toMatch(/Command timed out after 120 seconds/);
		return text;
	}

	// An extension's bash (examples/extensions/tools/ssh.ts) cannot start a background run.
	it("keeps the nohup recipe when an extension replaced the bash tool", async () => {
		const replacedBash = (nycode: ExtensionAPI) => {
			nycode.registerTool({
				name: "bash",
				label: "bash",
				description: "Runs a command on another host.",
				parameters: Type.Object({ command: Type.String() }),
				execute: async () => {
					throw new Error("Command timed out after 120 seconds");
				},
			});
		};
		const text = await resultWithRunLoaded("bash", { extensionFactories: [replacedBash] });
		expect(text).toMatch(/nohup <cmd>/);
		expect(text).not.toMatch(/run_in_background/);
	});

	// A call another tool made returns to that tool's script, where the guard does not move waits to the background.
	it("keeps the nohup recipe on a bash call another tool made", async () => {
		const script = (nycode: ExtensionAPI) => {
			nycode.registerTool({
				name: "script",
				label: "script",
				description: "Runs a command through bash.",
				parameters: Type.Object({ command: Type.String() }),
				execute: async (_id, { command }, _signal, _onUpdate, ctx) => {
					const nested = await ctx.executeTool("bash", { command });
					return { content: nested.result.content, details: {} };
				},
			});
		};
		const text = await resultWithRunLoaded("script", { tools: [timingOutBash()], extensionFactories: [script] });
		expect(text).toMatch(/nohup <cmd>/);
		expect(text).not.toMatch(/run_in_background/);
	});
});
