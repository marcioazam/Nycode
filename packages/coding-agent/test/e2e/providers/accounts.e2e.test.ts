// Account fallback in 429: the opt-in `<base>-pool` provider (docs/specs/0012-accounts.md) tries the next account
// when one is rate limited. Fake logins in auth.json, extra accounts in multi-accounts.json, and a models.json that
// points the base provider (and so its aliases) at the fake Anthropic server.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { runCli } from "../support/cli.ts";
import { type FakeLlm, httpError, reply, startFakeLlm } from "../support/fake-llm.ts";
import { createSandbox, NO_RECOVERY, type Sandbox } from "../support/sandbox.ts";

const POOL_MODEL = "anthropic-pool/claude-sonnet-5-5";

let llm: FakeLlm;
let box: Sandbox;

beforeEach(async () => {
	llm = await startFakeLlm();
	box = createSandbox({ llm, settings: NO_RECOVERY, providers: { anthropic: { baseUrl: llm.url } } });
	box.writeAgent(
		"auth.json",
		JSON.stringify({ anthropic: { type: "api_key", key: "KEY-A" }, anthropic2: { type: "api_key", key: "KEY-B" } }),
	);
	box.writeAgent(
		"multi-accounts.json",
		JSON.stringify({ anthropic: ["anthropic2"], $meta: { pools: ["anthropic"] } }),
	);
});

afterEach(async () => {
	box.cleanup();
	await llm.close();
});

const keys = (): (string | string[] | undefined)[] => llm.turns().map((t) => t.headers["x-api-key"]);

describe("account pool", () => {
	test("a 429 on account A sends the same request with account B's key and the run finishes", async () => {
		llm.script(httpError(429, "E2E-A-LIMITED"), reply("POOL-ANSWER"));
		const run = await runCli(box, ["--model", POOL_MODEL, "-p", "ping"]);
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout).toContain("POOL-ANSWER");
		expect(keys()).toEqual(["KEY-A", "KEY-B"]);
		// The failed-over 429 never reaches the session: no error text on either stream.
		expect(`${run.stdout}${run.stderr}`).not.toContain("E2E-A-LIMITED");
	});

	test("account A stays cooling down for the next run, which starts on account B", async () => {
		llm.script(httpError(429, "E2E-A-LIMITED"), reply("FIRST"), reply("SECOND"));
		expect((await runCli(box, ["--model", POOL_MODEL, "-p", "one"])).code).toBe(0);
		const second = await runCli(box, ["--model", POOL_MODEL, "-p", "two"]);
		expect(second.code, second.stderr).toBe(0);
		expect(second.stdout).toContain("SECOND");
		expect(keys()).toEqual(["KEY-A", "KEY-B", "KEY-B"]);
		const state = JSON.parse(readFileSync(join(box.agentDir, "multi-accounts-state.json"), "utf8")) as {
			cooldowns: Record<string, unknown>;
		};
		expect(Object.keys(state.cooldowns)).toEqual(["anthropic"]);
	});

	test("with every account rate limited the run fails with exit 1 and a clear error", async () => {
		llm.script(httpError(429, "E2E-A-LIMITED"), httpError(429, "E2E-B-LIMITED"));
		const run = await runCli(box, ["--model", POOL_MODEL, "-p", "ping"]);
		expect(run.code).toBe(1);
		expect(run.stderr).toContain("anthropic-pool: todas as contas do pool falharam");
		expect(run.stderr).toContain("E2E-B-LIMITED");
		expect(keys()).toEqual(["KEY-A", "KEY-B"]);
	});

	test("an environment-only key is never used: with no saved login the pool refuses before any request", async () => {
		box.writeAgent("auth.json", "{}");
		llm.script(reply("MUST-NOT-BE-REACHED"));
		const run = await runCli(box, ["--model", POOL_MODEL, "-p", "ping"], { env: { ANTHROPIC_API_KEY: "ENV-KEY" } });
		expect(run.code).toBe(1);
		expect(run.stdout).not.toContain("MUST-NOT-BE-REACHED");
		expect(llm.turns()).toHaveLength(0);
	});
});
