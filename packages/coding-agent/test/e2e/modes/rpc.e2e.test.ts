// `--mode rpc`: JSONL commands on stdin, responses correlated by id, session events on stdout.
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { jsonLines, runCli, streamedText, waitFor } from "../support/cli.ts";
import { type FakeLlm, lastUserText, reply, stall, startFakeLlm } from "../support/fake-llm.ts";
import { type Rpc, startRpc } from "../support/rpc.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";

let llm: FakeLlm;
let box: Sandbox;
let rpc: Rpc;

beforeEach(async () => {
	llm = await startFakeLlm();
	box = createSandbox({ llm });
	rpc = startRpc(box);
});

afterEach(async () => {
	await rpc.close();
	box.cleanup();
	await llm.close();
});

describe("rpc mode", () => {
	test("get_state answers with the startup model; a prompt streams events up to agent_settled", async () => {
		const state = await rpc.request({ type: "get_state" });
		expect(state).toMatchObject({ type: "response", command: "get_state", success: true });
		expect(state.data).toMatchObject({ model: { provider: "fake", id: "m1" } });

		llm.script(reply("RPC-REPLY-TEXT"));
		const records = await rpc.prompt("hello over rpc");
		// Correlate by type, not position: extension UI requests are asynchronous and may come first (docs/rpc.md).
		expect(records.filter((r) => r.type === "response")).toEqual([
			expect.objectContaining({
				type: "response",
				command: "prompt",
				success: true,
				data: expect.objectContaining({ disposition: "started" }),
			}),
		]);
		const types = records.map((r) => r.type);
		expect(types).toEqual(expect.arrayContaining(["agent_start", "message_update", "agent_end", "agent_settled"]));
		expect(types).not.toContain("session"); // RPC mode emits no session header
		expect(llm.requests[0] && lastUserText(llm.requests[0])).toContain("hello over rpc");

		const last = await rpc.request({ type: "get_last_assistant_text" });
		expect(last).toMatchObject({ success: true, data: { text: "RPC-REPLY-TEXT" } });
	});

	test("abort mid-stream settles the run as aborted and drops the provider connection", async () => {
		llm.script(stall("PARTIAL-STREAMED-TEXT"));
		const from = rpc.proc.records.length;
		const started = await rpc.request({ type: "prompt", message: "stream something long" });
		expect(started).toMatchObject({ success: true, data: { disposition: "started" } });
		await waitFor("the partial text streamed", () =>
			streamedText(rpc.proc.records.slice(from)).includes("PARTIAL-STREAMED-TEXT"),
		);
		expect(await rpc.request({ type: "abort" })).toMatchObject({ command: "abort", success: true });
		const settled = await rpc.proc.waitForRecord("agent_settled", (r) => r.type === "agent_settled", 30_000, from);
		expect(settled).toMatchObject({ aborted: true });
		await waitFor("the provider connection dropped", () => llm.requests[0]?.aborted);
		// The process keeps serving after the abort.
		llm.script(reply("AFTER-ABORT"));
		await rpc.prompt("again");
		expect(await rpc.request({ type: "get_last_assistant_text" })).toMatchObject({ data: { text: "AFTER-ABORT" } });
	});

	test("malformed JSON gets a parse response without an id and the process keeps serving", async () => {
		rpc.proc.child.stdin?.write("{not json\n");
		const parse = await rpc.proc.waitForRecord("parse error", (r) => r.type === "response" && r.command === "parse");
		expect(parse).toMatchObject({ success: false });
		expect(parse.id).toBeUndefined();
		expect(String(parse.error)).toMatch(/Failed to parse command/);
		expect(await rpc.request({ type: "get_state" })).toMatchObject({ success: true });
	});

	test("an unknown command and an unknown model fail with success:false and an error", async () => {
		const unknown = await rpc.request({ type: "no_such_command" });
		expect(unknown).toMatchObject({ type: "response", success: false });
		expect(String(unknown.error)).not.toBe("");
		const model = await rpc.request({ type: "set_model", provider: "invalid", modelId: "model" });
		expect(model).toMatchObject({ command: "set_model", success: false });
		expect(String(model.error)).toContain("Model not found");
	});
});

describe("rpc stdout framing", () => {
	test("stdout carries only JSONL records, also with tuiMode regular (no terminal escapes)", async () => {
		// docs/rpc.md: "Stdout is reserved for protocol records". The terminal-title extension enables focus
		// reporting (DEC 1004) with a raw escape when tuiMode is regular; an RPC client must never see it.
		box.setSettings({ tuiMode: "regular" });
		const run = await runCli(box, ["--mode", "rpc", "--no-session"], {
			input: `${JSON.stringify({ type: "get_state", id: "framing-1" })}\n`,
		});
		expect(run.stdout).not.toContain("\x1b");
		const records = jsonLines(run.stdout);
		expect(records).toContainEqual(expect.objectContaining({ type: "response", id: "framing-1", success: true }));
	});
});
