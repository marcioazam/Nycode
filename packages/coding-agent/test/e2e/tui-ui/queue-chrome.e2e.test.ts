// The queue view (queued-messages, with the `up-dequeue` shortcuts), the footer, the status line and the
// stats line: what shows below the transcript while a run is active and after it. The queue itself is covered by
// test/modes/interactive/send-now/native-cli-e2e.test.ts; here only how it looks and how its keys act.
import { describe, expect, test } from "vitest";
import { lastUserText, reply, stall } from "../support/fake-llm.ts";
import { fits, settled, squash, submit, useUiRig } from "./helpers.ts";

// Kitty-protocol sequences for keys tmux has no name for: shift+backspace and ctrl+enter.
const SHIFT_BACKSPACE = "\x1b[127;2u";
const CTRL_ENTER = "\x1b[13;5u";

describe("queued-messages and up-dequeue", () => {
	const rig = useUiRig();

	test("H11 queued prompts show as a numbered list; shift+backspace drops the last, shift+left puts the rest back in the editor", async () => {
		rig.llm.script(stall("STALLED-ONE"));
		const tui = await rig.start();
		await submit(tui, "first");
		await tui.waitFor("the run streaming", (s) => s.includes("STAL"));
		await submit(tui, "second");
		await submit(tui, "third");
		const queue = await tui.waitFor("two queued messages", (s) => s.includes("Na fila · 2"));
		expect(squash(queue)).toContain("shift+← editar · shift+⌫ × excluir · ctrl+⏎ enviar agora");
		expect(squash(queue)).toMatch(/1 second no próximo passo/);
		expect(squash(queue)).toMatch(/2 third no próximo passo/);
		tui.type(SHIFT_BACKSPACE);
		const dropped = await tui.waitFor("one message left", (s) => s.includes("Na fila · 1"));
		expect(dropped).not.toContain("third  ");
		expect(squash(dropped)).toMatch(/1 second no próximo passo/);
		tui.keys("S-Left");
		const restored = await tui.waitFor("the queue back in the editor", (s) =>
			s.includes("Restored 1 queued message"),
		);
		expect(restored).not.toContain("Na fila");
		expect(restored).toMatch(/❯ second/);
		expect(rig.llm.turns()).toHaveLength(1);
	});

	test("H11 ctrl+q queues a follow-up ('ao terminar'); at 48 columns without color the view still fits", async () => {
		rig.llm.script(stall("STALLED-ONE"));
		const tui = await rig.start({ cols: 48, rows: 24, env: { NO_COLOR: "1" } });
		await submit(tui, "first");
		await tui.waitFor("the run streaming", (s) => s.includes("STAL"));
		tui.type("later");
		await tui.waitFor("the text in the editor", (s) => s.includes("❯ later"));
		tui.keys("C-q");
		const screen = await tui.waitFor(
			"the follow-up in the queue",
			(s) => s.includes("Na fila · 1") && s.includes("ao terminar"),
		);
		expect(squash(screen)).toMatch(/1 later ao terminar/);
		expect(fits(screen, 48)).toBe(true);
	});

	test("H11 ctrl+enter sends the queued message now: the stalled run is interrupted and the queued prompt is answered", async () => {
		rig.llm.script(stall("STALLED-ONE"), reply("SECOND-DONE"));
		const tui = await rig.start();
		await submit(tui, "first");
		await tui.waitFor("the run streaming", (s) => s.includes("STAL"));
		await submit(tui, "second");
		await tui.waitFor("the queued message", (s) => s.includes("Na fila · 1"));
		tui.type(CTRL_ENTER);
		const screen = await tui.waitFor("the queued prompt answered", (s) => s.includes("SECOND-DONE") && settled(s));
		expect(screen).toContain("interrompido por você");
		expect(screen).not.toContain("Na fila");
		expect(lastUserText(rig.llm.turns()[1] as NonNullable<ReturnType<typeof rig.llm.turns>[0]>)).toBe("second");
	});

	test("H11 failure: shift+backspace and shift+left with nothing queued change nothing", async () => {
		rig.llm.script(reply("ANSWER-ONE"));
		const tui = await rig.start();
		await submit(tui, "first");
		await tui.waitFor("the answer", (s) => s.includes("ANSWER-ONE") && settled(s));
		tui.type("draft text");
		await tui.waitFor("the draft", (s) => s.includes("❯ draft text"));
		tui.type(SHIFT_BACKSPACE);
		tui.keys("S-Left");
		// A barrier: the app only echoes this after it handled the two keys above.
		tui.type("!");
		const screen = await tui.waitFor(
			"the barrier char",
			(s) => s.includes("❯ draft text!") || s.includes("❯ draft tex!"),
		);
		expect(screen).not.toContain("Na fila");
		expect(screen).not.toContain("Restored");
		expect(rig.llm.turns()).toHaveLength(1);
	});
});

describe("footer and footer.stats", () => {
	const STATS = /↑\d+ ↓\d+ [\d.]+%\/64k m1/;

	describe("stats on", () => {
		const rig = useUiRig({ settings: { footer: { stats: true } } });
		test("H12 footer.stats turns the statistics line on: tokens, context share and model", async () => {
			rig.llm.script(reply("R1"));
			const tui = await rig.start();
			await submit(tui, "hi");
			const screen = await tui.waitFor("the stats line", (s) => STATS.test(s) && settled(s));
			expect(screen).toContain("⏵ ask");
		});
	});

	describe("stats off (default)", () => {
		const rig = useUiRig();
		test("H12 failure: without the setting the footer shows only the extension statuses, no statistics line", async () => {
			rig.llm.script(reply("R1"));
			const tui = await rig.start({ cols: 48, rows: 24, env: { NO_COLOR: "1" } });
			await submit(tui, "hi");
			const screen = await tui.waitFor("the answer", (s) => s.includes("R1") && settled(s));
			expect(screen).not.toMatch(STATS);
			expect(screen).toContain("⏵ ask");
			expect(fits(screen, 48)).toBe(true);
		});
	});
});

describe("status-line", () => {
	describe("a command with two rows", () => {
		const rig = useUiRig({ settings: { statusLine: { type: "command", command: "printf 'ROW-A\\nROW-B\\n'" } } });
		test("H13 the command's rows replace the default HUD under the editor", async () => {
			const tui = await rig.start();
			const screen = await tui.waitFor("both rows", (s) => s.includes("ROW-A") && s.includes("ROW-B"));
			expect(screen).not.toContain("Fake m1 (medium)");
			expect(rig.llm.requests).toHaveLength(0);
		});
	});

	describe("the default", () => {
		const rig = useUiRig();
		test("H13 without a statusLine setting the built-in HUD shows the model, the context bar and the turn totals", async () => {
			rig.llm.script(reply("R1"));
			const tui = await rig.start();
			await submit(tui, "hi");
			const screen = await tui.waitFor(
				"the HUD after a turn",
				(s) => s.includes("R1") && /↓ \d+ ↑ \d+/.test(s) && settled(s),
			);
			expect(squash(screen)).toContain("Status");
			expect(squash(screen)).toContain("Fake m1 (medium)");
			expect(squash(screen)).toMatch(/ctx .* 0%/);
		});
	});

	describe("a failing command", () => {
		const rig = useUiRig({ settings: { statusLine: { type: "command", command: "echo STATUS-BROKE >&2; exit 3" } } });
		test("H13 failure: the command's failure shows as an error count in the footer; the app keeps working", async () => {
			rig.llm.script(reply("R1"));
			const tui = await rig.start();
			await submit(tui, "hi");
			const screen = await tui.waitFor(
				"the answer and the error count",
				(s) => s.includes("R1") && s.includes("✕ 1 erro"),
			);
			expect(screen).not.toContain("Fake m1 (medium)");
		});
	});

	describe("an empty command", () => {
		const rig = useUiRig({ settings: { statusLine: { type: "command", command: "" } } });
		test("H13 failure: an empty command turns the status line off (no HUD, no error)", async () => {
			rig.llm.script(reply("R1"));
			const tui = await rig.start();
			await submit(tui, "hi");
			const screen = await tui.waitFor("the answer", (s) => s.includes("R1") && settled(s));
			expect(screen).not.toContain("Fake m1 (medium)");
			expect(screen).not.toContain("✕");
		});
	});
});
