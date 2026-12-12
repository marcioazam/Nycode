import assert from "node:assert";
import { describe, it } from "node:test";
import { visibleWidth } from "../../src/ansi-text/ansi-text.ts";
import { getKeybindings, KeybindingsManager, setKeybindings, TUI_KEYBINDINGS } from "../../src/keyboard/keybindings.ts";
import { SettingsList, type SettingsListTheme } from "../../src/selection-lists/settings-list.ts";

const testTheme: SettingsListTheme = {
	label: (text) => text,
	value: (text) => text,
	description: (text) => text,
	cursor: "> ",
	hint: (text) => text,
};

const items = [
	{
		id: "tui-mode",
		label: "TUI mode",
		currentValue: "regular",
		values: ["regular", "fullscreen"],
	},
];

describe("SettingsList", () => {
	it("includes spaces in an active search instead of changing the selected setting", () => {
		const changes: Array<{ id: string; value: string }> = [];
		const list = new SettingsList(
			items.map((item) => ({ ...item })),
			10,
			testTheme,
			(id, value) => changes.push({ id, value }),
			() => {},
			{ enableSearch: true },
		);

		for (const character of "TUI mode") list.handleInput(character);

		assert.deepStrictEqual(changes, []);
		assert.match(list.render(80)[0] ?? "", /TUI mode/);

		list.handleInput("\r");
		assert.deepStrictEqual(changes, [{ id: "tui-mode", value: "fullscreen" }]);
	});

	it("keeps the selection when a cursor key leaves the query unchanged", () => {
		const changes: Array<{ id: string; value: string }> = [];
		const list = new SettingsList(
			["Alpha mode", "Beta mode", "Other"].map((label) => ({
				id: label,
				label,
				currentValue: "off",
				values: ["off", "on"],
			})),
			10,
			testTheme,
			(id, value) => changes.push({ id, value }),
			() => {},
			{ enableSearch: true },
		);

		// Line 0 is the search input; the selected setting is the row with the cursor below it.
		const selectedRow = () =>
			list
				.render(80)
				.slice(1)
				.find((line) => line.startsWith("> "));

		for (const character of "mode") list.handleInput(character);
		list.handleInput("\x1b[B");
		const browsed = selectedRow();
		list.handleInput("\x1b[D"); // Left
		list.handleInput("\x1b[H"); // Home

		assert.notStrictEqual(browsed, undefined);
		assert.strictEqual(selectedRow(), browsed);
		list.handleInput("\r");
		assert.strictEqual(changes.length, 1);
		assert.ok(browsed?.includes(changes[0]!.id));
	});

	it("keeps Space as a change shortcut before a search query is entered", () => {
		const changes: Array<{ id: string; value: string }> = [];
		const list = new SettingsList(
			items.map((item) => ({ ...item })),
			10,
			testTheme,
			(id, value) => changes.push({ id, value }),
			() => {},
			{ enableSearch: true },
		);

		list.handleInput(" ");

		assert.deepStrictEqual(changes, [{ id: "tui-mode", value: "fullscreen" }]);
	});

	it("moves by one visible page with selection page keys (#7629)", () => {
		const list = new SettingsList(
			Array.from({ length: 12 }, (_, index) => ({
				id: `setting-${index}`,
				label: `Setting ${index}`,
				currentValue: String(index),
			})),
			5,
			testTheme,
			() => {},
			() => {},
		);

		list.handleInput("\x1b[6~");
		assert.match(list.render(80).join("\n"), /> Setting 5/);
		list.handleInput("\x1b[6~");
		list.handleInput("\x1b[6~");
		assert.match(list.render(80).join("\n"), /> Setting 11/);
		list.handleInput("\x1b[5~");
		assert.match(list.render(80).join("\n"), /> Setting 6/);
	});

	it("fits the empty-list message into a narrow width", () => {
		const list = new SettingsList(
			[],
			10,
			testTheme,
			() => {},
			() => {},
		);
		for (const line of list.render(8)) assert.ok(visibleWidth(line) <= 8, JSON.stringify(line));
	});

	it("restores the opener and keeps the submenu closed when navigateTo names no setting", () => {
		let opened = 0;
		let close: ((value?: string, options?: { navigateTo?: string }) => void) | undefined;
		const list = new SettingsList(
			[
				{ id: "first", label: "First", currentValue: "a" },
				{
					id: "second",
					label: "Second",
					currentValue: "b",
					submenu: (_value, done) => {
						opened++;
						close = done;
						return { render: () => ["SUBMENU"], invalidate() {} };
					},
				},
			],
			10,
			testTheme,
			() => {},
			() => {},
		);
		list.handleInput("\x1b[B");
		list.handleInput("\r");
		assert.strictEqual(opened, 1);

		close?.(undefined, { navigateTo: "missing" });

		assert.strictEqual(opened, 1);
		assert.match(list.render(80).join("\n"), /> Second/);
	});

	it("names the configured select keys in the hint", () => {
		const previousKeybindings = getKeybindings();
		setKeybindings(
			new KeybindingsManager(TUI_KEYBINDINGS, { "tui.select.confirm": "ctrl+y", "tui.select.cancel": "ctrl+q" }),
		);
		try {
			const list = new SettingsList(
				items,
				10,
				testTheme,
				() => {},
				() => {},
			);

			assert.match(list.render(80).join("\n"), /ctrl\+y\/space to change · ctrl\+q to cancel/);
		} finally {
			setKeybindings(previousKeybindings);
		}
	});

	// Labels come from theme file names and extension tool names; a raw ESC would reach the terminal.
	it("shows control characters of a label as spaces instead of sending them to the terminal", () => {
		const list = new SettingsList(
			[{ id: "x", label: "ev\x1b]2;PWNED\x07il", currentValue: "on", values: ["on", "off"] }],
			10,
			testTheme,
			() => {},
			() => {},
		);

		const output = list.render(80).join("\n");

		assert.ok(!/[\x00-\x08\x0b-\x1f\x7f]/.test(output), JSON.stringify(output));
		assert.match(output, /ev \]2;PWNED il/);
	});

	it("shows control characters of a current value and a description as spaces", () => {
		const list = new SettingsList(
			[
				{
					id: "x",
					label: "x",
					currentValue: "v\x1b]0;PWNED\x07al",
					description: "d\x1b]0;PWNED\x07esc\nsecond line",
				},
			],
			10,
			testTheme,
			() => {},
			() => {},
		);

		const output = list.render(80).join("\n");

		assert.ok(!/[\x00-\x09\x0b-\x1f\x7f]/.test(output), JSON.stringify(output));
		assert.match(output, /v \]0;PWNED al/);
		assert.match(output, /d \]0;PWNED esc\n {2}second line/);
	});

	it("renders a list of 200000 items (the widest label is found without spreading the array)", () => {
		const many = Array.from({ length: 200_000 }, (_, index) => ({
			id: `s${index}`,
			label: `Setting ${index}`,
			currentValue: "on",
			values: ["on", "off"],
		}));
		const list = new SettingsList(
			many,
			10,
			testTheme,
			() => {},
			() => {},
		);

		assert.match(list.render(80).join("\n"), /Setting 0 +on/);
	});

	describe("toggle key", () => {
		const build = (changes: string[]) =>
			new SettingsList(
				items.map((item) => ({ ...item })),
				10,
				testTheme,
				(_id, value) => changes.push(value),
				() => {},
			);

		it("defaults to a plain space and names it in the hint", () => {
			assert.deepStrictEqual(TUI_KEYBINDINGS["tui.select.toggle"].defaultKeys, "space");
			const changes: string[] = [];
			const list = build(changes);
			list.handleInput(" ");
			assert.deepStrictEqual(changes, ["fullscreen"]);
			assert.match(list.render(80).join("\n"), /enter\/space to change/);
		});

		it("follows a rebound key: the old space no longer toggles and the hint shows the new key", () => {
			const previousKeybindings = getKeybindings();
			setKeybindings(new KeybindingsManager(TUI_KEYBINDINGS, { "tui.select.toggle": "ctrl+t" }));
			try {
				const changes: string[] = [];
				const list = build(changes);
				list.handleInput(" ");
				assert.deepStrictEqual(changes, []);
				list.handleInput("\x14");
				assert.deepStrictEqual(changes, ["fullscreen"]);
				assert.match(list.render(80).join("\n"), /enter\/ctrl\+t to change/);
			} finally {
				setKeybindings(previousKeybindings);
			}
		});
	});
});
