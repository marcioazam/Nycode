import assert from "node:assert";
import { describe, it } from "node:test";
import { AnsiCodeTracker } from "../../../src/ansi-text/ansi-style-tracker.ts";

describe("AnsiCodeTracker malformed extended color sequences", () => {
	it("should not treat the color-space selector 5 of malformed 38;5 as blink", () => {
		const tracker = new AnsiCodeTracker();
		tracker.process("\x1b[38;5m");
		assert.strictEqual(tracker.getActiveCodes(), "");
	});

	it("should not treat trailing params of malformed 38;2;R;G as SGR codes", () => {
		const tracker = new AnsiCodeTracker();
		// Missing the B component: 2;100;150 must not become dim;inverse etc.
		tracker.process("\x1b[38;2;100;150m");
		assert.strictEqual(tracker.getActiveCodes(), "");
	});

	it("should still track well-formed 256-color and RGB sequences", () => {
		const tracker = new AnsiCodeTracker();
		tracker.process("\x1b[38;5;240m");
		assert.strictEqual(tracker.getActiveCodes(), "\x1b[38;5;240m");
		const rgb = new AnsiCodeTracker();
		rgb.process("\x1b[48;2;10;20;30m");
		assert.strictEqual(rgb.getActiveCodes(), "\x1b[48;2;10;20;30m");
	});
});
