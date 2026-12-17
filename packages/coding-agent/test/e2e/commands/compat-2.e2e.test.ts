// The compat and extension commands that draw on the terminal, typed in the TUI (tmux): /notifications and /avisos,
// /tasks with a background run, /focus, /color, /copy-pick, /restart and /update, and the /theme alias.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { sessionFiles } from "../sessions/session-helpers.ts";
import { hang, reply, toolCall, userTexts } from "../support/fake-llm.ts";
import type { Tui } from "../support/tmux.ts";
import { command, settled, squash, submit, useUiRig } from "../tui-ui/helpers.ts";

const json = (path: string): Record<string, unknown> =>
	JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;

/** One turn: sends `prompt`, waits until `answer` is on screen and the run is over. */
async function turn(tui: Tui, prompt: string, answer: string): Promise<string> {
	await submit(tui, prompt);
	return tui.waitFor(`the answer ${answer}`, (s) => s.includes(answer) && settled(s));
}

describe("/notifications and /avisos", () => {
	const rig = useUiRig();
	const avisos = () => join(rig.box.agentDir, "avisos.json");

	test("K5-2 /notifications opens the panel; a setting changed with space is saved to avisos.json and survives a reopen; /avisos is the same panel", async () => {
		const tui = await rig.start({ rows: 40 });
		await command(tui, "/notifications");
		const recent = await tui.waitFor(
			"the panel",
			(s) => s.includes("Avisos") && s.includes("Nenhum aviso nesta sessão"),
		);
		expect(squash(recent)).toContain("↑↓ rola tab ajustes esc fecha");
		expect(existsSync(avisos())).toBe(false);

		tui.keys("Tab");
		const settings = await tui.waitFor("the settings tab", (s) => s.includes("Avisar quando eu estiver fora"));
		const view = squash(settings);
		expect(view).toContain("Avisar quando eu estiver fora terminou · precisa de mim · erro");
		expect(view).toContain("Canal notificação do sistema");
		expect(view).toContain("Som precisa de mim · erro");
		expect(view).toContain("Progresso na aba do terminal ligado");
		tui.keys("Down", "Space"); // Canal: sistema -> sino
		await tui.waitFor("the channel changed", (s) => squash(s).includes("Canal sino do terminal"));
		expect(json(avisos())).toEqual({
			avisar: ["terminou", "precisa", "erro"],
			som: ["precisa", "erro"],
			canal: "sino",
			progresso: true,
		});
		tui.keys("Down", "Space"); // Som: the next preset is "erro" alone
		await tui.waitFor("the sound changed", (s) => squash(s).includes("Som erro"));
		expect(json(avisos())).toMatchObject({ canal: "sino", som: ["erro"] });
		tui.keys("Escape");
		await tui.waitFor("the panel closed", settled);

		await command(tui, "/avisos");
		await tui.waitFor("the alias panel", (s) => s.includes("Avisos") && s.includes("Nenhum aviso nesta sessão"));
		tui.keys("Tab");
		await tui.waitFor("the saved channel", (s) => squash(s).includes("Canal sino do terminal"));
		tui.keys("Escape");
		await tui.waitFor("closed", settled);
		expect(rig.llm.requests).toHaveLength(0);
	});

	test("K5-2 failure: an argument is ignored, Esc saves nothing and an invalid avisos.json falls back to the defaults; a finished turn is listed as terminou", async () => {
		rig.box.writeAgent("avisos.json", JSON.stringify({ avisar: ["nope"], canal: "alto", progresso: "sim" }));
		rig.llm.script(reply("ANSWER-ONE"));
		const tui = await rig.start({ rows: 40 });
		await turn(tui, "hello", "ANSWER-ONE");
		await command(tui, "/notifications bogus-argument");
		const recent = await tui.waitFor("the panel", (s) => s.includes("Agora há pouco"));
		expect(squash(recent)).toMatch(/terminou .*\d\d:\d\d/);
		tui.keys("Tab");
		const settings = await tui.waitFor("the settings", (s) => s.includes("Avisar quando eu estiver fora"));
		expect(squash(settings)).toContain("Avisar quando eu estiver fora terminou · precisa de mim · erro");
		expect(squash(settings)).toContain("Canal notificação do sistema");
		expect(squash(settings)).toContain("Progresso na aba do terminal ligado");
		tui.keys("Escape");
		await tui.waitFor("closed", settled);
		expect(json(avisos())).toEqual({ avisar: ["nope"], canal: "alto", progresso: "sim" }); // never rewritten
	});
});

describe("/tasks", () => {
	const rig = useUiRig();
	const CALL = toolCall("subagent", { agent: "general-purpose", task: "CHILD-TASK keep running" });

	test("K5-5 /tasks with a background subagent running opens the browser on it", async () => {
		rig.llm.route((r) => (userTexts(r).some((t) => t.includes("CHILD-TASK")) ? hang() : undefined));
		rig.llm.script(CALL, reply("FIRST-SUB"));
		const tui = await rig.start({ rows: 40 });
		await turn(tui, "go", "FIRST-SUB");
		await command(tui, "/tasks");
		const screen = await tui.waitFor("the browser", (s) => s.includes("Agentes (1)"));
		expect(squash(screen)).toMatch(/Agentes \(1\) ❯ general-purpose \[\? · \?\] CHILD-TASK keep running/);
		expect(screen).toContain("↑↓ escolher · ⏎ abrir · esc fechar");
		tui.keys("Escape");
		const closed = await tui.waitFor("the browser closed", (s) => settled(s) && !s.includes("Agentes (1)"));
		expect(closed).not.toContain("esc fechar");
	});
});

describe("/focus and /color", () => {
	const rig = useUiRig();
	const colorOf = (screen: string): string | undefined => /\x1b\[38;5;(\d+)m╭─/.exec(screen)?.[1];

	test("K5-9 /focus keeps the last prompt, a tool summary and the last answer, saves viewMode; /focus off brings the history back and saves nothing", async () => {
		rig.box.write("a.txt", "A-FILE\n");
		rig.llm.script(reply("FIRST-REPLY"), toolCall("read", { path: "a.txt" }), reply("SECOND-REPLY"));
		const tui = await rig.start({ rows: 40 });
		await turn(tui, "FIRST-PROMPT", "FIRST-REPLY");
		await turn(tui, "SECOND-PROMPT", "SECOND-REPLY");
		const full = await tui.waitFor("the whole history", (s) => s.includes("FIRST-PROMPT"));
		expect(full).toContain("FIRST-REPLY");

		await command(tui, "/focus");
		const focused = await tui.waitFor("focus mode", (s) => !s.includes("FIRST-PROMPT") && s.includes("SECOND-REPLY"));
		expect(focused).toContain("SECOND-PROMPT");
		expect(focused).not.toContain("FIRST-REPLY");
		expect(focused).toContain("⏺ 1 ferramenta");
		expect(focused).not.toContain("A-FILE");
		// /focus redraws before it awaits the write; the saved notice comes after the flush, so read the file after it.
		const saved = await tui.waitFor("the saved notice", (s) =>
			squash(s).includes('viewMode = "focus" salvo em settings.json'),
		);
		expect(squash(saved)).toContain("Modo foco ligado;");
		expect(json(join(rig.box.agentDir, "settings.json")).viewMode).toBe("focus");

		await command(tui, "/focus off");
		const back = await tui.waitFor("the history again", (s) => s.includes("FIRST-PROMPT"));
		expect(back).toContain("FIRST-REPLY");
		await tui.waitFor("the session-only notice", (s) =>
			squash(s).includes("Modo foco desligado só nesta sessão (nada foi salvo)."),
		);
		expect(json(join(rig.box.agentDir, "settings.json")).viewMode).toBe("focus"); // /focus off saved nothing

		await command(tui, "/focus maybe");
		const bad = await tui.waitFor("the usage", (s) =>
			squash(s).includes('Argumento "maybe" inválido. Uso: /focus (alterna e salva)'),
		);
		expect(bad).toContain("FIRST-PROMPT"); // still unfiltered
	});

	test("K5-8 /color paints the prompt bar for this session and never writes settings; default restores the native colour; a bad name is refused", async () => {
		const tui = await rig.start();
		const plain = colorOf(tui.pane({ escapes: true }));
		await command(tui, "/color red");
		await tui.waitFor("the notice", (s) => squash(s).includes("Barra do prompt: red (só esta sessão)."));
		expect(colorOf(tui.pane({ escapes: true }))).toBe("203");
		expect(plain).not.toBe("203");

		await command(tui, "/color mauve");
		await tui.waitFor("the refusal", (s) =>
			squash(s).includes(
				'Cor "mauve" inválida. Cores: red, blue, green, yellow, purple, orange, pink, cyan, default.',
			),
		);
		expect(colorOf(tui.pane({ escapes: true }))).toBe("203"); // unchanged

		await command(tui, "/color cyan");
		await tui.waitFor("cyan", (s) => squash(s).includes("Barra do prompt: cyan (só esta sessão)."));
		expect(colorOf(tui.pane({ escapes: true }))).toBe("80");
		await command(tui, "/color default");
		await tui.waitFor("restored", (s) => squash(s).includes("Barra do prompt restaurada à cor padrão."));
		// The native colour comes back: the thinking-level one (medium, 141 in the dark theme), which the editor only
		// takes once something asks for a recolour; the startup border is the plain one (38).
		expect(colorOf(tui.pane({ escapes: true }))).toBe("141");
		expect(JSON.stringify(json(join(rig.box.agentDir, "settings.json")))).not.toContain("color");
	});
});

describe("/copy-pick", () => {
	const rig = useUiRig();
	const TWO_BLOCKS = "Intro\n```js\nconst a = 1;\n```\nmiddle\n```py\nprint(2)\n```";

	test("K5-7 /copy-pick copies the latest answer; blocks opens a picker whose choice is what lands in the clipboard; Esc copies nothing", async () => {
		rig.llm.script(reply("OLDER-ANSWER"), reply(TWO_BLOCKS));
		const tui = await rig.start({ rows: 40 });
		await turn(tui, "one", "OLDER-ANSWER");
		await turn(tui, "two", "middle");
		await command(tui, "/copy-pick");
		await tui.waitFor("the count", (s) => squash(s).includes(`Copiado: ${TWO_BLOCKS.length} caracteres.`));
		expect(tui.buffer()).toBe(TWO_BLOCKS);

		await command(tui, "/copy-pick 2");
		await tui.waitFor("the older answer", (s) => squash(s).includes("Copiado: 12 caracteres."));
		expect(tui.buffer()).toBe("OLDER-ANSWER");

		await command(tui, "/copy-pick blocks");
		const picker = await tui.waitFor("the block picker", (s) => s.includes("Copiar qual bloco?"));
		expect(picker).toContain("1 · js · const a = 1;");
		expect(picker).toContain("2 · py · print(2)");
		tui.keys("Escape");
		await tui.waitFor("the cancel notice", (s) => squash(s).includes("Cópia cancelada."));
		expect(tui.buffer()).toBe("OLDER-ANSWER"); // nothing new was copied

		await command(tui, "/copy-pick blocks");
		await tui.waitFor("the picker again", (s) => s.includes("Copiar qual bloco?"));
		tui.keys("Down", "Enter");
		await tui.waitFor("the block copied", (s) => squash(s).includes("Copiado: 8 caracteres."));
		expect(tui.buffer()).toBe("print(2)");
		await command(tui, "/copy-pick blocks 2"); // the older answer has no code block
		await tui.waitFor("no blocks", (s) => squash(s).includes("Essa resposta não tem blocos de código."));
		expect(tui.buffer()).toBe("print(2)");
	});

	test("K5-7 failure: an N out of range, a non-number and a conversation with no answer copy nothing", async () => {
		const tui = await rig.start();
		await command(tui, "/copy-pick");
		await tui.waitFor("the empty notice", (s) =>
			squash(s).includes("Nenhuma resposta do assistente nesta conversa."),
		);
		expect(tui.buffer()).toBeUndefined();
		rig.llm.script(reply("ONLY-ANSWER"));
		await turn(tui, "one", "ONLY-ANSWER");
		await command(tui, "/copy-pick 3");
		await tui.waitFor("the range error", (s) =>
			squash(s).includes('N inválido "3". Use 1 a 1 (1 = a mais recente).'),
		);
		await command(tui, "/copy-pick abc");
		await tui.waitFor("the non-number error", (s) => squash(s).includes('N inválido "abc".'));
		expect(tui.buffer()).toBeUndefined();
	});
});

describe("/restart and /update", () => {
	const rig = useUiRig();

	/** Types `text`, waits for the restart notice, then for the relaunched app showing the resumed history. */
	async function relaunch(tui: Tui, text: string, resumedPrompt: string): Promise<string> {
		await command(tui, text);
		await tui.waitFor("the restart notice", (s) =>
			squash(s).includes("Reiniciando o Nycode e retomando esta sessão"),
		);
		return tui.waitFor(
			"the relaunched app on the resumed session",
			(s) => s.includes(resumedPrompt) && settled(s) && !s.includes("Reiniciando"),
			60_000,
		);
	}

	test("K5-14 /restart relaunches the CLI on the same session: the next request carries the earlier conversation; /update does the same", async () => {
		rig.llm.script(reply("ANSWER-1"), reply("ANSWER-2"), reply("ANSWER-3"));
		const tui = await rig.start({ rows: 40 });
		await turn(tui, "BEFORE-RESTART", "ANSWER-1");
		const resumed = await relaunch(tui, "/restart", "BEFORE-RESTART");
		expect(resumed).toContain("ANSWER-1");
		await turn(tui, "AFTER-RESTART", "ANSWER-2");
		expect(userTexts(rig.llm.turns().at(-1) as NonNullable<ReturnType<typeof rig.llm.turns>[0]>)).toEqual([
			"BEFORE-RESTART",
			"AFTER-RESTART",
		]);
		await relaunch(tui, "/update", "AFTER-RESTART");
		await turn(tui, "AFTER-UPDATE", "ANSWER-3");
		expect(userTexts(rig.llm.turns().at(-1) as NonNullable<ReturnType<typeof rig.llm.turns>[0]>)).toEqual([
			"BEFORE-RESTART",
			"AFTER-RESTART",
			"AFTER-UPDATE",
		]);
		expect(sessionFiles(join(rig.box.agentDir, "sessions"))).toHaveLength(1);
	});

	test("K5-14 failure: with an argument or before the session has a file /restart refuses and the app keeps running", async () => {
		const tui = await rig.start();
		await command(tui, "/restart now");
		await tui.waitFor("the argument refusal", (s) =>
			squash(s).includes("/restart e /update não aceitam argumentos."),
		);
		await command(tui, "/update");
		await tui.waitFor("the empty-session refusal", (s) =>
			squash(s).includes(
				"Sem arquivo de sessão gravado para retomar (sessão efêmera ou ainda vazia); nada foi reiniciado.",
			),
		);
		expect(tui.exitStatus()).toBeUndefined();
		expect(rig.llm.requests).toHaveLength(0);
	});
});

describe("/theme alias", () => {
	const rig = useUiRig();

	test("K5-15 /theme <name> is /theme-set: it saves and applies the theme; an unknown name is refused; bare /theme opens /settings", async () => {
		const tui = await rig.start({ rows: 40 });
		await command(tui, "/theme nope");
		const refused = await tui.waitFor("the refusal", (s) =>
			squash(s).includes('Tema "nope" não existe. Disponíveis:'),
		);
		expect(squash(refused)).toContain("nycode-escuro");
		expect(json(join(rig.box.agentDir, "settings.json"))).not.toHaveProperty("theme");

		await command(tui, "/theme tokyo-night");
		await tui.waitFor("the applied notice", (s) => squash(s).includes("Tema aplicado agora."));
		expect(json(join(rig.box.agentDir, "settings.json")).theme).toBe("tokyo-night");

		await command(tui, "/theme");
		const settings = await tui.waitFor("the settings panel", (s) =>
			squash(s).includes("Type to search · enter/space to change"),
		);
		expect(settings).toContain("Skill commands");
		tui.keys("Escape");
		await tui.waitFor("closed", settled);
	});
});
