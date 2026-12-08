import assert from "node:assert";
import { afterEach, describe, it } from "node:test";
import { Editor } from "../../src/editor/editor.ts";
import { KeybindingsManager, setKeybindings, TUI_KEYBINDINGS } from "../../src/keyboard/keybindings.ts";
import { TuiMainScreen } from "../../src/tui/tui-main-screen.ts";
import { defaultEditorTheme } from "../test-themes.ts";
import { VirtualTerminal } from "../virtual-terminal.ts";

afterEach(() => {
	setKeybindings(new KeybindingsManager(TUI_KEYBINDINGS));
});

function createEditor(): Editor {
	return new Editor(new TuiMainScreen(new VirtualTerminal()), defaultEditorTheme);
}

// The hardcoded matchesKey(data, "shift+space") in the editor moved to a configurable binding (AGENTS.md key rule).
describe("Editor insert-space keybinding", () => {
	it("defaults tui.editor.insertSpace to shift+space", () => {
		assert.strictEqual(TUI_KEYBINDINGS["tui.editor.insertSpace"].defaultKeys, "shift+space");
	});

	it("inserts a regular space for the default shift+space key", () => {
		const editor = createEditor();
		editor.handleInput("\x1b[32;2u"); // Kitty shift+space
		assert.strictEqual(editor.getText(), " ");
	});

	it("responds to a remapped key and ignores it without the binding", () => {
		const unbound = createEditor();
		unbound.handleInput("\x1b[15~"); // f5, not bound by default
		assert.strictEqual(unbound.getText(), "");

		setKeybindings(new KeybindingsManager(TUI_KEYBINDINGS, { "tui.editor.insertSpace": "f5" }));
		const editor = createEditor();
		editor.handleInput("\x1b[15~"); // f5
		assert.strictEqual(editor.getText(), " ");
	});
});
