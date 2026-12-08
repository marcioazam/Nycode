// The shared setup of the host bridge's page-side tests in Chromium (`P3_BROWSER_TESTS=1` with `CHROMIUM_BIN`,
// skipped otherwise): p3's real server on a copy of the built-in plugins, one browser signed in, and the app's
// stand-in (`appScript`): a script that runs before the page's own and defines the app's channel, which records
// what the page sends and answers each page `hello` with the app's. Importing this module registers the hooks
// (a no-op while the browser tests are skipped); `browser`, `t` and `origin` are the run's.

import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { after, before } from "node:test";
import { fileURLToPath } from "node:url";
import { checkValue, BACKGROUND_CONTEXT as context } from "@nycode/p3/v1";
import { type TestServer, testServer } from "@nycode/p3/v1/testing";
import { BROWSER_SKIP, Browser, DESKTOP, type Viewport } from "../../../chrome/test/browser.ts";
import { PageMessage, type Point, type Rect, type Values } from "../../bridge.ts";

const BUILT_IN = fileURLToPath(new URL("../../../", import.meta.url));

/** Where the screenshots go. */
export const SHOTS = process.env.P3_SHOTS ?? "/tmp/p3-base/shots";

/** Values as an app with a `top` px bar and its window buttons at the leading edge gives them for `width`. */
export function areas(width: number, top = 52): Values {
	return {
		insets: { top, right: 0, bottom: 0, left: 0 },
		titlebarArea: { x: 80, y: 0, width: width - 80, height: top },
		regions: [{ id: "window-controls", x: 19, y: 19, width: 52, height: 14 }],
	};
}

/** The safe-area properties `value` gives, spelled out here (none set: `undefined`). */
export function expected(value: Values | undefined): Record<string, string> {
	const px = (n: number | undefined) => (n === undefined ? "" : `${n}px`);
	return {
		"--safe-area-inset-top": px(value?.insets.top),
		"--safe-area-inset-right": px(value?.insets.right),
		"--safe-area-inset-bottom": px(value?.insets.bottom),
		"--safe-area-inset-left": px(value?.insets.left),
		"--titlebar-area-x": px(value?.titlebarArea.x),
		"--titlebar-area-y": px(value?.titlebarArea.y),
		"--titlebar-area-width": px(value?.titlebarArea.width),
		"--titlebar-area-height": px(value?.titlebarArea.height),
	};
}

/**
 * How the app's stand-in differs: `webview2`, its channel is WebView2's `chrome.webview` (the Windows app) instead of
 * WebKit's `webkit.messageHandlers.nycodeHost`; `frozenOverlay`, a `navigator.windowControlsOverlay` the page cannot
 * replace; `version`, the bridge's version its `hello` says (this bridge's when not given); `capabilities`, those its
 * `hello` names (`pointer` when not given); `valuesAtContentfulPaint`, values it sends as a change when the first
 * contentful paint is reported; `pointerAtStart`, a pointer it gives right after its first `hello`.
 */
export type AppOptions = {
	readonly webview2?: true;
	readonly frozenOverlay?: true;
	readonly valuesAtContentfulPaint?: unknown;
	readonly version?: number;
	readonly capabilities?: readonly string[];
	readonly pointerAtStart?: Point;
};

/**
 * The app's stand-in, run before the page's scripts (no channel in a browser, `values` `undefined`): its channel records the
 * page's messages in `__sent` (for `ready` also its number, whether a frame began after the first contentful paint was
 * reported, whether it came in a task after that frame's callbacks, and the frames begun so far, in `__ready`), and
 * answers each page `hello` in this version, in a task of its own, with the app's `hello`: its current values
 * (`__current`, at first `values`) with the next number (`__sequence`). The frames begun in `__frames` (and at the first
 * contentful paint, `__contentfulAt`), and the page's `elementFromPoint` calls counted in `__points`.
 */
export function appScript(values: unknown, options: AppOptions = {}): string {
	return `(() => {
		window.__sent = [];
		window.__ready = [];
		window.__points = 0;
		window.__frames = 0;
		window.__sequence = 0;
		window.__ask = 0;
		window.__current = ${JSON.stringify(values)};
		// True from a frame's callbacks until the task after them: a message sent then is not after the frame's paint.
		let inFrame = false;
		const frame = () => {
			window.__frames++;
			inFrame = true;
			setTimeout(() => { inFrame = false; }, 0);
			requestAnimationFrame(frame);
		};
		requestAnimationFrame(frame);
		window.__contentfulAt = Infinity;
		const valuesAtContentfulPaint = ${JSON.stringify(options.valuesAtContentfulPaint ?? null)};
		new PerformanceObserver((list) => {
			if (list.getEntriesByName("first-contentful-paint").length === 0) return;
			window.__contentfulAt = Math.min(window.__contentfulAt, window.__frames);
			if (valuesAtContentfulPaint === null) return;
			window.__changedAt = window.__frames;
			window.__current = valuesAtContentfulPaint;
			dispatchEvent(new CustomEvent("nycode-host", { detail: { kind: "values", version: 1, sequence: ++window.__sequence, values: valuesAtContentfulPaint } }));
		}).observe({ type: "paint", buffered: true });
		const point = Document.prototype.elementFromPoint;
		Document.prototype.elementFromPoint = function (...args) { window.__points++; return point.apply(this, args); };
		window.__told = [];
		let answered = false;
		const pointerAtStart = ${JSON.stringify(options.pointerAtStart ?? null)};
		const record = (message) => {
			// The page's route, which the apps take no part in yet, in \`__told\`, apart from the messages the other cases
			// pin; \`framed.test.ts\` pins its changes.
			if (message.kind === "route") return void window.__told.push(JSON.parse(JSON.stringify(message)));
			window.__sent.push(JSON.parse(JSON.stringify(message)));
			if (message.kind === "ready") window.__ready.push({ sequence: message.sequence, contentful: window.__frames > window.__contentfulAt, afterFrame: !inFrame, frames: window.__frames });
			if (message.kind !== "hello" || message.version !== 1) return;
			const detail = { kind: "hello", version: ${options.version ?? 1}, sequence: ++window.__sequence, values: window.__current, capabilities: ${JSON.stringify(options.capabilities ?? ["pointer"])} };
			setTimeout(() => {
				dispatchEvent(new CustomEvent("nycode-host", { detail }));
				if (answered || pointerAtStart === null) return;
				answered = true;
				dispatchEvent(new CustomEvent("nycode-host", { detail: { kind: "pointer", version: 1, ask: ++window.__ask, at: pointerAtStart } }));
			}, 0);
		};
		if (${values === undefined}) return;
		if (${options.webview2 === true}) (window.chrome ??= {}).webview = { postMessage: record };
		else window.webkit = { messageHandlers: { nycodeHost: { postMessage: record } } };
		if (${options.frozenOverlay === true}) Object.defineProperty(navigator, "windowControlsOverlay", { value: Object.freeze({}), configurable: false });
	})()`;
}

/** What an app does for a change: `value` its current values, sent as `values` with the next number. */
export function change(value: unknown): string {
	return send("values", value);
}

/** What an app does after a commit: `value` its current values, sent in its `hello` with the next number. */
export function show(value: unknown): string {
	return send("hello", value);
}

/** `value` as a JavaScript literal safe to splice into page code: JSON with `<`, `>`, `/` and line separators escaped. */
const literal = (value: unknown): string =>
	JSON.stringify(value).replace(/[<>/\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);

/** The app's message of `kind` with `value` as its current values, the next number. */
export function send(kind: "values" | "hello", value: unknown): string {
	const capabilities = kind === "hello" ? `, capabilities: ["pointer"]` : "";
	return `(() => { window.__current = ${literal(value)}; dispatchEvent(new CustomEvent("nycode-host", { detail: { kind: "${kind}", version: 1, sequence: ++window.__sequence, values: window.__current${capabilities} } })); })()`;
}

/** A page expression: whether `box` (a page expression) is `r`. */
export const isBox = (box: string, r: Rect) =>
	`(${box} !== null && ${box}.x === ${r.x} && ${box}.y === ${r.y} && ${box}.width === ${r.width} && ${box}.height === ${r.height})`;

/** What an app does as the pointer moves in the titlebar area to `at`, or leaves it (`null`): the next number's. */
export function pointer(at: Point | null): string {
	return `dispatchEvent(new CustomEvent("nycode-host", { detail: { kind: "pointer", version: 1, ask: ++window.__ask, at: ${JSON.stringify(at)} } }))`;
}

/** A page expression: the page's last answer about the pointer. */
export const LAST_ANSWER = `window.__sent.filter((m) => m.kind === "pointer").at(-1)`;

/**
 * A page expression: a bar across the top 60 px of the page, marked for dragging (`--app-region: drag`) and above the
 * page's own, made once.
 */
export const DRAG_BAR = `(document.getElementById("drag-bar") ?? (() => {
	const bar = document.createElement("div");
	bar.id = "drag-bar";
	bar.style.cssText = "position: fixed; z-index: 99998; left: 0; top: 0; width: 100%; height: 60px; --app-region: drag";
	document.body.append(bar);
	return bar;
})())`;

/** A page expression awaiting a page timer: tasks queued before it, and the frames meanwhile, have run. */
export const SETTLED = "new Promise((done) => setTimeout(done, 150))";

export let t: TestServer;
export let builtIn: string;
export let browser: Browser;
export let origin: string;
/** The current stand-in's script, removed before the next. */
let script: string | undefined;

before(async () => {
	if (BROWSER_SKIP !== false) return;
	await mkdir(SHOTS, { recursive: true });
	const dataDir = await mkdtemp(join(tmpdir(), "p3-bridge-"));
	builtIn = join(dataDir, "builtin");
	await cp(BUILT_IN, builtIn, { recursive: true, filter: (path) => basename(path) !== "test" });
	t = await testServer({ dataDir, builtIn }, context);
	origin = `http://127.0.0.1:${t.port}`;
	browser = await Browser.start();
	await browser.signIn(origin, await t.cookie(context));
});

after(async () => {
	await browser?.close();
	await t?.close(context);
});

/** Opens the page at `viewport` with the app's stand-in giving `first` (a browser when `undefined`). */
export async function open(first: unknown, viewport: Viewport = DESKTOP, app: AppOptions = {}): Promise<void> {
	if (script !== undefined) await browser.call("Page.removeScriptToEvaluateOnNewDocument", { identifier: script });
	({ identifier: script } = (await browser.call("Page.addScriptToEvaluateOnNewDocument", {
		source: appScript(first, app),
	})) as { identifier: string });
	await browser.size(viewport);
	await browser.open(origin);
	await browser.wait(`document.querySelector("[data-person-menu]") !== null`);
}

/** What the page sent its app so far, each message checked against the wire format. */
export async function sent(): Promise<PageMessage[]> {
	const messages = await browser.evaluate<PageMessage[]>("window.__sent");
	for (const message of messages) assert.equal(checkValue(PageMessage, message), undefined, JSON.stringify(message));
	return messages;
}

/** The listeners of `type` on `on` (a page expression; DevTools' command line API). */
export async function listeners(type: string, on = "window"): Promise<number> {
	const answer = (await browser.call("Runtime.evaluate", {
		expression: `getEventListeners(${on})[${JSON.stringify(type)}]?.length ?? 0`,
		includeCommandLineAPI: true,
		returnByValue: true,
	})) as { readonly result: { readonly value: number } };
	return answer.result.value;
}

/** The safe-area properties on `:root`, as the page set them. */
export const set = () =>
	browser.evaluate<Record<string, string>>(
		`Object.fromEntries(${JSON.stringify(Object.keys(expected(undefined)))}.map((name) => [name, document.documentElement.style.getPropertyValue(name)]))`,
	);

/** The emulated overlay's state. */
export const overlay = () =>
	browser.evaluate<{ emulated: boolean; visible: boolean; rect: Rect }>(
		`(() => { const o = navigator.windowControlsOverlay; const r = o.getTitlebarAreaRect(); return { emulated: !(o instanceof WindowControlsOverlay), visible: o.visible, rect: { x: r.x, y: r.y, width: r.width, height: r.height } }; })()`,
	);

/** Waits until the page sent `ready` `count` times. */
export const ready = (count = 1) =>
	browser.wait(`window.__sent.filter((message) => message.kind === "ready").length === ${count}`);

/** What the stand-in recorded at each `ready`. */
export const readies = () =>
	browser.evaluate<
		{
			sequence: number;
			contentful: boolean;
			afterFrame: boolean;
			frames: number;
		}[]
	>("window.__ready");

/** What a `ready` must be: after a frame begun since the first contentful paint, in a task. */
export const READY = { contentful: true, afterFrame: true };

/** What the stand-in recorded at each `ready`, without its number and frame. */
export const shapes = async () => (await readies()).map(({ frames: _, sequence: __, ...at }) => at);

/** Waits until `count` more frames began. */
export const frames = async (count: number) => {
	const now = await browser.evaluate<number>("window.__frames");
	await browser.wait(`window.__frames >= ${now + count}`);
};

/** Sends the app's values `value` in its `hello`, noting the frame it came in (`__changedAt`). */
export const showNoted = (value: Values) => browser.evaluate(`window.__changedAt = window.__frames; ${show(value)}`);

/** How many times the page said `ready`. */
export const readyCount = async () => (await sent()).filter((m) => m.kind === "ready").length;

/**
 * Waits until the page's last answer is to the pointer the app gave last and its control satisfies `holds` (a page
 * expression over `control`, a box or `null`).
 */
export const answered = (holds: string) =>
	browser.wait(
		`(() => { const a = ${LAST_ANSWER}; if (a === undefined || a.ask !== window.__ask) return false; const control = a.control; return ${holds}; })()`,
	);

/** The app's pointer moves to `at`, or leaves the area (`null`). */
export const move = (at: Point | null) => browser.evaluate(pointer(at));

/**
 * Adds the element `make` makes (a page expression) to the page, fixed, styled with `css`: by default into a bar
 * the page marks for dragging (`--app-region: drag`, across the top 60 px, its empty parts free), else to
 * `parent`.
 */
export const place = (make: string, css: string, parent = DRAG_BAR) =>
	browser.evaluate(
		`(() => { const e = ${make}; e.style.cssText = ${literal(`position: fixed; z-index: 99999; ${css}`)}; ${parent}.append(e); })()`,
	);

/** Waits until the page settled: what it queued so far has run. */
export const settled = () => browser.evaluate(SETTLED);
