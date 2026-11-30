import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	hyperlink,
	mapFrameRowToContent,
	PassiveClickTracker,
	renderBoundedFrame,
	type TuiMouseEvent,
} from "../src/index.ts";

function mouse(overrides: Partial<TuiMouseEvent>): TuiMouseEvent {
	return {
		type: "press",
		button: "left",
		x: 2,
		y: 0,
		screenX: 10,
		screenY: 5,
		width: 40,
		height: 3,
		shift: false,
		alt: false,
		ctrl: false,
		...overrides,
	};
}

describe("PassiveClickTracker", () => {
	it("does not capture press and toggles only on stationary click", () => {
		let toggles = 0;
		const lines = ["Header widget [details]"];
		const tracker = new PassiveClickTracker({
			getRenderedLines: () => lines,
			onToggle: () => {
				toggles++;
			},
		});

		const pressResult = tracker.handleMouse(mouse({ type: "press", x: 3, y: 0, screenX: 13, screenY: 5 }));
		assert.equal(pressResult, undefined, "press must stay passive so drag selection works");

		const clickResult = tracker.handleMouse(mouse({ type: "click", x: 3, y: 0, screenX: 13, screenY: 5 }));
		assert.deepEqual(clickResult, { handled: true, render: true });
		assert.equal(toggles, 1);
	});

	it("does not toggle when pointer dragged between press and click", () => {
		let toggles = 0;
		const lines = ["Header widget [details]"];
		const tracker = new PassiveClickTracker({
			getRenderedLines: () => lines,
			onToggle: () => {
				toggles++;
			},
		});

		tracker.handleMouse(mouse({ type: "press", x: 3, y: 0, screenX: 13, screenY: 5 }));
		tracker.handleMouse(mouse({ type: "drag", x: 8, y: 0, screenX: 18, screenY: 5 }));
		const clickResult = tracker.handleMouse(mouse({ type: "click", x: 8, y: 0, screenX: 18, screenY: 5 }));
		assert.equal(clickResult, undefined);
		assert.equal(toggles, 0);
	});

	it("passes through clicks on OSC 8 hyperlinks without toggling", () => {
		let toggles = 0;
		const linked = `Status: ${hyperlink("https://example.com", "open docs")} end`;
		const tracker = new PassiveClickTracker({
			getRenderedLines: () => [linked],
			onToggle: () => {
				toggles++;
			},
		});

		// Column 10 falls inside "open docs"
		assert.equal(tracker.handleMouse(mouse({ type: "press", x: 10, y: 0, screenX: 20, screenY: 5 })), undefined);
		assert.equal(tracker.handleMouse(mouse({ type: "click", x: 10, y: 0, screenX: 20, screenY: 5 })), undefined);
		assert.equal(toggles, 0);

		// Column 1 falls on "Status:" outside hyperlink -> toggles
		tracker.handleMouse(mouse({ type: "press", x: 1, y: 0, screenX: 11, screenY: 5 }));
		const res = tracker.handleMouse(mouse({ type: "click", x: 1, y: 0, screenX: 11, screenY: 5 }));
		assert.deepEqual(res, { handled: true, render: true });
		assert.equal(toggles, 1);
	});
});

describe("renderBoundedFrame and mapFrameRowToContent", () => {
	it("clips content with scrollOffset and maps frame rows back to exact content indices", () => {
		const content = ["row0", "row1", "row2", "row3", "row4", "row5"];
		const header = ["=== Header ==="];
		const footer = ["--- Footer ---"];

		const frame = renderBoundedFrame(content, header, footer, 5, { scrollOffset: 2 });
		assert.deepEqual(frame.lines, ["=== Header ===", "row2", "row3", "row4", "--- Footer ---"]);
		assert.deepEqual(frame.contentRows, [
			{ contentIndex: 2, frameIndex: 1 },
			{ contentIndex: 3, frameIndex: 2 },
			{ contentIndex: 4, frameIndex: 3 },
		]);

		assert.equal(mapFrameRowToContent(frame.contentRows, 0), undefined);
		assert.equal(mapFrameRowToContent(frame.contentRows, 1), 2);
		assert.equal(mapFrameRowToContent(frame.contentRows, 2), 3);
		assert.equal(mapFrameRowToContent(frame.contentRows, 3), 4);
		assert.equal(mapFrameRowToContent(frame.contentRows, 4), undefined);
		assert.equal(mapFrameRowToContent(frame.contentRows, 99), undefined);
	});

	it("clamps oversized scrollOffset and handles tight maxHeight safely", () => {
		const content = ["a", "b", "c"];
		const frame = renderBoundedFrame(content, ["H1", "H2"], ["F1"], 4, { scrollOffset: 50 });
		assert.deepEqual(frame.lines, ["H1", "H2", "c", "F1"]);
		assert.equal(mapFrameRowToContent(frame.contentRows, 2), 2);

		const zero = renderBoundedFrame(content, ["H"], ["F"], 0);
		assert.deepEqual(zero, { lines: [], contentRows: [] });
	});
});
