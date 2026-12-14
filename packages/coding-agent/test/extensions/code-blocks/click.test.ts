// The "⧉ copiar" button of code blocks in the fullscreen TUI: an OSC 8 link whose click copies the block's code.
// Regression: after the TuiAltScreen split the extension lost its click route and every header showed "/copy-code".
import assert from "node:assert/strict";
import {
	getOsc8LinkAtColumn,
	Markdown,
	resetCapabilitiesCache,
	setCapabilities,
	stripTerminalSequences,
	type TUI,
	TuiAltScreen,
	TuiMainScreen,
	visibleWidth,
} from "@nycode/tui";
import { afterEach, beforeEach, test, vi } from "vitest";
import { VirtualTerminal } from "../../../../tui/test/virtual-terminal.ts";
import type { ExtensionAPI, ExtensionContext } from "../../../src/core/extensions/types.ts";
import codeBlocks from "../../../src/extensions/code-blocks/index.ts";
import { getMarkdownTheme, initTheme } from "../../../src/modes/interactive/theme/theme.ts";
import { createInteractiveTuiReference } from "../../../src/modes/interactive/tui-renderer.ts";

const clipboard = vi.hoisted(() => ({
	copyToClipboard: vi.fn<(text: string) => Promise<void>>(async () => {}),
	readClipboardFilePaths: vi.fn<() => Promise<string[] | null>>(async () => null),
	readClipboardText: vi.fn<() => Promise<string | null>>(async () => null),
}));
vi.mock("../../../src/clipboard/clipboard.ts", () => clipboard);

initTheme("dark");

beforeEach(() => {
	vi.stubEnv("TERM", "xterm-256color");
	vi.stubEnv("WAYLAND_DISPLAY", ""); // else the copy runs the real wl-copy and lands in the developer's clipboard
	setCapabilities({ images: null, trueColor: true, hyperlinks: true });
	clipboard.copyToClipboard.mockClear();
});
afterEach(() => {
	vi.unstubAllEnvs();
	resetCapabilitiesCache();
});

const BLOCK = "```python\nprint(1)\n```";

type Handler = (event: unknown, ctx: ExtensionContext) => void;

/** Loads the extension and starts a session whose widgets mount on `tui`; returns the notices it shows. */
function startSession(tui: TUI): string[] {
	const handlers = new Map<string, Handler>();
	codeBlocks({
		on: (name: string, handler: Handler) => handlers.set(name, handler),
		getSettings: () => ({}),
	} as unknown as ExtensionAPI);
	const notices: string[] = [];
	const ctx = {
		hasUI: true,
		ui: {
			notify: (message: string) => notices.push(message),
			setWidget: (_key: string, factory: (tui: TUI) => unknown) => factory(tui),
		},
	} as unknown as ExtensionContext;
	handlers.get("session_start")?.({}, ctx);
	return notices;
}

test("fullscreen: the header button is a nycode-copy: link and its click copies exactly the block's code", async () => {
	const terminal = new VirtualTerminal(60, 8);
	const opened: string[] = [];
	const tui = new TuiAltScreen(terminal, false, undefined, { openUrl: (url) => opened.push(url) });
	// InteractiveMode hands widget factories a stable reference to the current renderer, not the renderer itself.
	const notices = startSession(createInteractiveTuiReference(() => tui));
	tui.addChild(new Markdown(BLOCK, 0, 0, getMarkdownTheme()));
	try {
		tui.start();
		await terminal.waitForRender();
		const screen = tui.getScreenLines();
		const row = screen.findIndex((line) => stripTerminalSequences(line).includes("⧉ copiar"));
		assert.ok(row >= 0, `no copy button:\n${screen.map((line) => stripTerminalSequences(line)).join("\n")}`);
		const header = screen[row] ?? "";
		const plain = stripTerminalSequences(header);
		const col = visibleWidth(plain.slice(0, plain.indexOf("⧉")));
		assert.match(getOsc8LinkAtColumn(header, col) ?? "", /^nycode-copy:/);
		terminal.sendInput(`\x1b[<0;${col + 1};${row + 1}M`);
		terminal.sendInput(`\x1b[<0;${col + 1};${row + 1}m`);
		await vi.waitFor(() => assert.deepEqual(notices, ["Código copiado (1 linha)"]));
		assert.deepEqual(clipboard.copyToClipboard.mock.calls, [["print(1)"]]);
		assert.deepEqual(opened, [], "the copy link never reaches the host URL opener");
	} finally {
		tui.stop();
	}
});

test("regular mode: the terminal owns link clicks, so the header shows /copy-code instead of a button", async () => {
	const terminal = new VirtualTerminal(60, 8);
	const tui = new TuiMainScreen(terminal);
	startSession(createInteractiveTuiReference(() => tui));
	tui.addChild(new Markdown(BLOCK, 0, 0, getMarkdownTheme()));
	try {
		tui.start();
		await terminal.waitForRender();
		const viewport = terminal.getViewport().join("\n");
		assert.match(viewport, /python +\/copy-code/);
		assert.doesNotMatch(viewport, /⧉ copiar/);
	} finally {
		tui.stop();
	}
});

/** Clicks the header button on the first screen row that shows it; returns false when no row does. */
async function clickCopyButton(tui: TuiAltScreen, terminal: VirtualTerminal): Promise<boolean> {
	await terminal.waitForRender();
	const screen = tui.getScreenLines();
	const row = screen.findIndex((line) => stripTerminalSequences(line).includes("⧉ copiar"));
	if (row < 0) return false;
	const plain = stripTerminalSequences(screen[row] ?? "");
	const col = visibleWidth(plain.slice(0, plain.indexOf("⧉")));
	terminal.sendInput(`\x1b[<0;${col + 1};${row + 1}M`);
	terminal.sendInput(`\x1b[<0;${col + 1};${row + 1}m`);
	return true;
}

test("a TUI mode switch back to fullscreen keeps the button working on the new renderer", async () => {
	// switchTuiMode builds a new renderer and does not re-run widget factories.
	const first = new VirtualTerminal(60, 8);
	const second = new VirtualTerminal(60, 8);
	const alt1 = new TuiAltScreen(first);
	const alt2 = new TuiAltScreen(second);
	let current: TUI = alt1;
	const notices = startSession(createInteractiveTuiReference(() => current));
	alt2.addChild(new Markdown(BLOCK, 0, 0, getMarkdownTheme()));
	current = alt2;
	try {
		alt2.start();
		assert.ok(await clickCopyButton(alt2, second), "the fullscreen header shows the button");
		await vi.waitFor(() => assert.deepEqual(notices, ["Código copiado (1 linha)"]));
	} finally {
		alt2.stop();
	}
});

test("a TUI mode switch from regular to fullscreen turns the /copy-code label into the button", async () => {
	const main = new TuiMainScreen(new VirtualTerminal(60, 8));
	const terminal = new VirtualTerminal(60, 8);
	const alt = new TuiAltScreen(terminal);
	let current: TUI = main;
	const notices = startSession(createInteractiveTuiReference(() => current));
	alt.addChild(new Markdown(BLOCK, 0, 0, getMarkdownTheme()));
	current = alt;
	try {
		alt.start();
		assert.ok(await clickCopyButton(alt, terminal), "the fullscreen header shows the button");
		await vi.waitFor(() => assert.deepEqual(notices, ["Código copiado (1 linha)"]));
	} finally {
		alt.stop();
	}
});
