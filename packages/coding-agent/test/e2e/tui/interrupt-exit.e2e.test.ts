// Interrupting a run, and leaving the app: Escape and Ctrl+C in the middle of a stream, quit paths and their limits.
import { spawnSync } from "node:child_process";
import { describe, expect, test } from "vitest";
import { waitFor } from "../support/cli.ts";
import { lastUserText, reply, stall } from "../support/fake-llm.ts";
import { paneExitStatus } from "../support/tmux.ts";
import { exited, idle, submit, useRig } from "./helpers.ts";

const rig = useRig();
const INTERRUPTED = "interrompido por você";

describe("interrupt in the middle of a stream (docs: app.interrupt = escape; Ctrl+C interrupts a busy agent)", () => {
	for (const [name, key] of [
		["Escape", "Escape"],
		["Ctrl+C", "C-c"],
	] as const) {
		test(`${name} aborts the stalled reply, the screen says so and the editor runs a new prompt`, async () => {
			const tui = await rig.start();
			rig.llm.script(stall("PARTIAL-STREAM-TEXT"));
			await submit(tui, "first prompt");
			await tui.waitFor("the partial reply", (s) => s.includes("PARTIAL-STREAM-TEXT"));
			tui.keys(key);
			const screen = await tui.waitFor(
				"the abort notice with the run over",
				(s) => s.includes(INTERRUPTED) && idle(s),
			);
			expect(screen).toContain("PARTIAL-STREAM-TEXT");
			await waitFor("the client to drop the stalled connection", () => rig.llm.turns()[0]?.aborted);
			expect(rig.llm.turns()[0]?.aborted).toBe(true);

			rig.llm.script(reply("SECOND-REPLY"));
			await submit(tui, "second prompt");
			await tui.waitFor("the second reply", (s) => s.includes("SECOND-REPLY"));
			expect(rig.llm.turns().map(lastUserText)).toEqual(["first prompt", "second prompt"]);
			expect(rig.llm.unscripted).toHaveLength(0);
		});
	}

	test("Escape with no run active keeps the editor text and sends nothing", async () => {
		const tui = await rig.start();
		tui.type("keep me");
		await tui.waitFor("the draft", (s) => s.includes("❯ keep me"));
		tui.keys("Escape");
		// (tmux crops old lines on resize, so the frame must end in its corner.) A resize reaches the app outside the input stream: once the frame has the new width, the lone ESC (flushed
		// as Escape after its 10 ms window) was handled before it, so the screen below is the result of the key.
		tui.resize(70, 30);
		const screen = await tui.waitFor("a 70-column frame", (s) =>
			s.split("\n").some((line) => line.startsWith("╭") && line.endsWith("╮") && [...line].length === 70),
		);
		expect(screen).toContain("❯ keep me");
		expect(screen).not.toContain(INTERRUPTED);
		expect(rig.llm.requests).toHaveLength(0);
		expect(tui.exitStatus()).toBeUndefined();
	});
});

describe("leaving the app", () => {
	test("/quit exits with status 0", async () => {
		const tui = await rig.start();
		await submit(tui, "/quit");
		await waitFor("the app to exit", () => exited(tui));
		expect(tui.exitStatus()).toBe(0);
	});

	test("Ctrl+D on an empty editor exits with status 0", async () => {
		const tui = await rig.start();
		tui.keys("C-d");
		await waitFor("the app to exit", () => exited(tui));
		expect(tui.exitStatus()).toBe(0);
	});

	test("Ctrl+C twice in a row exits with status 0", async () => {
		const tui = await rig.start();
		tui.keys("C-c", "C-c");
		await waitFor("the app to exit", () => exited(tui));
		expect(tui.exitStatus()).toBe(0);
	});

	test("Ctrl+D with text in the editor does not exit (app.exit only fires on an empty editor)", async () => {
		const tui = await rig.start();
		tui.type("draft");
		await tui.waitFor("the draft", (s) => s.includes("❯ draft"));
		tui.keys("C-d");
		tui.type("+more");
		// Typing after the key proves the app still reads input: a dead pane could not show it.
		await tui.waitFor("the draft, still editable", (s) => s.includes("❯ draft+more"));
		expect(tui.exitStatus()).toBeUndefined();
	});

	test("a single Ctrl+C clears the editor (docs: app.clear, first press) and the app keeps running", async () => {
		const tui = await rig.start();
		tui.type("draft");
		await tui.waitFor("the draft", (s) => s.includes("❯ draft"));
		tui.keys("C-c");
		await tui.waitFor("the cleared editor", (s) => !s.includes("❯ draft") && s.includes("apagado"));
		tui.type("alive");
		await tui.waitFor("new text in the editor", (s) => s.includes("❯ alive"));
		expect(tui.exitStatus()).toBeUndefined();
	});

	// tmux shows a pane dead (its pty closed) before the server has the exit status (waitpid runs on another event), and
	// a process killed by a signal never gets a status, only #{pane_dead_signal}: a dead pane read as Number("") or
	// Number(undefined) failed a gate with "expected NaN to be +0" (J1-1, 2026-12-17).
	test("an app killed by a signal reports 128 plus the signal, never NaN", async () => {
		const tui = await rig.start();
		const shown = spawnSync(
			"tmux",
			["-S", tui.socket, "-f", "/dev/null", "display-message", "-p", "-t", "main", "#{pane_pid}"],
			{
				env: rig.box.env(),
				encoding: "utf8",
			},
		);
		const pid = Number(shown.stdout.trim());
		// An empty answer would be pid 0, and kill(0) signals the whole process group of the test worker.
		expect(pid).toBeGreaterThan(0);
		process.kill(pid, "SIGKILL");
		const { code } = await waitFor("the app to die", () => exited(tui));
		expect(code).toBe(137);
	});

	test("paneExitStatus reads the status, the signal and the window before the status is collected", () => {
		expect(paneExitStatus("0::")).toBeUndefined();
		expect(paneExitStatus("1::")).toBeUndefined();
		expect(paneExitStatus("1:0:")).toBe(0);
		expect(paneExitStatus("1:3:")).toBe(3);
		expect(paneExitStatus("1::15")).toBe(143);
	});
});
