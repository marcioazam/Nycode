// `--mode acp`: the Agent Client Protocol over stdio (JSON-RPC 2.0, one message per line). The test is the client:
// it answers `session/request_permission` and reads `session/update` notifications and error objects off the wire.
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { type CliProcess, spawnCli, waitFor } from "../support/cli.ts";
import {
	type FakeLlm,
	httpError,
	lastUserText,
	reply,
	stall,
	startFakeLlm,
	toolCall,
	toolResults,
} from "../support/fake-llm.ts";
import { createSandbox, NO_RECOVERY, type Sandbox } from "../support/sandbox.ts";

type Rec = Record<string, unknown>;

let llm: FakeLlm;
let box: Sandbox;
const procs: CliProcess[] = [];

beforeEach(async () => {
	llm = await startFakeLlm();
	box = createSandbox({ llm });
});

afterEach(async () => {
	for (const proc of procs.splice(0)) await proc.close();
	box.cleanup();
	await llm.close();
});

/** A minimal ACP client over a spawned `nycode --mode acp`. */
function startAcp() {
	const proc = spawnCli(box, ["--mode", "acp"]);
	procs.push(proc);
	let next = 0;
	/** Sends a request and resolves with the whole response record (result or error). */
	const call = (method: string, params: Rec, timeoutMs = 60_000): Promise<Rec> => {
		const id = ++next;
		const from = proc.records.length;
		proc.send({ jsonrpc: "2.0", id, method, params });
		return proc.waitForRecord(
			`response to ${method} (${id})`,
			(r) => r.id === id && !("method" in r),
			timeoutMs,
			from,
		);
	};
	const notify = (method: string, params: Rec) => proc.send({ jsonrpc: "2.0", method, params });
	const updates = (sessionId?: string): Rec[] =>
		proc.records
			.filter((r) => r.method === "session/update")
			.map((r) => r.params as Rec)
			.filter((p) => sessionId === undefined || p.sessionId === sessionId)
			.map((p) => p.update as Rec);
	const text = (sessionId: string, kind: string): string =>
		updates(sessionId)
			.filter((u) => u.sessionUpdate === kind)
			.map((u) => (u.content as Rec).text)
			.join("");
	const newSession = async (): Promise<string> => {
		const response = await call("session/new", { cwd: box.work, mcpServers: [] });
		return (response.result as Rec).sessionId as string;
	};
	/** Answers the next `session/request_permission` the agent sends with `answer(params)`. */
	const answerPermission = async (answer: (params: Rec) => Rec, timeoutMs = 30_000): Promise<Rec> => {
		const request = await proc.waitForRecord(
			"session/request_permission",
			(r) => r.method === "session/request_permission",
			timeoutMs,
		);
		proc.send({ jsonrpc: "2.0", id: request.id, result: answer(request.params as Rec) });
		return request.params as Rec;
	};
	return { proc, call, notify, updates, text, newSession, answerPermission };
}

const writeCall = () => toolCall("write", { path: "n.txt", content: "x\n" });
const prompt = (sessionId: string, message: string): Rec => ({
	sessionId,
	prompt: [{ type: "text", text: message }],
});

describe("acp handshake and prompt", () => {
	test("initialize reports the protocol version, the capabilities and the agent; session/new returns an id and modes", async () => {
		const acp = startAcp();
		const init = await acp.call("initialize", { protocolVersion: 1, clientCapabilities: {} });
		expect(init).toMatchObject({
			jsonrpc: "2.0",
			result: {
				protocolVersion: 1,
				authMethods: [],
				agentInfo: { name: "nycode" },
				agentCapabilities: { loadSession: true, promptCapabilities: { image: true } },
			},
		});
		const created = await acp.call("session/new", { cwd: box.work, mcpServers: [] });
		const result = created.result as { sessionId: string; modes: { currentModeId: string } };
		expect(result.sessionId).not.toBe("");
		expect(result.modes.currentModeId).toBe("default");
	});

	test("session/prompt streams session/update chunks, answers end_turn and sends the text to the model", async () => {
		const acp = startAcp();
		await acp.call("initialize", { protocolVersion: 1, clientCapabilities: {} });
		const sessionId = await acp.newSession();
		llm.script(reply("ACP-REPLY-TEXT", "ACP thinking"));
		const response = await acp.call("session/prompt", prompt(sessionId, "hello over acp"));
		expect(response.result).toEqual({ stopReason: "end_turn" });
		expect(acp.text(sessionId, "agent_message_chunk")).toBe("ACP-REPLY-TEXT");
		expect(acp.text(sessionId, "agent_thought_chunk")).toBe("ACP thinking");
		const [turn] = llm.turns();
		expect(turn && lastUserText(turn)).toContain("hello over acp");
		expect(llm.turns()).toHaveLength(1);
	});

	test("session/cancel in the middle of a stream ends the prompt as cancelled and drops the provider connection", async () => {
		const acp = startAcp();
		const sessionId = await acp.newSession();
		llm.script(stall("ACP-PARTIAL"), reply("ACP-AFTER-CANCEL"));
		const pending = acp.call("session/prompt", prompt(sessionId, "stream something long"));
		await waitFor("the partial text streamed", () =>
			acp.text(sessionId, "agent_message_chunk").includes("ACP-PARTIAL"),
		);
		acp.notify("session/cancel", { sessionId });
		expect((await pending).result).toEqual({ stopReason: "cancelled" });
		await waitFor("the provider connection dropped", () => llm.requests[0]?.aborted);
		// The session survives the cancel.
		const again = await acp.call("session/prompt", prompt(sessionId, "again"));
		expect(again.result).toEqual({ stopReason: "end_turn" });
		expect(acp.text(sessionId, "agent_message_chunk")).toContain("ACP-AFTER-CANCEL");
	});

	test("set_mode announces current_mode_update; in acceptEdits a write runs without asking the client", async () => {
		const acp = startAcp();
		const sessionId = await acp.newSession();
		const changed = await acp.call("session/set_mode", { sessionId, modeId: "acceptEdits" });
		expect(changed.result).toEqual({});
		expect(acp.updates(sessionId)).toContainEqual({
			sessionUpdate: "current_mode_update",
			currentModeId: "acceptEdits",
		});
		llm.script(writeCall(), reply("ACP-WROTE"));
		const response = await acp.call("session/prompt", prompt(sessionId, "write n.txt"));
		expect(response.result).toEqual({ stopReason: "end_turn" });
		expect(acp.proc.records.some((r) => r.method === "session/request_permission")).toBe(false);
		expect(readFileSync(join(box.work, "n.txt"), "utf8")).toBe("x\n");
	});
});

describe("acp permission requests", () => {
	// A declarative ask rule asks with `confirm`, which the ACP UI context forwards to the client.
	beforeEach(() => {
		box.setSettings({ permissions: { ask: ["Write"] } });
	});

	test("an allow answer runs the write; the tool call is reported in_progress, then completed", async () => {
		const acp = startAcp();
		const sessionId = await acp.newSession();
		llm.script(writeCall(), reply("ACP-ALL-DONE"));
		const pending = acp.call("session/prompt", prompt(sessionId, "write n.txt"));
		const params = await acp.answerPermission(() => ({ outcome: { outcome: "selected", optionId: "allow-once" } }));
		expect(params).toMatchObject({
			sessionId,
			toolCall: { title: expect.stringContaining("Allow write?") },
			options: [
				{ optionId: "allow-once", kind: "allow_once" },
				{ optionId: "reject-once", kind: "reject_once" },
			],
		});
		expect((await pending).result).toEqual({ stopReason: "end_turn" });
		expect(readFileSync(join(box.work, "n.txt"), "utf8")).toBe("x\n");
		const calls = acp.updates(sessionId).filter((u) => u.toolCallId !== undefined);
		expect(calls.map((u) => [u.sessionUpdate, u.status])).toEqual([
			["tool_call", "in_progress"],
			["tool_call_update", "completed"],
		]);
		expect(calls[0]).toMatchObject({ kind: "edit", rawInput: { path: "n.txt" } });
		expect(llm.turns()).toHaveLength(2);
	});

	test.each([
		["a reject option", { outcome: { outcome: "selected", optionId: "reject-once" } }],
		["a cancelled outcome", { outcome: { outcome: "cancelled" } }],
	])("%s denies the write: no file, the tool call fails, no second model request", async (_name, answer) => {
		const acp = startAcp();
		const sessionId = await acp.newSession();
		llm.script(writeCall(), reply("MUST-NOT-BE-REQUESTED"));
		const pending = acp.call("session/prompt", prompt(sessionId, "write n.txt"));
		await acp.answerPermission(() => answer);
		await pending;
		expect(existsSync(join(box.work, "n.txt"))).toBe(false);
		expect(acp.updates(sessionId).find((u) => u.sessionUpdate === "tool_call_update")).toMatchObject({
			status: "failed",
		});
		expect(llm.turns()).toHaveLength(1);
	});
});

describe("acp permission requests of the native gate", () => {
	// src/modes/acp/acp-mode.ts: "Confirmations (the permission gate's asks, ...) go to the client as
	// `session/request_permission`". In default mode the gate's own ask for a write was a `select` (allow, allow for the
	// session, allow always, deny) that the ACP UI context answers like a session without UI: the client was never asked
	// and the write was denied (BUG-C, docs/specs/0013). The gate now asks with `confirm` under ACP's print-mode UI.
	test("a write in default mode asks the client through session/request_permission", async () => {
		const acp = startAcp();
		const sessionId = await acp.newSession();
		llm.script(writeCall(), reply("ACP-ALL-DONE"));
		const pending = acp.call("session/prompt", prompt(sessionId, "write n.txt"));
		const params = await acp.answerPermission(
			() => ({ outcome: { outcome: "selected", optionId: "allow-once" } }),
			15_000,
		);
		expect(params).toMatchObject({ sessionId, toolCall: { title: expect.stringContaining("write") } });
		expect((await pending).result).toEqual({ stopReason: "end_turn" });
		expect(readFileSync(join(box.work, "n.txt"), "utf8")).toBe("x\n");
	});
});

describe("acp session/load", () => {
	test("a fresh process reopens a saved session and replays the conversation as updates", async () => {
		const first = startAcp();
		const sessionId = await first.newSession();
		llm.script(reply("ACP-SAVED-ANSWER"));
		await first.call("session/prompt", prompt(sessionId, "remember this question"));
		await first.proc.close();

		const second = startAcp();
		const loaded = await second.call("session/load", { sessionId, cwd: box.work, mcpServers: [] });
		expect(loaded.result).toMatchObject({ modes: { currentModeId: "default" } });
		expect(second.text(sessionId, "user_message_chunk")).toContain("remember this question");
		expect(second.text(sessionId, "agent_message_chunk")).toBe("ACP-SAVED-ANSWER");
		// The loaded session carries on with its history.
		llm.script(reply("ACP-CONTINUED"));
		await second.call("session/prompt", prompt(sessionId, "and now"));
		const last = llm.turns().at(-1);
		expect(JSON.stringify(last?.body.messages)).toContain("remember this question");
	});

	test("session/load of an unknown id is an invalid-params error", async () => {
		const acp = startAcp();
		const response = await acp.call("session/load", { sessionId: "no-such-session", cwd: box.work, mcpServers: [] });
		expect(response.error).toMatchObject({ code: -32602, message: expect.stringContaining("unknown sessionId") });
		expect(response.result).toBeUndefined();
	});
});

describe("acp /cd", () => {
	// An ACP session keeps the cwd the client gave it; its UI drops notices, so the refusal print, JSON and RPC show
	// (BUG-I) never reaches the client. What holds: nothing moves and no model call happens.
	test("/cd changes nothing: no model call, and the next tool still runs in the session's cwd", async () => {
		box.setSettings({ permissions: { allow: ["Bash"] } });
		mkdirSync(join(box.work, "sub"));
		const acp = startAcp();
		const sessionId = await acp.newSession();
		const cd = await acp.call("session/prompt", prompt(sessionId, "/cd sub"));
		expect(cd.result).toEqual({ stopReason: "end_turn" });
		expect(llm.turns()).toHaveLength(0);
		llm.script(toolCall("bash", { command: "pwd" }), reply("ACP-PWD-DONE"));
		expect((await acp.call("session/prompt", prompt(sessionId, "where am I"))).result).toEqual({
			stopReason: "end_turn",
		});
		const [result] = toolResults(llm.turns()[1] as NonNullable<ReturnType<typeof llm.turns>[number]>);
		expect(result?.trim()).toBe(box.work);
	});
});

describe("acp errors", () => {
	test("an unknown method is -32601 and the process keeps serving", async () => {
		const acp = startAcp();
		const response = await acp.call("no/such_method", {});
		expect(response.error).toMatchObject({ code: -32601, message: expect.stringContaining("no/such_method") });
		expect((await acp.call("initialize", { protocolVersion: 1 })).result).toMatchObject({ protocolVersion: 1 });
	});

	test("a prompt for a session that does not exist is -32602 and reaches no model", async () => {
		const acp = startAcp();
		const response = await acp.call("session/prompt", prompt("ghost-session", "hello"));
		expect(response.error).toMatchObject({ code: -32602, message: "unknown sessionId ghost-session" });
		expect(llm.requests).toHaveLength(0);
	});

	test("a relative cwd in session/new and a malformed line are rejected without ending the process", async () => {
		const acp = startAcp();
		const relative = await acp.call("session/new", { cwd: "relative/dir", mcpServers: [] });
		expect(relative.error).toMatchObject({ code: -32602, message: "cwd must be an absolute path" });
		acp.proc.child.stdin?.write("{not json\n");
		const parse = await acp.proc.waitForRecord("parse error", (r) => r.error !== undefined && r.id === null);
		expect(parse.error).toMatchObject({ code: -32700 });
		expect((await acp.call("initialize", { protocolVersion: 1 })).result).toBeDefined();
	});

	test.each([
		[401, -32000],
		[500, -32603],
	])("a provider %i ends the prompt with the JSON-RPC error %i and the provider's message", async (status, code) => {
		box.setSettings(NO_RECOVERY);
		const acp = startAcp();
		const sessionId = await acp.newSession();
		llm.script(httpError(status, `E2E-ACP-UPSTREAM-${status}`));
		const response = await acp.call("session/prompt", prompt(sessionId, "hello"));
		expect(response.error).toMatchObject({ code, message: expect.stringContaining(`E2E-ACP-UPSTREAM-${status}`) });
		expect(llm.turns()).toHaveLength(1);
	});
});
