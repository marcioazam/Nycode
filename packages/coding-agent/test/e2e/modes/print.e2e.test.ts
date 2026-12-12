// Print mode (`-p`) and `--mode json` of the built CLI against the fake provider over both wire protocols.
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { jsonLines, runCli, streamedText } from "../support/cli.ts";
import { type FakeLlm, httpError, lastUserText, reply, startFakeLlm } from "../support/fake-llm.ts";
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

describe("print mode", () => {
	test("streams a reply over OpenAI chat completions with NYCODE_OFFLINE=1 (127.0.0.1 stays reachable)", async () => {
		llm.script(reply("PONG-OPENAI", "weighing the reply"));
		const run = await runCli(box, ["-p", "ping"]);
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout).toContain("PONG-OPENAI");
		expect(llm.requests).toHaveLength(1);
		const [request] = llm.requests;
		expect(request?.protocol).toBe("openai");
		expect(request?.path).toBe("/v1/chat/completions");
		expect(request?.headers.authorization).toBe("Bearer fake-key");
		expect(request && lastUserText(request)).toContain("ping");
		expect(llm.unscripted).toHaveLength(0);
	});

	test("streams a reply over Anthropic messages, signed thinking included", async () => {
		llm.script(reply("PONG-ANTHROPIC", "weighing the reply"));
		const run = await runCli(box, ["--model", "fakeant/a1", "-p", "ping"]);
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout).toContain("PONG-ANTHROPIC");
		const [request] = llm.requests;
		expect(request?.protocol).toBe("anthropic");
		expect(request?.path).toBe("/v1/messages");
		expect(request?.headers["x-api-key"]).toBe("fake-key");
	});

	test("a provider 500 with retry and auto-resume off fails the run (exit 1) with the provider's message", async () => {
		// Either recovery path alone would hide the error: core retry resends, auto-resume (harness.autoResume) resumes.
		box.setSettings(NO_RECOVERY);
		llm.script(httpError(500, "E2E-UPSTREAM-BROKE"));
		const run = await runCli(box, ["-p", "ping"]);
		expect(run.code).toBe(1);
		expect(`${run.stdout}${run.stderr}`).toContain("E2E-UPSTREAM-BROKE");
		expect(llm.requests).toHaveLength(1);
	});
});

describe("--mode json", () => {
	test("emits the session header first, then the run's events up to agent_settled", async () => {
		llm.script(reply("JSON-REPLY-TEXT"));
		const run = await runCli(box, ["--mode", "json", "-p", "ping"]);
		expect(run.code, run.stderr).toBe(0);
		const records = jsonLines(run.stdout);
		expect(records[0]).toMatchObject({ type: "session", version: 3, cwd: box.work });
		const types = records.map((r) => r.type);
		for (const type of ["agent_start", "turn_start", "message_start", "message_end", "turn_end", "agent_end"]) {
			expect(types).toContain(type);
		}
		expect(records.at(-1)).toMatchObject({ type: "agent_settled", aborted: false });
		expect(streamedText(records)).toBe("JSON-REPLY-TEXT");
	});

	test("a provider error ends the event stream with the error on the last assistant message and exit 1", async () => {
		box.setSettings(NO_RECOVERY);
		llm.script(httpError(500, "E2E-JSON-UPSTREAM-BROKE"));
		const run = await runCli(box, ["--mode", "json", "-p", "ping"]);
		expect(run.code).toBe(1);
		const records = jsonLines(run.stdout);
		expect(records[0]).toMatchObject({ type: "session" });
		const ends = records.filter((r) => r.type === "message_end");
		expect(ends.at(-1)).toMatchObject({ message: { role: "assistant", stopReason: "error" } });
		expect(JSON.stringify(ends.at(-1))).toContain("E2E-JSON-UPSTREAM-BROKE");
	});
});
