// The transcript as drawn by `ui-visual` (transcript-rendering): tool rows, collapse and expand (app.tools.expand),
// the /transcript viewer, the working indicator and the header, plus `hook-msgs` and `chat-margin` on the same screen.
import { describe, expect, test } from "vitest";
import { lastUserText, reply, stall, toolCall } from "../support/fake-llm.ts";
import { ALLOW_MUTATIONS } from "../tools/helpers.ts";
import { command, fits, openRig, settled, squash, submit, useUiRig } from "./helpers.ts";

const THIRTY_LINES = `${Array.from({ length: 30 }, (_, i) => `l${i + 1}`).join("\n")}\n`;

describe("tool rows and app.tools.expand (ui-visual)", () => {
	const rig = useUiRig();

	test("H6 a tool result is one collapsed row; alt+o expands the output and alt+o again collapses it", async () => {
		rig.box.write("data.txt", THIRTY_LINES);
		rig.llm.script(toolCall("read", { path: "data.txt" }, "reading it"), reply("DONE-READING"));
		const tui = await rig.start({ rows: 50 });
		await submit(tui, "read data");
		const collapsed = await tui.waitFor("the collapsed row", (s) => s.includes("DONE-READING") && settled(s));
		expect(squash(collapsed)).toMatch(/○ read · data\.txt · 31 linhas/);
		expect(collapsed).not.toContain("│ 30 l30");
		tui.keys("M-o");
		const expanded = await tui.waitFor("the expanded output", (s) => s.includes("│ 30 l30"));
		expect(expanded).toContain("Tool output: expanded");
		expect(expanded).toContain("│  1 l1");
		tui.keys("M-o");
		const again = await tui.waitFor("collapsed again", (s) => s.includes("Tool output: collapsed"));
		expect(again).not.toContain("│ 30 l30");
	});

	test("H6 failure: a failing tool shows its error in the row, at 48 columns without color, and the run goes on", async () => {
		rig.llm.script(toolCall("read", { path: "nope.txt" }), reply("AFTER-ERR"));
		const tui = await rig.start({ cols: 48, rows: 30, env: { NO_COLOR: "1" } });
		await submit(tui, "go");
		const screen = await tui.waitFor(
			"the error row and the next answer",
			(s) => s.includes("AFTER-ERR") && settled(s),
		);
		expect(squash(screen)).toMatch(/read · erro · nope\.txt/);
		expect(screen).toContain("ENOENT");
		expect(fits(screen, 48)).toBe(true);
		expect(rig.llm.turns()).toHaveLength(2);
	});
});

describe("transcript-rendering: renderers, working indicator and header", () => {
	const rig = useUiRig({ settings: ALLOW_MUTATIONS });

	test("H8 the header names the app and the hints; while a run streams the editor border shows the working indicator", async () => {
		rig.llm.script(stall("STALLING-TEXT"));
		const tui = await rig.start();
		const idleScreen = await tui.waitFor("the header", (s) =>
			/nycode \d+\.\d+\.\d+ \? atalhos \/ comandos ! shell/.test(squash(s)),
		);
		expect(idleScreen).not.toContain("esc interrompe");
		await submit(tui, "work please");
		const working = await tui.waitFor(
			"the working indicator and the streamed prefix",
			(s) => /escrevendo · \d+s/.test(s) && s.includes("esc interrompe") && s.includes("STAL"),
		);
		// stall() streams a prefix of the text, then holds the connection open.
		expect(working).toContain("STAL");
	});

	test("H8 write and bash calls draw their own rows: the file name, the command and its output", async () => {
		rig.llm.script(
			toolCall("write", { path: "out.txt", content: "written\n" }),
			toolCall("bash", { command: "echo RENDER-OUT; exit 3" }),
			reply("ALL-DONE"),
		);
		const tui = await rig.start({ cols: 48, rows: 40 });
		await submit(tui, "do both");
		const screen = await tui.waitFor("the final answer", (s) => s.includes("ALL-DONE") && settled(s));
		expect(squash(screen)).toMatch(/write · out\.txt/);
		expect(squash(screen)).toMatch(/Bash · Erro 3 · echo RENDER-OUT/);
		expect(screen).toContain("RENDER-OUT");
		expect(fits(screen, 48)).toBe(true);
	});

	// Defect found by this suite (BUG-J): since #582 the Markdown sanitizer for decoded references also dropped the lone
	// ESC of a transformer's color, so the mark showed as "[38;5;141m❯[39m".
	test("H8 the user's message row carries the ❯ mark without a stray color code (BUG-J)", async () => {
		rig.llm.script(reply("R1 assistant answer"));
		const tui = await rig.start();
		await submit(tui, "hi there");
		const screen = await tui.waitFor("the answer", (s) => s.includes("R1 assistant answer") && settled(s));
		const row = screen.split("\n").find((l) => l.includes("hi there") && l.includes("❯"));
		expect(row, screen).toBeDefined();
		// The mark is colored by the transcript's own SGR; a lost ESC leaves its parameters on screen as text.
		expect(row).not.toMatch(/\[\d+(;\d+)*m/);
	});
});

describe("/transcript viewer", () => {
	const rig = useUiRig();

	test("H7 ctrl+o opens the scrollable transcript, ctrl+e shows everything, ? helps and q closes it", async () => {
		rig.box.write("data.txt", THIRTY_LINES);
		rig.llm.script(toolCall("read", { path: "data.txt" }, "reading it"), reply("DONE-READING"));
		const tui = await rig.start({ rows: 50 });
		await submit(tui, "read data");
		await tui.waitFor("the answer", (s) => s.includes("DONE-READING") && settled(s));
		tui.keys("C-o");
		const view = await tui.waitFor("the viewer", (s) => s.includes("Transcrição ? ajuda · q fecha"));
		for (const part of ["Você", "read data", "Assistente", "Chamada: read", "Resultado: read", "DONE-READING"]) {
			expect(view).toContain(part);
		}
		expect(view).toContain("… +19 linhas (Ctrl+E mostra tudo)");
		tui.keys("C-e");
		await tui.waitFor("the full result", (s) => s.includes("l30") && !s.includes("Ctrl+E mostra tudo"));
		tui.type("?");
		await tui.waitFor("the help", (s) => s.includes("q / Esc / Ctrl+C / Ctrl+O"));
		tui.keys("x");
		await tui.waitFor("back to the viewer", (s) => !s.includes("q / Esc / Ctrl+C / Ctrl+O"));
		tui.type("q");
		await tui.waitFor("the viewer closed", (s) => !s.includes("Transcrição ? ajuda") && settled(s));
	});

	test("H7 failure: /transcript on an empty conversation says so and opens nothing", async () => {
		const tui = await rig.start({ cols: 48, rows: 24 });
		await command(tui, "/transcript");
		const screen = await tui.waitFor("the notice", (s) => s.includes("A conversa ainda está vazia."));
		expect(screen).not.toContain("Transcrição ? ajuda");
		expect(fits(screen, 48)).toBe(true);
	});
});

describe("hook-msgs", () => {
	const rig = useUiRig();
	const STOP_ONCE =
		'#!/bin/sh\ncat >/dev/null\nif [ -f stopped.flag ]; then exit 0; fi\ntouch stopped.flag\necho \'{"decision":"block","reason":"STOP-HOOK-REASON"}\'\n';
	const stopHook = (script: string) => ({
		hooks: { Stop: [{ hooks: [{ type: "command", command: `sh ${script}` }] }] },
	});

	test("H9 a Stop hook that blocks shows as a hook row (state, reason, event) and its reason reaches the model", async () => {
		rig.box.setSettings(stopHook("stop.sh"));
		rig.box.write("stop.sh", STOP_ONCE);
		rig.llm.script(reply("FIRST-STOP"), reply("SECOND-STOP"));
		const tui = await rig.start({ cols: 48, rows: 30, env: { NO_COLOR: "1" } });
		await submit(tui, "go");
		const screen = await tui.waitFor("the second answer", (s) => s.includes("SECOND-STOP") && settled(s));
		expect(squash(screen)).toMatch(/⚑ hook · atenção · STOP-HOOK-REASON/);
		expect(fits(screen, 48)).toBe(true);
		expect(lastUserText(rig.llm.turns()[1] as NonNullable<ReturnType<typeof rig.llm.turns>[0]>)).toContain(
			"STOP-HOOK-REASON",
		);
	});

	test("H9 failure: a Stop hook that crashes draws no hook row, shows the error count in the footer and the run finishes", async () => {
		rig.box.setSettings(stopHook("bad.sh"));
		rig.box.write("bad.sh", "#!/bin/sh\ncat >/dev/null\necho HOOK-BROKE-STDERR >&2\nexit 1\n");
		rig.llm.script(reply("FIRST-STOP"), reply("NEXT-TURN"));
		const tui = await rig.start();
		await submit(tui, "go");
		const screen = await tui.waitFor(
			"the error indicator",
			(s) => s.includes("FIRST-STOP") && s.includes("✕ 1 erro"),
		);
		expect(screen).not.toContain("⚑ hook");
		await submit(tui, "again");
		await tui.waitFor("the next turn", (s) => s.includes("NEXT-TURN"));
		expect(rig.llm.turns()).toHaveLength(2);
	});
});

describe("sticky-prompt (fullscreen)", () => {
	const rig = useUiRig();
	const answer = (tag: string) => Array.from({ length: 60 }, (_, i) => `${tag} ${i + 1}`).join("\n");
	const occurrences = (screen: string, needle: string) => screen.split(needle).length - 1;
	/** The sticky prompt draws two rows over the top of the transcript: the "▎ você · HH:MM" label, then the prompt. */
	const floating = (screen: string) => screen.split("\n").slice(0, 2);

	// Defects found by this suite: the matcher missed the newest prompt (BUG-K) and the overlay stayed one column wide
	// in the top-left corner (BUG-L), so nothing readable floated.
	test("H14 scrolled up past the prompt, two floating rows at the top repeat the user's prompt (BUG-K, BUG-L)", async () => {
		rig.llm.script(reply(answer("line")));
		const tui = await rig.start({ rows: 24 });
		await submit(tui, "STICKY-PROMPT-ONE");
		await tui.waitFor("the end of the answer", (s) => s.includes("line 60") && settled(s));
		tui.keys("PageUp", "PageUp");
		const scrolled = await tui.waitFor("scrolled up", (s) => s.includes("voltar ao fim"));
		expect(scrolled).not.toContain("line 60");
		const [label, prompt] = floating(scrolled);
		expect(label, scrolled).toMatch(/^ +▎ você · \d\d:\d\d/);
		expect(prompt, scrolled).toMatch(/^ +❯ STICKY-PROMPT-ONE /);
	});

	test("H14 with two prompts the floating rows repeat the newest prompt above the window, not an older one (BUG-K)", async () => {
		rig.llm.script(reply(answer("one")), reply(answer("two")));
		const tui = await rig.start({ rows: 24 });
		await submit(tui, "STICKY-PROMPT-ONE");
		await tui.waitFor("the first answer", (s) => s.includes("one 60") && settled(s));
		await submit(tui, "STICKY-PROMPT-TWO");
		await tui.waitFor("the second answer", (s) => s.includes("two 60") && settled(s));
		tui.keys("PageUp", "PageUp");
		const scrolled = await tui.waitFor("scrolled up", (s) => s.includes("voltar ao fim"));
		expect(floating(scrolled)[1], scrolled).toMatch(/^ +❯ STICKY-PROMPT-TWO /);
	});

	test("H14 failure: with the prompt still in view nothing floats over it (the prompt shows once)", async () => {
		rig.llm.script(reply("SHORT-ANSWER"));
		const tui = await rig.start({ rows: 24 });
		await submit(tui, "STICKY-PROMPT-TWO");
		const screen = await tui.waitFor("the answer", (s) => s.includes("SHORT-ANSWER") && settled(s));
		expect(occurrences(screen, "STICKY-PROMPT-TWO")).toBe(1);
	});
});

describe("chat-margin", () => {
	test("H10 outputPad 1 (default) indents the user row and the answer by the margin; outputPad 0 removes it", async () => {
		const indents: Record<string, number[]> = {};
		for (const pad of [1, 0]) {
			const rig = await openRig({ settings: { outputPad: pad } });
			try {
				rig.llm.script(reply("R1 assistant answer"));
				const tui = await rig.start();
				await submit(tui, "hi there");
				const screen = await tui.waitFor("the answer", (s) => s.includes("R1 assistant answer") && settled(s));
				const lead = (needle: string) => (screen.split("\n").find((l) => l.includes(needle)) ?? "").search(/\S/);
				indents[String(pad)] = [lead("hi there"), lead("R1 assistant answer")];
			} finally {
				await rig.dispose();
			}
		}
		const [userPadded, answerPadded] = indents["1"] as number[];
		const [userFlat, answerFlat] = indents["0"] as number[];
		expect(answerPadded).toBeGreaterThan(answerFlat as number);
		expect(userPadded).toBeGreaterThan(userFlat as number);
	});
});
