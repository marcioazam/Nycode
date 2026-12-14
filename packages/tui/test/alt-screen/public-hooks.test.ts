import assert from "node:assert";
import type { EventEmitter } from "node:events";
import { describe, it } from "node:test";
import {
	getPrimaryScrollSnapshot,
	handleLinkScheme,
	isSelectionPressActive,
	observeTerminalInput,
	replaceScrollToEndIndicator,
} from "../../src/alt-screen/public-hooks.ts";
import { TuiAltScreen } from "../../src/alt-screen/tui-alt-screen.ts";
import { Text } from "../../src/components/text.ts";
import { TuiMainScreen } from "../../src/tui/tui-main-screen.ts";
import { VirtualTerminal } from "../virtual-terminal.ts";

const content = Array.from({ length: 30 }, (_, i) => `line ${i}`).join("\n");
const osc8 = (text: string, url: string): string => `\x1b]8;;${url}\x1b\\${text}\x1b]8;;\x1b\\`;

describe("public hooks (seam K10)", () => {
	it("reads the primary scroll area of the last frame and scrolls it", async () => {
		const terminal = new VirtualTerminal(20, 5);
		const tui = new TuiAltScreen(terminal);
		try {
			tui.addChild(new Text(content, 0, 0));
			assert.strictEqual(getPrimaryScrollSnapshot(tui), undefined, "no frame yet");
			tui.start();
			await terminal.waitForRender();
			const snapshot = getPrimaryScrollSnapshot(tui);
			assert.ok(snapshot);
			assert.strictEqual(snapshot.contentLines.length, 30);
			assert.deepStrictEqual(snapshot.rect, { x: 0, y: 0, width: 20, height: 5 });
			assert.strictEqual(snapshot.scrollTop, 25, "follows the end of the content");
			assert.strictEqual(snapshot.isFollowingEnd, true);

			snapshot.scrollTo(3, { disableFollow: true });
			await terminal.waitForRender();
			assert.strictEqual(getPrimaryScrollSnapshot(tui)?.scrollTop, 3);
			assert.strictEqual(getPrimaryScrollSnapshot(tui)?.isFollowingEnd, false, "scrolled away from the end");
		} finally {
			tui.stop();
		}
	});

	it("has no scroll snapshot and no selection outside fullscreen mode", async () => {
		const terminal = new VirtualTerminal(20, 5);
		const tui = new TuiMainScreen(terminal);
		try {
			tui.addChild(new Text(content, 0, 0));
			tui.start();
			await terminal.waitForRender();
			assert.strictEqual(getPrimaryScrollSnapshot(tui), undefined);
			assert.strictEqual(isSelectionPressActive(tui), false);
		} finally {
			tui.stop();
		}
	});

	it("reports a mouse press as an active selection until the release", async () => {
		const terminal = new VirtualTerminal(20, 5);
		const tui = new TuiAltScreen(terminal);
		try {
			tui.addChild(new Text(content, 0, 0));
			tui.start();
			await terminal.waitForRender();
			assert.strictEqual(isSelectionPressActive(tui), false);
			terminal.sendInput("\x1b[<0;3;2M");
			assert.strictEqual(isSelectionPressActive(tui), true);
			terminal.sendInput("\x1b[<0;3;2m");
			assert.strictEqual(isSelectionPressActive(tui), false);
		} finally {
			tui.stop();
		}
	});

	it("observes raw stdin chunks until unsubscribed, without consuming them", () => {
		const seen: string[] = [];
		const stdin = process.stdin as unknown as EventEmitter;
		const before = stdin.listenerCount("data");
		const off = observeTerminalInput((chunk) => seen.push(chunk));
		stdin.emit("data", Buffer.from("\x1b[I"));
		stdin.emit("data", "abc");
		assert.deepStrictEqual(seen, ["\x1b[I", "abc"]);
		off();
		stdin.emit("data", "later");
		assert.deepStrictEqual(seen, ["\x1b[I", "abc"]);
		assert.strictEqual(stdin.listenerCount("data"), before);
		process.stdin.pause(); // a data listener put stdin in flowing mode, which would keep the test process alive
	});

	it("replaces the jump-to-end label while scrolled away and restores the previous one", async () => {
		const terminal = new VirtualTerminal(30, 5);
		const tui = new TuiAltScreen(terminal, false, undefined, { scrollToEndIndicator: () => "ORIGINAL" });
		try {
			tui.addChild(new Text(content, 0, 0));
			tui.start();
			await terminal.waitForRender();
			let seen: (() => string) | undefined;
			const restore = replaceScrollToEndIndicator(tui, (current) => {
				seen = current;
				return () => " VOLTAR AO FIM ";
			});
			assert.strictEqual(seen?.(), "ORIGINAL");
			getPrimaryScrollSnapshot(tui)?.scrollTo(3, { disableFollow: true });
			await terminal.waitForRender();
			assert.ok(terminal.getViewport().join("\n").includes("VOLTAR AO FIM"));
			restore();
			getPrimaryScrollSnapshot(tui)?.scrollTo(4, { disableFollow: true });
			await terminal.waitForRender();
			assert.ok(terminal.getViewport().join("\n").includes("ORIGINAL"));
		} finally {
			tui.stop();
		}
	});

	it("restoring the jump-to-end label after the renderer left fullscreen mode does not throw", () => {
		// InteractiveMode hands extensions a stable reference whose target changes when the renderer is replaced.
		const alt = new TuiAltScreen(new VirtualTerminal(20, 5), false, undefined, {
			scrollToEndIndicator: () => "ORIGINAL",
		});
		const main = new TuiMainScreen(new VirtualTerminal(20, 5));
		let current: TuiAltScreen | TuiMainScreen = alt;
		const reference = new Proxy({} as TuiAltScreen, {
			get: (_target, property) => {
				const value = Reflect.get(current, property, current);
				return typeof value === "function" ? value.bind(current) : value;
			},
			getPrototypeOf: () => Reflect.getPrototypeOf(current),
		});
		const restore = replaceScrollToEndIndicator(reference, () => () => "NOVO");
		assert.strictEqual(alt.getScrollToEndIndicator()?.(), "NOVO");
		current = main;
		assert.doesNotThrow(restore);
	});

	it("replacing the jump-to-end label is a no-op outside fullscreen mode", () => {
		const tui = new TuiMainScreen(new VirtualTerminal(20, 5));
		let called = false;
		const restore = replaceScrollToEndIndicator(tui, () => {
			called = true;
			return () => "";
		});
		restore();
		assert.strictEqual(called, false);
	});

	it("sends clicks on a registered link scheme to its handler, other links to the host opener", async () => {
		const terminal = new VirtualTerminal(20, 5);
		const opened: string[] = [];
		const handled: string[] = [];
		const tui = new TuiAltScreen(terminal, false, undefined, { openUrl: (url) => opened.push(url) });
		try {
			assert.strictEqual(
				handleLinkScheme(tui, "app-copy:", () => handled.push("stale")),
				true,
			);
			handleLinkScheme(tui, "app-copy:", (url) => handled.push(url)); // a reloaded extension replaces its handler
			// The scheme matches exactly: `app-copyx:` is neither the registered scheme nor a safe target, so nothing opens.
			const links = [osc8("copy", "app-copy:42"), osc8("site", "https://example.com"), osc8("near", "app-copyx:1")];
			tui.addChild(new Text(links.join("\n"), 0, 0));
			tui.start();
			await terminal.waitForRender();
			for (const row of [1, 2, 3]) {
				terminal.sendInput(`\x1b[<0;2;${row}M`);
				terminal.sendInput(`\x1b[<0;2;${row}m`);
			}
			await terminal.waitForRender();
			assert.deepStrictEqual(handled, ["app-copy:42"]);
			assert.deepStrictEqual(opened, ["https://example.com"]);
		} finally {
			tui.stop();
		}
	});

	it("flashes the error when a link scheme handler throws, also without a host URL opener", async () => {
		const terminal = new VirtualTerminal(40, 3);
		const tui = new TuiAltScreen(terminal);
		try {
			handleLinkScheme(tui, "app-copy:", () => {
				throw new Error("no clipboard");
			});
			tui.addChild(new Text(osc8("copy", "app-copy:1"), 0, 0));
			tui.start();
			await terminal.waitForRender();
			terminal.sendInput("\x1b[<0;2;1M");
			terminal.sendInput("\x1b[<0;2;1m");
			await terminal.waitForRender();
			assert.ok(terminal.getViewport().some((line) => line.includes("Open link failed: no clipboard")));
		} finally {
			tui.stop();
		}
	});

	it("rejects a scheme that is malformed or that the default opener or the OS serves", () => {
		const tui = new TuiAltScreen(new VirtualTerminal(20, 5));
		for (const scheme of [
			"",
			"app-copy",
			"1app:",
			"app copy:",
			":",
			"app-copy::",
			"https:",
			"HTTP:",
			"mailto:",
			"File:",
		]) {
			assert.throws(() => handleLinkScheme(tui, scheme, () => {}), Error, `scheme ${JSON.stringify(scheme)}`);
		}
		assert.doesNotThrow(() => handleLinkScheme(tui, "App+copy.v-2:", () => {}));
	});

	it("never calls a handler for a URL without a scheme, and never opens it", async () => {
		const terminal = new VirtualTerminal(30, 5);
		const opened: string[] = [];
		const handled: string[] = [];
		const tui = new TuiAltScreen(terminal, false, undefined, { openUrl: (url) => opened.push(url) });
		try {
			handleLinkScheme(tui, "app-copy:", (url) => handled.push(url));
			tui.addChild(new Text([osc8("bare", "example.com/x"), osc8("path", "/etc/passwd")].join("\n"), 0, 0));
			tui.start();
			await terminal.waitForRender();
			for (const row of [1, 2]) {
				terminal.sendInput(`\x1b[<0;2;${row}M`);
				terminal.sendInput(`\x1b[<0;2;${row}m`);
			}
			await terminal.waitForRender();
			assert.deepStrictEqual(handled, []);
			assert.deepStrictEqual(opened, []);
		} finally {
			tui.stop();
		}
	});

	it("gives a registered scheme its URL even when the default path would refuse it, and never to the opener", async () => {
		const terminal = new VirtualTerminal(60, 5);
		const opened: string[] = [];
		const handled: string[] = [];
		const tui = new TuiAltScreen(terminal, false, undefined, { openUrl: (url) => opened.push(url) });
		try {
			handleLinkScheme(tui, "app-copy:", (url) => handled.push(url));
			const unsafe = `app-copy:${"x".repeat(9000)}`; // over the hyperlink length bound, so not a safe target
			tui.addChild(new Text(osc8("long", unsafe), 0, 0));
			tui.start();
			await terminal.waitForRender();
			terminal.sendInput("\x1b[<0;2;1M");
			terminal.sendInput("\x1b[<0;2;1m");
			await terminal.waitForRender();
			assert.deepStrictEqual(handled, [unsafe]);
			assert.deepStrictEqual(opened, []);
		} finally {
			tui.stop();
		}
	});

	it("registers no link scheme outside fullscreen mode, where the terminal opens links itself", () => {
		const tui = new TuiMainScreen(new VirtualTerminal(20, 5));
		assert.strictEqual(
			handleLinkScheme(tui, "app-copy:", () => {}),
			false,
		);
	});
});
