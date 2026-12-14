// Thinking level: --thinking (and the --model `:level` suffix) shape the provider request, and the RPC commands
// set_thinking_level, cycle_thinking_level and get_available_thinking_levels change it live.
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { runCli } from "../support/cli.ts";
import { type FakeLlm, reply, startFakeLlm } from "../support/fake-llm.ts";
import { type Rpc, startRpc } from "../support/rpc.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";

let llm: FakeLlm;
let box: Sandbox;
let rpc: Rpc | undefined;

beforeEach(async () => {
	llm = await startFakeLlm();
	box = createSandbox({ llm });
});

afterEach(async () => {
	await rpc?.close();
	rpc = undefined;
	box.cleanup();
	await llm.close();
});

/** The reasoning field of the first provider request: OpenAI `reasoning_effort`, Anthropic `thinking`. */
async function requestedThinking(args: string[]): Promise<{ openai?: unknown; anthropic?: unknown; stderr: string }> {
	llm.script(reply("OK"));
	const run = await runCli(box, [...args, "-p", "ping"]);
	expect(run.code, run.stderr).toBe(0);
	const [request] = llm.turns();
	return { openai: request?.body.reasoning_effort, anthropic: request?.body.thinking, stderr: run.stderr };
}

const budget = (thinking: unknown): number => (thinking as { budget_tokens: number }).budget_tokens;

describe("--thinking", () => {
	test.each([
		{ level: "off", effort: undefined },
		{ level: "minimal", effort: "minimal" },
		{ level: "low", effort: "low" },
		{ level: "high", effort: "high" },
		// fake/m1 has no xhigh: the level is clamped to the model's capabilities (docs/cli.md).
		{ level: "xhigh", effort: "high" },
	])("$level sends reasoning_effort=$effort over OpenAI", async ({ level, effort }) => {
		expect((await requestedThinking(["--thinking", level])).openai).toBe(effort);
	});

	test("over Anthropic off disables thinking and a higher level gets a larger token budget", async () => {
		const model = ["--model", "fakeant/a1"];
		expect((await requestedThinking([...model, "--thinking", "off"])).anthropic).toEqual({ type: "disabled" });
		llm.requests.length = 0;
		const low = (await requestedThinking([...model, "--thinking", "low"])).anthropic;
		llm.requests.length = 0;
		const high = (await requestedThinking([...model, "--thinking", "high"])).anthropic;
		expect(low).toMatchObject({ type: "enabled" });
		expect(high).toMatchObject({ type: "enabled" });
		expect(budget(high)).toBeGreaterThan(budget(low));
	});

	test("the default level is medium; a model without reasoning sends none whatever the level", async () => {
		expect((await requestedThinking([])).openai).toBe("medium");
		llm.requests.length = 0;
		expect((await requestedThinking(["--model", "fake/m2", "--thinking", "high"])).openai).toBeUndefined();
	});

	test("a :level suffix on --model sets the level and --thinking overrides it", async () => {
		expect((await requestedThinking(["--model", "fake/m1:high"])).openai).toBe("high");
		llm.requests.length = 0;
		expect((await requestedThinking(["--model", "fake/m1:high", "--thinking", "low"])).openai).toBe("low");
	});

	test("an invalid level is reported on stderr and the run goes on with the default level", async () => {
		const sent = await requestedThinking(["--thinking", "bogus"]);
		expect(sent.stderr).toContain('Invalid thinking level "bogus"');
		expect(sent.stderr).toContain("Valid values: off, minimal, low, medium, high, xhigh, max");
		expect(sent.openai).toBe("medium");
	});
});

describe("rpc thinking commands", () => {
	const level = async (client: Rpc): Promise<unknown> =>
		((await client.request({ type: "get_state" })).data as { thinkingLevel: string }).thinkingLevel;

	test("set_thinking_level changes get_state and the next request", async () => {
		rpc = startRpc(box);
		expect(await level(rpc)).toBe("medium");
		expect(await rpc.request({ type: "set_thinking_level", level: "high" })).toMatchObject({ success: true });
		expect(await level(rpc)).toBe("high");
		llm.script(reply("OK"));
		await rpc.prompt("ping");
		expect(llm.turns()[0]?.body.reasoning_effort).toBe("high");
	});

	test("get_available_thinking_levels follows the model: five levels for m1, only off for m2", async () => {
		rpc = startRpc(box);
		expect(await rpc.request({ type: "get_available_thinking_levels" })).toMatchObject({
			data: { levels: ["off", "minimal", "low", "medium", "high"] },
		});
		await rpc.request({ type: "set_model", provider: "fake", modelId: "m2" });
		expect(await rpc.request({ type: "get_available_thinking_levels" })).toMatchObject({ data: { levels: ["off"] } });
	});

	test("a level the model lacks is clamped: xhigh becomes high on m1", async () => {
		rpc = startRpc(box);
		await rpc.request({ type: "set_thinking_level", level: "xhigh" });
		expect(await level(rpc)).toBe("high");
	});

	test("cycle_thinking_level walks the model's levels and wraps; a non-reasoning model answers null", async () => {
		rpc = startRpc(box);
		const seen: unknown[] = [];
		for (let i = 0; i < 6; i++) {
			const response = await rpc.request({ type: "cycle_thinking_level" });
			seen.push((response.data as { level: string }).level);
		}
		expect(seen).toEqual(["high", "off", "minimal", "low", "medium", "high"]);
		await rpc.request({ type: "set_model", provider: "fake", modelId: "m2" });
		expect(await rpc.request({ type: "cycle_thinking_level" })).toMatchObject({ success: true, data: null });
	});
});
