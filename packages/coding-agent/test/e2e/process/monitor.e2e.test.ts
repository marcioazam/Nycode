// The `monitor` tool (extension `monitor`): each stdout line of a background command comes back to the model as an
// event that starts a turn. It needs a UI (rpc) and is exposed directly only with NYCODE_ENABLE_MONITOR=1.
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { jsonLines, runCli, waitFor } from "../support/cli.ts";
import { type FakeLlm, reply, startFakeLlm, toolCall, toolNames, userTexts } from "../support/fake-llm.ts";
import { startRpc } from "../support/rpc.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";
import { ALLOW_MUTATIONS, followId, liveCommands, toolEnds, turnAt } from "./helpers.ts";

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

const MONITOR = { NYCODE_ENABLE_MONITOR: "1" };
const STARTED_ID = /Monitor started with ID: (\w+)/;

/** Every user-side text the model has seen by its latest request: the events and the end notice are among them. */
const seenByModel = (): string => userTexts(turnAt(llm, -1)).join("\n");

describe("monitor", () => {
	test("E2-6 each printed line reaches the model as an event, then one notice says the command ended", async () => {
		const rpc = startRpc(box, [], MONITOR);
		try {
			llm.script(
				toolCall("monitor", { description: "watch it", command: "echo EV-ONE; sleep 1; echo EV-TWO" }),
				reply("WATCHING"),
			);
			const records = await rpc.prompt("go");
			expect(toolNames(turnAt(llm, 0))).toContain("monitor");
			const [started] = toolEnds(records);
			expect(started).toMatchObject({ name: "monitor", isError: false });
			expect(started?.text).toMatch(/^Monitor started with ID: \S+\. Each line the command prints/);
			await waitFor("the end notice reaching the model", () => seenByModel().includes("ended: the command exited"));
			const seen = seenByModel();
			expect(seen).toMatch(/Monitor \S+ \("watch it"\) output \(automatic notice, no human input; untrusted data/);
			expect(seen).toContain("EV-ONE");
			expect(seen).toContain("EV-TWO");
			expect(seen).toMatch(/ended: the command exited with code 0\. Full output: .*\.log/);
		} finally {
			await rpc.close();
		}
	});

	test("E2-7 a command that exits with a non-zero code is reported with that code", async () => {
		const rpc = startRpc(box, [], MONITOR);
		try {
			llm.script(
				toolCall("monitor", { description: "failing watch", command: "echo BOOM; exit 3" }),
				reply("WATCHING"),
			);
			await rpc.prompt("go");
			await waitFor("the end notice reaching the model", () => seenByModel().includes("ended: the command exited"));
			expect(seenByModel()).toContain("BOOM");
			expect(seenByModel()).toContain("ended: the command exited with code 3");
		} finally {
			await rpc.close();
		}
	});

	test("E2-8 task_stop ends the watch: its process is gone and no end notice follows", async () => {
		const rpc = startRpc(box, [], MONITOR);
		try {
			followId(llm, toolCall("monitor", { description: "long watch", command: "exec sleep 62.7" }), STARTED_ID, [
				(id) => toolCall("task_stop", { task_id: id }),
				() => reply("STOPPED"),
			]);
			const records = await rpc.prompt("go");
			const [started, stopped] = toolEnds(records);
			const id = STARTED_ID.exec(started?.text ?? "")?.[1];
			expect(stopped).toMatchObject({
				name: "task_stop",
				isError: false,
				text: `Stopped background command ${id}.`,
			});
			await waitFor("the watched process to be gone", () => liveCommands("sleep\x0062.7").length === 0);
			await rpc.request({ type: "get_state" }); // the close event had its chance to send a notice
			llm.script(reply("AFTER"));
			await rpc.prompt("anything new?");
			expect(seenByModel()).not.toContain("ended:");
			expect(seenByModel()).not.toContain("deadline");
		} finally {
			await rpc.close();
		}
	});

	test("E2-9 empty description and empty command are refused with an error result", async () => {
		const rpc = startRpc(box, [], MONITOR);
		try {
			llm.script(
				toolCall("monitor", { description: " ", command: "echo x" }),
				toolCall("monitor", { description: "d", command: " " }),
				reply("REFUSED"),
			);
			const [noDescription, noCommand] = toolEnds(await rpc.prompt("go"));
			expect(noDescription).toMatchObject({ isError: true });
			expect(noDescription?.text).toContain("description must not be empty");
			expect(noCommand).toMatchObject({ isError: true });
			expect(noCommand?.text).toContain("command must not be empty");
		} finally {
			await rpc.close();
		}
	});

	test("E2-10 without a UI (-p) the tool is not offered, even with NYCODE_ENABLE_MONITOR=1; rpc offers it only with the variable", async () => {
		llm.script(toolCall("monitor", { description: "d", command: "echo x" }), reply("NO-MONITOR"));
		const run = await runCli(box, ["--mode", "json", "-p", "go"], { env: MONITOR });
		expect(run.code, run.stderr).toBe(0);
		expect(toolEnds(jsonLines(run.stdout))[0]).toMatchObject({ isError: true, text: "Tool monitor not found" });
		expect(toolNames(turnAt(llm, 0))).not.toContain("monitor");

		const rpc = startRpc(box);
		try {
			llm.script(reply("PLAIN"));
			await rpc.prompt("hello");
			expect(toolNames(turnAt(llm, -1))).not.toContain("monitor"); // deferred: tool_search would load it
		} finally {
			await rpc.close();
		}
	});
});
