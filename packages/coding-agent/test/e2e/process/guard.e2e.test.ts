// bash-main-guard: in the main interactive session (rpc here) a bash call never holds the turn: the default timeout
// drops to bash.mainGuard.timeoutSec, a sleep of 30 s or more or a timeout above capSec runs in the background, and
// `run wait` is cut to 30 s. Print mode has nobody waiting, so it keeps the core policy.
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { jsonLines, runCli, waitFor } from "../support/cli.ts";
import { type FakeLlm, reply, startFakeLlm, toolCall } from "../support/fake-llm.ts";
import { startRpc } from "../support/rpc.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";
import { ALLOW_MUTATIONS, followId, liveCommands, toolEnds } from "./helpers.ts";

let llm: FakeLlm;
let box: Sandbox;

beforeEach(async () => {
	llm = await startFakeLlm();
	box = createSandbox({ llm, settings: ALLOW_MUTATIONS });
});

afterEach(async () => {
	box.cleanup();
	await llm.close();
});

const SLOW = "echo START; sleep 3; echo END";
const BACKGROUND = /^Command running in background with ID: \S+\. Output is being written to: .*\.log\./;

describe("bash-main-guard", () => {
	test("E2-13 a call with no timeout gets bash.mainGuard.timeoutSec in rpc; print mode lets the same command finish", async () => {
		box.setSettings({ bash: { mainGuard: { timeoutSec: 1 } } });
		const rpc = startRpc(box);
		try {
			llm.script(toolCall("bash", { command: SLOW }), reply("GUARDED"));
			const [result] = toolEnds(await rpc.prompt("go"));
			expect(result).toMatchObject({ name: "bash", isError: true });
			expect(result?.text).toContain("START");
			expect(result?.text).toContain("Command timed out after 1 seconds");
			expect(result?.text).not.toContain("END");
		} finally {
			await rpc.close();
		}

		llm.script(toolCall("bash", { command: SLOW }), reply("UNGUARDED"));
		const run = await runCli(box, ["--mode", "json", "-p", "go"]);
		expect(run.code, run.stderr).toBe(0);
		const [printed] = toolEnds(jsonLines(run.stdout));
		expect(printed).toMatchObject({ name: "bash", isError: false });
		expect(printed?.text).toContain("END");
	});

	test("E2-14 bash.mainGuard.enabled=false leaves the timeout alone", async () => {
		box.setSettings({ bash: { mainGuard: { enabled: false, timeoutSec: 1 } } });
		const rpc = startRpc(box);
		try {
			llm.script(toolCall("bash", { command: SLOW }), reply("OFF"));
			const [result] = toolEnds(await rpc.prompt("go"));
			expect(result).toMatchObject({ isError: false });
			expect(result?.text).toContain("END");
		} finally {
			await rpc.close();
		}
	});

	test("E2-15 a sleep of 30 s or more and a timeout above the cap run in the background and return at once", async () => {
		box.setSettings({ bash: { mainGuard: { capSec: 5 } } });
		const rpc = startRpc(box);
		try {
			llm.script(
				toolCall("bash", { command: "sleep 40.5" }),
				toolCall("bash", { command: "echo ABOVE-CAP", timeout: 9 }),
				reply("BACKGROUNDED"),
			);
			const [sleep, cap] = toolEnds(await rpc.prompt("go"));
			expect(sleep).toMatchObject({ isError: false });
			expect(sleep?.text).toMatch(BACKGROUND);
			expect(cap).toMatchObject({ isError: false });
			expect(cap?.text).toMatch(BACKGROUND);
			expect(liveCommands("sleep\x0040.5")).toHaveLength(1); // the job is running, not killed
		} finally {
			await rpc.close();
		}
	});

	test("E2-16 run wait is cut to 30 s in the main session", async () => {
		const rpc = startRpc(box);
		try {
			followId(
				llm,
				toolCall("run", { action: "start", command: "exec sleep 63.3", name: "slow" }),
				/iniciado (\S+)/,
				[(id) => toolCall("run", { action: "wait", id, timeout_s: 600 }), () => reply("WAITED")],
			);
			const [, wait] = toolEnds(await rpc.prompt("go", 90_000));
			expect(wait?.text).toMatch(/^ainda rodando após 30s/);
			await waitFor("the job to be running", () => liveCommands("sleep\x0063.3").length === 1);
		} finally {
			await rpc.close();
		}
	}, 90_000);
});
