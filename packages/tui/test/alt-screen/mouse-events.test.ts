import assert from "node:assert";
import { describe, it } from "node:test";
import type { Component } from "../../src/tui/component.ts";
import { dispatchMouseEvent, type TuiMouseEvent, type TuiMouseEventResult } from "../../src/tui/mouse-events.ts";

const event: TuiMouseEvent = {
	type: "click",
	button: "left",
	x: 1,
	y: 1,
	screenX: 3,
	screenY: 4,
	width: 10,
	height: 5,
	shift: false,
	alt: false,
	ctrl: false,
};

const componentReturning = (result: TuiMouseEventResult | undefined): Component => ({
	render: () => [],
	invalidate: () => {},
	handleMouse: () => result,
});

describe("dispatchMouseEvent", () => {
	it("ignores a result that sets only render", () => {
		assert.strictEqual(dispatchMouseEvent(componentReturning({ render: true }), event), undefined);
		assert.strictEqual(dispatchMouseEvent(componentReturning({}), event), undefined);
	});

	it("counts a result with handled, capture or focus and keeps its render flag", () => {
		for (const result of [{ handled: true }, { capture: true }, { focus: true }]) {
			const dispatched = dispatchMouseEvent(componentReturning({ ...result, render: false }), event);
			assert.strictEqual(dispatched?.handled, true);
			assert.strictEqual(dispatched?.render, false);
			assert.deepStrictEqual([dispatched?.target.originX, dispatched?.target.originY], [2, 3]);
		}
	});
});
