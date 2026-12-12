import { setKeybindings } from "@nycode/tui";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { KeybindingsManager } from "../../../../../src/core/keybindings/keybindings.ts";
import { ThinkingSelectorComponent } from "../../../../../src/modes/interactive/components/model-selectors/thinking-selector.ts";
import { initTheme } from "../../../../../src/modes/interactive/theme/theme.ts";
import { stripAnsi } from "../../../../../src/text/ansi.ts";

describe("thinking selector", () => {
	beforeAll(() => {
		initTheme("dark");
	});

	beforeEach(() => {
		setKeybindings(new KeybindingsManager());
	});

	it("keeps the current thinking level marked while browsing", () => {
		const selector = new ThinkingSelectorComponent(
			"medium",
			["medium", "high"],
			() => {},
			() => {},
		);
		const getLevelRow = (level: string): string | undefined =>
			selector
				.getSelectList()
				.render(80)
				.map((line) => stripAnsi(line))
				.find((line) => line.includes(level));

		expect(selector.getSelectList().getSelectedItem()?.label).toBe("✓ medium");
		expect(getLevelRow("medium")?.startsWith("→ ✓ medium")).toBe(true);
		selector.handleInput("\x1b[B");
		expect(getLevelRow("medium")?.startsWith("  ✓ medium")).toBe(true);
		expect(getLevelRow("high")?.startsWith("→   high")).toBe(true);
	});

	it("uses the configured save binding", () => {
		setKeybindings(new KeybindingsManager({ "app.thinking.save": "ctrl+r" }));
		const saveDefault = vi.fn();
		const selector = new ThinkingSelectorComponent(
			"medium",
			["medium", "high"],
			() => {},
			() => {},
			saveDefault,
		);

		expect(stripAnsi(selector.render(80).join("\n"))).toContain("Ctrl+R to set as default");
		selector.handleInput("\x13");
		expect(saveDefault).not.toHaveBeenCalled();
		selector.handleInput("\x12");
		expect(saveDefault).toHaveBeenCalledWith("medium");
	});

	it("submits the highlighted item when tui.select.confirm is rebound away from Enter", () => {
		setKeybindings(new KeybindingsManager({ "tui.select.confirm": "ctrl+y" }));
		const onSelect = vi.fn();
		const selector = new ThinkingSelectorComponent("medium", ["medium", "high"], onSelect, () => {});

		selector.handleInput("h");
		selector.handleInput("i");
		selector.handleInput("\r");

		expect(onSelect).toHaveBeenCalledWith("high");
	});

	// BUG-AD: claude-compat unbinds app.thinking.save (Ctrl+S is the editor's draft), and the hint showed an empty key
	// name: "Enter to select ·  to set as default · Esc to cancel".
	it("leaves the set-as-default hint out while app.thinking.save has no key", () => {
		setKeybindings(new KeybindingsManager({ "app.thinking.save": [] }));
		const selector = new ThinkingSelectorComponent(
			"medium",
			["medium", "high"],
			() => {},
			() => {},
			vi.fn(),
		);
		const text = stripAnsi(selector.render(80).join("\n"));
		expect(text).toContain("Enter to select · Escape/Ctrl+C to cancel");
		expect(text).not.toContain("set as default");
	});
});
