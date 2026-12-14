// The auto-resume extension: after a provider error with the core retry off it resumes the turn by itself (30 s
// base delay, 24 to 36 s with jitter, even in -p); NYCODE_AUTO_RESUME=0 and harness.autoResume=false turn it off.
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { runCli } from "../support/cli.ts";
import { type FakeLlm, httpError, reply, startFakeLlm } from "../support/fake-llm.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";

let llm: FakeLlm;
let box: Sandbox;

beforeEach(async () => {
	llm = await startFakeLlm();
	box = createSandbox({ llm });
});

afterEach(async () => {
	box.cleanup();
	await llm.close();
});

describe("auto-resume", () => {
	test("resumes a turn cut short by a 500 after the first delay, with only retry.enabled=false", async () => {
		box.setSettings({ retry: { enabled: false } });
		llm.script(httpError(500, "E2E-TRANSIENT"), reply("E2E-RESUMED-TEXT"));
		const run = await runCli(box, ["-p", "ping"], { timeoutMs: 90_000 });
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout).toContain("E2E-RESUMED-TEXT");
		const turns = llm.turns();
		expect(turns).toHaveLength(2);
		// The first jittered delay is 30 s +-20%: never an immediate resend.
		expect(run.ms).toBeGreaterThanOrEqual(20_000);
		// The resumed request carries the original prompt again.
		expect(JSON.stringify(turns[1]?.body.messages)).toContain("ping");
	}, 100_000);

	test.each([
		{ name: "NYCODE_AUTO_RESUME=0", settings: {}, env: { NYCODE_AUTO_RESUME: "0" } },
		{ name: "harness.autoResume=false", settings: { harness: { autoResume: false } }, env: {} },
	])("$name: the failed run ends with exit 1 and nothing is resumed", async ({ settings, env }) => {
		box.setSettings({ retry: { enabled: false }, ...settings });
		llm.script(httpError(500, "E2E-TRANSIENT"), reply("MUST-NOT-BE-REACHED"));
		const run = await runCli(box, ["-p", "ping"], { env });
		expect(run.code).toBe(1);
		expect(`${run.stdout}${run.stderr}`).toContain("E2E-TRANSIENT");
		expect(run.stdout).not.toContain("MUST-NOT-BE-REACHED");
		expect(llm.turns()).toHaveLength(1);
	});

	test("an account-limit 429 fails fast in -p instead of waiting for the reset", async () => {
		llm.script(httpError(429, "This request would exceed your account's rate limit", 3600), reply("NOT-REACHED"));
		const run = await runCli(box, ["-p", "ping"]);
		expect(run.code).toBe(1);
		expect(`${run.stdout}${run.stderr}`).toMatch(/rate limit/i);
		expect(llm.turns()).toHaveLength(1);
	});
});
