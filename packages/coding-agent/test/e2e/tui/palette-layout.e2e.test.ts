// The "/" command palette (and its NYCODE_COMANDOS=0 switch), /painel, the footer's model and a resize between
// 80 and 48 columns.
import { describe, expect, test } from "vitest";
import { reply } from "../support/fake-llm.ts";
import { idle, squash, submit, useRig } from "./helpers.ts";

const rig = useRig();

describe("command palette", () => {
	test("/ lists the commands in pt-BR groups; ? opens the shortcuts panel", async () => {
		const tui = await rig.start();
		tui.type("/");
		const list = await tui.waitFor("the palette", (s) => s.includes("Conversa · Copia um bloco de código"));
		expect(list).toMatch(/\(1\/\d+\)/);
		expect(list).not.toContain("Open settings menu");
		tui.keys("Escape");
		await tui.waitFor("the palette closed", (s) => !s.includes("Conversa ·"));
		tui.keys("BSpace");

		tui.type("?");
		const panel = await tui.waitFor("the shortcuts panel", (s) => s.includes("Atalhos ──"));
		expect(panel).toContain("Nova linha");
		expect(panel).toContain("Trocar modelo");
	});

	test("NYCODE_COMANDOS=0 switches the palette off: / lists the native commands and ? shows /hotkeys", async () => {
		const tui = await rig.start({ env: { NYCODE_COMANDOS: "0" } });
		tui.type("/");
		const list = await tui.waitFor("the native list", (s) => s.includes("Open settings menu"));
		expect(list).not.toContain("Conversa ·");
		tui.keys("Escape");
		await tui.waitFor("the list closed", (s) => !s.includes("Open settings menu"));
		tui.keys("BSpace");

		tui.type("?");
		const hotkeys = await tui.waitFor("the /hotkeys table", (s) => s.includes("Toggle plan mode"));
		expect(hotkeys).not.toContain("Atalhos ──");
	});

	test("/painel opens the overview with the active model and Escape closes it", async () => {
		const tui = await rig.start();
		await submit(tui, "/painel");
		const panel = await tui.waitFor("the overview", (s) => s.includes("Visão geral ──"));
		expect(squash(panel)).toContain("Modelo Fake m1 · raciocínio medium");
		expect(panel).toContain("pergunta antes de agir");
		tui.keys("Escape");
		await tui.waitFor("the overview closed", (s) => !s.includes("Visão geral ──"));
		expect(rig.llm.requests).toHaveLength(0);
	});
});

describe("footer and layout", () => {
	test("the footer names the model fake/m1 and the provider receives that model", async () => {
		const tui = await rig.start();
		// The footer is drawn a frame or more after the editor, so a snapshot taken at `ready` can miss it.
		await tui.waitFor("the model in the footer", (s) => /^Fake m1 \(medium\)/m.test(s));
		rig.llm.script(reply("FOOTER-REPLY"));
		await submit(tui, "which model");
		await tui.waitFor("the reply", (s) => s.includes("FOOTER-REPLY") && idle(s));
		expect(rig.llm.turns().map((turn) => turn.body.model)).toEqual(["m1"]);
		expect(tui.pane()).toMatch(/^Fake m1 \(medium\)/m);
	});

	test("resizing from 80 to 48 columns re-renders to the new width, wrapping instead of cutting, and back", async () => {
		const frame = (width: number) => (screen: string) =>
			screen.split("\n").some((line) => line.startsWith("╭") && line.endsWith("╮") && [...line].length === width);
		const closedBottom = (width: number) => (screen: string) =>
			screen.split("\n").some((line) => line.startsWith("╰") && line.endsWith("╯") && [...line].length === width);
		const tui = await rig.start({ cols: 80, rows: 30 });
		rig.llm.script(
			reply("This sentence is long enough to wrap at forty-eight columns, so its tail is longer than 48 columns."),
		);
		await submit(tui, "wrap please");
		await tui.waitFor("the reply at 80 columns", (s) => s.includes("so its tail") && idle(s) && frame(80)(s));

		tui.resize(48, 30);
		// Right after the resize a screen can already carry the editor's top border at 48 columns, while the rest is
		// still the old 80-column frame cut at 48 (the reply's first line cut short, the capsule's bottom `╰` without
		// its `╯`), so the top border alone matched a frame the app had not finished. The app's finished frame also
		// closes the bottom.
		const narrow = await tui.waitFor("the app's 48-column frame", (s) => frame(48)(s) && closedBottom(48)(s));
		for (const line of narrow.split("\n")) expect([...line].length).toBeLessThanOrEqual(48);
		// Wrapped, not truncated: the last words of the reply survive.
		expect(squash(narrow)).toContain("so its tail is longer than 48 columns.");

		tui.resize(80, 30);
		await tui.waitFor("an 80-column frame again", frame(80));
	});
});
