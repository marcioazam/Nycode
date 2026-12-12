import assert from "node:assert";
import { afterEach, describe, it } from "node:test";
import { getKeybindings, KeybindingsManager, setKeybindings, TUI_KEYBINDINGS } from "../../src/keyboard/keybindings.ts";
import type { Component } from "../../src/tui/component.ts";
import { TuiMainScreen } from "../../src/tui/tui-main-screen.ts";
import { VirtualTerminal } from "../virtual-terminal.ts";

// Kitty CSI-u encodings: 100 is "d", 120 is "x", modifier 6 is shift+ctrl.
const SHIFT_CTRL_D = "\x1b[100;6u";
const SHIFT_CTRL_X = "\x1b[120;6u";

class InputRecorder implements Component {
	readonly inputs: string[] = [];

	render(): string[] {
		return [""];
	}

	handleInput(data: string): void {
		this.inputs.push(data);
	}

	invalidate(): void {}
}

function start(): { terminal: VirtualTerminal; tui: TuiMainScreen; recorder: InputRecorder; debugCalls: number[] } {
	const terminal = new VirtualTerminal(80, 24);
	const tui = new TuiMainScreen(terminal);
	const recorder = new InputRecorder();
	const debugCalls: number[] = [];
	tui.onDebug = () => debugCalls.push(debugCalls.length);
	tui.setFocus(recorder);
	tui.start();
	return { terminal, tui, recorder, debugCalls };
}

describe("TUI debug key", () => {
	const previousKeybindings = getKeybindings();
	afterEach(() => setKeybindings(previousKeybindings));

	it("is the tui.app.debug keybinding, shift+ctrl+d by default", () => {
		assert.strictEqual(TUI_KEYBINDINGS["tui.app.debug"].defaultKeys, "shift+ctrl+d");
		assert.deepStrictEqual(new KeybindingsManager(TUI_KEYBINDINGS).getKeys("tui.app.debug"), ["shift+ctrl+d"]);
	});

	it("calls onDebug for the default chord and keeps it from the focused component", () => {
		setKeybindings(new KeybindingsManager(TUI_KEYBINDINGS));
		const { terminal, tui, recorder, debugCalls } = start();
		terminal.sendInput(SHIFT_CTRL_D);
		assert.strictEqual(debugCalls.length, 1);
		assert.deepStrictEqual(recorder.inputs, []);
		tui.stop();
	});

	it("follows a rebinding: the new chord debugs and the old one reaches the focused component", () => {
		setKeybindings(new KeybindingsManager(TUI_KEYBINDINGS, { "tui.app.debug": "shift+ctrl+x" }));
		const { terminal, tui, recorder, debugCalls } = start();
		terminal.sendInput(SHIFT_CTRL_D);
		assert.strictEqual(debugCalls.length, 0);
		assert.deepStrictEqual(recorder.inputs, [SHIFT_CTRL_D]);
		terminal.sendInput(SHIFT_CTRL_X);
		assert.strictEqual(debugCalls.length, 1);
		tui.stop();
	});

	it("is disabled by an empty binding", () => {
		setKeybindings(new KeybindingsManager(TUI_KEYBINDINGS, { "tui.app.debug": [] }));
		const { terminal, tui, recorder, debugCalls } = start();
		terminal.sendInput(SHIFT_CTRL_D);
		assert.strictEqual(debugCalls.length, 0);
		assert.deepStrictEqual(recorder.inputs, [SHIFT_CTRL_D]);
		tui.stop();
	});
});
