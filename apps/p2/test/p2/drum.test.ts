import assert from "node:assert/strict";
import { test } from "node:test";
import { createDrum, type Drum, FACE } from "../../src/web/elanor-extra/drum.ts";

function wheelEvent(deltaY: number, deltaMode: number): { event: WheelEvent; prevented: () => boolean } {
	let prevented = false;
	const event = {
		deltaY,
		deltaMode,
		preventDefault() {
			prevented = true;
		},
	} as unknown as WheelEvent;
	return { event, prevented: () => prevented };
}

test("createDrum.wheel normalizes DOM_DELTA_LINE and DOM_DELTA_PAGE while preserving DOM_DELTA_PIXEL", () => {
	const origRaf = globalThis.requestAnimationFrame;
	const origCaf = globalThis.cancelAnimationFrame;
	const drums: Drum[] = [];
	const make = (initial: number, onMove: (pos: number) => void) => {
		const drum = createDrum(initial, onMove);
		drums.push(drum);
		return drum;
	};
	globalThis.requestAnimationFrame = () => 1;
	globalThis.cancelAnimationFrame = () => {};
	try {
		// Pixel mode: FACE * 2 pixels = 1 item.
		const pixelMoves: number[] = [];
		const pixelDrum = make(5, (pos) => pixelMoves.push(pos));
		const px = wheelEvent(-FACE * 2, 0);
		pixelDrum.wheel(px.event);
		assert.equal(px.prevented(), true);
		assert.equal(pixelMoves.at(-1), 4);

		// Line mode (Firefox ~3 lines per notch): 3 * 16px = 48px = 1 item (not 3 / 48 = 0.0625).
		const lineMoves: number[] = [];
		const lineDrum = make(5, (pos) => lineMoves.push(pos));
		const line = wheelEvent(-3, 1);
		lineDrum.wheel(line.event);
		assert.equal(line.prevented(), true);
		assert.equal(lineMoves.at(-1), 4);

		// Page mode: 1 page advances 3 items rather than 1/48 of an item.
		const pageMoves: number[] = [];
		const pageDrum = make(5, (pos) => pageMoves.push(pos));
		const page = wheelEvent(-1, 2);
		pageDrum.wheel(page.event);
		assert.equal(page.prevented(), true);
		assert.equal(pageMoves.at(-1), 2);

		// Boundary check still passes scroll through when at the end in that direction.
		const endMoves: number[] = [];
		const endDrum = make(5, (pos) => endMoves.push(pos));
		const atEnd = wheelEvent(3, 1);
		endDrum.wheel(atEnd.event);
		assert.equal(atEnd.prevented(), false);
		assert.equal(endMoves.length, 0);
	} finally {
		for (const drum of drums) drum.destroy();
		globalThis.requestAnimationFrame = origRaf;
		globalThis.cancelAnimationFrame = origCaf;
	}
});
