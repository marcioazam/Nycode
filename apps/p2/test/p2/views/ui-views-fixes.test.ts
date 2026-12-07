import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { Browser, browserTests } from "../browser.ts";

async function withViewsFixture(query: string, run: (browser: Browser) => Promise<void>): Promise<void> {
	const server = createServer((_request, response) => {
		response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
		response.end("<!doctype html><html><body></body></html>");
	});
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	const { port } = server.address() as AddressInfo;
	const browser = await Browser.start();
	try {
		await browser.metrics(900, 700);
		await browser.open(`http://127.0.0.1:${port}/${query}`);
		await browser.loadFixture("ui/views-fixes.ts");
		await run(browser);
	} finally {
		await browser.close();
		server.close();
	}
}

test(
	"S07R3-5: ChangesPane narrowed to a path excludes sibling paths sharing only a text prefix",
	{ skip: !browserTests && "no Chromium binary" },
	async () => {
		await withViewsFixture("?mode=changes&item=src/foo", async (browser) => {
			await browser.wait("document.querySelectorAll('.views-change').length > 0");
			const paths = await browser.evaluate<string[]>(
				"[...document.querySelectorAll('.views-change')].map((el) => el.getAttribute('data-path'))",
			);
			assert.deepEqual(paths, ["src/foo/a.ts", "src/foo"]);
		});
	},
);

test(
	"S07R1-6: AnnotationLayer isolates primary pointer stroke from secondary touches and finalizes on pointercancel",
	{ skip: !browserTests && "no Chromium binary" },
	async () => {
		await withViewsFixture("?mode=annotate", async (browser) => {
			await browser.wait("document.querySelector('.views-ink-input')");
			// Start stroke with pointer 1, then interleave a secondary pointer 2 (down, move, up), then finish pointer 1.
			await browser.evaluate(`(() => {
				const svg = document.querySelector('.views-ink-input');
				svg.setPointerCapture = () => {};
				const fire = (type, pointerId, x, y) =>
					svg.dispatchEvent(new PointerEvent(type, { pointerId, clientX: x, clientY: y, bubbles: true }));
				fire('pointerdown', 1, 20, 20);
				fire('pointermove', 1, 40, 20);
				// Secondary finger touches far away (300, 250) and moves/lifts.
				fire('pointerdown', 2, 300, 250);
				fire('pointermove', 2, 320, 260);
				fire('pointerup', 2, 320, 260);
				// Primary finger finishes at (60, 20).
				fire('pointermove', 1, 60, 20);
				fire('pointerup', 1, 60, 20);
			})()`);
			await browser.wait("window.annotateTest.saved.length === 1");
			const first = await browser.evaluate<{ strokes: number[][] }>("window.annotateTest.saved[0]");
			assert.equal(first.strokes.length, 1);
			// Every x coordinate in normalized [0..1] over 400px width must stay <= 0.2 (no 300/400 = 0.75 from pointer 2)
			// and include the initial point 20/400 = 0.05 (not reset by pointer 2's pointerdown).
			const xs = first.strokes[0]!.filter((_, i) => i % 2 === 0);
			assert.ok(
				xs.some((x) => x <= 0.06),
				`expected start point from pointer 1, got xs=${JSON.stringify(xs)}`,
			);
			assert.ok(
				xs.every((x) => x <= 0.2),
				`unexpected point from pointer 2 in stroke: xs=${JSON.stringify(xs)}`,
			);

			// Pointercancel ends the stroke so later passive moves do not extend it.
			await browser.evaluate(`(() => {
				const svg = document.querySelector('.views-ink-input');
				const fire = (type, pointerId, x, y) =>
					svg.dispatchEvent(new PointerEvent(type, { pointerId, clientX: x, clientY: y, bubbles: true }));
				fire('pointerdown', 3, 20, 50);
				fire('pointermove', 3, 40, 50);
				fire('pointercancel', 3, 40, 50);
				// Passive moves after cancel must not extend the canceled stroke.
				fire('pointermove', 3, 350, 250);
			})()`);
			await browser.wait("window.annotateTest.saved.length === 2");
			const second = await browser.evaluate<{ strokes: number[][] }>("window.annotateTest.saved[1]");
			const xs2 = second.strokes[0]!.filter((_, i) => i % 2 === 0);
			assert.ok(
				xs2.every((x) => x <= 0.15),
				`passive move after cancel leaked into stroke: xs=${JSON.stringify(xs2)}`,
			);
		});
	},
);
