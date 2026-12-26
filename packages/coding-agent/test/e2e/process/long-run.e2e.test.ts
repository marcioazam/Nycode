// `harness.headless.longRun` (headless-lean item 18): in `-p`, a command that the model bounded with `timeout N` over 120 s
// gives the turn back after 120 s and goes on in the background. The wait is real, so this file takes ~2 minutes.
import { afterEach, beforeEach, expect, test } from "vitest";
import { runCli, waitFor } from "../support/cli.ts";
import { type FakeLlm, type RecordedRequest, reply, startFakeLlm, toolCall, toolResults } from "../support/fake-llm.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";
import { ALLOW_MUTATIONS, liveCommands } from "./helpers.ts";

// In the command line of `sleep` and of the `timeout` that started it; far longer than both runs, so only the command stops it.
const PROGRAM = "sleep\x00321.7";
let llm: FakeLlm;
let box: Sandbox;

beforeEach(async () => {
	llm = await startFakeLlm();
	box = createSandbox({ llm, settings: ALLOW_MUTATIONS });
});
afterEach(async () => {
	for (const pid of liveCommands(PROGRAM)) process.kill(pid);
	box.cleanup();
	await llm.close();
});

/** One `-p` run whose model calls bash once: what the tool gave back. */
async function bashResult(command: string): Promise<string> {
	llm.script(toolCall("bash", { command }), reply("DONE"));
	const run = await runCli(box, ["-p", "go"], { timeoutMs: 180_000 });
	expect(run.code, run.stderr).toBe(0);
	expect(run.stdout).toContain("DONE");
	const [result = ""] = toolResults(llm.turns().at(-1) as RecordedRequest);
	return result;
}

test.skipIf(process.platform !== "linux")(
	"E2-52 a program bounded over 120 s gives the turn back with its output so far; the command in the result stops it",
	async () => {
		const result = await bashResult("echo STARTED; timeout 330 sleep 321.7; echo ENDED");
		expect(result).toMatch(/^STARTED\n\n\[bash-timeout\] Still running after 120 s: left running in the background/);
		expect(result).not.toContain("ENDED");
		expect(liveCommands(PROGRAM)).toHaveLength(2); // `timeout` and `sleep` outlived the run
		const stop = /To stop it: (kill [\d ]+)$/m.exec(result)?.[1] ?? "";
		await bashResult(stop);
		await waitFor("the program to be gone", () => liveCommands(PROGRAM).length === 0);
	},
);
