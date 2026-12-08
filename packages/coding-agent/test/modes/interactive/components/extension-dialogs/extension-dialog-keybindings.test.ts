import { setKeybindings } from "@nycode/tui";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { KEYBINDINGS, KeybindingsManager } from "../../../../../src/core/keybindings/keybindings.ts";
import { ExtensionInputComponent } from "../../../../../src/modes/interactive/components/extension-dialogs/extension-input.ts";
import { ExtensionSelectorComponent } from "../../../../../src/modes/interactive/components/extension-dialogs/extension-selector.ts";
import { initTheme } from "../../../../../src/modes/interactive/theme/theme.ts";
import { stripAnsi } from "../../../../../src/text/ansi.ts";

function selectedOption(selector: ExtensionSelectorComponent): string | undefined {
	const output = stripAnsi(selector.render(80).join("\n"));
	return output
		.split("\n")
		.find((line) => line.trim().startsWith("→ "))
		?.trim()
		.replace(/^→ /, "");
}

// The fixed "j"/"k"/"\n" keys of the extension dialogs moved to configurable bindings (AGENTS.md key rule).
describe("extension dialog keybindings", () => {
	beforeAll(() => {
		initTheme("dark");
	});

	beforeEach(() => {
		setKeybindings(new KeybindingsManager());
	});

	it("defaults app.extensionDialog.up/down/confirm to the old fixed keys", () => {
		expect(KEYBINDINGS["app.extensionDialog.up"].defaultKeys).toBe("k");
		expect(KEYBINDINGS["app.extensionDialog.down"].defaultKeys).toBe("j");
		expect(KEYBINDINGS["app.extensionDialog.confirm"].defaultKeys).toBe("ctrl+j");
	});

	it("moves the selection with the default j/k keys and confirms with the newline byte", () => {
		const chosen: string[] = [];
		const selector = new ExtensionSelectorComponent(
			"Choose",
			["option-1", "option-2"],
			(option) => chosen.push(option),
			() => {},
		);

		selector.handleInput("j");
		expect(selectedOption(selector)).toBe("option-2");
		selector.handleInput("k");
		expect(selectedOption(selector)).toBe("option-1");
		selector.handleInput("j");
		selector.handleInput("\n");
		expect(chosen).toEqual(["option-2"]);
	});

	it("responds to remapped keys instead of the defaults", () => {
		setKeybindings(
			new KeybindingsManager({
				"app.extensionDialog.up": "x",
				"app.extensionDialog.down": "m",
				"app.extensionDialog.confirm": "y",
			}),
		);
		const chosen: string[] = [];
		const selector = new ExtensionSelectorComponent(
			"Choose",
			["option-1", "option-2"],
			(option) => chosen.push(option),
			() => {},
		);

		selector.handleInput("j");
		expect(selectedOption(selector)).toBe("option-1");
		selector.handleInput("m");
		expect(selectedOption(selector)).toBe("option-2");
		selector.handleInput("x");
		expect(selectedOption(selector)).toBe("option-1");
		selector.handleInput("m");
		// The "\n" byte is still Enter (tui.select.confirm) outside Kitty protocol; only the extra key moved.
		selector.handleInput("y");
		expect(chosen).toEqual(["option-2"]);
	});

	it("submits the input with the newline byte by default and with a remapped key", () => {
		const submitted: string[] = [];
		const input = new ExtensionInputComponent(
			"Title",
			undefined,
			(value) => submitted.push(value),
			() => {},
		);
		input.handleInput("a");
		input.handleInput("\n");
		expect(submitted).toEqual(["a"]);

		setKeybindings(new KeybindingsManager({ "app.extensionDialog.confirm": "y" }));
		const remapped: string[] = [];
		const input2 = new ExtensionInputComponent(
			"Title",
			undefined,
			(value) => remapped.push(value),
			() => {},
		);
		input2.handleInput("b");
		input2.handleInput("y");
		expect(remapped).toEqual(["b"]);
	});
});
