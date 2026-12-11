// The `ui` extension's commands in the TUI (/diff, /rename, /handoff, /btw and its variations) and /context
// (context-usage): the happy path and a failure that shows on screen, with the model calls they make.
import { describe, expect, test } from "vitest";
import { httpError, lastUserText, reply, systemText, userTexts } from "../support/fake-llm.ts";
import { NO_RECOVERY } from "../support/sandbox.ts";
import type { Tui } from "../support/tmux.ts";
import { command, fits, settled, squash, submit, useUiRig } from "./helpers.ts";

const HANDOFF_SYSTEM = "You prepare a clean session handoff brief";

/** One finished turn so there is a conversation to hand off or ask about. */
async function firstTurn(tui: Tui): Promise<void> {
	await submit(tui, "hello");
	await tui.waitFor("the first reply", (s) => s.includes("FIRST-ANSWER") && settled(s));
}

describe("/diff (ui)", () => {
	const rig = useUiRig({ git: true });

	test("H1 lists the changed files, opens one, and a comment goes to the editor and from there to the model", async () => {
		rig.box.write("README.md", "# changed\nline2\n");
		rig.box.write("new.txt", "x\n");
		rig.llm.script(reply("REVIEW-ACK"));
		const tui = await rig.start();
		await command(tui, "/diff");
		const list = await tui.waitFor("the file list", (s) => s.includes("Mudanças") && s.includes("new.txt novo"));
		expect(squash(list)).toContain("2 arquivos · +3 −1");
		tui.keys("Enter");
		await tui.waitFor("the diff of README.md", (s) => s.includes("+# changed") && s.includes("-# e2e fixture"));
		// The cursor starts on the first line of the diff; the commentable line "+# changed" is the 7th.
		tui.keys("Down", "Down", "Down", "Down", "Down", "Down", "c");
		await tui.waitFor("the comment prompt", (s) => s.includes("comentar README.md:1 ›"));
		tui.type("fix this");
		await tui.waitFor("the comment text", (s) => s.includes("comentar README.md:1 › fix this"));
		tui.keys("Enter");
		await tui.waitFor("the comment marker", (s) => /●\s+\+# changed/.test(s));
		tui.keys("Escape");
		await tui.waitFor("back to the list", (s) => s.includes("Mudanças") && !s.includes("+# changed"));
		tui.keys("Escape");
		const screen = await tui.waitFor(
			"the review in the editor",
			(s) => s.includes("Comentários da revisão (/diff):") && s.includes("`README.md:1` — fix this"),
		);
		expect(squash(screen)).toContain("1 comentário foram para o editor");
		tui.keys("Enter");
		await tui.waitFor("the reply", (s) => s.includes("REVIEW-ACK"));
		const prompt = lastUserText(rig.llm.turns()[0] as NonNullable<ReturnType<typeof rig.llm.turns>[0]>);
		expect(prompt).toContain("`README.md:1` — fix this");
		expect(prompt).toContain("> # changed");
	});

	test("H1 the file list fits 48 columns and Esc closes it without touching the editor", async () => {
		rig.box.write("README.md", "# changed\nline2\n");
		rig.box.write("a-rather-long-file-name-for-a-narrow-screen.txt", "x\n");
		const tui = await rig.start({ cols: 48, rows: 24, env: { NO_COLOR: "1" } });
		await command(tui, "/diff");
		const list = await tui.waitFor("the file list", (s) => s.includes("Mudanças") && s.includes("README.md"));
		expect(fits(list, 48)).toBe(true);
		expect(list).toContain("a-rather-long-file-name");
		tui.keys("Escape");
		const closed = await tui.waitFor("the list closed", (s) => !s.includes("Mudanças") && settled(s));
		expect(closed).not.toContain("Comentários da revisão");
		expect(rig.llm.requests).toHaveLength(0);
	});

	test("H1 failure: a clean repository says 'Sem mudanças' and opens nothing", async () => {
		const tui = await rig.start();
		await command(tui, "/diff");
		const screen = await tui.waitFor("the notice", (s) => s.includes("Sem mudanças"));
		expect(screen).not.toContain("Mudanças ──");
	});
});

describe("/diff outside a repository (ui)", () => {
	const rig = useUiRig();

	test("H1 failure: outside a git repository it warns and opens nothing", async () => {
		const tui = await rig.start();
		await command(tui, "/diff");
		const screen = await tui.waitFor("the warning", (s) => s.includes("Fora de um repositório git"));
		expect(screen).not.toContain("Mudanças ──");
		expect(rig.llm.requests).toHaveLength(0);
	});
});

describe("/rename (ui)", () => {
	const rig = useUiRig();

	test("H2 sets the session name (shown on the editor border), then reports it", async () => {
		const tui = await rig.start({ cols: 48, rows: 24, env: { NO_COLOR: "1" } });
		await command(tui, "/rename My Name");
		const screen = await tui.waitFor("the confirmation", (s) => s.includes("Sessão renomeada para “My Name”"));
		expect(screen).toMatch(/My Name ─+╮/);
		expect(fits(screen, 48)).toBe(true);
		await tui.waitFor("the editor empty again", (s) => settled(s) && s.includes("Pergunte"));
		await command(tui, "/rename");
		await tui.waitFor("the current name", (s) => s.includes("Sessão: My Name"));
	});

	test("H2 failure: without a name and with no current one it prints the usage", async () => {
		const tui = await rig.start();
		await command(tui, "/rename");
		await tui.waitFor("the usage", (s) => s.includes("Sessão sem nome (uso: /rename <nome>)"));
		expect(rig.llm.requests).toHaveLength(0);
	});
});

describe("/handoff (ui)", () => {
	const rig = useUiRig({ settings: NO_RECOVERY });

	test("H3 the draft opens in the review dialog and Enter starts a new session whose first prompt is the brief", async () => {
		rig.llm.script(reply("FIRST-ANSWER"), reply("HANDOFF-DRAFT-BODY goal: finish"), reply("AFTER-HANDOFF"));
		const tui = await rig.start();
		await firstTurn(tui);
		await command(tui, "/handoff next steps");
		const dialog = await tui.waitFor("the review dialog", (s) => s.includes("HANDOFF-DRAFT-BODY goal: finish"));
		expect(squash(dialog)).toContain("Revisar brief de /handoff");
		expect(squash(dialog)).toContain("### Referência de Origem");
		const request = rig.llm.turns()[1] as NonNullable<ReturnType<typeof rig.llm.turns>[0]>;
		expect(systemText(request)).toContain(HANDOFF_SYSTEM);
		expect(lastUserText(request)).toContain("[Assistant]: FIRST-ANSWER");
		tui.keys("Enter");
		await tui.waitFor("the new session's answer", (s) => s.includes("AFTER-HANDOFF"));
		const brief = lastUserText(rig.llm.turns()[2] as NonNullable<ReturnType<typeof rig.llm.turns>[0]>);
		expect(brief).toContain("HANDOFF-DRAFT-BODY goal: finish");
		expect(brief).toContain("Referência de Origem");
	});

	test("H3 failure: Esc cancels the review, 'Handoff cancelado.' shows and no session starts", async () => {
		rig.llm.script(reply("FIRST-ANSWER"), reply("DRAFT-TO-CANCEL"));
		const tui = await rig.start();
		await firstTurn(tui);
		await command(tui, "/handoff");
		await tui.waitFor("the review dialog", (s) => s.includes("DRAFT-TO-CANCEL"));
		tui.keys("Escape");
		await tui.waitFor("the cancel notice", (s) => s.includes("Handoff cancelado."));
		expect(rig.llm.turns()).toHaveLength(2);
	});

	test("H3 failure: an empty draft is reported and nothing is sent as a brief", async () => {
		rig.llm.script(reply("FIRST-ANSWER"), reply(""));
		const tui = await rig.start({ cols: 48, rows: 24 });
		await firstTurn(tui);
		await command(tui, "/handoff");
		const screen = await tui.waitFor("the notice", (s) =>
			squash(s).includes("/handoff não recebeu texto do modelo."),
		);
		expect(fits(screen, 48)).toBe(true);
		expect(rig.llm.turns()).toHaveLength(2);
	});

	test("H3 failure: a provider error while drafting shows '/handoff falhou' with the provider's message", async () => {
		rig.llm.script(reply("FIRST-ANSWER"), httpError(500, "DRAFT-PROVIDER-DOWN"));
		const tui = await rig.start();
		await firstTurn(tui);
		await command(tui, "/handoff");
		await tui.waitFor(
			"the failure",
			(s) => squash(s).includes("/handoff falhou:") && s.includes("DRAFT-PROVIDER-DOWN"),
		);
		expect(rig.llm.turns()).toHaveLength(2);
	});
});

describe("/btw (ui)", () => {
	const rig = useUiRig({ settings: NO_RECOVERY });

	test("H4 /btw streams the answer into an overlay, Esc closes it, /btw:inject hands the thread to the agent", async () => {
		rig.llm.script(reply("FIRST-ANSWER"), reply("BTW-ANSWER-ONE"), reply("MAIN-AFTER-INJECT"));
		const tui = await rig.start();
		await firstTurn(tui);
		await command(tui, "/btw what is up");
		const overlay = await tui.waitFor("the overlay with the answer", (s) => s.includes("BTW-ANSWER-ONE"));
		expect(squash(overlay)).toContain("/btw · m1");
		expect(squash(overlay)).toContain("› what is up");
		const side = rig.llm.turns()[1] as NonNullable<ReturnType<typeof rig.llm.turns>[0]>;
		expect(lastUserText(side)).toContain("This is a side question from the user (/btw)");
		expect(lastUserText(side)).toContain("what is up");
		tui.keys("Escape");
		await tui.waitFor("the overlay closed", (s) => !s.includes("/btw · m1"));
		await command(tui, "/btw:inject");
		await tui.waitFor("the delivery", (s) => s.includes("MAIN-AFTER-INJECT"));
		const injected = lastUserText(rig.llm.turns()[2] as NonNullable<ReturnType<typeof rig.llm.turns>[0]>);
		expect(injected).toContain("Conversa lateral (/btw) para considerar:");
		expect(injected).toContain("Pergunta lateral: what is up");
		expect(injected).toContain("Resposta: BTW-ANSWER-ONE");
	});

	test("H4 /btw:tangent asks without the session's context, at 48 columns", async () => {
		rig.llm.script(reply("FIRST-ANSWER"), reply("TANGENT-ANSWER"));
		const tui = await rig.start({ cols: 48, rows: 24 });
		await firstTurn(tui);
		await command(tui, "/btw:tangent other topic");
		const overlay = await tui.waitFor("the tangent answer", (s) => s.includes("TANGENT-ANSWER"));
		expect(squash(overlay)).toContain("/btw:tangent · m1");
		expect(fits(overlay, 48)).toBe(true);
		const tangent = rig.llm.turns()[1] as NonNullable<ReturnType<typeof rig.llm.turns>[0]>;
		expect(userTexts(tangent).join("\n")).not.toContain("hello");
		expect(lastUserText(tangent)).toContain("other topic");
	});

	test("H4 /btw:summarize hands a summary of the thread to the agent", async () => {
		rig.llm.script(
			reply("FIRST-ANSWER"),
			reply("BTW-ANSWER-ONE"),
			reply("THREAD-SUMMARY-TEXT"),
			reply("MAIN-AFTER-SUMMARY"),
		);
		const tui = await rig.start();
		await firstTurn(tui);
		await command(tui, "/btw what is up");
		await tui.waitFor("the answer", (s) => s.includes("BTW-ANSWER-ONE"));
		tui.keys("Escape");
		await tui.waitFor("the overlay closed", (s) => !s.includes("/btw · m1"));
		await command(tui, "/btw:summarize");
		await tui.waitFor("the delivery", (s) => s.includes("MAIN-AFTER-SUMMARY"));
		const delivered = lastUserText(rig.llm.turns()[3] as NonNullable<ReturnType<typeof rig.llm.turns>[0]>);
		expect(delivered).toContain("Resumo da conversa lateral (/btw):");
		expect(delivered).toContain("THREAD-SUMMARY-TEXT");
	});

	test("H4 failure: no question prints the usage; /btw:inject on an empty thread warns, /btw:clear confirms", async () => {
		const tui = await rig.start();
		await command(tui, "/btw");
		await tui.waitFor("the usage", (s) => s.includes("Uso: /btw <pergunta>"));
		await command(tui, "/btw:inject");
		await tui.waitFor("the empty-thread warning", (s) => s.includes("Nenhuma conversa lateral para entregar"));
		await command(tui, "/btw:clear");
		await tui.waitFor("the clear notice", (s) => s.includes("Conversa lateral apagada"));
		expect(rig.llm.requests).toHaveLength(0);
	});

	test("H4 failure: a provider error ends the side answer inside the overlay and nothing reaches the main thread", async () => {
		rig.llm.script(reply("FIRST-ANSWER"), httpError(500, "BTW-PROVIDER-DOWN"));
		const tui = await rig.start();
		await firstTurn(tui);
		await command(tui, "/btw what is up");
		await tui.waitFor(
			"the error in the overlay",
			(s) => s.includes("/btw falhou:") && s.includes("BTW-PROVIDER-DOWN"),
		);
		tui.keys("Escape");
		await tui.waitFor("the overlay closed", (s) => !s.includes("/btw · m1"));
		await command(tui, "/btw:inject");
		await tui.waitFor("the warning", (s) => s.includes("Nenhuma conversa lateral para entregar"));
		expect(rig.llm.turns()).toHaveLength(2);
	});
});

describe("/context (context-usage)", () => {
	const rig = useUiRig();

	test("H5 opens the usage panel with the window and the breakdown, Esc closes it; no model call", async () => {
		const tui = await rig.start();
		await command(tui, "/context");
		const panel = await tui.waitFor(
			"the panel",
			(s) => s.includes("Contexto") && s.includes("Reserva de compactação"),
		);
		expect(squash(panel)).toMatch(/Janela 64\.000 tokens/);
		expect(squash(panel)).toMatch(/Ferramentas \(embutidas\) [\d.]+ tokens/);
		tui.keys("Escape");
		await tui.waitFor("the panel closed", (s) => !s.includes("Reserva de compactação") && settled(s));
		expect(rig.llm.requests).toHaveLength(0);
	});

	test("H5 failure: an unknown argument prints the usage and opens no panel", async () => {
		const tui = await rig.start({ cols: 48, rows: 24, env: { NO_COLOR: "1" } });
		await command(tui, "/context bogus");
		const screen = await tui.waitFor("the usage", (s) =>
			squash(s).includes("Usage: /context [window|fit|injections]"),
		);
		expect(screen).not.toContain("Reserva de compactação");
		expect(fits(screen, 48)).toBe(true);
	});
});
