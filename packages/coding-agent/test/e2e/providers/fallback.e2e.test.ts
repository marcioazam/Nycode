// Model fallback on provider overload (529): declarative fallback chains (retry.fallbackChains, a virtual model the
// retry re-routes) and --fallback-model (switch on the first overload when retry is off). Refusal fallback
// (fallback.onRefusal, fallback.refusalTarget): an Anthropic refusal stop switches models; one switch per turn,
// whatever the kind.
// A chain is registered at session start, after the startup model is resolved, so a chain is selected with
// set_model over RPC rather than --model.
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { runCli } from "../support/cli.ts";
import { type FakeLlm, httpError, refuse, reply, startFakeLlm } from "../support/fake-llm.ts";
import { startRpc } from "../support/rpc.ts";
import { createSandbox, NO_RECOVERY, type Sandbox } from "../support/sandbox.ts";

let llm: FakeLlm;
let box: Sandbox;

beforeEach(async () => {
	llm = await startFakeLlm();
});

afterEach(async () => {
	box.cleanup();
	await llm.close();
});

const models = (): unknown[] => llm.turns().map((t) => t.body.model);

const CHAIN_SETTINGS = {
	retry: { baseDelayMs: 50, maxRetries: 2, fallbackChains: { "virtual/chain": ["fake/m1", "fake/m2"] } },
	harness: { autoResume: false },
};

describe("fallback chains (retry.fallbackChains)", () => {
	test("a 529 on the first model retries on the next model of the chain and the run completes", async () => {
		box = createSandbox({ llm, settings: CHAIN_SETTINGS });
		const rpc = startRpc(box);
		try {
			expect(await rpc.request({ type: "set_model", provider: "virtual", modelId: "chain" })).toMatchObject({
				success: true,
				data: { provider: "virtual", id: "chain" },
			});
			llm.script(httpError(529, "E2E-OVERLOADED"), reply("CHAIN-ANSWER"));
			const records = await rpc.prompt("ping");
			expect(models()).toEqual(["m1", "m2"]);
			expect(records.map((r) => r.type)).toEqual(
				expect.arrayContaining(["auto_retry_start", "auto_retry_end", "agent_settled"]),
			);
			expect(records.find((r) => r.type === "auto_retry_end")).toMatchObject({ success: true });
			expect(await rpc.request({ type: "get_last_assistant_text" })).toMatchObject({
				data: { text: "CHAIN-ANSWER" },
			});
		} finally {
			await rpc.close();
		}
	});

	test("when every model of the chain keeps failing the retries run out and the run ends in error", async () => {
		box = createSandbox({ llm, settings: CHAIN_SETTINGS });
		const rpc = startRpc(box);
		try {
			await rpc.request({ type: "set_model", provider: "virtual", modelId: "chain" });
			llm.script(httpError(529, "E2E-O1"), httpError(529, "E2E-O2"), httpError(529, "E2E-O3"));
			const records = await rpc.prompt("ping");
			// m1 and m2 are both cooling after their failures: the third attempt goes back to the first one.
			expect(models()).toEqual(["m1", "m2", "m1"]);
			expect(records.find((r) => r.type === "auto_retry_end")).toMatchObject({ success: false });
			expect(JSON.stringify(records.find((r) => r.type === "auto_retry_end"))).toContain("E2E-O3");
			expect(await rpc.request({ type: "get_last_assistant_text" })).toMatchObject({ data: {} });
		} finally {
			await rpc.close();
		}
	});

	test("NYCODE_NO_FALLBACK=1 keeps the chain from being registered, so selecting it fails", async () => {
		box = createSandbox({ llm, settings: CHAIN_SETTINGS });
		const rpc = startRpc(box, [], { NYCODE_NO_FALLBACK: "1" });
		try {
			const response = await rpc.request({ type: "set_model", provider: "virtual", modelId: "chain" });
			expect(response).toMatchObject({ command: "set_model", success: false });
			expect(String(response.error)).toContain("Model not found");
			expect(llm.turns()).toHaveLength(0);
		} finally {
			await rpc.close();
		}
	});
});

describe("--fallback-model", () => {
	test("a 529 with retry off switches to the fallback model for the rest of the turn", async () => {
		box = createSandbox({ llm, settings: NO_RECOVERY });
		llm.script(httpError(529, "E2E-OVERLOADED"), reply("FALLBACK-ANSWER"));
		const run = await runCli(box, ["--fallback-model", "fake/m2", "-p", "ping"]);
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout).toContain("FALLBACK-ANSWER");
		expect(models()).toEqual(["m1", "m2"]);
	});

	test("the fallback is used once per turn: a 529 from the fallback model fails the run (exit 1)", async () => {
		box = createSandbox({ llm, settings: NO_RECOVERY });
		llm.script(httpError(529, "E2E-O1"), httpError(529, "E2E-FALLBACK-ALSO-DOWN"), reply("MUST-NOT-BE-REACHED"));
		const run = await runCli(box, ["--fallback-model", "fake/m2", "-p", "ping"]);
		expect(run.code).toBe(1);
		expect(`${run.stdout}${run.stderr}`).toContain("E2E-FALLBACK-ALSO-DOWN");
		expect(models()).toEqual(["m1", "m2"]);
	});

	test("a NYCODE_MODEL_LOCK that excludes the fallback model keeps the run on the primary, which fails (exit 1)", async () => {
		box = createSandbox({ llm, settings: NO_RECOVERY });
		llm.script(httpError(529, "E2E-OVERLOADED"), reply("MUST-NOT-BE-REACHED"));
		const run = await runCli(box, ["--fallback-model", "fake/m2", "-p", "ping"], {
			env: { NYCODE_MODEL_LOCK: JSON.stringify({ version: 1, models: { "fake/m1": ["off", "medium"] } }) },
		});
		expect(run.code).toBe(1);
		expect(`${run.stdout}${run.stderr}`).toContain("E2E-OVERLOADED");
		expect(models()).toEqual(["m1"]);
	});
});

describe("refusal fallback (fallback.onRefusal)", () => {
	const REFUSAL = { ...NO_RECOVERY, fallback: { refusalTarget: "fake/m1" } };
	const ON_A1 = ["--model", "fakeant/a1", "-p", "ping"];

	test('a refusal switches to fallback.refusalTarget for the rest of the turn (onRefusal default "turn")', async () => {
		box = createSandbox({ llm, settings: REFUSAL });
		llm.script(refuse("E2E-REFUSED"), reply("REFUSAL-FALLBACK-ANSWER"));
		const run = await runCli(box, ON_A1);
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout).toContain("REFUSAL-FALLBACK-ANSWER");
		expect(models()).toEqual(["a1", "m1"]);
	});

	test.each([
		{ name: "NYCODE_REFUSAL_FALLBACK=0", settings: REFUSAL, env: { NYCODE_REFUSAL_FALLBACK: "0" } },
		{
			name: 'fallback.onRefusal "off"',
			settings: { ...NO_RECOVERY, fallback: { refusalTarget: "fake/m1", onRefusal: "off" } },
			env: {},
		},
	])("$name keeps the refusal: the run fails (exit 1) on the first model", async ({ settings, env }) => {
		box = createSandbox({ llm, settings });
		llm.script(refuse("E2E-REFUSED"), reply("MUST-NOT-BE-REACHED"));
		const run = await runCli(box, ON_A1, { env });
		expect(run.code).toBe(1);
		expect(`${run.stdout}${run.stderr}`).toContain("E2E-REFUSED");
		expect(models()).toEqual(["a1"]);
	});

	test("one switch per turn across kinds: an overload of the refusal target does not switch again to --fallback-model", async () => {
		box = createSandbox({ llm, settings: REFUSAL });
		llm.script(refuse("E2E-REFUSED"), httpError(529, "E2E-TARGET-OVERLOADED"), reply("MUST-NOT-BE-REACHED"));
		const run = await runCli(box, ["--model", "fakeant/a1", "--fallback-model", "fake/m2", "-p", "ping"]);
		expect(run.code).toBe(1);
		expect(`${run.stdout}${run.stderr}`).toContain("E2E-TARGET-OVERLOADED");
		expect(models()).toEqual(["a1", "m1"]);
	});
});
