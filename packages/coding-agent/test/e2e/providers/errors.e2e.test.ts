// Provider failures over both wire protocols: core retry recovers (2 requests, final text), and with every
// recovery off the run fails with exit 1 and the provider's message.
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { runCli } from "../support/cli.ts";
import {
	arrivals,
	cut,
	type FakeLlm,
	type FakeStep,
	hang,
	httpError,
	reply,
	startFakeLlm,
} from "../support/fake-llm.ts";
import { createSandbox, NO_RECOVERY, type Sandbox } from "../support/sandbox.ts";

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

interface Failure {
	name: string;
	step: FakeStep;
	/** Settings that make the failure fast (a short request timeout for the hang). */
	fast: Record<string, unknown>;
	/** What the failed run prints. */
	message: RegExp;
}

const FAILURES: Failure[] = [
	{ name: "500", step: httpError(500, "E2E-UPSTREAM-BROKE"), fast: {}, message: /E2E-UPSTREAM-BROKE/ },
	{ name: "429 with retry-after", step: httpError(429, "E2E-RATE-LIMITED", 1), fast: {}, message: /E2E-RATE-LIMITED/ },
	{
		name: "request timeout",
		step: hang(),
		fast: { retry: { provider: { timeoutMs: 600 } } },
		message: /Request timed out/,
	},
	{ name: "stream cut", step: cut("E2E-HALF-A-REPLY, then the socket drops"), fast: {}, message: /Connection error/ },
];

const PROTOCOLS = [
	{ label: "OpenAI (fake/m1)", args: [] as string[], protocol: "openai" },
	{ label: "Anthropic (fakeant/a1)", args: ["--model", "fakeant/a1"], protocol: "anthropic" },
] as const;

describe.each(PROTOCOLS)("$label", ({ args, protocol }) => {
	// Well above the CLI's own latency between the failed reply and the resend, so a resend without backoff fails the
	// floor below even on a loaded machine.
	const BACKOFF_MS = 300;

	test.each(FAILURES)("$name: core retry resends and the run ends with the final text", async (failure) => {
		box.setSettings({ retry: { baseDelayMs: BACKOFF_MS, ...(failure.fast.retry as object | undefined) } });
		const at = arrivals(llm);
		llm.script(failure.step, reply("E2E-RECOVERED"));
		const run = await runCli(box, [...args, "-p", "ping"]);
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout).toContain("E2E-RECOVERED");
		const turns = llm.turns();
		expect(turns).toHaveLength(2);
		expect(turns.every((t) => t.protocol === protocol)).toBe(true);
		expect(llm.unscripted).toHaveLength(0);
		// The agent-level retry resends after its exponential backoff (retry.baseDelayMs, docs/settings.md). It does not
		// read a 429's retry-after, as upstream; the server-requested delay is the provider-level retry's (J3-5). The
		// timeout case also holds the 600 ms request timeout in this gap.
		expect(at).toHaveLength(2);
		expect((at[1] ?? 0) - (at[0] ?? 0)).toBeGreaterThanOrEqual(BACKOFF_MS);
	});

	test.each(FAILURES)("$name: with every recovery off the run fails with exit 1 and the message", async (failure) => {
		box.setSettings({
			...NO_RECOVERY,
			...failure.fast,
			retry: { enabled: false, ...(failure.fast.retry as object) },
		});
		llm.script(failure.step);
		const run = await runCli(box, [...args, "-p", "ping"]);
		expect(run.code).toBe(1);
		expect(`${run.stdout}${run.stderr}`).toMatch(failure.message);
		expect(llm.turns()).toHaveLength(1);
	});
});
