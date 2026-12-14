// notify: end-of-turn notification, sound and tab progress are terminal escape sequences, and the /notifications panel
// is a TUI overlay; the lane for the interactive terminal (H) draws them. Here: the extension is loaded and exposes its
// commands, and a turn with it on writes nothing to a non-terminal stdout (the JSON stream stays clean).
import { afterEach, beforeEach, expect, test } from "vitest";
import { jsonLines, runCli } from "../../support/cli.ts";
import { type FakeLlm, reply, startFakeLlm } from "../../support/fake-llm.ts";
import { startRpc } from "../../support/rpc.ts";
import { createSandbox, type Sandbox } from "../../support/sandbox.ts";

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

test("E2-48 /notifications and its alias /avisos are registered; a turn emits no terminal sequence on a pipe", async () => {
	const rpc = startRpc(box);
	try {
		const commands = await rpc.request({ type: "get_commands" });
		const names = (commands.data as { commands: Array<{ name: string }> }).commands.map((c) => c.name);
		expect(names).toContain("notifications");
		expect(names).toContain("avisos");
	} finally {
		await rpc.close();
	}
	llm.script(reply("TURN-DONE"));
	const run = await runCli(box, ["--mode", "json", "-p", "hello"]);
	expect(run.code, run.stderr).toBe(0);
	expect(run.stdout).not.toMatch(/\u001b\](?:9|99|777);/);
	expect(jsonLines(run.stdout).length).toBeGreaterThan(0);
});
