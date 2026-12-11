// The cards `hook-message-view` draws for the harness messages that used to be plain text: Stop and async hooks
// (`⚑ hook`), the completion gate (`⚑ gate`), background subagents (`⇄ subagente`) and finished runs (a shell card).
// Only the display changes: the request that follows must still carry the original text.
import { describe, expect, test } from "vitest";
import { httpError, lastUserText, reply, toolCall, toolResults, userTexts } from "../support/fake-llm.ts";
import type { Sandbox } from "../support/sandbox.ts";
import { NO_RECOVERY } from "../support/sandbox.ts";
import type { Tui } from "../support/tmux.ts";
import { ALLOW_MUTATIONS } from "../tools/helpers.ts";
import { fits, settled, squash, submit, useUiRig } from "./helpers.ts";

const COLORLESS = { NO_COLOR: "1" };
type Turns = ReturnType<ReturnType<typeof useUiRig>["llm"]["turns"]>;

/** The agent's request texts that mention `needle`, after the whole run. */
const mentions = (turns: Turns, needle: string): string[] =>
	turns.flatMap((turn) => userTexts(turn)).filter((text) => text.includes(needle));

/** A Stop hook that blocks exactly once with `reason`, then lets the agent stop. */
function stopHookOnce(box: Sandbox, reason: string): void {
	box.setSettings({ hooks: { Stop: [{ hooks: [{ type: "command", command: "sh stop.sh" }] }] } });
	box.write("block.json", JSON.stringify({ decision: "block", reason }));
	box.write(
		"stop.sh",
		"#!/bin/sh\ncat >/dev/null\nif [ -f stopped.flag ]; then exit 0; fi\ntouch stopped.flag\ncat block.json\n",
	);
}

/** Shell lines that hold a fixture until the test writes the work dir's `go` file (bounded at 20 s). A wake that
 * lands before the agent's next request is folded into it as a steer (`sendMessage` default), so the second answer
 * would never come: the test releases the fixture only after the first run has settled. */
const AWAIT_GO = "for i in $(seq 1 400); do [ -f go ] && break; sleep 0.05; done";

/** A PostToolUse(Bash) hook in the background that exits 2 with `message` on stderr once `go` exists: it wakes the agent. */
function rewakeHook(box: Sandbox, message: string): void {
	box.setSettings({
		...ALLOW_MUTATIONS,
		hooks: {
			PostToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "sh async.sh", asyncRewake: true }] }],
		},
	});
	box.write("async.sh", `#!/bin/sh\ncat >/dev/null\n${AWAIT_GO}\ncat >&2 <<'MSG'\n${message}\nMSG\nexit 2\n`);
}

/** Submits `prompt`, waits until the first run settled on `first`, then releases the fixture with the `go` file. */
async function firstRunThenRelease(tui: Tui, box: Sandbox, prompt: string, first: string): Promise<void> {
	await submit(tui, prompt);
	await tui.waitFor("the first run settled", (s) => s.includes(first) && settled(s));
	box.write("go", "");
}

/** 1-based screen cell of the first occurrence of `needle`, for a mouse click. */
function cellOf(screen: string, needle: string): { col: number; row: number } {
	const lines = screen.split("\n");
	const index = lines.findIndex((l) => l.includes(needle));
	if (index < 0) throw new Error(`"${needle}" is not on the screen:\n${screen}`);
	return { col: (lines[index] as string).indexOf(needle) + 1, row: index + 1 };
}

const clickOn = (tui: Tui, screen: string, needle: string): void => {
	const { col, row } = cellOf(screen, needle);
	tui.click(col, row);
};

describe("claude-stop-hook card", () => {
	const rig = useUiRig();
	const REASON = "[lint@x] STOP-REASON\nline two\nline three";

	test("I4-1 a blocking Stop hook is a card (⚑ hook · atenção · name · reason · ao parar); alt+o opens and closes it; the model gets the raw reason", async () => {
		stopHookOnce(rig.box, REASON);
		rig.llm.script(reply("FIRST-STOP"), reply("SECOND-STOP"));
		const tui = await rig.start({ rows: 40 });
		await submit(tui, "go");
		const closed = await tui.waitFor(
			"the card and the second answer",
			(s) => s.includes("SECOND-STOP") && settled(s),
		);
		expect(squash(closed)).toMatch(/⚑ hook · atenção · lint · STOP-REASON · ao parar alt\+o abre · \d\d:\d\d/);
		expect(closed).not.toContain("line two");
		tui.keys("M-o");
		const open = await tui.waitFor("the detail", (s) => s.includes("│ line three"));
		expect(open).toContain("│ line two");
		expect(squash(open)).toContain("alt+o fecha");
		tui.keys("M-o");
		const again = await tui.waitFor("the detail gone", (s) => !s.includes("│ line two") && s.includes("alt+o abre"));
		expect(again).toContain("SECOND-STOP");
		// Display only: the request after the hook carries the original multi-line reason.
		const turns = rig.llm.turns();
		expect(turns).toHaveLength(2);
		expect(lastUserText(turns[1] as NonNullable<(typeof turns)[number]>)).toContain(REASON);
	});

	test("I4-2 a left click on the card opens and closes only that card, with no global notice", async () => {
		stopHookOnce(rig.box, REASON);
		rig.llm.script(reply("FIRST-STOP"), reply("SECOND-STOP"));
		const tui = await rig.start({ rows: 40 });
		await submit(tui, "go");
		const closed = await tui.waitFor("the card", (s) => s.includes("SECOND-STOP") && settled(s));
		clickOn(tui, closed, "⚑ hook");
		const open = await tui.waitFor("the detail", (s) => s.includes("│ line three"));
		expect(squash(open)).toContain("alt+o fecha");
		expect(open).not.toContain("Tool output: expanded");
		clickOn(tui, open, "⚑ hook");
		await tui.waitFor("the detail gone", (s) => !s.includes("│ line two") && s.includes("alt+o abre"));
	});

	test("I4-3 at 48 columns without color the card fits and keeps state, name and key hint", async () => {
		stopHookOnce(rig.box, REASON);
		rig.llm.script(reply("FIRST-STOP"), reply("SECOND-STOP"));
		const tui = await rig.start({ cols: 48, rows: 40, env: COLORLESS });
		await submit(tui, "go");
		const screen = await tui.waitFor("the card", (s) => s.includes("SECOND-STOP") && settled(s));
		expect(squash(screen)).toMatch(/⚑ hook · atenção · lint… alt\+o abre/);
		expect(fits(screen, 48)).toBe(true);
		tui.keys("M-o");
		expect(fits(await tui.waitFor("the detail", (s) => s.includes("│ line three")), 48)).toBe(true);
	});

	test("I4-4 failure: a Stop reason that starts with an error word is a ✕ card (falhou) and still reaches the model", async () => {
		const failed = "error: STOP-LINT-FAILED\nsee the log";
		stopHookOnce(rig.box, failed);
		rig.llm.script(reply("FIRST-STOP"), reply("SECOND-STOP"));
		const tui = await rig.start({ rows: 40 });
		await submit(tui, "go");
		const screen = await tui.waitFor("the card", (s) => s.includes("SECOND-STOP") && settled(s));
		expect(squash(screen)).toMatch(/⚑ hook · falhou · error: STOP-LINT-FAILED · ao parar/);
		expect(screen).not.toContain("atenção");
		const turns = rig.llm.turns();
		expect(lastUserText(turns[1] as NonNullable<(typeof turns)[number]>)).toContain(failed);
	});
});

describe("claude-async-hook card", () => {
	const rig = useUiRig();

	test("I4-5 an asyncRewake hook that exits 2 wakes the agent with a card (assíncrono); alt+o opens the detail; the model gets the raw text", async () => {
		rewakeHook(rig.box, "ASYNC-ATTENTION\nsecond detail line");
		rig.llm.script(toolCall("bash", { command: "echo hi" }), reply("FIRST-ASYNC"), reply("SECOND-ASYNC"));
		const tui = await rig.start({ rows: 40 });
		await firstRunThenRelease(tui, rig.box, "go", "FIRST-ASYNC");
		const closed = await tui.waitFor("the card and the wake answer", (s) => s.includes("SECOND-ASYNC") && settled(s));
		expect(squash(closed)).toMatch(/⚑ hook · atenção · ASYNC-ATTENTION · assíncrono alt\+o abre/);
		tui.keys("M-o");
		const open = await tui.waitFor("the detail", (s) => s.includes("│ second detail line"));
		expect(squash(open)).toContain("alt+o fecha");
		expect(
			mentions(rig.llm.turns(), "Async hook requested attention (exit 2):\nASYNC-ATTENTION\nsecond detail line"),
		).toHaveLength(1);
	});

	test("I4-6 failure: a rewake message that reads as an error is a ✕ card (falhou), at 48 columns too", async () => {
		rewakeHook(rig.box, "error: ASYNC-LINT-BROKE\ndetail two");
		rig.llm.script(toolCall("bash", { command: "echo hi" }), reply("FIRST-ASYNC"), reply("SECOND-ASYNC"));
		const tui = await rig.start({ cols: 48, rows: 40, env: COLORLESS });
		await firstRunThenRelease(tui, rig.box, "go", "FIRST-ASYNC");
		const screen = await tui.waitFor("the card", (s) => s.includes("SECOND-ASYNC") && settled(s));
		expect(squash(screen)).toMatch(/⚑ hook · falhou · error… alt\+o abre/);
		expect(fits(screen, 48)).toBe(true);
		expect(
			mentions(rig.llm.turns(), "Async hook requested attention (exit 2):\nerror: ASYNC-LINT-BROKE"),
		).toHaveLength(1);
	});
});

describe("completion-gate card", () => {
	const rig = useUiRig({ settings: ALLOW_MUTATIONS });
	const WRITE_A = toolCall("write", { path: "a.ts", content: "export const a = 1;\n" });

	test("I4-7 an edit with no check ends in a ⚑ gate card (atenção · 1 arquivo editado); alt+o lists the file; the model gets the gate text", async () => {
		rig.llm.script(WRITE_A, reply("FIRST-GATE"), reply("SECOND-GATE"));
		const tui = await rig.start({ rows: 40 });
		await submit(tui, "go");
		const closed = await tui.waitFor("the card", (s) => s.includes("SECOND-GATE") && settled(s));
		expect(squash(closed)).toMatch(/⚑ gate · atenção · 1 arquivo editado, nenhum check dep\w*… alt\+o abre/);
		clickOn(tui, closed, "⚑ gate");
		const open = await tui.waitFor("the detail", (s) => s.includes("│ a.ts"));
		expect(squash(open)).toContain("pedido ao agente: rodar os checks e reportar");
		const turns = rig.llm.turns();
		expect(turns).toHaveLength(3);
		expect(lastUserText(turns[2] as NonNullable<(typeof turns)[number]>)).toContain(
			"Completion gate: code was edited this turn (a.ts) and no check passed after the last edit.",
		);
	});

	test("I4-8 at 48 columns the title is cut with an ellipsis and every line fits; a passing check draws no card", async () => {
		rig.llm.script(WRITE_A, reply("FIRST-GATE"), reply("SECOND-GATE"));
		const tui = await rig.start({ cols: 48, rows: 40, env: COLORLESS });
		await submit(tui, "go");
		const screen = await tui.waitFor("the card", (s) => s.includes("SECOND-GATE") && settled(s));
		expect(squash(screen)).toMatch(/⚑ gate · atenção · 1 ar… alt\+o abre/);
		expect(fits(screen, 48)).toBe(true);
	});

	test("I4-9 failure: with a passing check after the edit there is no gate card and no extra turn", async () => {
		rig.llm.script(
			toolCall("write", { path: "a.js", content: "console.log(1);\n" }),
			toolCall("bash", { command: "node --check a.js" }),
			reply("DONE-AFTER-CHECK"),
		);
		const tui = await rig.start({ rows: 40 });
		await submit(tui, "go");
		const screen = await tui.waitFor("the answer", (s) => s.includes("DONE-AFTER-CHECK") && settled(s));
		expect(screen).not.toContain("⚑ gate");
		expect(rig.llm.turns()).toHaveLength(3);
	});
});

describe("subagent-background card", () => {
	const rig = useUiRig({ settings: ALLOW_MUTATIONS });
	const CALL = toolCall("subagent", { agent: "general-purpose", task: "CHILD-TASK do it" });
	const isChild = (r: Parameters<typeof userTexts>[0]) =>
		userTexts(r).some((t) => t.includes("CHILD-TASK")) && toolResults(r).length === 0;

	test("I4-10 a finished background subagent is a ⇄ card (concluído · agent · 1 turno); alt+o opens the report; the model gets the run text", async () => {
		rig.llm.route((r) => (isChild(r) ? reply("CHILD-ANSWER-42") : undefined));
		rig.llm.script(CALL, reply("FIRST-SUB"), reply("SECOND-SUB"));
		const tui = await rig.start({ rows: 40 });
		await submit(tui, "go");
		const closed = await tui.waitFor("the card", (s) => s.includes("SECOND-SUB") && settled(s));
		expect(squash(closed)).toMatch(/⇄ subagente · concluído · general-purpose · 1 turno alt\+o abre/);
		tui.keys("M-o");
		const open = await tui.waitFor("the report", (s) => s.includes("CHILD-ANSWER-42"));
		expect(squash(open)).toContain("alt+o fecha");
		const [text] = mentions(rig.llm.turns(), "Background subagent run");
		expect(text).toMatch(/^Background subagent run bg-\w+ \(general-purpose\) done after 1 turns\./);
		expect(text).toContain("CHILD-ANSWER-42");
	});

	test("I4-11 failure: a child that hits a provider error is a ✕ card (falhou), at 48 columns too", async () => {
		rig.box.setSettings({ ...ALLOW_MUTATIONS, ...NO_RECOVERY });
		rig.llm.route((r) => (isChild(r) ? httpError(500, "CHILD-BROKE") : undefined));
		rig.llm.script(CALL, reply("FIRST-SUB"), reply("SECOND-SUB"));
		const tui = await rig.start({ cols: 48, rows: 40, env: { ...COLORLESS, NYCODE_SUBAGENT_RESPAWN: "0" } });
		await submit(tui, "go");
		const screen = await tui.waitFor("the card", (s) => s.includes("SECOND-SUB") && settled(s));
		expect(squash(screen)).toMatch(/⇄ subagente · falhou · … alt\+o abre/);
		expect(fits(screen, 48)).toBe(true);
		expect(mentions(rig.llm.turns(), "failed after 1 turns")).toHaveLength(1);
	});
});

describe("run-finished card", () => {
	const rig = useUiRig({ settings: ALLOW_MUTATIONS });
	const START = (command: string) =>
		toolCall("run", { action: "start", command: `${AWAIT_GO}; ${command}`, name: "mybuild", await: true });

	test("I4-12 an awaited run that ends 0 is a shell card (Bash · OK · name) with its output; the model gets the Run terminou text", async () => {
		rig.llm.script(START("echo RUN-OUT-1"), reply("FIRST-RUN"), reply("SECOND-RUN"));
		const tui = await rig.start({ rows: 40 });
		await firstRunThenRelease(tui, rig.box, "go", "FIRST-RUN");
		const screen = await tui.waitFor("the card", (s) => s.includes("SECOND-RUN") && settled(s));
		expect(squash(screen)).toMatch(/▸ Bash · OK · mybuild \d\d:\d\d ▎ RUN-OUT-1/);
		const [text] = mentions(rig.llm.turns(), "Run terminou:");
		expect(text).toMatch(/\[shell\] done exit 0 · [\d:]+ · mybuild · aguardado/);
		expect(text).toContain("RUN-OUT-1");
	});

	test("I4-13 failure: exit 3 is an Erro 3 card; alt+o and a click open the long output and close it again, at 48 columns", async () => {
		rig.llm.script(START("seq 1 30; echo BOOM >&2; exit 3"), reply("FIRST-RUN"), reply("SECOND-RUN"));
		const tui = await rig.start({ cols: 48, rows: 50, env: COLORLESS });
		await firstRunThenRelease(tui, rig.box, "go", "FIRST-RUN");
		const closed = await tui.waitFor("the card", (s) => s.includes("SECOND-RUN") && settled(s));
		expect(squash(closed)).toMatch(/▸ Bash · Erro 3 · mybuild/);
		expect(closed).toContain("BOOM");
		expect(closed).not.toMatch(/▎ {3}12$/m);
		expect(squash(closed)).toContain("15 acima");
		expect(fits(closed, 48)).toBe(true);
		clickOn(tui, closed, "▸ Bash");
		const open = await tui.waitFor("the full output", (s) => /▎ {3}12$/m.test(s));
		expect(fits(open, 48)).toBe(true);
		clickOn(tui, open, "▸ Bash");
		await tui.waitFor("the output cut again", (s) => !/▎ {3}12$/m.test(s) && s.includes("15 acima"));
		const [text] = mentions(rig.llm.turns(), "Run terminou:");
		expect(text).toMatch(/\[shell\] failed exit 3 · [\d:]+ · mybuild · aguardado/);
	});
});
