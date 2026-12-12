// RPC queue, run-control and bash commands (docs/rpc-commands.md): steer, follow_up, promptId, wait, clear_queue,
// get_messages, the queue modes, set_frame_limit, set_auto_retry/abort_retry, bash/abort_bash and get_commands.
// A run is held open with a stalled stream (nothing completes until abort) or with a bash call blocked on a FIFO
// (the run goes on once the test opens the gate), both condition waits with no fixed sleep.
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { ALLOW_BASH, GATE_COMMAND, openGate } from "../cli/helpers.ts";
import { streamedText, waitFor } from "../support/cli.ts";
import {
	type FakeLlm,
	type FakeStep,
	httpError,
	lastUserText,
	type RecordedRequest,
	reply,
	stall,
	startFakeLlm,
	toolCall,
	userTexts,
} from "../support/fake-llm.ts";
import { type Rpc, startRpc } from "../support/rpc.ts";
import { createSandbox, NO_RECOVERY, type Sandbox } from "../support/sandbox.ts";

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

/** Starts RPC in a fresh sandbox; `setup` writes resource files and returns the extra CLI args. */
function start(settings: Record<string, unknown> = ALLOW_BASH, setup?: (sandbox: Sandbox) => string[]): Rpc {
	box = createSandbox({ llm, settings });
	rpc = startRpc(box, setup?.(box));
	return rpc;
}

/** The i-th agent request the model received. */
function turn(index: number, from: readonly RecordedRequest[] = llm.turns()): RecordedRequest {
	const found = from[index < 0 ? from.length + index : index];
	if (!found) throw new Error(`the model got no request #${index} (${from.length} received)`);
	return found;
}

const isResponse = (r: Rec): boolean => r.type === "response";
const isSettled = (r: Rec): boolean => r.type === "agent_settled";
const settled = (client: Rpc, from: number) => client.proc.waitForRecord("agent_settled", isSettled, 30_000, from);

async function state(client: Rpc) {
	const response = await client.request({ type: "get_state" });
	return response.data as { pendingMessageCount: number; steeringMode: string; followUpMode: string };
}

/** Starts a run whose first model reply streams text and never ends; returns the index of its first record. */
async function startStalledRun(client: Rpc): Promise<number> {
	const from = client.proc.records.length;
	expect(await client.request({ type: "prompt", message: "stream" })).toMatchObject({
		success: true,
		data: { disposition: "started" },
	});
	await waitFor("the stalled text", () => streamedText(client.proc.records.slice(from)).includes("STALLED-TEXT"));
	return from;
}

/** Starts a run whose first tool call (bash) blocks on the gate; `steps` answer the model after it. */
async function startGatedRun(client: Rpc, ...steps: FakeStep[]): Promise<number> {
	llm.script(toolCall("bash", { command: GATE_COMMAND }), ...steps);
	const from = client.proc.records.length;
	expect(await client.request({ type: "prompt", message: "go" })).toMatchObject({ success: true });
	await client.proc.waitForRecord("the gated tool call", (r) => r.type === "tool_execution_start", 30_000, from);
	return from;
}

const HELLO_EXTENSION = `export default (nycode) => nycode.registerCommand("e2ehello", { description: "E2E hello", handler: async (args) => { console.error("HELLO-HANDLER " + args); } });\n`;

describe("steer and follow_up during a run", () => {
	test("a steer reaches the model before its next call and a follow_up only once the run would stop", async () => {
		const client = start();
		const from = await startGatedRun(client, reply("AFTER-STEER"), reply("AFTER-FOLLOW"));
		expect(await client.request({ type: "steer", message: "STEER-ONE" })).toMatchObject({
			command: "steer",
			success: true,
			data: { disposition: "queued" },
		});
		expect(await client.request({ type: "follow_up", message: "FOLLOW-ONE" })).toMatchObject({
			command: "follow_up",
			success: true,
			data: { disposition: "queued" },
		});
		expect((await state(client)).pendingMessageCount).toBe(2);
		await openGate(box);
		await settled(client, from);

		const turns = llm.turns();
		expect(turns).toHaveLength(3);
		expect(userTexts(turn(1, turns)).at(-1)).toBe("STEER-ONE");
		expect(userTexts(turn(1, turns))).not.toContain("FOLLOW-ONE");
		expect(userTexts(turn(2, turns)).at(-1)).toBe("FOLLOW-ONE");
		expect(await client.request({ type: "get_last_assistant_text" })).toMatchObject({
			data: { text: "AFTER-FOLLOW" },
		});
		expect((await state(client)).pendingMessageCount).toBe(0);
	});

	test("a prompt without streamingBehavior is refused while streaming, one with it is queued", async () => {
		llm.script(stall("STALLED-TEXT"), reply("NEVER-USED"));
		const client = start();
		await startStalledRun(client);
		const refused = await client.request({ type: "prompt", message: "second" });
		expect(refused).toMatchObject({ command: "prompt", success: false });
		expect(String(refused.error)).toContain("streamingBehavior");
		expect(await client.request({ type: "prompt", message: "as steer", streamingBehavior: "steer" })).toMatchObject({
			success: true,
			data: { disposition: "queued" },
		});
		expect(
			await client.request({ type: "prompt", message: "as follow-up", streamingBehavior: "followUp" }),
		).toMatchObject({ success: true, data: { disposition: "queued" } });
		expect(await client.request({ type: "clear_queue" })).toMatchObject({
			data: { steering: ["as steer"], followUp: ["as follow-up"] },
		});
	});

	test("steer and follow_up refuse an extension command and a missing message", async () => {
		llm.script(stall("STALLED-TEXT"));
		const client = start(ALLOW_BASH, (sandbox) => ["-e", sandbox.write("ext/hello.ts", HELLO_EXTENSION)]);
		await startStalledRun(client);
		for (const type of ["steer", "follow_up"]) {
			const response = await client.request({ type, message: "/e2ehello now" });
			expect(response).toMatchObject({ command: type, success: false });
			expect(String(response.error)).toContain("cannot be queued");
			expect(await client.request({ type })).toMatchObject({ command: type, success: false });
		}
		expect((await state(client)).pendingMessageCount).toBe(0);
	});
});

describe("idempotent resend (promptId)", () => {
	test("a resent promptId replays the stored response and never reaches the model again", async () => {
		llm.script(reply("ONCE"));
		const client = start();
		const first = (await client.prompt("hello once", 60_000, { promptId: "turn-1" })).find(isResponse);
		expect(first).toMatchObject({ success: true, data: { disposition: "started" } });
		expect(first?.replayed).toBeUndefined();

		const again = await client.request({ type: "prompt", message: "hello once", promptId: "turn-1" });
		expect(again).toMatchObject({ success: true, data: { disposition: "started" }, replayed: true });
		// A later command answered proves the replay was fully handled before the check.
		expect((await state(client)).pendingMessageCount).toBe(0);
		expect(llm.turns()).toHaveLength(1);
		expect(llm.unscripted).toHaveLength(0);
	});

	test("the key is the command type plus promptId: a steer with the same id is not a replay", async () => {
		llm.script(stall("STALLED-TEXT"));
		const client = start();
		await startStalledRun(client);
		const steer = await client.request({ type: "steer", message: "S", promptId: "k1" });
		expect(steer).toMatchObject({ success: true, data: { disposition: "queued" } });
		expect(steer.replayed).toBeUndefined();
		const resent = await client.request({ type: "steer", message: "S", promptId: "k1" });
		expect(resent).toMatchObject({ success: true, replayed: true });
		const followUp = await client.request({ type: "follow_up", message: "F", promptId: "k1" });
		expect(followUp.replayed).toBeUndefined();
		expect(await client.request({ type: "clear_queue" })).toMatchObject({
			data: { steering: ["S"], followUp: ["F"] },
		});
	});

	test("an empty promptId is rejected, and a refused command does not store its promptId", async () => {
		llm.script(stall("STALLED-TEXT"), reply("RESENT-RAN"));
		const client = start();
		await startStalledRun(client);
		const empty = await client.request({ type: "steer", message: "x", promptId: "" });
		expect(empty).toMatchObject({ success: false });
		expect(String(empty.error)).toContain("promptId");
		const refused = await client.request({ type: "prompt", message: "again", promptId: "pf" });
		expect(refused).toMatchObject({ success: false });
		expect(await client.request({ type: "abort" })).toMatchObject({ success: true });

		const accepted = (await client.prompt("again", 60_000, { promptId: "pf" })).find(isResponse);
		expect(accepted).toMatchObject({ success: true, data: { disposition: "started" } });
		expect(accepted?.replayed).toBeUndefined();
		expect(userTexts(turn(1)).at(-1)).toBe("again");
	});
});

describe("wait", () => {
	test("answers at once when idle and at agent_end when a run is active", async () => {
		const client = start();
		expect(await client.request({ type: "wait", timeoutMs: 5000 })).toMatchObject({
			command: "wait",
			success: true,
			data: { timedOut: false },
		});
		const from = await startGatedRun(client, reply("WAIT-DONE"));
		const waiting = client.request({ type: "wait", timeoutMs: 30_000 }, 40_000);
		await openGate(box);
		expect(await waiting).toMatchObject({ success: true, data: { timedOut: false } });
		const records = client.proc.records.slice(from);
		const end = records.findIndex((r) => r.type === "agent_end");
		const answered = records.findIndex((r) => r.type === "response" && r.command === "wait");
		expect(end).toBeGreaterThanOrEqual(0);
		expect(answered).toBeGreaterThan(end);
		await settled(client, from);
	});

	test("times out with timedOut:true while the run goes on, and refuses a bad timeoutMs", async () => {
		llm.script(stall("STALLED-TEXT"));
		const client = start();
		await startStalledRun(client);
		expect(await client.request({ type: "wait", timeoutMs: 200 })).toMatchObject({
			success: true,
			data: { timedOut: true },
		});
		for (const timeoutMs of [-1, "soon"]) {
			const bad = await client.request({ type: "wait", timeoutMs });
			expect(bad).toMatchObject({ command: "wait", success: false });
			expect(String(bad.error)).toContain("timeoutMs");
		}
	});
});

describe("clear_queue and get_messages", () => {
	test("clear_queue returns the queued texts, empties the queue and the model never sees them", async () => {
		llm.script(stall("STALLED-TEXT"), reply("NEXT-REPLY"));
		const client = start();
		await startStalledRun(client);
		await client.request({ type: "steer", message: "CLEARED-STEER" });
		await client.request({ type: "follow_up", message: "CLEARED-FOLLOW" });
		expect((await state(client)).pendingMessageCount).toBe(2);
		expect(await client.request({ type: "clear_queue" })).toMatchObject({
			command: "clear_queue",
			success: true,
			data: { steering: ["CLEARED-STEER"], followUp: ["CLEARED-FOLLOW"] },
		});
		expect((await state(client)).pendingMessageCount).toBe(0);
		// A second clear has nothing left to return.
		expect(await client.request({ type: "clear_queue" })).toMatchObject({ data: { steering: [], followUp: [] } });

		expect(await client.request({ type: "abort" })).toMatchObject({ success: true });
		await client.prompt("next prompt");
		const texts = userTexts(turn(1));
		expect(texts.at(-1)).toBe("next prompt");
		expect(texts.join("\n")).not.toContain("CLEARED-");
	});

	test("get_messages returns the conversation and is empty again after new_session", async () => {
		llm.script(reply("MESSAGES-REPLY"));
		const client = start();
		const roles = async () => {
			const response = await client.request({ type: "get_messages" });
			const { messages } = response.data as { messages: { role: string; content: unknown }[] };
			return messages.filter((m) => m.role !== "system");
		};
		expect(await roles()).toEqual([]);
		await client.prompt("hello messages");
		const messages = await roles();
		expect(messages.map((m) => m.role)).toEqual(["user", "assistant"]);
		expect(JSON.stringify(messages[0]?.content)).toContain("hello messages");
		expect(JSON.stringify(messages[1]?.content)).toContain("MESSAGES-REPLY");

		expect(await client.request({ type: "new_session" })).toMatchObject({
			success: true,
			data: { cancelled: false },
		});
		expect(await roles()).toEqual([]);
	});
});

describe("steering and follow-up modes", () => {
	test("one-at-a-time (default) delivers one steer per turn, all delivers them together", async () => {
		const client = start();
		expect((await state(client)).steeringMode).toBe("one-at-a-time");
		const from = await startGatedRun(client, reply("R2"), reply("R3"));
		await client.request({ type: "steer", message: "STEER-A" });
		await client.request({ type: "steer", message: "STEER-B" });
		await openGate(box);
		await settled(client, from);
		let turns = llm.turns();
		expect(turns).toHaveLength(3);
		expect(userTexts(turn(1, turns)).at(-1)).toBe("STEER-A");
		expect(userTexts(turn(1, turns))).not.toContain("STEER-B");
		expect(userTexts(turn(2, turns)).slice(-2)).toEqual(["STEER-A", "STEER-B"]);

		expect(await client.request({ type: "set_steering_mode", mode: "all" })).toMatchObject({
			command: "set_steering_mode",
			success: true,
		});
		expect((await state(client)).steeringMode).toBe("all");
		const before = llm.turns().length;
		const second = await startGatedRun(client, reply("ALL-R2"));
		await client.request({ type: "steer", message: "ALL-A" });
		await client.request({ type: "steer", message: "ALL-B" });
		await openGate(box);
		await settled(client, second);
		turns = llm.turns().slice(before);
		expect(userTexts(turn(-1, turns)).slice(-2)).toEqual(["ALL-A", "ALL-B"]);
	});

	test("set_follow_up_mode all delivers the follow-ups in one request, one-at-a-time one per run end", async () => {
		const client = start();
		expect(await client.request({ type: "set_follow_up_mode", mode: "all" })).toMatchObject({ success: true });
		expect((await state(client)).followUpMode).toBe("all");
		const from = await startGatedRun(client, reply("FU-R2"), reply("FU-R3"));
		await client.request({ type: "follow_up", message: "FOLLOW-A" });
		await client.request({ type: "follow_up", message: "FOLLOW-B" });
		await openGate(box);
		await settled(client, from);
		let turns = llm.turns();
		expect(turns).toHaveLength(3);
		expect(userTexts(turn(2, turns)).slice(-2)).toEqual(["FOLLOW-A", "FOLLOW-B"]);

		await client.request({ type: "set_follow_up_mode", mode: "one-at-a-time" });
		const before = turns.length;
		const second = await startGatedRun(client, reply("ONE-R2"), reply("ONE-R3"), reply("ONE-R4"));
		await client.request({ type: "follow_up", message: "ONE-A" });
		await client.request({ type: "follow_up", message: "ONE-B" });
		await openGate(box);
		await settled(client, second);
		turns = llm.turns().slice(before);
		expect(turns).toHaveLength(4);
		expect(userTexts(turn(2, turns)).at(-1)).toBe("ONE-A");
		expect(userTexts(turn(2, turns))).not.toContain("ONE-B");
		expect(userTexts(turn(3, turns)).slice(-2)).toEqual(["ONE-A", "ONE-B"]);
	});

	// docs/rpc-commands.md lists two modes; src/modes/rpc/server/command-handler.ts stores any string a client sends.
	test("an unknown queue mode is rejected and leaves the current mode alone", async () => {
		const client = start();
		for (const [type, key] of [
			["set_steering_mode", "steeringMode"],
			["set_follow_up_mode", "followUpMode"],
		] as const) {
			const response = await client.request({ type, mode: "bogus" });
			expect(response, type).toMatchObject({ command: type, success: false });
			expect((await state(client))[key], type).toBe("one-at-a-time");
		}
	});
});

describe("set_frame_limit", () => {
	const BIG = "Z".repeat(30_000);

	test("an event over the cap is cut and marked, get_messages still returns it whole, null lifts the cap", async () => {
		llm.script(reply(BIG), reply(BIG));
		const client = start();
		expect(await client.request({ type: "set_frame_limit", maxBytes: 16_384 })).toMatchObject({
			command: "set_frame_limit",
			success: true,
		});
		const capped = await client.prompt("big reply");
		// Events that stay over the cap even after cutting (the system prompt message, agent_end) shrink to an error stub.
		const cut = capped.filter((r) => r.type === "message_end" && r.truncatedFrame === true && "message" in r);
		expect(cut).toHaveLength(1);
		expect(JSON.stringify(cut[0])).toContain("[truncated");
		expect(JSON.stringify(cut[0])).not.toContain(BIG);
		expect(capped.some((r) => r.truncatedFrame === true && "error" in r)).toBe(true);
		const full = await client.request({ type: "get_messages" });
		expect(JSON.stringify(full.data)).toContain(BIG);

		expect(await client.request({ type: "set_frame_limit", maxBytes: null })).toMatchObject({ success: true });
		const uncapped = await client.prompt("big again");
		expect(uncapped.filter((r) => r.truncatedFrame === true)).toHaveLength(0);
		expect(JSON.stringify(uncapped)).toContain(BIG);
	});

	test("a cap below 16384 bytes or a non-number is refused and no frame is cut", async () => {
		llm.script(reply(BIG));
		const client = start();
		for (const maxBytes of [100, 16_383, "big", true]) {
			const response = await client.request({ type: "set_frame_limit", maxBytes });
			expect(response, String(maxBytes)).toMatchObject({ command: "set_frame_limit", success: false });
			expect(String(response.error)).toContain("16384");
		}
		const records = await client.prompt("big reply");
		expect(records.filter((r) => r.truncatedFrame === true)).toHaveLength(0);
	});
});

describe("set_auto_retry and abort_retry", () => {
	const RETRY = {
		...ALLOW_BASH,
		retry: { enabled: true, maxRetries: 2, baseDelayMs: 100 },
		harness: { autoResume: false },
	};

	test("with auto retry on a 500 is retried and the second reply ends the run", async () => {
		llm.script(httpError(500, "E2E-RETRY-ME"), reply("RETRIED-OK"));
		const client = start(RETRY);
		expect(await client.request({ type: "set_auto_retry", enabled: true })).toMatchObject({
			command: "set_auto_retry",
			success: true,
		});
		const records = await client.prompt("retry please");
		const begin = records.find((r) => r.type === "auto_retry_start");
		expect(begin).toMatchObject({ attempt: 1 });
		expect(String(begin?.errorMessage)).toContain("E2E-RETRY-ME");
		expect(records.find((r) => r.type === "auto_retry_end")).toMatchObject({ success: true });
		expect(llm.turns()).toHaveLength(2);
		expect(await client.request({ type: "get_last_assistant_text" })).toMatchObject({ data: { text: "RETRIED-OK" } });
	});

	test("with auto retry off the 500 ends the run on the first request with an error message", async () => {
		llm.script(httpError(500, "E2E-NO-RETRY"), reply("NEVER-SENT"));
		const client = start(RETRY);
		expect(await client.request({ type: "set_auto_retry", enabled: false })).toMatchObject({ success: true });
		const records = await client.prompt("fail please");
		expect(records.some((r) => String(r.type).startsWith("auto_retry"))).toBe(false);
		const ends = records.filter((r) => r.type === "message_end");
		expect(ends.at(-1)).toMatchObject({ message: { role: "assistant", stopReason: "error" } });
		expect(JSON.stringify(ends.at(-1))).toContain("E2E-NO-RETRY");
		expect(llm.turns()).toHaveLength(1);
	});

	test("abort_retry cancels the delay: auto_retry_end reports the cancel and no second request is sent", async () => {
		llm.script(httpError(500, "E2E-ABORT-RETRY"), reply("NEVER-SENT"));
		// A long delay keeps the retry pending until abort_retry; settings from the sandbox, the toggle from RPC.
		const client = start({ ...RETRY, retry: { enabled: true, maxRetries: 2, baseDelayMs: 60_000 } });
		await client.request({ type: "set_auto_retry", enabled: true });
		const from = client.proc.records.length;
		await client.request({ type: "prompt", message: "retry then abort" });
		const begin = await client.proc.waitForRecord(
			"auto_retry_start",
			(r) => r.type === "auto_retry_start",
			30_000,
			from,
		);
		expect(begin).toMatchObject({ attempt: 1 });
		expect(Number(begin.delayMs)).toBeGreaterThanOrEqual(10_000);
		expect(await client.request({ type: "abort_retry" })).toMatchObject({ command: "abort_retry", success: true });
		const end = await client.proc.waitForRecord("auto_retry_end", (r) => r.type === "auto_retry_end", 30_000, from);
		expect(end).toMatchObject({ success: false, finalError: "Retry cancelled" });
		await settled(client, from);
		expect(llm.turns()).toHaveLength(1);
	});

	test("without recovery settings a provider error is not retried even when auto retry is toggled on afterwards", async () => {
		llm.script(httpError(500, "E2E-DISABLED"), reply("NEVER-SENT"));
		const client = start({ ...ALLOW_BASH, ...NO_RECOVERY });
		await client.request({ type: "set_auto_retry", enabled: false });
		const records = await client.prompt("fail");
		expect(records.some((r) => r.type === "auto_retry_start")).toBe(false);
		expect(llm.turns()).toHaveLength(1);
	});
});

describe("bash and abort_bash", () => {
	test("bash returns the output and exit code, streams updates, and reaches the model on the next prompt", async () => {
		llm.script(reply("SAW-BASH"), reply("SAW-NOTHING"));
		const client = start();
		const from = client.proc.records.length;
		client.proc.send({ type: "bash", id: "b1", command: "echo BASH-VISIBLE; exit 3" });
		const done = await client.proc.waitForRecord(
			"the bash response",
			(r) => r.type === "response" && r.id === "b1",
			30_000,
			from,
		);
		expect(done).toMatchObject({
			command: "bash",
			success: true,
			data: { output: "BASH-VISIBLE\n", exitCode: 3, cancelled: false, truncated: false },
		});
		const updates = client.proc.records.slice(from).filter((r) => r.type === "bash_execution_update");
		expect(updates.map((r) => r.id)).toEqual(updates.map(() => "b1"));
		expect(JSON.stringify(updates)).toContain("BASH-VISIBLE");
		expect(llm.requests).toHaveLength(0); // the command alone does not call the model

		await client.request({ type: "bash", command: "echo HIDDEN-OUTPUT", excludeFromContext: true });
		await client.prompt("what did bash print");
		const seen = userTexts(turn(0)).join("\n");
		expect(seen).toContain("BASH-VISIBLE");
		expect(seen).not.toContain("HIDDEN-OUTPUT");
	});

	test("abort_bash cancels a running command and a bash without a command fails", async () => {
		const client = start();
		const from = client.proc.records.length;
		client.proc.send({ type: "bash", id: "slow", command: "echo STARTED; sleep 600" });
		await client.proc.waitForRecord(
			"the first bash output",
			(r) => r.type === "bash_execution_update" && String(r.delta).includes("STARTED"),
			30_000,
			from,
		);
		expect(await client.request({ type: "abort_bash" })).toMatchObject({ command: "abort_bash", success: true });
		const done = await client.proc.waitForRecord(
			"the bash response",
			(r) => r.type === "response" && r.id === "slow",
			30_000,
			from,
		);
		expect(done).toMatchObject({ success: true, data: { cancelled: true } });

		const missing = await client.request({ type: "bash" });
		expect(missing).toMatchObject({ command: "bash", success: false });
		// No input validation: the gate throws on the missing command and fails closed with its own prefix (the tail is the
		// engine's TypeError text, so only the prefix is pinned).
		expect(String(missing.error)).toMatch(/^The permission engine failed, call denied: /);
	});
});

describe("get_commands", () => {
	function resources(sandbox: Sandbox): string[] {
		const ext = sandbox.write("ext/hello.ts", HELLO_EXTENSION);
		sandbox.write("prompts/e2etpl.md", "---\ndescription: E2E template\n---\nTEMPLATE-BODY $ARGUMENTS\n");
		sandbox.write("skills/e2eskill/SKILL.md", "---\nname: e2eskill\ndescription: E2E skill\n---\nSKILL-BODY-TEXT\n");
		return ["-e", ext, "--prompt-template", `${sandbox.work}/prompts`, "--skill", `${sandbox.work}/skills/e2eskill`];
	}

	test("lists extension, prompt and skill commands, and a prompt '/name args' runs them", async () => {
		llm.script(reply("TPL-REPLY"), reply("SKILL-REPLY"));
		const client = start(ALLOW_BASH, resources);
		const response = await client.request({ type: "get_commands" });
		const { commands } = response.data as { commands: { name: string; source: string; description?: string }[] };
		const by = (name: string) => commands.find((c) => c.name === name);
		expect(by("e2ehello")).toMatchObject({ source: "extension", description: "E2E hello" });
		expect(by("e2etpl")).toMatchObject({ source: "prompt", description: "E2E template" });
		expect(by("skill:e2eskill")).toMatchObject({ source: "skill", description: "E2E skill" });
		// Built-in TUI commands are interactive-only and absent.
		expect(by("settings")).toBeUndefined();

		// An extension command is handled with no model request.
		const handled = await client.request({ type: "prompt", message: "/e2ehello world" });
		expect(handled).toMatchObject({ success: true, data: { disposition: "handled" } });
		await waitFor("the handler output", () => client.proc.stderr().includes("HELLO-HANDLER world"));
		expect(llm.requests).toHaveLength(0);

		await client.prompt("/e2etpl ARG1");
		expect(lastUserText(turn(0))).toBe("TEMPLATE-BODY ARG1");
		await client.prompt("/skill:e2eskill do it");
		const skillTurn = lastUserText(turn(1));
		expect(skillTurn).toContain("SKILL-BODY-TEXT");
		expect(skillTurn).toContain("do it");
	});

	test("an unknown command name is not listed", async () => {
		const client = start();
		const response = await client.request({ type: "get_commands" });
		const { commands } = response.data as { commands: { name: string }[] };
		expect(commands.some((c) => c.name === "e2ehello" || c.name === "e2etpl")).toBe(false);
		expect(commands.length).toBeGreaterThan(0);
	});
});
