// RPC v2 control plane (docs/rpc-commands.md, "Control plane (v2)"): `initialize`, the host callbacks the CLI sends
// (`control_request` can_use_tool / hook_callback, answered by `control_response`), `control_cancel_request`,
// `set_permission_mode`, `rewind_files`, `mcp_status` / `mcp_reconnect` / `mcp_toggle`, `stop_task` and
// `get_context_usage`. Everything goes through the built CLI in `--mode rpc`; the fake provider scripts the tool calls.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { eventually } from "../cli/helpers.ts";
import { declareMcpFixture } from "../integrations/fixtures/helpers.ts";
import { waitFor } from "../support/cli.ts";
import { type FakeLlm, reply, startFakeLlm, toolCall, toolNames, toolResults } from "../support/fake-llm.ts";
import { type Rpc, startRpc } from "../support/rpc.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";

type Rec = Record<string, unknown>;

let llm: FakeLlm;
let box: Sandbox;
let rpc: Rpc | undefined;

beforeEach(async () => {
	llm = await startFakeLlm();
});

afterEach(async () => {
	await rpc?.close();
	rpc = undefined;
	box.cleanup();
	await llm.close();
});

/** Lets the model write and read without a permission prompt, so only the control plane decides. */
const ALLOW = { permissions: { allow: ["Write", "Read", "Edit"] } };
const exists = (name: string): boolean => existsSync(join(box.work, name));
const readWork = (name: string): string => readFileSync(join(box.work, name), "utf8");

function start(settings: Record<string, unknown> = ALLOW, args: string[] = [], env?: Record<string, string>): Rpc {
	box = createSandbox({ llm, settings });
	rpc = startRpc(box, args, env);
	return rpc;
}

/** Same as `start` for a scenario that must write files or MCP config into the sandbox before the CLI starts. */
function startWith(setup: (sandbox: Sandbox) => void, settings: Record<string, unknown> = ALLOW): Rpc {
	box = createSandbox({ llm, settings });
	setup(box);
	rpc = startRpc(box);
	return rpc;
}

const asRecord = (value: unknown): Rec => value as Rec;
const payload = (record: Rec): Rec => asRecord(record.request);
const isSettled = (r: Rec): boolean => r.type === "agent_settled";
const isControl =
	(kind: string) =>
	(r: Rec): boolean =>
		r.type === "control_request" && payload(r).kind === kind;
const isDialog = (r: Rec): boolean => r.type === "extension_ui_request" && r.method === "confirm";

/** Sends a prompt without waiting; returns the index of the first record it can produce. */
function sendPrompt(client: Rpc, message = "go"): number {
	const from = client.proc.records.length;
	client.proc.send({ type: "prompt", message, id: `prompt-${from}` });
	return from;
}

const settled = (client: Rpc, from: number) => client.proc.waitForRecord("agent_settled", isSettled, 30_000, from);

const nextControl = (client: Rpc, from: number, kind: string) =>
	client.proc.waitForRecord(`control_request ${kind}`, isControl(kind), 30_000, from);

function respond(client: Rpc, request: Rec, response: Rec): void {
	client.proc.send({ type: "control_response", request_id: request.request_id, response });
}

/** The i-th model request; fails with a clear message instead of an undefined access. */
function turn(index: number) {
	const found = llm.turns()[index];
	if (!found) throw new Error(`the model got no request #${index} (${llm.turns().length} received)`);
	return found;
}

const toolEnd = (client: Rpc, from: number): Rec | undefined =>
	client.proc.records.slice(from).find((r) => r.type === "tool_execution_end");
const resultText = (record: Rec | undefined): string => JSON.stringify(record?.result ?? null);
const writeCall = (path = "n.txt", content = "x\n") => toolCall("write", { path, content });

async function initialize(client: Rpc, capabilities?: Rec): Promise<Rec> {
	const response = await client.request({ type: "initialize", ...(capabilities ? { capabilities } : {}) });
	expect(response).toMatchObject({ command: "initialize", success: true });
	return asRecord(response.data);
}

describe("initialize", () => {
	test("I2-1 answers protocol 2 with the exact capability list, the session id, the commands and the active tools", async () => {
		const client = start();
		const data = await initialize(client);
		expect(data).toMatchObject({ protocolVersion: 2, hookOnFailureSupported: true });
		expect(data.capabilities).toEqual([
			"can_use_tool",
			"hook_callback",
			"hook_on_failure",
			"control_cancel_request",
			"set_permission_mode",
			"rewind_files",
			"mcp_status",
			"mcp_reconnect",
			"mcp_toggle",
			"stop_task",
			"get_context_usage",
		]);
		expect(data.model).toMatchObject({ provider: "fake", id: "m1" });

		const state = asRecord((await client.request({ type: "get_state" })).data);
		expect(data.sessionId).toBe(state.sessionId);
		expect(String(data.sessionId)).not.toBe("");

		const names = (data.commands as Rec[]).map((c) => c.name);
		const listed = asRecord((await client.request({ type: "get_commands" })).data).commands as Rec[];
		expect(names).toEqual(listed.map((c) => c.name));

		// activeTools is what the model is offered on its next request.
		expect(data.activeTools).toEqual(expect.arrayContaining(["read", "bash", "edit", "write"]));
		llm.script(reply("ONLY-A-REPLY"));
		await client.prompt("hello");
		expect([...(data.activeTools as string[])].sort()).toEqual([...toolNames(turn(0))].sort());
	});

	test("I2-1 initialize again without capabilities turns can_use_tool off", async () => {
		const client = start();
		await initialize(client, { canUseTool: true });
		await initialize(client);
		llm.script(writeCall(), reply("DONE"));
		const from = sendPrompt(client);
		await settled(client, from);
		expect(client.proc.records.slice(from).some((r) => r.type === "control_request")).toBe(false);
		expect(readWork("n.txt")).toBe("x\n");
	});
});

describe("can_use_tool", () => {
	test("I2-2 a tool call raises a control_request with the tool name and input; allow runs it", async () => {
		const client = start();
		await initialize(client, { canUseTool: true });
		llm.script(writeCall(), reply("DONE"));
		const from = sendPrompt(client);
		const request = await nextControl(client, from, "can_use_tool");
		expect(request.request_id).toEqual(expect.any(String));
		expect(payload(request)).toMatchObject({
			kind: "can_use_tool",
			toolName: "write",
			input: { path: "n.txt", content: "x\n" },
			reason: "Allow write?",
		});
		expect(exists("n.txt")).toBe(false); // nothing runs before the host answers
		respond(client, request, { kind: "allow" });
		await settled(client, from);
		expect(toolEnd(client, from)).toMatchObject({ toolName: "write", isError: false });
		expect(readWork("n.txt")).toBe("x\n");
		expect(llm.turns()).toHaveLength(2);
	});

	test("I2-2 allow with updatedInput replaces the arguments the tool runs with", async () => {
		const client = start();
		await initialize(client, { canUseTool: true });
		llm.script(writeCall(), reply("DONE"));
		const from = sendPrompt(client);
		const request = await nextControl(client, from, "can_use_tool");
		respond(client, request, { kind: "allow", updatedInput: { path: "other.txt", content: "REWRITTEN\n" } });
		await settled(client, from);
		expect(exists("n.txt")).toBe(false);
		expect(readWork("other.txt")).toBe("REWRITTEN\n");
	});

	test("I2-2 deny returns its message as the tool result, writes nothing and the model answers next", async () => {
		const client = start();
		await initialize(client, { canUseTool: true });
		llm.script(writeCall(), reply("AFTER-DENY"));
		const from = sendPrompt(client);
		const request = await nextControl(client, from, "can_use_tool");
		respond(client, request, { kind: "deny", message: "HOST-SAYS-NO" });
		await settled(client, from);
		expect(toolEnd(client, from)).toMatchObject({ toolName: "write", isError: true });
		expect(resultText(toolEnd(client, from))).toContain("HOST-SAYS-NO");
		expect(exists("n.txt")).toBe(false);
		expect(toolResults(turn(1))).toEqual(["HOST-SAYS-NO"]);
		expect(llm.turns()).toHaveLength(2);
	});

	test("I2-2 deny with interrupt ends the run without another model request", async () => {
		const client = start();
		await initialize(client, { canUseTool: true });
		llm.script(writeCall(), reply("MUST-NOT-BE-REQUESTED"));
		const from = sendPrompt(client);
		const request = await nextControl(client, from, "can_use_tool");
		respond(client, request, { kind: "deny", message: "STOP-NOW", interrupt: true });
		await settled(client, from);
		expect(resultText(toolEnd(client, from))).toContain("STOP-NOW");
		expect(exists("n.txt")).toBe(false);
		expect(llm.turns()).toHaveLength(1);
	});

	test("I2-2 a malformed or error answer fails closed: the call is denied and nothing is written", async () => {
		const client = start();
		await initialize(client, { canUseTool: true });
		llm.script(writeCall(), reply("AFTER-MALFORMED"));
		let from = sendPrompt(client);
		let request = await nextControl(client, from, "can_use_tool");
		respond(client, request, { kind: "maybe" });
		await settled(client, from);
		expect(resultText(toolEnd(client, from))).toContain(
			'Tool \\"write\\" denied (fail-closed): Malformed control response: missing or unknown response.kind',
		);
		expect(exists("n.txt")).toBe(false);

		llm.script(writeCall(), reply("AFTER-ERROR"));
		from = sendPrompt(client, "again");
		request = await nextControl(client, from, "can_use_tool");
		respond(client, request, { kind: "error", error: "HOST-BROKE" });
		await settled(client, from);
		expect(resultText(toolEnd(client, from))).toContain('Tool \\"write\\" denied (fail-closed): HOST-BROKE');
		expect(exists("n.txt")).toBe(false);
	});

	test("I2-2 a declarative ask rule is routed through can_use_tool once, with its reason, and no confirm dialog", async () => {
		const client = start({ permissions: { ask: ["Write"] } });
		await initialize(client, { canUseTool: true });
		llm.script(writeCall(), reply("DONE"));
		const from = sendPrompt(client);
		const request = await nextControl(client, from, "can_use_tool");
		expect(String(payload(request).reason)).toContain("Confirmação necessária por regra declarativa (Write)");
		respond(client, request, { kind: "allow" });
		await settled(client, from);
		const records = client.proc.records.slice(from);
		expect(records.filter(isControl("can_use_tool"))).toHaveLength(1);
		expect(records.filter(isDialog)).toHaveLength(0);
		expect(readWork("n.txt")).toBe("x\n");
	});
});

describe("hook_callback", () => {
	const PRE = { callbackId: "pre-1", event: "PreToolUse", matcher: "write" };

	test("I2-3 a PreToolUse hook gets the call and its block result stops it with the reason", async () => {
		const client = start();
		await initialize(client, { hooks: [PRE] });
		llm.script(writeCall(), reply("AFTER-BLOCK"));
		const from = sendPrompt(client);
		const request = await nextControl(client, from, "hook_callback");
		expect(payload(request)).toMatchObject({
			kind: "hook_callback",
			callbackId: "pre-1",
			event: "PreToolUse",
			toolName: "write",
			input: { path: "n.txt", content: "x\n" },
		});
		respond(client, request, { kind: "hook_result", block: true, reason: "HOOK-SAYS-NO" });
		await settled(client, from);
		expect(resultText(toolEnd(client, from))).toContain("HOOK-SAYS-NO");
		expect(exists("n.txt")).toBe(false);
		expect(toolResults(turn(1))).toEqual(["HOOK-SAYS-NO"]);
	});

	test("I2-3 a hook result without block lets the call run, with the updatedInput it returned", async () => {
		const client = start();
		await initialize(client, { hooks: [PRE] });
		llm.script(writeCall(), reply("DONE"));
		const from = sendPrompt(client);
		const request = await nextControl(client, from, "hook_callback");
		respond(client, request, {
			kind: "hook_result",
			updatedInput: { path: "hooked.txt", content: "FROM-HOOK\n" },
		});
		await settled(client, from);
		expect(readWork("hooked.txt")).toBe("FROM-HOOK\n");
		expect(exists("n.txt")).toBe(false);
	});

	test("I2-3 a matcher that does not match the tool raises no callback", async () => {
		const client = start();
		await initialize(client, { hooks: [{ callbackId: "pre-bash", event: "PreToolUse", matcher: "bash" }] });
		llm.script(writeCall(), reply("DONE"));
		const from = sendPrompt(client);
		await settled(client, from);
		expect(client.proc.records.slice(from).some((r) => r.type === "control_request")).toBe(false);
		expect(readWork("n.txt")).toBe("x\n");
	});

	test("I2-3 a PostToolUse hook sees the output and its additionalContext joins the tool result", async () => {
		const client = start();
		await initialize(client, { hooks: [{ callbackId: "post-1", event: "PostToolUse" }] });
		llm.script(writeCall(), reply("DONE"));
		const from = sendPrompt(client);
		const request = await nextControl(client, from, "hook_callback");
		expect(payload(request)).toMatchObject({
			callbackId: "post-1",
			event: "PostToolUse",
			toolName: "write",
			isError: false,
		});
		expect(JSON.stringify(payload(request).output)).toContain("Successfully wrote to n.txt");
		respond(client, request, { kind: "hook_result", additionalContext: "POST-HOOK-CONTEXT" });
		await settled(client, from);
		const results = toolResults(turn(1)).join("\n");
		expect(results).toContain("Successfully wrote to n.txt");
		expect(results).toContain("POST-HOOK-CONTEXT");
	});

	test("I2-3 hook_on_failure: an error from the host blocks only with onFailure block", async () => {
		const client = start();
		await initialize(client, {
			hooks: [{ ...PRE, callbackId: "strict", onFailure: "block" }],
		});
		llm.script(writeCall(), reply("AFTER-BLOCK"));
		let from = sendPrompt(client);
		let request = await nextControl(client, from, "hook_callback");
		respond(client, request, { kind: "error", error: "HOST-BROKE" });
		await settled(client, from);
		expect(resultText(toolEnd(client, from))).toContain("PreToolUse hook failed (strict): HOST-BROKE");
		expect(exists("n.txt")).toBe(false);

		await initialize(client, { hooks: [{ ...PRE, callbackId: "lenient" }] });
		llm.script(writeCall(), reply("AFTER-IGNORE"));
		from = sendPrompt(client, "again");
		request = await nextControl(client, from, "hook_callback");
		respond(client, request, { kind: "error", error: "HOST-BROKE" });
		await settled(client, from);
		expect(toolEnd(client, from)).toMatchObject({ isError: false });
		expect(readWork("n.txt")).toBe("x\n");
	});

	test("I2-3 a hook the host never answers times out after timeoutMs and onFailure block stops the call", async () => {
		const client = start();
		await initialize(client, { hooks: [{ ...PRE, callbackId: "slow", onFailure: "block", timeoutMs: 300 }] });
		llm.script(writeCall(), reply("AFTER-TIMEOUT"));
		const from = sendPrompt(client);
		await settled(client, from);
		expect(resultText(toolEnd(client, from))).toContain(
			"PreToolUse hook failed (slow): Control request timed out after 300ms",
		);
		expect(exists("n.txt")).toBe(false);
	});

	test("I2-3 only PreToolUse and PostToolUse are dispatched: SessionStart, SessionEnd and Stop hooks stay silent", async () => {
		const client = start();
		await initialize(client, {
			hooks: [
				{ callbackId: "start", event: "SessionStart" },
				{ callbackId: "end", event: "SessionEnd" },
				{ callbackId: "stop", event: "Stop" },
			],
		});
		llm.script(reply("PLAIN"));
		const from = sendPrompt(client);
		await settled(client, from);
		expect(client.proc.records.some((r) => r.type === "control_request")).toBe(false);
	});
});

describe("control_cancel_request", () => {
	test("I2-4 cancels a pending confirm dialog with cancelled:true: the call is refused and the process keeps serving", async () => {
		const client = start({ permissions: { ask: ["Write"] } });
		llm.script(writeCall());
		const from = sendPrompt(client);
		const dialog = await client.proc.waitForRecord("confirm dialog", isDialog, 30_000, from);
		const cancelled = await client.request({ type: "control_cancel_request", request_id: dialog.id });
		expect(cancelled).toMatchObject({ command: "control_cancel_request", success: true, data: { cancelled: true } });
		await settled(client, from);
		expect(toolEnd(client, from)).toMatchObject({ toolName: "write", isError: true });
		expect(exists("n.txt")).toBe(false);
		expect(llm.turns()).toHaveLength(1); // a refused call ends the run, as a declined confirm does
		// The process keeps serving: the next prompt runs.
		llm.script(reply("STILL-SERVING"));
		await client.prompt("next");
		expect(await client.request({ type: "get_last_assistant_text" })).toMatchObject({
			data: { text: "STILL-SERVING" },
		});
	});

	test("I2-4 cancels a pending can_use_tool: the call is denied fail-closed", async () => {
		const client = start();
		await initialize(client, { canUseTool: true });
		llm.script(writeCall(), reply("AFTER-CANCEL"));
		const from = sendPrompt(client);
		const request = await nextControl(client, from, "can_use_tool");
		const cancelled = await client.request({ type: "control_cancel_request", request_id: request.request_id });
		expect(cancelled).toMatchObject({ success: true, data: { cancelled: true } });
		await settled(client, from);
		expect(resultText(toolEnd(client, from))).toContain(
			'Tool \\"write\\" denied (fail-closed): Control request cancelled',
		);
		expect(exists("n.txt")).toBe(false);
	});

	test("I2-4 an unknown request id answers cancelled:false and a request that is already settled too", async () => {
		const client = start();
		expect(await client.request({ type: "control_cancel_request", request_id: "no-such-request" })).toMatchObject({
			command: "control_cancel_request",
			success: true,
			data: { cancelled: false },
		});
		await initialize(client, { canUseTool: true });
		llm.script(writeCall(), reply("DONE"));
		const from = sendPrompt(client);
		const request = await nextControl(client, from, "can_use_tool");
		respond(client, request, { kind: "allow" });
		await settled(client, from);
		expect(await client.request({ type: "control_cancel_request", request_id: request.request_id })).toMatchObject({
			data: { cancelled: false },
		});
	});
});

describe("set_permission_mode", () => {
	test("I2-5 acceptEdits lets a write through without a dialog; the default mode asked before", async () => {
		const client = start({});
		llm.script(writeCall("before.txt"));
		let from = sendPrompt(client);
		const dialog = await client.proc.waitForRecord(
			"the permission dialog",
			(r) => r.type === "extension_ui_request" && r.method === "select",
			30_000,
			from,
		);
		client.proc.send({ type: "extension_ui_response", id: dialog.id, value: "Negar" });
		await settled(client, from);
		expect(exists("before.txt")).toBe(false);

		expect(await client.request({ type: "set_permission_mode", mode: "acceptEdits" })).toMatchObject({
			command: "set_permission_mode",
			success: true,
			data: { mode: "acceptEdits", bypass: false },
		});
		llm.script(writeCall("after.txt"), reply("DONE"));
		from = sendPrompt(client, "again");
		await settled(client, from);
		expect(
			client.proc.records.slice(from).some((r) => r.type === "extension_ui_request" && r.method === "select"),
		).toBe(false);
		expect(readWork("after.txt")).toBe("x\n");
	});

	test("I2-5 plan mode blocks a write and an alias for the default mode asks again", async () => {
		const client = start({});
		expect(await client.request({ type: "set_permission_mode", mode: "plan" })).toMatchObject({
			success: true,
			data: { mode: "plan", bypass: false },
		});
		llm.script(writeCall("plan.txt"), reply("AFTER-PLAN"));
		const from = sendPrompt(client);
		await settled(client, from);
		expect(toolEnd(client, from)).toMatchObject({ toolName: "write", isError: true });
		expect(exists("plan.txt")).toBe(false);
		expect(await client.request({ type: "set_permission_mode", mode: "ask" })).toMatchObject({
			success: true,
			data: { mode: "default", bypass: false },
		});
	});

	test("I2-5 bypass:true approves a call the default mode would ask about", async () => {
		const client = start({});
		expect(await client.request({ type: "set_permission_mode", mode: "ask", bypass: true })).toMatchObject({
			success: true,
			data: { mode: "default", bypass: true },
		});
		llm.script(writeCall(), reply("DONE"));
		const from = sendPrompt(client);
		await settled(client, from);
		expect(readWork("n.txt")).toBe("x\n");
		expect(
			client.proc.records.slice(from).some((r) => r.type === "extension_ui_request" && r.method === "select"),
		).toBe(false);
	});

	test("I2-5 an invalid mode is refused with the exact error and the mode stays", async () => {
		const client = start({});
		expect(await client.request({ type: "set_permission_mode", mode: "acceptEdits" })).toMatchObject({
			success: true,
		});
		const refused = await client.request({ type: "set_permission_mode", mode: "bogus" });
		expect(refused).toMatchObject({
			command: "set_permission_mode",
			success: false,
			error: 'Modo desconhecido "bogus". Use ask, acceptEdits, auto, plan, dontAsk (ou bypass on|off).',
		});
		llm.script(writeCall(), reply("DONE"));
		const from = sendPrompt(client);
		await settled(client, from);
		expect(readWork("n.txt")).toBe("x\n"); // still acceptEdits: no dialog, the write ran
	});
});

describe("rewind_files", () => {
	/** A run that reads a.txt and overwrites it; returns the user message entry id. */
	async function editedRun(client: Rpc): Promise<string> {
		llm.script(
			toolCall("read", { path: "a.txt" }),
			toolCall("write", { path: "a.txt", content: "CHANGED\n" }),
			reply("DONE"),
		);
		await client.prompt("edit things");
		expect(readWork("a.txt")).toBe("CHANGED\n");
		const messages = asRecord((await client.request({ type: "get_fork_messages" })).data).messages as Rec[];
		return String(messages[0]?.entryId);
	}

	test("I2-6 dryRun lists the file and leaves the disk alone; the real rewind restores the earlier content", async () => {
		const client = startWith((sandbox) => sandbox.write("a.txt", "ORIGINAL\n"));
		const entryId = await editedRun(client);

		const dry = await client.request({ type: "rewind_files", entryId, dryRun: true });
		expect(dry).toMatchObject({
			command: "rewind_files",
			success: true,
			data: { canRewind: true, restored: false, restoredFiles: 0, filesChanged: expect.arrayContaining(["a.txt"]) },
		});
		expect(readWork("a.txt")).toBe("CHANGED\n");

		const real = await client.request({ type: "rewind_files", entryId });
		expect(real).toMatchObject({ success: true, data: { canRewind: true, restored: true } });
		expect(asRecord(real.data).restoredFiles).toBeGreaterThanOrEqual(1);
		expect(readWork("a.txt")).toBe("ORIGINAL\n");
	});

	test("I2-6 userMessageId names the checkpoint too", async () => {
		const client = startWith((sandbox) => sandbox.write("a.txt", "ORIGINAL\n"));
		const entryId = await editedRun(client);
		const real = await client.request({ type: "rewind_files", userMessageId: entryId });
		expect(real).toMatchObject({ success: true, data: { restored: true } });
		expect(readWork("a.txt")).toBe("ORIGINAL\n");
	});

	test("I2-6 an unknown entryId, a missing id and disabled checkpointing give the exact errors", async () => {
		const client = startWith((sandbox) => sandbox.write("a.txt", "ORIGINAL\n"));
		const entryId = await editedRun(client);
		expect(await client.request({ type: "rewind_files", entryId: "no-such-entry" })).toMatchObject({
			command: "rewind_files",
			success: false,
			error: "No checkpoint found for entry: no-such-entry",
		});
		expect(await client.request({ type: "rewind_files" })).toMatchObject({
			success: false,
			error: "entryId or userMessageId is required",
		});
		expect(readWork("a.txt")).toBe("CHANGED\n");
		expect(entryId).not.toBe("");
	});

	test("I2-6 NYCODE_DISABLE_FILE_CHECKPOINTING=1: rewind_files says checkpointing is disabled", async () => {
		const client = start(ALLOW, [], { NYCODE_DISABLE_FILE_CHECKPOINTING: "1" });
		expect(await client.request({ type: "rewind_files", entryId: "anything" })).toMatchObject({
			success: false,
			error: "File checkpointing is disabled",
		});
	});
});

describe("mcp control", () => {
	const connected = async (client: Rpc): Promise<Rec> =>
		eventually("the fixture server connected", async () => {
			const status = await client.request({ type: "mcp_status" });
			const servers = asRecord(status.data).servers as Rec[];
			return servers.find((s) => s.name === "fx" && s.status === "connected");
		});

	const activeTools = async (client: Rpc): Promise<string[]> => (await initialize(client)).activeTools as string[];

	function startMcp(server: Record<string, unknown> = {}): Rpc {
		return startWith((sandbox) => declareMcpFixture(sandbox, { exposure: "direct", ...server }));
	}

	test("I2-7 mcp_status lists the connected server with its transport and tools", async () => {
		const client = startMcp();
		expect(await connected(client)).toEqual({
			name: "fx",
			enabled: true,
			status: "connected",
			transport: "stdio",
			toolCount: 2,
		});
	});

	test("I2-7 mcp_status with no server configured answers an empty list", async () => {
		const client = start();
		expect(await client.request({ type: "mcp_status" })).toMatchObject({
			command: "mcp_status",
			success: true,
			data: { servers: [] },
		});
	});

	test("I2-9 mcp_toggle false removes the server's tools from the next model request and true brings them back", async () => {
		const client = startMcp();
		await connected(client);
		expect(await activeTools(client)).toContain("mcp__fx__echo");

		expect(await client.request({ type: "mcp_toggle", serverName: "fx", enabled: false })).toMatchObject({
			command: "mcp_toggle",
			success: true,
			data: { serverName: "fx", enabled: false },
		});
		expect(await client.request({ type: "mcp_status" })).toMatchObject({
			data: { servers: [{ name: "fx", enabled: false, status: "disabled", toolCount: 0 }] },
		});
		expect(await activeTools(client)).not.toContain("mcp__fx__echo");
		llm.script(reply("OFF"));
		await client.prompt("with the server off");
		expect(toolNames(turn(0))).not.toContain("mcp__fx__echo");

		expect(await client.request({ type: "mcp_toggle", serverName: "fx", enabled: true })).toMatchObject({
			success: true,
			data: { serverName: "fx", enabled: true },
		});
		await connected(client);
		llm.script(reply("ON"));
		await client.prompt("with the server on");
		expect(toolNames(turn(1))).toEqual(expect.arrayContaining(["mcp__fx__echo", "mcp__fx__boom"]));
	});

	test("I2-9 an unknown server and a missing name are refused with the exact errors", async () => {
		const client = startMcp();
		await connected(client);
		expect(await client.request({ type: "mcp_toggle", serverName: "nope", enabled: true })).toMatchObject({
			command: "mcp_toggle",
			success: false,
			error: "MCP server not found: nope",
		});
		expect(await client.request({ type: "mcp_toggle", serverName: " ", enabled: true })).toMatchObject({
			success: false,
			error: "serverName is required",
		});
		expect(await activeTools(client)).toContain("mcp__fx__echo");
	});

	test("I2-8 mcp_reconnect reconnects a live server and its tool still answers", async () => {
		const client = startMcp();
		await connected(client);
		const response = await client.request({ type: "mcp_reconnect", serverName: "fx" });
		expect(response).toMatchObject({
			command: "mcp_reconnect",
			success: true,
			data: { serverName: "fx", reconnected: true },
		});
		await connected(client);
		llm.script(toolCall("mcp__fx__echo", { text: "again" }), reply("MCP-DONE"));
		await client.prompt("use the tool");
		expect(toolResults(turn(1)).join("\n")).toContain("MCP-ECHO:AGAIN");
	});

	test("I2-8 mcp_reconnect on a disabled server reports why, and an unknown one is an error", async () => {
		const client = startMcp();
		await connected(client);
		await client.request({ type: "mcp_toggle", serverName: "fx", enabled: false });
		expect(await client.request({ type: "mcp_reconnect", serverName: "fx" })).toMatchObject({
			success: true,
			data: { serverName: "fx", reconnected: false, error: 'MCP server "fx" is disabled.' },
		});
		expect(await client.request({ type: "mcp_reconnect", serverName: "nope" })).toMatchObject({
			success: false,
			error: "MCP server not found: nope",
		});
		expect(await client.request({ type: "mcp_reconnect", serverName: "" })).toMatchObject({
			success: false,
			error: "serverName is required",
		});
	});
});

describe("stop_task", () => {
	const alive = (pid: number): boolean => {
		try {
			process.kill(pid, 0);
			return true;
		} catch {
			return false;
		}
	};

	test("I2-10 stops a background run: the process ends and the run shows as stopped", async () => {
		const client = start({ permissions: { allow: ["Bash", "run"] } });
		llm.script(toolCall("run", { action: "start", command: "sleep 600", name: "e2e-sleep" }), reply("STARTED"));
		await client.prompt("start it");
		const started = toolResults(turn(1)).join("\n");
		const match = /iniciado (\S+) \(pid (\d+)\)/.exec(started);
		if (!match) throw new Error(`no run id in the tool result: ${started}`);
		const [, taskId, pid] = match;
		expect(alive(Number(pid))).toBe(true);

		expect(await client.request({ type: "stop_task", taskId })).toMatchObject({
			command: "stop_task",
			success: true,
			data: { taskId, stopped: true, status: "stopped" },
		});
		await waitFor("the background process to end", () => !alive(Number(pid)));

		llm.script(toolCall("run", { action: "list" }), reply("LISTED"));
		await client.prompt("list the runs");
		expect(toolResults(turn(3)).join("\n")).toContain(`${taskId} [shell] stopped`);
		// Stopping it again: it is no longer running.
		expect(await client.request({ type: "stop_task", taskId })).toMatchObject({
			success: true,
			data: { taskId, stopped: false, status: "not_running" },
		});
	});

	test("I2-10 an unknown id answers not_found and an empty id is an error", async () => {
		const client = start();
		expect(await client.request({ type: "stop_task", taskId: "no-such-task" })).toMatchObject({
			command: "stop_task",
			success: true,
			data: { taskId: "no-such-task", stopped: false, status: "not_found" },
		});
		expect(await client.request({ type: "stop_task", taskId: "  " })).toMatchObject({
			success: false,
			error: "taskId is required",
		});
	});
});

describe("get_context_usage", () => {
	const usage = async (client: Rpc): Promise<Rec> =>
		asRecord((await client.request({ type: "get_context_usage" })).data);
	const categories = (data: Rec): Record<string, number> => data.categories as Record<string, number>;

	test("I2-11 reports the window and the categories; a turn fills tokens, messages and tool results", async () => {
		const client = start();
		const fresh = await usage(client);
		expect(fresh).toMatchObject({ totalTokens: 0, maxTokens: 64_000, autoCompactEnabled: true });
		expect(Object.keys(categories(fresh)).sort()).toEqual(
			["messages", "projectContext", "skills", "system", "toolResults", "tools"].sort(),
		);
		expect(categories(fresh).system).toBeGreaterThan(0);
		expect(categories(fresh).tools).toBeGreaterThan(0);
		expect(categories(fresh).messages).toBe(0);
		expect(categories(fresh).toolResults).toBe(0);

		llm.script(toolCall("read", { path: "README.md" }), reply("DONE"));
		box.write("README.md", "# read me\n");
		await client.prompt("read it");
		const after = await usage(client);
		// totalTokens is what the provider reported (the fake bills 10 + 5 for the last request); the categories are estimates.
		expect(after.totalTokens).toBe(15);
		expect(after.percentage).toBeCloseTo((15 / 64_000) * 100, 6);
		expect(categories(after).messages).toBeGreaterThan(0);
		expect(categories(after).toolResults).toBeGreaterThan(0);
		for (const value of Object.values(categories(after))) expect(Number.isInteger(value)).toBe(true);
		expect(after.autoCompactThreshold).toBeGreaterThan(0);
		expect(after.autoCompactThreshold as number).toBeLessThan(64_000);
	});

	test("I2-11 compaction.enabled false: autoCompactEnabled false and no threshold", async () => {
		const client = start({ compaction: { enabled: false } });
		expect(await usage(client)).toMatchObject({ autoCompactEnabled: false, autoCompactThreshold: null });
	});
});
