// Model selection: --model, --provider, --models (scope for cycling), --list-models, and the RPC model commands
// (set_model, cycle_model, get_available_models).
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

/** Runs one -p prompt and returns the model id and protocol of the request that reached the provider. */
async function modelOf(args: string[]): Promise<{ model: unknown; protocol: string | undefined; code: number | null }> {
	llm.script(reply("OK"));
	const run = await runCli(box, [...args, "-p", "ping"]);
	const [request] = llm.turns();
	return { model: request?.body.model, protocol: request?.protocol, code: run.code };
}

describe("--model and --provider", () => {
	test.each([
		{ name: "provider/id", args: ["--model", "fake/m2"], model: "m2", protocol: "openai" },
		{ name: "a bare id", args: ["--model", "m2"], model: "m2", protocol: "openai" },
		{ name: "a fuzzy part of an id", args: ["--model", "mcos"], model: "mcost", protocol: "openai" },
		{ name: "an Anthropic provider/id", args: ["--model", "fakeant/a1"], model: "a1", protocol: "anthropic" },
		{
			name: "--provider with --model",
			args: ["--provider", "fakeant", "--model", "a1"],
			model: "a1",
			protocol: "anthropic",
		},
	])("selects the model by $name", async ({ args, model, protocol }) => {
		expect(await modelOf(args)).toEqual({ model, protocol, code: 0 });
	});

	test("an unknown model exits 1 with a message and sends no request", async () => {
		const run = await runCli(box, ["--model", "no-such-model", "-p", "ping"]);
		expect(run.code).toBe(1);
		expect(run.stderr).toContain('Model "no-such-model" not found');
		expect(llm.requests).toHaveLength(0);
	});

	test("an unknown provider exits 1 and names it", async () => {
		const run = await runCli(box, ["--provider", "no-such-provider", "--model", "m1", "-p", "ping"]);
		expect(run.code).toBe(1);
		expect(run.stderr).toContain('Unknown provider "no-such-provider"');
		expect(llm.requests).toHaveLength(0);
	});

	test("--provider without --model exits 1", async () => {
		const run = await runCli(box, ["--provider", "fake", "-p", "ping"]);
		expect(run.code).toBe(1);
		expect(run.stderr).toContain("--provider requires --model");
		expect(llm.requests).toHaveLength(0);
	});
});

describe("--list-models", () => {
	test("lists every configured model with provider, context and thinking support, then exits", async () => {
		const run = await runCli(box, ["--list-models"]);
		expect(run.code, run.stderr).toBe(0);
		const rows = run.stdout.split("\n").map((line) => line.trim().split(/\s+/));
		expect(rows[0]).toEqual(["provider", "model", "context", "max-out", "thinking", "images"]);
		const ids = rows.slice(1).map((row) => `${row[0]}/${row[1]}`);
		expect(ids).toEqual(expect.arrayContaining(["fake/m1", "fake/m2", "fake/mcost", "fake/tiny", "fakeant/a1"]));
		expect(rows.find((row) => row[1] === "m1")?.[4]).toBe("yes");
		expect(rows.find((row) => row[1] === "m2")?.[4]).toBe("no");
		expect(llm.requests).toHaveLength(0);
	});

	test("a search filters the list; one that matches nothing says so and still exits 0", async () => {
		const filtered = await runCli(box, ["--list-models", "ant"]);
		expect(filtered.stdout).toContain("fakeant");
		expect(filtered.stdout).not.toContain("mcost");
		const none = await runCli(box, ["--list-models", "zzz-no-model"]);
		expect(none.code).toBe(0);
		expect(none.stdout).toContain('No models matching "zzz-no-model"');
	});
});

const modelId = (response: Record<string, unknown>): string => {
	const data = response.data as { model?: { provider: string; id: string } } | null;
	return data?.model ? `${data.model.provider}/${data.model.id}` : "none";
};

describe("rpc model commands", () => {
	test("--models scopes cycle_model: it walks the scope in order and wraps", async () => {
		rpc = startRpc(box, ["--models", "fake/m2,fake/m1"]);
		const seen: string[] = [];
		for (let i = 0; i < 3; i++) seen.push(modelId(await rpc.request({ type: "cycle_model" })));
		expect(seen).toEqual(["fake/m2", "fake/m1", "fake/m2"]);
		expect(await rpc.request({ type: "cycle_model" })).toMatchObject({ data: { isScoped: true } });
	});

	test("a one-model scope has nothing to cycle to: cycle_model answers null data", async () => {
		rpc = startRpc(box, ["--models", "fake/m1"]);
		expect(await rpc.request({ type: "cycle_model" })).toMatchObject({ success: true, data: null });
	});

	test("without --models cycle_model visits every available model, across providers", async () => {
		rpc = startRpc(box);
		const available = (await rpc.request({ type: "get_available_models" })).data as {
			models: { provider: string; id: string }[];
		};
		const ids = available.models.map((m) => `${m.provider}/${m.id}`);
		expect(ids).toEqual(expect.arrayContaining(["fake/m1", "fake/m2", "fake/mcost", "fake/tiny", "fakeant/a1"]));
		const seen: string[] = [];
		for (let i = 0; i < ids.length; i++) seen.push(modelId(await rpc.request({ type: "cycle_model" })));
		expect(new Set(seen)).toEqual(new Set(ids));
		expect(await rpc.request({ type: "cycle_model" })).toMatchObject({ data: { isScoped: false } });
	});

	test("set_model changes the model of the next request, across protocols", async () => {
		rpc = startRpc(box);
		expect(await rpc.request({ type: "set_model", provider: "fakeant", modelId: "a1" })).toMatchObject({
			success: true,
			data: { provider: "fakeant", id: "a1" },
		});
		llm.script(reply("VIA-ANTHROPIC"));
		await rpc.prompt("ping");
		expect(llm.turns()[0]).toMatchObject({ protocol: "anthropic", body: { model: "a1" } });
		expect((await rpc.request({ type: "get_state" })).data).toMatchObject({
			model: { provider: "fakeant", id: "a1" },
		});
	});

	test("set_model without a model id or with an unknown one fails and keeps the current model", async () => {
		rpc = startRpc(box);
		const missing = await rpc.request({ type: "set_model", provider: "fake" });
		expect(missing).toMatchObject({ command: "set_model", success: false });
		expect(String(missing.error)).toContain("Model not found");
		const unknown = await rpc.request({ type: "set_model", provider: "fake", modelId: "no-such-model" });
		expect(unknown).toMatchObject({ success: false });
		expect((await rpc.request({ type: "get_state" })).data).toMatchObject({ model: { provider: "fake", id: "m1" } });
	});
});
