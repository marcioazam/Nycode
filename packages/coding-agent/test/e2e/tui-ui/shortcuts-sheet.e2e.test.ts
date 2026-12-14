// The shortcut editor (/atalhos), /keybindings (dev-commands) and the permission card of `folha` (sheet-dialogs) in the
// TUI. The RPC side of the permission ask is covered by tools/permissions-rpc.e2e.test.ts (T59 to T67).
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { reply, toolCall } from "../support/fake-llm.ts";
import { command, fits, settled, squash, submit, useUiRig } from "./helpers.ts";

describe("/atalhos", () => {
	const rig = useUiRig();
	const file = () => join(rig.box.agentDir, "keybindings.json");

	test("H19 filters the action list, remaps a key with 'r' and writes keybindings.json, then reloads", async () => {
		const tui = await rig.start();
		await command(tui, "/atalhos");
		const list = await tui.waitFor("the list", (s) => /Atalhos ─+ \d+ ações · \d+ conflitos/.test(s));
		expect(squash(list)).toContain("↑↓ escolher · ⏎ detalhe · esc fechar · digite para filtrar");
		tui.type("app.thinking.toggle");
		await tui.waitFor("the filtered action", (s) => s.includes("Mostrar ou ocultar o raciocínio"));
		tui.keys("Enter");
		await tui.waitFor("the detail", (s) => s.includes("r nova tecla · esc voltar"));
		tui.type("r");
		await tui.waitFor("the capture prompt", (s) => s.includes("Pressione a nova tecla"));
		tui.keys("M-j");
		await tui.waitFor("the reload notice", (s) => s.includes("recarregado") && settled(s));
		expect(JSON.parse(readFileSync(file(), "utf8"))).toEqual({ "app.thinking.toggle": "alt+j" });
		expect(rig.llm.requests).toHaveLength(0);
	});

	test("H19 failure: Esc while capturing writes nothing, and at 48 columns the list fits", async () => {
		const tui = await rig.start({ cols: 48, rows: 24, env: { NO_COLOR: "1" } });
		await command(tui, "/atalhos");
		const list = await tui.waitFor("the list", (s) => /\d+ ações/.test(s) && s.includes("esc fechar"));
		expect(fits(list, 48)).toBe(true);
		tui.type("app.thinking.toggle");
		await tui.waitFor("the filtered action", (s) => s.includes("filtro:") && s.includes("❯ Mostra"));
		tui.keys("Enter");
		await tui.waitFor("the detail", (s) => s.includes("r nova tecla"));
		tui.type("r");
		await tui.waitFor("the capture prompt", (s) => s.includes("Pressione a nova tecla"));
		tui.keys("Escape");
		await tui.waitFor("back to the detail", (s) => s.includes("r nova tecla · esc voltar"));
		tui.keys("Escape");
		await tui.waitFor("back to the list", (s) => s.includes("── Atalhos ─") && s.includes("esc fechar"));
		tui.keys("Escape"); // clears the filter
		await tui.waitFor("the filter cleared", (s) => s.includes("digite") && !s.includes("filtro:"));
		tui.keys("Escape");
		await tui.waitFor("closed", (s) => !s.includes("── Atalhos ─") && settled(s));
		expect(existsSync(file())).toBe(false);
	});
});

describe("/keybindings", () => {
	const rig = useUiRig();
	const file = () => join(rig.box.agentDir, "keybindings.json");

	test("H20 opens keybindings.json in the editor; Enter validates, saves with a .bak backup and reloads", async () => {
		rig.box.writeAgent("keybindings.json", '{"app.thinking.toggle":"alt+k"}\n');
		const tui = await rig.start();
		await command(tui, "/keybindings");
		await tui.waitFor(
			"the editor with the file",
			(s) => s.includes("keybindings.json") && s.includes('"app.thinking.toggle"'),
		);
		tui.keys("Enter");
		await tui.waitFor("the reload", (s) => s.includes("recarregado") && settled(s));
		expect(existsSync(`${file()}.bak`)).toBe(true);
		expect(JSON.parse(readFileSync(file(), "utf8"))).toEqual({ "app.thinking.toggle": "alt+k" });
	});

	test("H20 failure: invalid JSON is refused with the parser's reason and the file on disk is untouched", async () => {
		rig.box.writeAgent("keybindings.json", '{"app.thinking.toggle":"alt+k"}\n');
		const tui = await rig.start({ cols: 48, rows: 30 });
		await command(tui, "/keybindings");
		await tui.waitFor("the editor with the file", (s) => s.includes('"app.thinking.toggle"'));
		tui.type("x");
		await tui.waitFor("the stray character", (s) => /x\{|\}x|\bx\b/.test(s));
		tui.keys("Enter");
		const screen = await tui.waitFor("the refusal", (s) =>
			squash(s).includes("keybindings.json não gravado: JSON inválido"),
		);
		expect(fits(screen, 48)).toBe(true);
		expect(readFileSync(file(), "utf8")).toBe('{"app.thinking.toggle":"alt+k"}\n');
		expect(existsSync(`${file()}.bak`)).toBe(false);
	});

	test("H20 failure: a value that is not a string is refused by the validator and nothing is written", async () => {
		rig.box.writeAgent("keybindings.json", '{"app.thinking.toggle":7}\n');
		const tui = await rig.start();
		await command(tui, "/keybindings");
		await tui.waitFor("the editor with the file", (s) => s.includes('"app.thinking.toggle":7'));
		tui.keys("Enter");
		await tui.waitFor("the refusal", (s) => squash(s).includes('"app.thinking.toggle": o valor deve ser texto'));
		expect(readFileSync(file(), "utf8")).toBe('{"app.thinking.toggle":7}\n');
		expect(existsSync(`${file()}.bak`)).toBe(false);
	});
});

describe("permission card (folha / sheet-dialogs)", () => {
	const rig = useUiRig();
	const WRITE = toolCall("write", { path: "out.txt", content: "hello\n" });
	const out = () => join(rig.box.work, "out.txt");
	const card = (s: string) => s.includes("Allow write?") && s.includes("Permitir sempre (neste projeto)");

	test("H21 an ask opens the card with the rule and four choices; Permitir runs the call and the file appears", async () => {
		rig.llm.script(WRITE, reply("WROTE-IT"));
		const tui = await rig.start();
		await submit(tui, "make file");
		const shown = await tui.waitFor("the permission card", card);
		expect(squash(shown)).toContain("Rule: Write(//");
		for (const choice of ["Permitir", "Permitir nesta sessão", "Permitir sempre (neste projeto)", "Negar"]) {
			expect(shown).toContain(choice);
		}
		expect(existsSync(out())).toBe(false);
		tui.keys("Enter");
		await tui.waitFor("the final answer", (s) => s.includes("WROTE-IT") && settled(s));
		expect(readFileSync(out(), "utf8")).toBe("hello\n");
	});

	test("H21 failure: Negar refuses the call, nothing is written and the run ends on the refusal", async () => {
		rig.llm.script(WRITE, reply("MUST-NOT-RUN"));
		const tui = await rig.start({ cols: 48, rows: 30, env: { NO_COLOR: "1" } });
		await submit(tui, "make file");
		const shown = await tui.waitFor("the permission card", card);
		expect(fits(shown, 48)).toBe(true);
		tui.keys("Down", "Down", "Down");
		await tui.waitFor("the cursor on Negar", (s) => /^\s*→ Negar/m.test(s));
		tui.keys("Enter");
		const screen = await tui.waitFor("the refusal row", (s) => squash(s).includes("write · erro") && settled(s));
		expect(squash(screen)).toContain("Confirmação necessária");
		expect(existsSync(out())).toBe(false);
		expect(rig.llm.turns()).toHaveLength(1);
	});

	test("H21 failure: Esc cancels the card like a denial: the disk is unchanged", async () => {
		rig.llm.script(WRITE, reply("MUST-NOT-RUN"));
		const tui = await rig.start();
		await submit(tui, "make file");
		await tui.waitFor("the permission card", card);
		tui.keys("Escape");
		await tui.waitFor("the refusal row", (s) => squash(s).includes("write · erro") && settled(s));
		expect(existsSync(out())).toBe(false);
		expect(rig.llm.turns()).toHaveLength(1);
	});
});
