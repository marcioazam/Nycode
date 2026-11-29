// Ported from zzzzzzzzzzzzzz-onda5/hooks.test.ts (nycode patch tests).
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExtensionAPI, ExtensionContext } from "../../../src/core/extensions/types.ts";
import { registerCompactionEvents } from "../../../src/extensions/hooks/bridge/compaction-events.ts";
import { registerStopEvents } from "../../../src/extensions/hooks/bridge/stop-events.ts";
import { registerToolEvents } from "../../../src/extensions/hooks/bridge/tool-events.ts";
import type { HooksConfig } from "../../../src/extensions/hooks/config.ts";
import { hookAttention, hookNotice } from "../../../src/extensions/hooks/index.ts";
import type { HookRunner } from "../../../src/extensions/hooks/runners.ts";

type EventHandler = (event: unknown, ctx: ExtensionContext) => unknown;

function createBridgeHarness() {
	const handlers = new Map<string, EventHandler>();
	const sent: Array<{ message: unknown; options: unknown }> = [];
	const api = {
		on: (name: string, handler: EventHandler) => handlers.set(name, handler),
		sendMessage: (message: unknown, options?: unknown) => sent.push({ message, options }),
	} as unknown as ExtensionAPI;
	const notify = vi.fn();
	const confirm = vi.fn(async () => false);
	const abort = vi.fn();
	const ctx = {
		cwd: process.cwd(),
		hasUI: true,
		isProjectTrusted: () => false,
		abort,
		ui: { notify, confirm },
	} as unknown as ExtensionContext;
	return { api, handlers, sent, ctx, notify, confirm, abort };
}

afterEach(() => {
	vi.unstubAllEnvs();
});

describe("hook notices", () => {
	it("hook informativo: info com ◇", () => {
		expect(hookNotice("PostToolUse", "Hook de demonstração executado")).toEqual({
			text: "◇ hook PostToolUse · Hook de demonstração executado",
			level: "info",
		});
	});

	it("falha de execução: error com ✗ só em sink que carrega falhas; vazio/normal segue info", () => {
		expect(hookNotice("PreToolUse", "Hook failed to run: x.sh: boom", true)).toEqual({
			text: "✗ Hook PreToolUse falhou · Hook failed to run: x.sh: boom",
			level: "error",
		});
		expect(hookNotice("PreToolUse", "x.sh hook error: invalid JSON", true).level).toBe("error");
		expect(hookNotice("PostToolUse", "x.sh hook error: não é falha", false).level).toBe("info");
		expect(hookNotice("PreToolUse", "systemMessage comum", true).level).toBe("info");
	});

	it("bloqueio: texto ▲ em português", () => {
		expect(hookAttention("bloqueou a compactação", "motivo")).toBe("▲ Hook bloqueou a compactação · motivo");
		expect(hookAttention("Stop bloqueou 3 vezes seguidas", "encerrando o turno")).toBe(
			"▲ Hook Stop bloqueou 3 vezes seguidas · encerrando o turno",
		);
	});
});

describe("hook bridges", () => {
	it("avisos de bloqueio e reescrita usam warning", async () => {
		// 1. PreToolUse rewriting a direct `!` user_bash command notifies with warning.
		const toolHarness = createBridgeHarness();
		const bashRewriteConfig: HooksConfig = {
			PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "rewrite" }] }],
		};
		const rewriteRunner: HookRunner = async () => ({
			code: 0,
			stdout: JSON.stringify({ hookSpecificOutput: { updatedInput: { command: "echo safe" } } }),
			stderr: "",
			timedOut: false,
		});
		registerToolEvents(toolHarness.api, {
			getConfig: () => bashRewriteConfig,
			getProjectDir: () => toolHarness.ctx.cwd,
			boundRunner: () => rewriteRunner,
			mcpAliases: new Map(),
		});
		const rewritten = await toolHarness.handlers.get("user_bash")?.({ command: "echo orig" }, toolHarness.ctx);
		expect(rewritten).toEqual({ operations: { exec: expect.any(Function) } });
		expect(toolHarness.notify).toHaveBeenCalledWith(
			hookAttention("PreToolUse reescreveu o comando", "rodando: echo safe"),
			"warning",
		);

		// 2. Repeated Stop hook blocks hit the cap and notify with warning instead of looping forever.
		vi.stubEnv("CLAUDE_CODE_STOP_HOOK_BLOCK_CAP", "2");
		const stopHarness = createBridgeHarness();
		const stopConfig: HooksConfig = {
			Stop: [{ hooks: [{ type: "command", command: "block-stop" }] }],
		};
		const blockStopRunner: HookRunner = async () => ({
			code: 0,
			stdout: JSON.stringify({ decision: "block", reason: "fix failing tests" }),
			stderr: "",
			timedOut: false,
		});
		registerStopEvents(stopHarness.api, {
			getConfig: () => stopConfig,
			boundRunner: () => blockStopRunner,
			getAgentIdentity: () => undefined,
			inSubagentChild: () => false,
			userHooksAllowed: () => true,
		});
		await stopHarness.handlers.get("agent_end")?.({ messages: [] }, stopHarness.ctx);
		expect(stopHarness.notify).not.toHaveBeenCalled();
		await stopHarness.handlers.get("agent_end")?.({ messages: [] }, stopHarness.ctx);
		expect(stopHarness.notify).toHaveBeenCalledWith(
			hookAttention("Stop bloqueou 2 vezes seguidas", "encerrando o turno"),
			"warning",
		);

		// 3. PreCompact block cancels compaction and notifies with warning.
		const compactHarness = createBridgeHarness();
		const compactConfig: HooksConfig = {
			PreCompact: [{ hooks: [{ type: "command", command: "block-compact" }] }],
		};
		const blockCompactRunner: HookRunner = async () => ({
			code: 2,
			stdout: "",
			stderr: "wait for cleanup",
			timedOut: false,
		});
		registerCompactionEvents(compactHarness.api, {
			getConfig: () => compactConfig,
			boundRunner: () => blockCompactRunner,
			queueSessionContext: () => {},
		});
		const compactResult = await compactHarness.handlers.get("session_before_compact")?.(
			{ reason: "manual" },
			compactHarness.ctx,
		);
		expect(compactResult).toEqual({ cancel: true });
		expect(compactHarness.notify).toHaveBeenCalledWith(
			hookAttention("bloqueou a compactação", "wait for cleanup"),
			"warning",
		);
	});

	it("o que vai ao modelo continua o mesmo", async () => {
		// 1. Stop hook block triggers a claude-stop-hook turn with the block reason.
		vi.stubEnv("CLAUDE_CODE_STOP_HOOK_BLOCK_CAP", "3");
		const stopHarness = createBridgeHarness();
		const stopConfig: HooksConfig = {
			Stop: [{ hooks: [{ type: "command", command: "block-stop" }] }],
		};
		registerStopEvents(stopHarness.api, {
			getConfig: () => stopConfig,
			boundRunner: () => async () => ({
				code: 0,
				stdout: JSON.stringify({ decision: "block", reason: "keep iterating" }),
				stderr: "",
				timedOut: false,
			}),
			getAgentIdentity: () => undefined,
			inSubagentChild: () => false,
			userHooksAllowed: () => true,
		});
		await stopHarness.handlers.get("agent_end")?.({ messages: [] }, stopHarness.ctx);
		expect(stopHarness.sent).toEqual([
			{
				message: { customType: "claude-stop-hook", content: "keep iterating", display: true },
				options: { triggerTurn: true },
			},
		]);

		// 2. Blocked tool_call returns blockedToolCall shape (plain deny vs terminate on defer/ask/continue:false).
		let hookStdout = JSON.stringify({
			hookSpecificOutput: { permissionDecision: "deny", permissionDecisionReason: "no rm" },
		});
		const toolHarness = createBridgeHarness();
		const preToolConfig: HooksConfig = {
			PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "guard" }] }],
		};
		registerToolEvents(toolHarness.api, {
			getConfig: () => preToolConfig,
			getProjectDir: () => toolHarness.ctx.cwd,
			boundRunner: () => async () => ({ code: 0, stdout: hookStdout, stderr: "", timedOut: false }),
			mcpAliases: new Map(),
		});
		const callEvent = { toolName: "bash", toolCallId: "tc-1", input: { command: "rm -rf /tmp/x" } };
		expect(await toolHarness.handlers.get("tool_call")?.(callEvent, toolHarness.ctx)).toEqual({
			block: true,
			reason: "no rm",
		});

		hookStdout = JSON.stringify({
			hookSpecificOutput: { permissionDecision: "defer" },
		});
		expect(await toolHarness.handlers.get("tool_call")?.(callEvent, toolHarness.ctx)).toEqual({
			block: true,
			reason: "Tool call deferred by hook; nycode cannot resume a deferred call, so it was not run.",
			terminate: true,
		});

		hookStdout = JSON.stringify({
			continue: false,
			hookSpecificOutput: { permissionDecision: "deny", permissionDecisionReason: "stop run" },
		});
		expect(await toolHarness.handlers.get("tool_call")?.(callEvent, toolHarness.ctx)).toEqual({
			block: true,
			reason: "stop run",
			terminate: true,
		});

		hookStdout = JSON.stringify({
			hookSpecificOutput: { permissionDecision: "ask", permissionDecisionReason: "confirm command" },
		});
		expect(await toolHarness.handlers.get("tool_call")?.(callEvent, toolHarness.ctx)).toEqual({
			block: true,
			reason: "confirm command",
			terminate: true,
		});

		// 3. Blocked user_bash returns synthetic failed result with "Blocked by hook: <reason>".
		hookStdout = JSON.stringify({
			hookSpecificOutput: { permissionDecision: "deny", permissionDecisionReason: "no force push" },
		});
		expect(await toolHarness.handlers.get("user_bash")?.({ command: "git push -f" }, toolHarness.ctx)).toEqual({
			result: {
				output: "Blocked by hook: no force push",
				exitCode: 1,
				cancelled: false,
				truncated: false,
			},
		});
	});
});
