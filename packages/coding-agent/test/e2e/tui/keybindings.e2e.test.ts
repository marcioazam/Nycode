// Shortcuts: a keybindings.json remap (new key works, old one does not), a broken file, and the default keys that
// show on screen. Defaults are the shipped ones, so the claude-compat layer's (Alt+T, Ctrl+Shift+.) count, not the
// bare core table of docs/keybindings.md; the `?` panel and /atalhos list them.
import { describe, expect, test } from "vitest";
import { reply } from "../support/fake-llm.ts";
import { squash, submit, useRig } from "./helpers.ts";

const rig = useRig();
const REASONING = "my private reasoning here";
const THINKING_HIDDEN = "Thinking blocks: hidden";

/** One answered prompt whose reasoning is on screen: the state the thinking toggle acts on. */
async function withReasoning(tui: Awaited<ReturnType<typeof rig.start>>): Promise<void> {
	rig.llm.script(reply("ANSWER-OK", REASONING));
	await submit(tui, "hi");
	await tui.waitFor("the reply with its reasoning", (s) => s.includes("ANSWER-OK") && s.includes(REASONING));
}

describe("keybindings.json", () => {
	test("a remapped action answers to the new key and no longer to the old one", async () => {
		rig.box.writeAgent("keybindings.json", `${JSON.stringify({ "app.thinking.toggle": "alt+j" })}\n`);
		const tui = await rig.start();
		await withReasoning(tui);

		tui.keys("M-t"); // the default key: now unbound
		tui.type("x");
		// Input is handled in order: once "x" shows, the Alt+T before it has been handled too.
		const unchanged = await tui.waitFor("a typed barrier", (s) => s.includes("❯ x"));
		expect(unchanged).toContain(REASONING);
		expect(unchanged).not.toContain("Thinking blocks:");
		tui.keys("BSpace");

		tui.keys("M-j"); // the new key
		const screen = await tui.waitFor("the reasoning collapsed", (s) => s.includes(THINKING_HIDDEN));
		expect(screen).not.toContain(REASONING);
	});

	for (const [name, content, reason] of [
		["not JSON", "{ not json", "Invalid keybindings file"],
		["not an object", "[1]", "top-level value is not a keybindings object"],
	] as const) {
		test(`a keybindings.json that is ${name} warns on startup and the default keys keep working`, async () => {
			rig.box.writeAgent("keybindings.json", content);
			const tui = await rig.start();
			const warned = await tui.waitFor("the warning", (s) => squash(s).includes(reason));
			expect(squash(warned)).toContain("keybindings.json");
			await withReasoning(tui);
			tui.keys("M-t");
			const screen = await tui.waitFor("the default toggle", (s) => s.includes(THINKING_HIDDEN));
			expect(screen).not.toContain(REASONING);
		});
	}
});

describe("default shortcuts on screen", () => {
	test("Alt+T toggles the thinking blocks and Alt+Shift+T cycles the thinking level", async () => {
		const tui = await rig.start();
		await withReasoning(tui);
		tui.keys("M-t");
		await tui.waitFor("the reasoning hidden", (s) => s.includes(THINKING_HIDDEN) && !s.includes(REASONING));
		tui.keys("M-t");
		await tui.waitFor("the reasoning shown", (s) => s.includes("Thinking blocks: visible") && s.includes(REASONING));

		expect(tui.pane()).toContain("Fake m1 (medium)");
		tui.type("\x1b[116;4u"); // alt+shift+t as the kitty protocol writes it
		await tui.waitFor(
			"the next level in the footer",
			(s) => s.includes("Thinking level: high") && s.includes("Fake m1 (high)"),
		);
	});

	test("Ctrl+Shift+. cycles to the next model and the footer follows", async () => {
		const tui = await rig.start();
		// The footer is drawn after the editor: wait for it before the key, which must find the model list loaded.
		await tui.waitFor("the model in the footer", (s) => /^Fake m1 /m.test(s));
		tui.type("\x1b[46;6u"); // ctrl+shift+.
		await tui.waitFor(
			"the next model in the footer",
			(s) => s.includes("Switched to Fake m2") && /^Fake m2 /m.test(s),
		);

		rig.llm.script(reply("FROM-M2"));
		await submit(tui, "which model");
		await tui.waitFor("the reply", (s) => s.includes("FROM-M2"));
		expect(rig.llm.turns().map((turn) => turn.body.model)).toEqual(["m2"]);
	});

	test("Shift+Tab cycles the permission mode in the footer", async () => {
		const tui = await rig.start();
		await tui.waitFor("the permission mode in the footer", (s) => s.includes("⏵ ask"));
		tui.keys("BTab");
		const screen = await tui.waitFor("the next permission mode", (s) => s.includes("⏵⏵ acceptEdits"));
		expect(screen).toContain("Modo de permissão: Accept Edits");
	});

	test("/ opens the command palette and Escape closes it", async () => {
		const tui = await rig.start();
		tui.type("/");
		await tui.waitFor("the command list", (s) => s.includes("copy-code") && /\(1\/\d+\)/.test(s));
		tui.keys("Escape");
		await tui.waitFor("the list closed", (s) => !s.includes("copy-code"));
	});
});
