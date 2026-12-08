// The host bridge's page side in an app, the control under the app's pointer, in Chromium (only when asked:
// `P3_BROWSER_TESTS=1` with `CHROMIUM_BIN`): answered at once with the values' number, nothing before a pointer; a
// control's box, none over the empty part of the top bar (which marks itself for dragging). In a region the page
// marks for dragging: a link, a role, an editable region, a control inside an open shadow root, a `<details>` with
// the summary the browser draws, the outermost `--app-region: no-drag`, not a plain element; outside one, everything.
// Under a resting pointer, within frames and once per change; one `elementFromPoint` a frame while the pointer is in
// the area, none before it came or once it left.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BROWSER_SKIP, DESKTOP } from "../../../chrome/test/browser.ts";
import { type Point, VERSION } from "../../bridge.ts";
import {
	answered,
	areas,
	browser,
	change,
	frames,
	isBox,
	LAST_ANSWER,
	move,
	open,
	place,
	pointer,
	ready,
	SETTLED,
	sent,
	settled,
} from "./fixture.ts";

describe("the host bridge's page side, the control under the pointer", { skip: BROWSER_SKIP }, () => {
	describe("the control under the pointer", () => {
		/** A point of the titlebar area with no control under it, found as the app would not: by asking the page. */
		const emptyPoint = async (): Promise<Point> => {
			const found = await browser.evaluate<Point | null>(`(() => {
				for (let x = 100; x < 1200; x += 20) {
					const hit = document.elementFromPoint(x, 20);
					if (hit !== null && hit.closest("a[href], button, input, [role], [tabindex]") === null) return { x, y: 20 };
				}
				return null;
			})()`);
			assert.ok(found !== null, "an empty point in the bar");
			return found;
		};

		/** How many answers about the pointer the page sent. */
		const answers = async () => (await sent()).filter((m) => m.kind === "pointer").length;

		it("is answered at once for the app's point, with the values' number: a control's box, none over the bar's empty part", async () => {
			await open(areas(DESKTOP.width));
			await ready();
			assert.equal(await answers(), 0, "nothing before the app's pointer");
			const menu = await browser.box("[data-person-menu]");
			const at = { x: Math.round(menu.x + menu.width / 2), y: Math.round(menu.y + menu.height / 2) };
			const box = {
				x: Math.floor(menu.x),
				y: Math.floor(menu.y),
				width: Math.ceil(menu.x + menu.width) - Math.floor(menu.x),
				height: Math.ceil(menu.y + menu.height) - Math.floor(menu.y),
			};
			await move(at);
			await answered(isBox("control", box));
			const empty = await emptyPoint();
			await move(empty);
			await answered("control === null");
			const answer = () => browser.evaluate(LAST_ANSWER);
			const ask = await browser.evaluate<number>("window.__ask");
			assert.deepEqual(await answer(), { kind: "pointer", version: VERSION, sequence: 1, ask, control: null });
			// Values changed meanwhile: the answers say their number.
			await browser.evaluate(change(areas(DESKTOP.width)));
			await move(at);
			await answered("control !== null");
			assert.equal(((await answer()) as { sequence: number }).sequence, 2);
			// Two free points in one task: each is answered, the second though its answer is the first's (opus, astra,
			// review round 4: else the window drags only from the first free point the pointer lands on).
			const second = { x: empty.x, y: empty.y + 1 };
			const before = await answers();
			await browser.evaluate(`${pointer(empty)}; ${pointer(second)}`);
			await answered("control === null");
			const lastTwo = (await sent()).filter((m) => m.kind === "pointer").slice(before);
			const last = await browser.evaluate<number>("window.__ask");
			assert.deepEqual(
				lastTwo.map((m) => m.kind === "pointer" && m.ask),
				[last - 1, last],
			);
		});

		it("is a link, a role, an editable region, a control inside an open shadow root, or the outermost element marked --app-region: no-drag, not a plain element", async () => {
			await open(areas(DESKTOP.width));
			await ready();
			await place(
				`Object.assign(document.createElement("a"), { href: "#" })`,
				"left: 400px; top: 0; width: 40px; height: 30px",
			);
			await place(
				`(() => { const e = document.createElement("div"); e.setAttribute("role", "button"); return e; })()`,
				"left: 460px; top: 0; width: 40px; height: 30px",
			);
			await place(
				`(() => { const e = document.createElement("div"); const child = document.createElement("span"); child.style.cssText = "display: block; width: 20px; height: 20px"; e.append(child); return e; })()`,
				"left: 520px; top: 0; width: 60px; height: 30px; --app-region: no-drag",
			);
			await place(
				`document.createElement("div")`,
				"left: 600px; top: 0; width: 40px; height: 30px; background: red",
			);
			// Astra, review round 4: a plain-text editor, and a button the document's hit test gives as its shadow
			// host.
			await place(
				`(() => { const e = document.createElement("div"); e.setAttribute("contenteditable", "plaintext-only"); e.append(document.createElement("span")); e.firstChild.textContent = "edit"; return e; })()`,
				"left: 660px; top: 0; width: 60px; height: 30px",
			);
			await place(
				`(() => { const host = document.createElement("div"); const b = document.createElement("button"); b.style.cssText = "position: absolute; left: 10px; top: 0; width: 30px; height: 30px; padding: 0; border: 0"; host.attachShadow({ mode: "open" }).append(b); return host; })()`,
				"left: 740px; top: 0; width: 60px; height: 30px",
			);
			await place(
				`(() => { const host = document.createElement("div"); host.setAttribute("role", "button"); const inner = document.createElement("span"); inner.style.cssText = "display: block; width: 40px; height: 30px"; host.attachShadow({ mode: "open" }).append(inner); return host; })()`,
				"left: 820px; top: 0; width: 40px; height: 30px; padding: 0; border: 0",
			);
			await place(
				`(() => { const host = document.createElement("div"); const b = document.createElement("button"); b.style.cssText = "display: block; width: 40px; height: 30px; padding: 0; border: 0"; b.append(document.createElement("slot")); host.attachShadow({ mode: "open" }).append(b); const label = document.createElement("span"); label.textContent = "go"; label.style.cssText = "display: block; width: 40px; height: 30px"; host.append(label); return host; })()`,
				"left: 880px; top: 0; width: 40px; height: 30px",
			);
			await place(
				`(() => { const e = document.createElement("div"); e.contentEditable = "true"; e.innerHTML = '<svg width="40" height="30" style="display: block"><rect width="40" height="30" fill="gray"/></svg>'; return e; })()`,
				"left: 940px; top: 0; width: 40px; height: 30px",
			);
			await place(
				`(() => { const e = document.createElement("div"); e.setAttribute("role", "menuitemcheckbox"); e.tabIndex = -1; return e; })()`,
				"left: 1000px; top: 0; width: 40px; height: 30px",
			);
			// Astra, review round 6: plain text slotted straight into a shadow root's button (Chromium hits the host,
			// also in the root), a `<details>` with the summary the browser draws, an image map's area, a role of two
			// tokens.
			await place(
				`(() => { const host = document.createElement("div"); host.textContent = "Open"; const b = document.createElement("button"); b.style.cssText = "display: block; width: 30px; height: 30px; padding: 0; border: 0"; b.append(document.createElement("slot")); host.attachShadow({ mode: "open" }).append(b); return host; })()`,
				"left: 1060px; top: 0; width: 30px; height: 30px",
			);
			await place(`document.createElement("details")`, "left: 1105px; top: 0; width: 30px; height: 30px; margin: 0");
			await place(
				`(() => { const e = document.createElement("div"); e.innerHTML = '<img usemap="#bar-map" width="30" height="30" style="display: block" src="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2230%22 height=%2230%22/%3E"><map name="bar-map"><area shape="rect" coords="0,0,30,30" href="#"></map>'; return e; })()`,
				"left: 1150px; top: 0; width: 30px; height: 30px",
			);
			await place(
				`(() => { const e = document.createElement("div"); e.setAttribute("role", "switch checkbox"); e.tabIndex = -1; return e; })()`,
				"left: 1195px; top: 0; width: 30px; height: 30px",
			);
			// Astra, review round 13: a role in another case, which the browser reads as that role.
			await place(
				`(() => { const e = document.createElement("div"); e.setAttribute("role", "Button"); e.tabIndex = -1; return e; })()`,
				"left: 1240px; top: 0; width: 30px; height: 30px",
			);
			const cases = [
				[410, { x: 400, y: 0, width: 40, height: 30 }],
				[470, { x: 460, y: 0, width: 40, height: 30 }],
				// The marked container, not its child the point is on.
				[525, { x: 520, y: 0, width: 60, height: 30 }],
				[610, null],
				[670, { x: 660, y: 0, width: 60, height: 30 }],
				[760, { x: 750, y: 0, width: 30, height: 30 }],
				[745, null],
				// A role whose own shadow root holds what is hit: its control is the host.
				[830, { x: 820, y: 0, width: 40, height: 30 }],
				// Astra, review round 5: a label slotted into a shadow root's button; an SVG in an editable region; a
				// row of a menu moved through by keys.
				[890, { x: 880, y: 0, width: 40, height: 30 }],
				[950, { x: 940, y: 0, width: 40, height: 30 }],
				[1010, { x: 1000, y: 0, width: 40, height: 30 }],
				[1065, { x: 1060, y: 0, width: 30, height: 30 }],
				[1110, { x: 1105, y: 0, width: 30, height: 30 }],
				// An area's box is the browser's to say: a control at least.
				[1160, "area"],
				[1200, { x: 1195, y: 0, width: 30, height: 30 }],
				[1245, { x: 1240, y: 0, width: 30, height: 30 }],
			] as const;
			for (const [x, box] of cases) {
				await move({ x, y: 10 });
				await answered(
					box === null ? "control === null" : box === "area" ? "control !== null" : isBox("control", box),
				);
			}
		});

		it("is whatever the page has not marked for dragging: a scroller, a resize handle, a plain element, where nothing is hit", async () => {
			// Opus and Astra, review round 8 (owner: the window drags only where the page marks it): a scroller's
			// scrollbar, a resize handle and the document's scrollbar are no elements the page can tell apart.
			await open(areas(DESKTOP.width));
			await ready();
			// A strip scrolling across the bar, a resizable box and a plain element, none in a marked region.
			await browser.evaluate(`(() => {
				const strip = document.createElement("div");
				strip.style.cssText = "position: fixed; z-index: 99999; left: 400px; top: 0; width: 200px; height: 40px; overflow-x: scroll";
				strip.append(Object.assign(document.createElement("div"), { style: "width: 1000px; height: 10px" }));
				const box = document.createElement("div");
				box.style.cssText = "position: fixed; z-index: 99999; left: 620px; top: 0; width: 100px; height: 36px; resize: both; overflow: hidden";
				const plain = document.createElement("div");
				plain.style.cssText = "position: fixed; z-index: 99999; left: 740px; top: 0; width: 40px; height: 30px";
				document.body.append(strip, box, plain);
			})()`);
			const cases = [
				[500, { x: 400, y: 0, width: 200, height: 40 }],
				[715, { x: 620, y: 0, width: 100, height: 36 }],
				[750, { x: 740, y: 0, width: 40, height: 30 }],
			] as const;
			for (const [x, box] of cases) {
				await move({ x, y: 20 });
				await answered(isBox("control", box));
			}
			// Where the page's hit test finds nothing (the document's scrollbar): a dot at the point.
			const right = await browser.evaluate<number>("document.documentElement.clientWidth");
			await move({ x: right + 4, y: 20 });
			await answered(isBox("control", { x: right + 4, y: 20, width: 1, height: 1 }));
			// Marked for dragging inside a region marked no-drag: free again.
			await place(
				`(() => { const e = document.createElement("div"); const inner = document.createElement("div"); inner.style.cssText = "width: 40px; height: 30px; --app-region: drag"; e.append(inner); return e; })()`,
				"left: 800px; top: 0; width: 80px; height: 30px; --app-region: no-drag",
			);
			await move({ x: 810, y: 10 });
			await answered("control === null");
			await move({ x: 860, y: 10 });
			await answered(isBox("control", { x: 800, y: 0, width: 80, height: 30 }));
		});

		it("reads a point's mark once a look, and none for a control", async () => {
			// Opus and Astra, review round 10.
			await open(areas(DESKTOP.width));
			await ready();
			await place(
				`Object.assign(document.createElement("div"), { id: "marked" })`,
				"left: 400px; top: 0; width: 100px; height: 30px; --app-region: no-drag",
			);
			await place(
				`Object.assign(document.createElement("button"), { id: "control" })`,
				"left: 520px; top: 0; width: 40px; height: 30px; --app-region: no-drag",
			);
			const reads = await browser.evaluate<number[]>(`(() => {
				const marked = document.getElementById("marked");
				const control = document.getElementById("control");
				const style = window.getComputedStyle;
				const reads = [0, 0];
				window.getComputedStyle = (element, ...rest) => {
					if (element === marked) reads[0]++;
					if (element === control) reads[1]++;
					return style(element, ...rest);
				};
				try {
					${pointer({ x: 410, y: 15 })};
					${pointer({ x: 530, y: 15 })};
				} finally {
					window.getComputedStyle = style;
				}
				return reads;
			})()`);
			assert.deepEqual(reads, [1, 0], "once for a marked element, none for a control (Astra, review round 11)");
		});

		it("is the button text passed through two slots is in, the hit test going to each shadow root once", async () => {
			// Astra, review round 7: the inner root's hit is the outer host, and the walk went back there for good.
			await open(areas(DESKTOP.width));
			await ready();
			await place(
				`(() => { const host = document.createElement("div"); host.textContent = "Open"; const outer = host.attachShadow({ mode: "open" }); outer.innerHTML = "<x-inner><slot></slot></x-inner>"; outer.firstElementChild.attachShadow({ mode: "open" }).innerHTML = '<button style="display: block; width: 50px; height: 30px; padding: 0; border: 0"><slot></slot></button>'; return host; })()`,
				"left: 400px; top: 0; width: 50px; height: 30px",
			);
			// A root looked in twice throws, rather than hang the test.
			await browser.evaluate(`(() => {
				const look = ShadowRoot.prototype.elementFromPoint;
				const seen = new Set();
				ShadowRoot.prototype.elementFromPoint = function (x, y) {
					if (seen.has(this)) throw new Error("a shadow root looked in twice");
					seen.add(this);
					return look.call(this, x, y);
				};
				try {
					${pointer({ x: 415, y: 15 })};
				} finally {
					ShadowRoot.prototype.elementFromPoint = look;
				}
			})()`);
			assert.notEqual(await browser.evaluate(`${LAST_ANSWER}.control`), null);
		});

		it("is, for a control of no box of its own or a part outside its control's box, the box of what was hit", async () => {
			// Astra, review rounds 2 and 3: a link of `display: contents` around two spans; a link's badge outside it.
			await open(areas(DESKTOP.width));
			await ready();
			await browser.evaluate(`(() => {
				const link = Object.assign(document.createElement("a"), { href: "#" });
				link.style.display = "contents";
				for (const left of [400, 500]) {
					const span = document.createElement("span");
					span.style.cssText = "position: fixed; z-index: 99999; top: 4px; width: 40px; height: 24px; left: " + left + "px";
					link.append(span);
				}
				document.body.append(link);
				const badged = Object.assign(document.createElement("a"), { href: "#" });
				badged.style.cssText = "position: fixed; z-index: 99999; left: 600px; top: 4px; width: 40px; height: 24px";
				const badge = document.createElement("span");
				badge.style.cssText = "position: absolute; left: 44px; top: 0; width: 10px; height: 10px";
				badged.append(badge);
				document.body.append(badged);
			})()`);
			const cases = [
				[410, { x: 400, y: 4, width: 40, height: 24 }],
				[470, null],
				[520, { x: 500, y: 4, width: 40, height: 24 }],
				[648, { x: 644, y: 4, width: 10, height: 10 }],
			] as const;
			for (const [x, box] of cases) {
				await move({ x, y: 8 });
				await answered(box === null ? "control === null" : isBox("control", box));
			}
		});

		it("follows within frames whatever changes under a resting pointer, answering only a change", async () => {
			// Review rounds 1 to 3 (astra, opus): an element added, a stylesheet switched on, the focus, a :hover, a
			// transition; none of them tells the page with a new pointer.
			await open(areas(DESKTOP.width));
			await ready();
			const at = { x: 420, y: 16 };
			await browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: at.x, y: at.y });
			await move(at);
			await answered("control === null");
			const box = isBox("control", { x: 400, y: 4, width: 50, height: 24 });
			// Added, then removed.
			await place(
				`Object.assign(document.createElement("button"), { id: "added" })`,
				"left: 400px; top: 4px; width: 50px; height: 24px",
			);
			await answered(box);
			await browser.evaluate(`document.getElementById("added").remove()`);
			await answered("control === null");
			// A stylesheet switched on: no element changes (Chord switches a plugin's new stylesheet on this way).
			await browser.evaluate(`(() => {
				const sheet = new CSSStyleSheet({ media: "not all" });
				sheet.replaceSync("#styled { display: block !important }");
				document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
				window.__sheet = sheet;
				const b = Object.assign(document.createElement("button"), { id: "styled" });
				b.style.cssText = "display: none; position: fixed; z-index: 99999; left: 400px; top: 4px; width: 50px; height: 24px";
				document.body.append(b);
			})()`);
			await settled();
			const before = await answers();
			await browser.evaluate(`window.__sheet.media.mediaText = "all"`);
			await answered(box);
			await browser.evaluate(`window.__sheet.media.mediaText = "not all"`);
			await answered("control === null");
			await frames(5);
			assert.equal((await answers()) - before, 2, "one answer for each change, none for the frames after");
			// The focus elsewhere shows a button under the pointer (`:focus-within`).
			await browser.evaluate(`(() => {
				const bar = document.createElement("div");
				bar.id = "focusing";
				bar.style.cssText = "position: fixed; z-index: 99999; left: 300px; top: 4px; width: 200px; height: 24px; pointer-events: none";
				const field = document.createElement("input");
				field.style.cssText = "position: absolute; left: 0; width: 60px; pointer-events: auto";
				const clear = document.createElement("button");
				clear.style.cssText = "position: absolute; left: 100px; width: 50px; height: 24px; pointer-events: auto";
				bar.append(field, clear);
				const sheet = new CSSStyleSheet();
				sheet.replaceSync("#focusing:not(:focus-within) button { visibility: hidden }");
				document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
				document.body.append(bar);
			})()`);
			await settled();
			await answered("control === null");
			await browser.evaluate(`document.querySelector("#focusing input").focus()`);
			await answered(box);
			await browser.evaluate(`document.getElementById("focusing").remove()`);
			await answered("control === null");
			// A :hover of the element under the pointer shows a button there.
			await browser.evaluate(`(() => {
				const toolbar = document.createElement("div");
				toolbar.id = "toolbar";
				toolbar.style.cssText = "position: fixed; z-index: 99999; left: 400px; top: 4px; width: 180px; height: 24px";
				const b = document.createElement("button");
				b.style.cssText = "width: 50px; height: 24px; padding: 0; border: 0";
				toolbar.append(b);
				const sheet = new CSSStyleSheet();
				sheet.replaceSync("#toolbar:not(:hover) button { visibility: hidden }");
				document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
				document.body.append(toolbar);
			})()`);
			await browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: at.x + 1, y: at.y });
			await browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: at.x, y: at.y });
			await answered(box);
			await browser.evaluate(`document.getElementById("toolbar").remove()`);
			await answered("control === null");
			// A transition brings a button under it.
			await place(
				`Object.assign(document.createElement("button"), { id: "sliding" })`,
				"left: 400px; top: 200px; width: 50px; height: 24px; transition: transform 300ms linear",
			);
			await settled();
			await browser.evaluate(`document.getElementById("sliding").style.transform = "translateY(-196px)"`);
			await answered(box);
		});

		it("costs one look a frame while the pointer is in the area, and none before it came or once it left", async () => {
			await open(areas(DESKTOP.width));
			await ready();
			await settled();
			// Text streaming and a resize with no pointer in the area.
			const idle = await browser.evaluate<number>(`(async () => {
				const points = window.__points;
				const below = document.createElement("p");
				document.body.append(below);
				for (let i = 0; i < 50; i++) {
					below.textContent = "streaming " + i;
					await new Promise((done) => setTimeout(done, 0));
				}
				dispatchEvent(new Event("resize"));
				await ${SETTLED};
				return window.__points - points;
			})()`);
			assert.equal(idle, 0);
			const at = await emptyPoint();
			// Many moves before it rests: still one look a frame (opus, review round 4: each move started a loop).
			for (let i = 0; i < 10; i++) await move({ x: at.x, y: at.y + (i % 2) });
			await move(at);
			const resting = await browser.evaluate<{ points: number; frames: number }>(`(async () => {
				const points = window.__points;
				const frames = window.__frames;
				await new Promise((done) => setTimeout(done, 300));
				return { points: window.__points - points, frames: window.__frames - frames };
			})()`);
			assert.ok(
				resting.points >= resting.frames - 1 && resting.points <= resting.frames + 2,
				JSON.stringify(resting),
			);
			await move(null);
			const left = await browser.evaluate<number>(
				`(async () => { const p = window.__points; await ${SETTLED}; return window.__points - p; })()`,
			);
			assert.equal(left, 0);
		});

		it("is answered no more once the app's next hello does not name pointer, also for a resting pointer", async () => {
			// Astra, review of ERNDL-1084's migration, round 30: the resting pointer's looks went on after the
			// capability was withdrawn, and a change under it was answered.
			await open(areas(DESKTOP.width));
			await ready();
			await place(
				`Object.assign(document.createElement("button"), { id: "resting" })`,
				"left: 590px; top: 10px; width: 20px; height: 20px",
			);
			await move({ x: 600, y: 20 });
			await answered("control !== null");
			await browser.evaluate(
				`dispatchEvent(new CustomEvent("nycode-host", { detail: { kind: "hello", version: 1, sequence: ++window.__sequence, values: window.__current, capabilities: [] } }))`,
			);
			await ready(2);
			const before = await answers();
			await browser.evaluate(`document.getElementById("resting").remove()`);
			await frames(4);
			await settled();
			assert.equal(await answers(), before, "no answer after the capability went");
		});

		it("is answered before the first ready once the values came", async () => {
			// An app may give the resting pointer right after its hello (ERNDL-1474: again after each hello it sends).
			await open(areas(DESKTOP.width), DESKTOP, { pointerAtStart: { x: 600, y: 20 } });
			await ready();
			const kinds = (await sent()).map((m) => m.kind);
			assert.ok(kinds.indexOf("pointer") >= 0 && kinds.indexOf("pointer") < kinds.indexOf("ready"), kinds.join());
		});
	});
});
