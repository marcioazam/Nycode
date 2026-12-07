// The host bridge's page side in an app, an apply of the plugin, in Chromium (only when asked: `P3_BROWSER_TESTS=1`
// with `CHROMIUM_BIN`): an apply takes over the current values (the app's answer to the new bridge's `hello`), the
// overlay and its listeners, with this code's methods and one bridge (the stopped one says `bye`, the new one
// `hello`), also when the page put its own overlay in the navigator's place since; one that finds no app channel any
// more takes the layout before off; one that brings a bridge of another version keeps the layout as it is; one that
// removes the bridge has it say `bye` after its last answer and gives the page back its own layout.

import assert from "node:assert/strict";
import { readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, it } from "node:test";
import { BACKGROUND_CONTEXT as context, until } from "@nycode/p3/v1";
import { within } from "../../../../test/until.ts";
import { BROWSER_SKIP, DESKTOP } from "../../../chrome/test/browser.ts";
import { type Values, VERSION } from "../../bridge.ts";
import {
	answered,
	areas,
	browser,
	builtIn,
	change,
	expected,
	frames,
	listeners,
	move,
	open,
	overlay,
	place,
	readies,
	ready,
	sent,
	set,
	settled,
	show,
	t,
} from "./fixture.ts";

describe("the host bridge's page side, an apply of the plugin", { skip: BROWSER_SKIP }, () => {
	describe("an apply of the plugin", () => {
		it("keeps the overlay installed, and the page's own put in the navigator's place since", async () => {
			// Opus and Astra, review round 11: the next code looked for the overlay on the navigator, made a new one
			// over the page's own, and the installed overlay's listeners heard nothing more.
			await open(areas(DESKTOP.width));
			await ready();
			await browser.evaluate(`(() => {
				window.__changes = 0;
				navigator.windowControlsOverlay.addEventListener("geometrychange", () => window.__changes++);
				Object.defineProperty(navigator, "windowControlsOverlay", { value: (window.__own = {}), configurable: true });
			})()`);
			const file = join(builtIn, "host-bridge", "web.tsx");
			await writeFile(
				file,
				`${await readFile(file, "utf8")}\n(globalThis as { __kept?: boolean }).__kept = true;\n`,
			);
			await until(t.plugins, (state) => state.dirty.length > 0, within("the edit seen", context));
			await t.apply(context);
			await browser.wait("window.__kept === true");
			await ready(2);
			await browser.evaluate(change(areas(DESKTOP.width, 60)));
			assert.equal(await browser.evaluate("navigator.windowControlsOverlay === window.__own"), true);
			assert.equal(await browser.evaluate("window.__changes"), 1);
		});

		it("retires the stopped bridge's waiting answer", async () => {
			// Astra, ready review.
			await open(areas(DESKTOP.width));
			await ready();
			// Hold the frame the bridge waits for after a show: a cancelled wait never runs it.
			await browser.evaluate(`(() => {
				const request = window.requestAnimationFrame, cancel = window.cancelAnimationFrame;
				window.requestAnimationFrame = (callback) => { window.__held = callback; return -427662; };
				window.cancelAnimationFrame = (id) => { if (id === -427662) window.__held = undefined; else cancel(id); };
				${show(areas(DESKTOP.width))};
				window.requestAnimationFrame = request;
			})()`);
			assert.equal(await browser.evaluate("typeof window.__held"), "function");
			const file = join(builtIn, "host-bridge", "web.tsx");
			await writeFile(
				file,
				`${await readFile(file, "utf8")}\n(globalThis as { __stopApply?: boolean }).__stopApply = true;\n`,
			);
			await until(t.plugins, (state) => state.dirty.length > 0, within("the edit seen", context));
			await t.apply(context);
			await browser.wait("window.__stopApply === true");
			await ready(2);
			await browser.evaluate("window.__held?.()");
			await frames(4);
			assert.deepEqual(
				(await readies()).map((at) => at.sequence),
				[1, 3],
			);
		});

		it("takes over the current values, the overlay and its listeners, with this code's methods and one bridge", async () => {
			await open(areas(DESKTOP.width));
			await ready();
			await browser.evaluate(
				"window.__overlay = navigator.windowControlsOverlay; window.__method = Object.getOwnPropertyDescriptor(window.__overlay, 'getTitlebarAreaRect').value; window.__changes = 0; window.__overlay.addEventListener('geometrychange', () => window.__changes++)",
			);
			const before = await listeners("nycode-host");
			// The pointer resting in the area: the stopped bridge stops answering it.
			const at = { x: 600, y: 20 };
			await move(at);
			await answered("true");
			// A change while no code listens (it came during the apply): the app's current values answer the next code's
			// hello.
			const current: Values = {
				...areas(DESKTOP.width, 60),
				titlebarArea: { x: 90, y: 0, width: 1190, height: 60 },
			};
			await browser.evaluate(`window.__current = ${JSON.stringify(current)}`);
			const file = join(builtIn, "host-bridge", "web.tsx");
			await writeFile(
				file,
				`${await readFile(file, "utf8")}\n(globalThis as { __applied?: boolean }).__applied = true;\n`,
			);
			await until(t.plugins, (state) => state.dirty.length > 0, within("the edit seen", context));
			await t.apply(context);
			await browser.wait("window.__applied === true");
			// The new code says hello, and answers the app's hello with its number.
			await ready(2);
			assert.equal((await readies())[1]!.sequence, await browser.evaluate<number>("window.__sequence"));
			// The stopped code said bye, the new code hello at its start: the app learns the bridge's version of the
			// code now running, and asks it about the pointer.
			assert.deepEqual(
				(await sent()).filter((m) => m.kind === "hello" || m.kind === "bye").map((m) => m.kind),
				["hello", "bye", "hello"],
			);
			assert.deepEqual(await set(), expected(current));
			assert.equal(await listeners("nycode-host"), before);
			assert.equal(await browser.evaluate("navigator.windowControlsOverlay === window.__overlay"), true);
			assert.equal(
				await browser.evaluate(
					"Object.getOwnPropertyDescriptor(window.__overlay, 'getTitlebarAreaRect').value !== window.__method",
				),
				true,
			);
			assert.equal(await browser.evaluate("window.__changes"), 1);
			// The new code's hello: the app gives it the resting pointer again (its own number); one bridge answers it,
			// once.
			const answersBefore = (await sent()).filter((m) => m.kind === "pointer").length;
			await place(`document.createElement("button")`, "left: 590px; top: 10px; width: 20px; height: 20px");
			await move(at);
			await answered("control !== null");
			await settled();
			assert.equal((await sent()).filter((m) => m.kind === "pointer").length - answersBefore, 1);
			const next = areas(DESKTOP.width, 52);
			await browser.evaluate(change(next));
			assert.deepEqual(await set(), expected(next));
			assert.deepEqual(await overlay(), { emulated: true, visible: true, rect: next.titlebarArea });
			assert.equal(await browser.evaluate("window.__changes"), 2);
			assert.deepEqual(t.errors, []);
			assert.deepEqual(
				browser.console.filter((line) => line.includes("uncaught")),
				[],
			);
		});

		it("that finds no app channel any more takes the layout before off", async () => {
			// Astra, review round 9: the new code returned early and left the one before's layout for good.
			await open(areas(DESKTOP.width));
			await ready();
			// The page's own overlay put in the navigator's place since: it stays (Astra, review round 11).
			await browser.evaluate(
				`window.webkit = undefined; Object.defineProperty(navigator, "windowControlsOverlay", { value: (window.__own = {}), configurable: true })`,
			);
			const file = join(builtIn, "host-bridge", "web.tsx");
			await writeFile(
				file,
				`${await readFile(file, "utf8")}\n(globalThis as { __replaced?: boolean }).__replaced = true;\n`,
			);
			await until(t.plugins, (state) => state.dirty.length > 0, within("the edit seen", context));
			await t.apply(context);
			await browser.wait("window.__replaced === true");
			assert.deepEqual(await set(), expected(undefined));
			assert.equal(await browser.evaluate("navigator.windowControlsOverlay === window.__own"), true);
		});

		it("that brings a bridge of another version keeps the layout as it is, says hello in its version and takes nothing of the app's", async () => {
			// ERNDL-1474: the app covers a page whose hello is of another version; the layout stays until an app of the
			// bridge's version answers (Astra, review round 8, pinned the layout given back instead before).
			await open(areas(DESKTOP.width));
			await ready();
			await browser.evaluate(`(() => {
				window.__visible = navigator.windowControlsOverlay.visible;
				navigator.windowControlsOverlay.addEventListener("geometrychange", (event) => { window.__visible = event.visible; });
			})()`);
			assert.equal(await browser.evaluate("window.__visible"), true);
			const file = join(builtIn, "host-bridge", "bridge.ts");
			const source = await readFile(file, "utf8");
			const apply = async (code: string) => {
				await writeFile(file, code);
				await until(t.plugins, (state) => state.dirty.length > 0, within("the edit seen", context));
				await t.apply(context);
			};
			await apply(source.replace("export const VERSION = 1;", "export const VERSION = 2;"));
			await browser.wait(`window.__sent.at(-1)?.kind === "hello" && window.__sent.at(-1).version === 2`);
			await settled();
			assert.deepEqual(await set(), expected(areas(DESKTOP.width)));
			assert.equal(await browser.evaluate("window.__visible"), true);
			assert.equal(
				await browser.evaluate(`window.__sent.filter((m) => m.kind === "ready").length`),
				1,
				"nothing taken of this version's app",
			);
			// Back to this version: the page takes the app's values again.
			await apply(source);
			await ready(2);
			assert.deepEqual(await set(), expected(areas(DESKTOP.width)));
		});

		it("that removes the bridge says bye after its last answer, and nothing after it, and gives the page back its own layout", async () => {
			// Astra, review round 6: else the app keeps a removed bridge's last free answer for good; round 7: else the
			// removed bridge's last values kept the page's top bar laid out for a window size gone since; rounds 10 and
			// 11: the page's own declaration and navigator property before the bridge's were lost.
			const own = (await browser.call("Page.addScriptToEvaluateOnNewDocument", {
				source: `window.__before = {};
				window.__beforeGet = () => window.__before;
				Object.defineProperty(navigator, "windowControlsOverlay", { get: window.__beforeGet, enumerable: true, configurable: true });
				new MutationObserver((_, observer) => {
					if (document.documentElement === null) return;
					document.documentElement.style.setProperty("--titlebar-area-width", "420px", "important");
					// An empty custom property: there all the same, no var() fallback for it (Astra, review round 13).
					document.documentElement.style.cssText += "; --safe-area-inset-bottom: !important; padding-bottom: var(--safe-area-inset-bottom, 13px);";
					observer.disconnect();
				}).observe(document, { childList: true, subtree: true });`,
			})) as { identifier: string };
			await open(areas(DESKTOP.width));
			await browser.call("Page.removeScriptToEvaluateOnNewDocument", own);
			await ready();
			await move({ x: 420, y: 16 });
			await answered("control === null");
			// The emulated overlay's listener; declarations of the page's own since, in the bridge's place, one changed
			// only in its priority (Astra, review round 11).
			await browser.evaluate(`(() => {
				navigator.windowControlsOverlay.addEventListener("geometrychange", (event) => { window.__visible = event.visible; });
				// One the bridge's next values write over (Astra, review round 12).
				document.documentElement.style.setProperty("--titlebar-area-height", "33px", "important");
			})()`);
			await browser.evaluate(change(areas(DESKTOP.width - 100, 60)));
			// Made after the bridge's last write (Astra, review round 13: the resize had written over these too).
			await browser.evaluate(`(() => {
				document.documentElement.style.setProperty("--safe-area-inset-left", "7px");
				document.documentElement.style.setProperty("--safe-area-inset-right", "0px", "important");
			})()`);
			await rm(join(builtIn, "host-bridge"), { recursive: true });
			await until(t.plugins, (state) => state.dirty.length > 0, within("the removal seen", context));
			await t.apply(context);
			await browser.wait(`window.__sent.at(-1)?.kind === "bye"`);
			assert.equal(await listeners("nycode-host"), 0);
			await place(`document.createElement("button")`, "left: 400px; top: 4px; width: 50px; height: 24px");
			await frames(5);
			assert.deepEqual((await sent()).at(-1), { kind: "bye", version: VERSION });
			assert.deepEqual(await set(), {
				...expected(undefined),
				"--titlebar-area-width": "420px",
				"--safe-area-inset-left": "7px",
				"--safe-area-inset-right": "0px",
				"--titlebar-area-height": "33px",
			});
			const priority = (name: string) =>
				browser.evaluate(`document.documentElement.style.getPropertyPriority(${JSON.stringify(name)})`);
			assert.equal(await priority("--titlebar-area-width"), "important");
			assert.equal(await priority("--safe-area-inset-right"), "important");
			assert.equal(await priority("--titlebar-area-height"), "important");
			assert.equal(await priority("--safe-area-inset-bottom"), "important");
			assert.equal(
				await browser.evaluate(`Array.from(document.documentElement.style).includes("--titlebar-area-x")`),
				false,
				"one the page never declared has no declaration again (Astra, review round 14)",
			);
			assert.equal(await browser.evaluate("getComputedStyle(document.documentElement).paddingBottom"), "0px");
			assert.equal(await browser.evaluate("window.__visible"), false, "the emulated overlay's listeners told");
			assert.equal(await browser.evaluate("navigator.windowControlsOverlay === window.__before"), true);
			assert.equal(
				await browser.evaluate(
					`Object.getOwnPropertyDescriptor(navigator, "windowControlsOverlay").get === window.__beforeGet`,
				),
				true,
				"the page's own property as it was, a getter (Astra, review round 12)",
			);
		});
	});
});
