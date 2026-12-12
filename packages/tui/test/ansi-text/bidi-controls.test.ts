import assert from "node:assert";
import { describe, it } from "node:test";
import { normalizeTerminalOutput } from "../../src/ansi-text/ansi-text.ts";
import type { Component } from "../../src/tui/component.ts";
import { TuiMainScreen } from "../../src/tui/tui-main-screen.ts";
import { VirtualTerminal } from "../virtual-terminal.ts";

const BIDI_CONTROLS = [
	...Array.from({ length: 5 }, (_, index) => 0x202a + index),
	...Array.from({ length: 4 }, (_, index) => 0x2066 + index),
].map((codePoint) => String.fromCodePoint(codePoint));

describe("bidi controls in rendered text", () => {
	it("strips every embedding, override and isolate control", () => {
		for (const control of BIDI_CONTROLS) {
			assert.strictEqual(normalizeTerminalOutput(`a${control}b`), "ab", control.codePointAt(0)?.toString(16));
		}
		// Trojan Source: a right-to-left override that would show the code in another order than it runs.
		assert.strictEqual(normalizeTerminalOutput("if (admin\u202e \u2066) {"), "if (admin ) {");
	});

	it("leaves ordinary text, colors, right-to-left letters and neighbouring code points untouched", () => {
		const untouched = [
			"plain text",
			"\x1b[31mred\x1b[39m and \x1b[1mbold\x1b[22m",
			"שלום עולם",
			"مرحبا بالعالم",
			// Directional marks, the characters just outside both ranges and Unicode tags are not in scope.
			"a\u200eb\u200fc",
			"a\u2029b\u202fc\u2065d\u206ae",
			"a\u{e0041}b",
		];
		for (const text of untouched) assert.strictEqual(normalizeTerminalOutput(text), text, JSON.stringify(text));
	});

	it("keeps stripping next to tabs, which take the other path of the function", () => {
		assert.strictEqual(normalizeTerminalOutput("a\u202e\tb"), "a   b");
	});

	it("does not draw them: no bidi control reaches the terminal", async () => {
		const terminal = new VirtualTerminal(40, 5);
		const writes: string[] = [];
		const write = terminal.write.bind(terminal);
		terminal.write = (data: string) => {
			writes.push(data);
			write(data);
		};
		const line: Component = { render: () => ["a\u202eb\u2066c\u2069d"], invalidate() {} };
		const tui = new TuiMainScreen(terminal);
		tui.addChild(line);
		tui.start();
		await terminal.waitForRender();
		tui.stop();

		const output = writes.join("");
		assert.ok(output.includes("abcd"), "the text is drawn");
		for (const control of BIDI_CONTROLS) assert.ok(!output.includes(control), control.codePointAt(0)?.toString(16));
	});
});
