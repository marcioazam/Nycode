// Model-bound behavior: model-lock (NYCODE_MODEL_LOCK, /travar-modelos), effort-sandwich, headless-lean, cost
// (--stats, --max-budget-usd) and replay of Anthropic thinking signatures.
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { runCli } from "../support/cli.ts";
import {
	type FakeLlm,
	type RecordedRequest,
	reply,
	startFakeLlm,
	systemText,
	toolCall,
	toolNames,
} from "../support/fake-llm.ts";
import { type Rpc, startRpc } from "../support/rpc.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";

let llm: FakeLlm;
let box: Sandbox;
let rpc: Rpc | undefined;

beforeEach(async () => {
	llm = await startFakeLlm();
	box = createSandbox({ llm });
	box.write("f.txt", "hello\n");
});

afterEach(async () => {
	await rpc?.close();
	rpc = undefined;
	box.cleanup();
	await llm.close();
});

const lockOf = (models: Record<string, string[]>): string => JSON.stringify({ version: 1, models });
const readF = () => toolCall("read", { path: "f.txt" });
const efforts = (): unknown[] => llm.turns().map((t) => t.body.reasoning_effort);

describe("model-lock", () => {
	test("NYCODE_MODEL_LOCK pins the model and the effort whatever the flags ask for", async () => {
		const env = { NYCODE_MODEL_LOCK: lockOf({ "fake/m1": ["low"] }) };
		llm.script(reply("ONE"), reply("TWO"));
		expect((await runCli(box, ["--model", "fake/m2", "--thinking", "high", "-p", "ping"], { env })).code).toBe(0);
		expect(llm.turns()[0]?.body).toMatchObject({ model: "m1", reasoning_effort: "low" });
		expect((await runCli(box, ["-p", "ping"], { env })).code).toBe(0);
		expect(llm.turns()[1]?.body).toMatchObject({ model: "m1", reasoning_effort: "low" });
	});

	test("a lock on another model moves the default model to it", async () => {
		llm.script(reply("OK"));
		const run = await runCli(box, ["-p", "ping"], { env: { NYCODE_MODEL_LOCK: lockOf({ "fake/m2": ["off"] }) } });
		expect(run.code, run.stderr).toBe(0);
		expect(llm.turns()[0]?.body.model).toBe("m2");
	});

	test("an invalid lock fails closed: exit 1, a clear message, no model call", async () => {
		const run = await runCli(box, ["-p", "ping"], { env: { NYCODE_MODEL_LOCK: "garbage" } });
		expect(run.code).toBe(1);
		expect(run.stderr).toContain("NYCODE_MODEL_LOCK inválido");
		expect(run.stderr).toContain("nenhuma chamada de modelo é permitida");
		expect(llm.requests).toHaveLength(0);
	});

	test("over RPC the lock keeps set_model and set_thinking_level from escaping it", async () => {
		rpc = startRpc(box, [], { NYCODE_MODEL_LOCK: lockOf({ "fake/m1": ["low"] }) });
		await rpc.request({ type: "set_model", provider: "fake", modelId: "m2" });
		await rpc.request({ type: "set_thinking_level", level: "high" });
		llm.script(reply("OK"));
		await rpc.prompt("ping");
		expect(llm.turns()[0]?.body).toMatchObject({ model: "m1", reasoning_effort: "low" });
	});

	test("/travar-modelos locks the session; an unknown model applies nothing; off releases it", async () => {
		rpc = startRpc(box);
		const notices = (records: Record<string, unknown>[]): string[] =>
			records
				.filter((r) => r.type === "extension_ui_request" && r.method === "notify")
				.map((r) => String(r.message));
		expect(notices(await rpc.prompt("/travar-modelos fake/m2:off")).join("\n")).toContain("fake/m2 · off");
		await rpc.request({ type: "set_model", provider: "fake", modelId: "m1" });
		llm.script(reply("LOCKED"));
		await rpc.prompt("ping");
		expect(llm.turns()[0]?.body.model).toBe("m2");

		expect(notices(await rpc.prompt("/travar-modelos fake/nope:low")).join("\n")).toContain(
			"Modelo desconhecido: fake/nope. Nada foi aplicado.",
		);
		expect(notices(await rpc.prompt("/travar-modelos off")).join("\n")).toContain("Trava de modelos desligada.");
		await rpc.request({ type: "set_model", provider: "fake", modelId: "m1" });
		llm.script(reply("FREE"));
		await rpc.prompt("ping again");
		expect(llm.turns()[1]?.body.model).toBe("m1");
	});
});

describe("effort-sandwich", () => {
	const SANDWICH = { NYCODE_EFFORT_SANDWICH: "1" };
	const threeTurns = () => llm.script(readF(), readF(), reply("DONE"));

	test("opt-in: high reasoning on the first turn only, then the session level", async () => {
		threeTurns();
		const run = await runCli(box, ["--thinking", "low", "-p", "go"], { env: SANDWICH });
		expect(run.code, run.stderr).toBe(0);
		expect(efforts()).toEqual(["high", "low", "low"]);
	});

	test("NYCODE_EFFORT_SANDWICH_TURNS widens the high window", async () => {
		threeTurns();
		await runCli(box, ["--thinking", "low", "-p", "go"], { env: { ...SANDWICH, NYCODE_EFFORT_SANDWICH_TURNS: "2" } });
		expect(efforts()).toEqual(["high", "high", "low"]);
	});

	test("off by default, and a session already at high is left alone", async () => {
		threeTurns();
		await runCli(box, ["--thinking", "low", "-p", "go"]);
		expect(efforts()).toEqual(["low", "low", "low"]);
		llm.requests.length = 0;
		llm.script(readF(), reply("DONE"));
		await runCli(box, ["--thinking", "medium", "-p", "go"], { env: SANDWICH });
		expect(efforts()).toEqual(["high", "medium"]);
		llm.requests.length = 0;
		llm.script(readF(), reply("DONE"));
		await runCli(box, ["--thinking", "high", "-p", "go"], { env: SANDWICH });
		expect(efforts()).toEqual(["high", "high"]);
	});
});

describe("headless-lean", () => {
	const OFF_TOOLS = ["memory", "question", "plan_mode_complete", "subagent", "todo"];

	const firstRequest = async (args: string[], env: Record<string, string> = {}): Promise<RecordedRequest> => {
		llm.script(reply("OK"));
		const run = await runCli(box, [...args, "-p", "ping"], { env });
		expect(run.code, run.stderr).toBe(0);
		const [request] = llm.turns();
		if (!request) throw new Error("no request reached the provider");
		return request;
	};

	test("a top-level -p run drops the interactive tools and skills, and adds the <headless> block", async () => {
		const request = await firstRequest([]);
		const tools = toolNames(request);
		expect(tools).toEqual(expect.arrayContaining(["read", "bash", "edit", "write"]));
		for (const name of OFF_TOOLS) expect(tools).not.toContain(name);
		const system = systemText(request);
		expect(system).toContain("<headless>");
		expect(system).not.toContain("<available_skills>");
	});

	test("NYCODE_HEADLESS_LEAN=0 gives back the full tool list and the prompt without <headless>", async () => {
		const request = await firstRequest([], { NYCODE_HEADLESS_LEAN: "0" });
		const tools = toolNames(request);
		for (const name of OFF_TOOLS) expect(tools).toContain(name);
		expect(systemText(request)).not.toContain("<headless>");
	});

	test("over Anthropic <cwd> sits in a last system block with no cache marker", async () => {
		const request = await firstRequest(["--model", "fakeant/a1"]);
		const blocks = request.body.system as { text: string; cache_control?: unknown }[];
		const last = blocks.at(-1);
		expect(last?.text).toContain(`<cwd>\n${box.work}\n</cwd>`);
		expect(last?.cache_control).toBeUndefined();
		for (const block of blocks.slice(0, -1)) expect(block.text).not.toContain("<cwd>");
	});

	test("NYCODE_HEADLESS_LEAN_DEBUG=1 says on stderr why it left the payload alone (the core already keeps <cwd> uncached)", async () => {
		llm.script(reply("OK"));
		const run = await runCli(box, ["--model", "fakeant/a1", "-p", "ping"], {
			env: { NYCODE_HEADLESS_LEAN_DEBUG: "1" },
		});
		expect(run.code, run.stderr).toBe(0);
		expect(run.stderr).toContain(
			"headless-lean: no cached system block holds a <cwd> section; payload left unchanged",
		);
	});
});

describe("cost", () => {
	test("--stats prices the run with the model's rates: 10 in at 1000 and 5 out at 2000 per million", async () => {
		llm.script(reply("DONE"));
		const run = await runCli(box, ["--model", "fake/mcost", "--stats", "-p", "ping"]);
		expect(run.code, run.stderr).toBe(0);
		expect(run.stderr).toContain(
			"[stats] cost=$0.0200 tokens=15 (in=10 out=5 cache_read=0 cache_write=0) turns=1 tools=0",
		);
	});

	test("the cost adds up across turns, and a model without rates costs nothing", async () => {
		llm.script(readF(), reply("DONE"));
		const priced = await runCli(box, ["--model", "fake/mcost", "--stats", "-p", "ping"]);
		expect(priced.stderr).toContain("cost=$0.0400 tokens=30");
		expect(priced.stderr).toContain("turns=2 tools=1");
		llm.script(reply("DONE"));
		const free = await runCli(box, ["--model", "fake/m1", "--stats", "-p", "ping"]);
		expect(free.stderr).toContain("cost=$0.0000");
	});

	test("--max-budget-usd stops further turns once the spend reaches it (exit 1)", async () => {
		llm.script(readF(), reply("MUST-NOT-BE-REACHED"));
		const run = await runCli(box, ["--model", "fake/mcost", "--max-budget-usd", "0.015", "-p", "ping"]);
		expect(run.code).toBe(1);
		expect(run.stderr).toContain("Budget limit reached: $0.0200 / $0.0150");
		expect(llm.turns()).toHaveLength(1);
	});

	test("a budget above the spend lets the run finish", async () => {
		llm.script(readF(), reply("FINISHED"));
		const run = await runCli(box, ["--model", "fake/mcost", "--max-budget-usd", "5", "-p", "ping"]);
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout).toContain("FINISHED");
	});
});

describe("thinking signature replay (Anthropic)", () => {
	test("request 2 of a tool turn resends the thinking block with the signature of request 1", async () => {
		llm.script({ ...readF(), thinking: "pondering the file" }, reply("DONE"));
		const run = await runCli(box, ["--model", "fakeant/a1", "-p", "ping"]);
		expect(run.code, run.stderr).toBe(0);
		const [first, second] = llm.turns();
		expect(first?.protocol).toBe("anthropic");
		const messages = second?.body.messages as { role: string; content: Record<string, unknown>[] }[];
		const assistant = messages.find((m) => m.role === "assistant");
		expect(assistant?.content[0]).toEqual({
			type: "thinking",
			thinking: "pondering the file",
			signature: "fake-signature-1",
		});
		expect(assistant?.content[1]).toMatchObject({ type: "tool_use", name: "read" });
	});

	test("a later turn of the same session replays the signed thinking, but another protocol never gets it", async () => {
		rpc = startRpc(box, ["--model", "fakeant/a1"]);
		llm.script(reply("ANSWER-A", "thinking about it"), reply("ANSWER-B"), reply("ANSWER-C"));
		await rpc.prompt("first");
		await rpc.prompt("second");
		const [, second] = llm.turns();
		expect(JSON.stringify(second?.body.messages)).toContain('"signature":"fake-signature-1"');

		await rpc.request({ type: "set_model", provider: "fake", modelId: "m1" });
		await rpc.prompt("third");
		const third = llm.turns()[2];
		expect(third?.protocol).toBe("openai");
		expect(JSON.stringify(third?.body)).not.toContain("fake-signature");
	});
});
