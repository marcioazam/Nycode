// The host bridge's page side in an app, the values flow, in Chromium (only when asked: `P3_BROWSER_TESTS=1` with
// `CHROMIUM_BIN`): in a browser the page is left as it is. The bridge says `hello` once, first, with its appearance,
// and its route only to an app that speaks `route`. The app's values are applied, every property from its own value,
// at the phone's and the desktop's size, light and dark; the first contentful paint reported and the next frame begun,
// `ready` follows with the values' number. The app's `hello` is answered the same way once its frame was painted, also
// one whose values the page has already; of `hello`s close together only the latest. A change updates the properties
// and the overlay, which fires one `geometrychange`, reading no declaration block. Malformed values are ignored and
// reported, the values before them kept; a `hello` in another version is ignored quietly. An overlay the page does
// not let be replaced is reported, the rest works. Screenshots go to `/tmp/p3-base/shots/` (`P3_SHOTS` names another
// directory).

import assert from "node:assert/strict";
import { join } from "node:path";
import { describe, it } from "node:test";
import { checkValue } from "@nycode/p3/v1";
import { BROWSER_SKIP, DESKTOP, PHONE } from "../../../chrome/test/browser.ts";
import { PageMessage, type Values, VERSION } from "../../bridge.ts";
import {
	answered,
	areas,
	browser,
	change,
	expected,
	frames,
	listeners,
	move,
	open,
	overlay,
	READY,
	readies,
	ready,
	readyCount,
	SHOTS,
	sent,
	set,
	settled,
	shapes,
	show,
	showNoted,
} from "./fixture.ts";

describe("the host bridge's page side, the values flow", { skip: BROWSER_SKIP }, () => {
	describe("in a browser", () => {
		it("leaves a page as it is: no bridge, no properties, the browser's own overlay, no messages", async () => {
			await open(undefined);
			assert.equal(await listeners("nycode-host"), 0);
			assert.deepEqual(await set(), expected(undefined));
			assert.equal(await browser.evaluate("navigator.windowControlsOverlay instanceof WindowControlsOverlay"), true);
			assert.deepEqual(await sent(), []);
		});
	});

	describe("the app's values", () => {
		for (const viewport of [PHONE, DESKTOP]) {
			const size = viewport.phone ? "phone" : "desktop";
			it(`are applied once the app answered hello, each property from its own value, at the ${size}'s size, light and dark`, async () => {
				const values: Values = { ...areas(viewport.width), insets: { top: 52, right: 4, bottom: 6, left: 2 } };
				await open(values, viewport);
				await ready();
				assert.deepEqual(await set(), expected(values));
				assert.deepEqual(await overlay(), { emulated: true, visible: true, rect: values.titlebarArea });
				await browser.screenshot(join(SHOTS, `40-host-bridge-${size}.png`));
				await browser.colorScheme("dark");
				await browser.screenshot(join(SHOTS, `40-host-bridge-${size}-dark.png`));
				assert.deepEqual(await set(), expected(values));
				await browser.colorScheme("light");
			});
		}

		it("come after hello, with its appearance, and are followed, once the first contentful paint was reported and the next frame began, by ready with their number", async () => {
			await open(areas(DESKTOP.width));
			await ready();
			assert.deepEqual(await sent(), [
				{ kind: "hello", version: VERSION, appearance: "system" },
				{ kind: "ready", version: VERSION, sequence: 1 },
			]);
			assert.deepEqual(await shapes(), [READY]);
		});

		it("bring the page's route only to an app that speaks route", async () => {
			// Opus, review round 1 of ERNDL-1199: the app transport's route had no case.
			await open(areas(DESKTOP.width));
			await ready();
			assert.deepEqual(await browser.evaluate("window.__told"), []);
			await open(areas(DESKTOP.width), DESKTOP, { capabilities: ["pointer", "route"] });
			await ready();
			const told = await browser.evaluate<PageMessage[]>("window.__told");
			for (const message of told) assert.equal(checkValue(PageMessage, message), undefined, JSON.stringify(message));
			// The address opened: the page moves on from it as it renders (to the person's first workspace).
			assert.deepEqual(told[0], { kind: "route", version: VERSION, key: "/", title: "Nycode", entry: "replace" });
		});
	});

	describe("a capability the app does not name", () => {
		it("is not used: no answer about the pointer, no route, a navigate taken quietly as nothing", async () => {
			const consoleBefore = browser.console.length;
			await open(areas(DESKTOP.width), DESKTOP, { capabilities: [] });
			await ready();
			await move({ x: 600, y: 20 });
			const path = await browser.evaluate<string>("location.pathname + location.search");
			await browser.evaluate(
				`dispatchEvent(new CustomEvent("nycode-host", { detail: { kind: "navigate", version: 1, key: "/me?tab=1", entry: "push" } }))`,
			);
			await frames(4);
			await settled();
			assert.deepEqual(
				(await sent()).map((m) => m.kind),
				["hello", "ready"],
			);
			assert.deepEqual(await browser.evaluate("window.__told"), []);
			assert.equal(await browser.evaluate("location.pathname + location.search"), path);
			assert.deepEqual(
				browser.console.slice(consoleBefore).filter((line) => line.includes("host-bridge: ")),
				[],
			);
		});
	});

	describe("in WebView2 (the Windows app)", () => {
		it("sends hello and ready through chrome.webview", async () => {
			await open(areas(DESKTOP.width), DESKTOP, { webview2: true });
			await ready();
			assert.deepEqual(
				(await sent()).map((m) => m.kind),
				["hello", "ready"],
			);
			assert.deepEqual(await shapes(), [READY]);
		});
	});

	describe("the app's hello", () => {
		it("is answered with ready and its number once its frame is on screen, changed or not, also in a page hidden (bye) and restored (hello again); a change is not", async () => {
			await open(areas(DESKTOP.width));
			await ready();
			await browser.evaluate(change(areas(DESKTOP.width, 60)));
			await frames(4);
			await settled();
			assert.equal(await readyCount(), 1, "a change is not answered");
			// The same values as the page has: the app (which waits for this number) gets ready.
			await showNoted(areas(DESKTOP.width, 60));
			await ready(2);
			// Their frame painted, then the next one begun.
			assert.ok((await readies())[1]!.frames - (await browser.evaluate<number>("window.__changedAt")) >= 2);
			// A page hidden says bye (the app covers it); restored from the back-forward cache it says hello again, which
			// the app answers.
			await browser.evaluate(`dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }))`);
			assert.deepEqual((await sent()).at(-1), { kind: "bye", version: VERSION });
			await browser.evaluate(`dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }))`);
			await ready(3);
			assert.deepEqual(
				(await readies()).map((at) => at.sequence),
				[1, 3, 4],
			);
			assert.deepEqual((await sent()).filter((m) => m.kind === "hello").length, 2);
			assert.deepEqual(await shapes(), [READY, READY, READY]);
		});

		it("whose values the page has already is answered with the page's (it came late); older values are ignored", async () => {
			await open(areas(DESKTOP.width));
			await ready();
			await browser.evaluate(change(areas(DESKTOP.width, 60)));
			const current = areas(DESKTOP.width, 75);
			await browser.evaluate(change(current));
			// Other values numbered 2 and 1: the app sent them before the ones the page has (they came late), the
			// second as its hello.
			const stale = { ...areas(DESKTOP.width, 40), titlebarArea: { x: 0, y: 0, width: 300, height: 40 } };
			const late = (kind: string, sequence: number) =>
				`dispatchEvent(new CustomEvent("nycode-host", { detail: { kind: "${kind}", version: 1, sequence: ${sequence}, values: ${JSON.stringify(stale)}${kind === "hello" ? ", capabilities: []" : ""} } }))`;
			await browser.evaluate(late("values", 2));
			await frames(4);
			assert.equal(await readyCount(), 1);
			await browser.evaluate(late("hello", 1));
			await ready(2);
			assert.equal((await readies())[1]!.sequence, 3);
			assert.deepEqual(await set(), expected(current));
			// A change, and the hello sent before it arriving after it, in one task: the answer waits for the change's
			// frame (no answer was owed when it came), then says its number.
			const next = areas(DESKTOP.width, 70);
			await browser.evaluate(`window.__changedAt = window.__frames; ${change(next)}; ${late("hello", 3)}`);
			await ready(3);
			const third = (await readies())[2]!;
			assert.equal(third.sequence, 4);
			assert.ok(third.frames - (await browser.evaluate<number>("window.__changedAt")) >= 2);
			assert.deepEqual(await shapes(), [READY, READY, READY]);
		});

		it("is answered with the latest values: a change before the first ready or while a hello waits, two frames after it", async () => {
			const values = areas(DESKTOP.width);
			await open(values, DESKTOP, { valuesAtContentfulPaint: values });
			await ready(1);
			const [first] = await readies();
			assert.equal(first!.sequence, await browser.evaluate<number>("window.__sequence"));
			assert.ok(first!.frames - (await browser.evaluate<number>("window.__changedAt")) >= 2);
			// A hello, then a change in the next frame: the hello's wait has not ended.
			await browser.evaluate(
				`(() => { ${show(values)}; requestAnimationFrame(() => { window.__changedAt = window.__frames; ${change(values)}; }); })()`,
			);
			await ready(2);
			const second = (await readies())[1]!;
			assert.equal(second.sequence, await browser.evaluate<number>("window.__sequence"));
			assert.ok(second.frames - (await browser.evaluate<number>("window.__changedAt")) >= 2);
			await frames(4);
			assert.equal(await readyCount(), 2);
		});

		it("close together get one ready, for the latest", async () => {
			await open(areas(DESKTOP.width));
			await ready();
			await browser.evaluate(
				`(() => { ${show(areas(DESKTOP.width))}; requestAnimationFrame(() => { ${show(areas(DESKTOP.width))}; }); })()`,
			);
			await ready(2);
			assert.equal((await readies())[1]!.sequence, 3);
			await frames(4);
			await settled();
			assert.equal(await readyCount(), 2);
		});
	});

	describe("a change", () => {
		it("updates the properties and the overlay, which fires one geometrychange; the same values change nothing", async () => {
			await open(areas(DESKTOP.width));
			await ready();
			await browser.evaluate(
				"window.__changes = []; navigator.windowControlsOverlay.addEventListener('geometrychange', (event) => window.__changes.push([event.titlebarAreaRect.y, event.visible]))",
			);
			// Full screen with the bar shown below the menu bar: the bar moved down 24 px.
			const next: Values = {
				...areas(DESKTOP.width, 76),
				titlebarArea: { x: 80, y: 24, width: 1200, height: 52 },
			};
			await browser.evaluate(change(next));
			assert.deepEqual(await set(), expected(next));
			assert.deepEqual(await overlay(), { emulated: true, visible: true, rect: next.titlebarArea });
			await browser.evaluate(change(next));
			// The bar away: no titlebar area, the overlay not visible.
			const away: Values = { ...areas(DESKTOP.width, 0), titlebarArea: { x: 0, y: 0, width: 1280, height: 0 } };
			await browser.evaluate(change(away));
			assert.deepEqual(await browser.evaluate("window.__changes"), [
				[24, true],
				[0, false],
			]);
		});

		it("reads no declaration block to tell a value is there", async () => {
			// Astra, review rounds 14 and 15: walking the root's inline declarations for each property of each update
			// cost far more than the update; a non-empty value is there already.
			await open(areas(DESKTOP.width));
			await ready();
			const walks = await browser.evaluate<number>(`(() => {
				const style = document.documentElement.style;
				const length = Object.getOwnPropertyDescriptor(CSSStyleDeclaration.prototype, "length");
				let walks = 0;
				Object.defineProperty(CSSStyleDeclaration.prototype, "length", {
					...length,
					get() {
						if (this === style) walks++;
						return length.get.call(this);
					},
				});
				try {
					${change(areas(DESKTOP.width, 60))};
					return walks;
				} finally {
					Object.defineProperty(CSSStyleDeclaration.prototype, "length", length);
				}
			})()`);
			assert.equal(walks, 0);
		});
	});

	describe("malformed values", () => {
		it("are ignored and reported, in the app's hello and a change, and the values before them kept; a change before a valid hello is not applied", async () => {
			await open({ ...areas(DESKTOP.width), insets: { top: -1, right: 0, bottom: 0, left: 0 } });
			await browser.wait("window.__frames > window.__contentfulAt + 3 && window.__sequence === 1");
			await settled();
			assert.deepEqual(
				await sent(),
				[{ kind: "hello", version: VERSION, appearance: "system" }],
				"no answer or ready without values",
			);
			assert.deepEqual(await set(), expected(undefined));
			assert.equal(await listeners("nycode-host"), 1);
			const good = areas(DESKTOP.width, 40);
			// Astra, review of ERNDL-1084's migration: a change before the host's hello (one on its way into a new
			// document) gave the page a layout §4 says it has only after the hello.
			await browser.evaluate(change(good));
			await frames(2);
			assert.deepEqual(await set(), expected(undefined), "a change before a valid hello is not applied");
			await browser.evaluate(show(good));
			await ready();
			assert.deepEqual(await set(), expected(good));
			await browser.evaluate(change({ ...good, insets: { ...good.insets, top: -1 } }));
			assert.deepEqual(await set(), expected(good));
			assert.deepEqual((await overlay()).rect, good.titlebarArea);
			const reports = browser.console.filter((line) => line.includes("host-bridge: "));
			assert.equal(reports.filter((line) => line.includes("a malformed message from the host")).length, 2);
		});

		it("leave a pointer given before them unanswered: the app gives it again after its hello", async () => {
			// ERNDL-1474: a host gives the pointer again after each hello it sends; the page answers none before.
			const good = areas(DESKTOP.width);
			await open({ ...good, insets: { ...good.insets, top: -1 } });
			await browser.wait("window.__sequence === 1");
			await move({ x: 600, y: 20 });
			await frames(4);
			assert.deepEqual(
				(await sent()).map((m) => m.kind),
				["hello"],
			);
			await browser.evaluate(show(good));
			await move({ x: 600, y: 20 });
			await answered("control === null");
		});
	});

	describe("an app's hello in another version", () => {
		it("is ignored quietly: the page stays as it is, its own overlay, and says only hello", async () => {
			const consoleBefore = browser.console.length;
			await open(areas(DESKTOP.width), DESKTOP, { version: 2 });
			await browser.wait("window.__frames > window.__contentfulAt + 3 && window.__sequence === 1");
			// A pointer in the area would be answered, were values in this version there (Astra, review round 1).
			await move({ x: 600, y: 20 });
			await settled();
			assert.deepEqual(await sent(), [{ kind: "hello", version: VERSION, appearance: "system" }]);
			assert.equal(
				await browser.evaluate("navigator.windowControlsOverlay instanceof WindowControlsOverlay"),
				true,
				"Chromium's own overlay",
			);
			assert.deepEqual(await set(), expected(undefined));
			assert.equal(await readyCount(), 0);
			assert.deepEqual(
				browser.console.slice(consoleBefore).filter((line) => line.includes("host-bridge: ")),
				[],
			);
		});

		it("leaves the page's own safe-area properties as they are", async () => {
			// Astra, review round 9: the bridge took off what it never put there.
			const own = (await browser.call("Page.addScriptToEvaluateOnNewDocument", {
				source: `new MutationObserver((_, observer) => {
					if (document.documentElement === null) return;
					document.documentElement.style.setProperty("--titlebar-area-width", "420px");
					observer.disconnect();
				}).observe(document, { childList: true, subtree: true });`,
			})) as { identifier: string };
			try {
				await open(areas(DESKTOP.width), DESKTOP, { version: 2 });
				await browser.wait("window.__frames > window.__contentfulAt + 3 && window.__sequence === 1");
				await settled();
				assert.equal((await set())["--titlebar-area-width"], "420px");
			} finally {
				await browser.call("Page.removeScriptToEvaluateOnNewDocument", own);
			}
		});
	});

	describe("an overlay the page does not let be replaced", () => {
		it("is reported, and the properties, ready and the answers about the pointer still come", async () => {
			const first = areas(DESKTOP.width);
			await open(first, DESKTOP, { frozenOverlay: true });
			await ready();
			assert.deepEqual(await set(), expected(first));
			await move({ x: 600, y: 20 });
			await answered("control === null");
			assert.equal(
				browser.console.filter((line) => line.includes("windowControlsOverlay cannot be emulated")).length,
				1,
			);
		});
	});
});
