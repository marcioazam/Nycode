import assert from "node:assert";
import { describe, it } from "node:test";
import { stripTerminalSequences, visibleWidth } from "../../src/ansi-text/ansi-text.ts";

describe("visibleWidth", () => {
	it("measures styled ASCII without counting escape sequences", () => {
		assert.strictEqual(visibleWidth("\x1b[38;5;4mhello\x1b[39m world"), 11);
		assert.strictEqual(visibleWidth("\x1b]8;;https://example.com\x07link\x1b]8;;\x07"), 4);
		assert.strictEqual(visibleWidth("\x1b]133;A\x1b\\prompt"), 6);
		assert.strictEqual(visibleWidth("\x1b_nycode:c\x07cursor"), 6);
	});

	it("counts tabs as three columns in styled text", () => {
		assert.strictEqual(visibleWidth("\x1b[1ma\tb\x1b[22m"), 5);
	});

	it("measures styled non-ASCII text", () => {
		assert.strictEqual(visibleWidth("\x1b[31m日本\x1b[39m ok"), 7);
		assert.strictEqual(visibleWidth("\x1b[31m─→\x1b[39m"), 2);
	});

	it("treats unterminated escape sequences as zero-width control characters", () => {
		assert.strictEqual(visibleWidth("\x1b[31"), 3);
		assert.strictEqual(visibleWidth("a\x1b"), 1);
	});

	it("treats CSI sequences across the full ECMA-48 final-byte range as zero-width", () => {
		assert.strictEqual(visibleWidth("\x1b[1Ahello\x1b[s"), 5);
		assert.strictEqual(visibleWidth("\x1b[?25l\x1b[2 qhi\x1b[?25h"), 2);
		assert.strictEqual(visibleWidth("\x1b[1A日本\x1b[s"), 4);
		assert.strictEqual(stripTerminalSequences("\x1b[1Ahello\x1b[s"), "hello");
	});
});
