// The page in a real browser (only when asked: `P3_BROWSER_TESTS=1` with `CHROMIUM_BIN`), on p3's real server with a
// copy of the built-in plugins the test edits and the tests' kinds (a note without a view, a wall that takes the page):
// `/` goes to the person's topmost workspace; the navigator shows the person, the workspaces and the open one's four
// groups; a plain workspace opens in its Settings view (on a phone its navigator first), whose who-may writes one grant
// row per checkbox (given, reset, withheld) and folds the Make ticks into one column; the add-thing picker groups by
// plugin and previews a kind's default grants, which the person may untick; a thing with a view opens in it, one
// without in its Settings view; a thing from above is greyed and a hidden one folded; a view that takes the whole page
// keeps only the corner button, which keeps to an app's titlebar area, as the view's area does; in an app the top bar
// is the app's titlebar area (at its top, its height but at least 44px, its content inside it), in a browser full width
// at its own height; the invite dialog makes links that sign a new member or guest in and put a signed-in person in;
// `/me` is the person's own page; every kind and tick label shows in words; a session is removed from its Settings
// view, also when addressed as a thing of its parent; a session made through the picker opens from the navigator in its
// transcript view, streams a scripted answer, and shows a person with Read only the transcript with no way to send; who
// may's access choice and Make column, a write from another page shown live, its cards on a phone; the switches for
// things and people from above; no link offered without Link; a person present only below sees nothing of the
// workspaces above; `?view=` kept through the gear and Back and through pane focus, and a session's pane back when its
// thing is shown again; the add dialog's draft kept through an apply and dropped on close, one make for two activations
// of Add, Add disabled when Make of the chosen kind goes, a default unticked and ticked again written; the phone's
// screens; a reload of the chrome, things and transcript plugins keeps the open page and unsent work; an apply whose
// web contracts are newer than the page's base leaves it working, and a component the base lacks is reported once.
// Screenshots at the phone's and the desktop's size, light and dark, go to `/tmp/p3-base/shots/` (`P3_SHOTS` names
// another directory).
import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { after, before, describe } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, type Host, Me, type P3Principal, until } from "@nycode/p3/v1";
import { type TestServer, testServer } from "@nycode/p3/v1/testing";
import { within } from "../../../test/until.ts";
import { MACHINE_KIND } from "../../environments/contract.ts";
import { SessionsStore } from "../../sessions/contract.server.ts";
import { SessionDefaultsKind } from "../../sessions/kind.ts";
import { DEFAULTS, DefaultsSettings } from "../../sessions/server/defaults.ts";
import { SignIns } from "../../sign-in/contract.ts";
import { OneThing, ThingsStore } from "../../things/contract.server.ts";
import { BROWSER_SKIP, Browser, jsLiteral } from "./browser.ts";
import { registerAccessTests } from "./page-access.ts";
import { registerLifecycleTests } from "./page-lifecycle.ts";
import { type Area, type PageContext, registerNavigationTests } from "./page-navigation.ts";

/** The checkout's built-in plugins, which the test copies and edits. */
const BUILT_IN = fileURLToPath(new URL("../../", import.meta.url));

/** The tests' faux login: a model login answering from a script (`scriptFaux`). */
const FAUX = fileURLToPath(new URL("../../../test/plugins/faux-login/", import.meta.url));

/** The tests' kinds: a note without a view, a wall whose view takes the whole page. */
const KINDS = fileURLToPath(new URL("../../../test/plugins/page-kinds/", import.meta.url));

/** Where the screenshots go. */
const SHOTS = process.env.P3_SHOTS ?? "/tmp/p3-base/shots";

/** What `useComponent` reports for a component token the page's base does not have. */
const MISSING_COMPONENT = "a component this page's base does not have";

/** The top bar's least height in an app: a touch target's, also where the app's area has less. */
const LEAST_BAR = 44;

/**
 * Titlebar areas an app `width` px wide might send, one per case the bar's rules tell apart: a part reserved on the left
 * (as macOS's window buttons), one on the right (as Windows' caption buttons), an area lower than the bar's least
 * height, one with no height below the top (under an opaque full-screen bar), one with no height at the top (full screen
 * with the bar away). The values are arbitrary: what each app sends is its own test's.
 */
function titlebarAreas(width: number): readonly Area[] {
	return [
		{ x: 90, y: 0, width: width - 90, height: 52 },
		{ x: 0, y: 0, width: width - 150, height: 48 },
		{ x: 0, y: 0, width, height: 30 },
		{ x: 0, y: 70, width, height: 0 },
		{ x: 0, y: 0, width, height: 0 },
	];
}
describe("the page", { skip: BROWSER_SKIP }, () => {
	let t: TestServer;
	let builtIn: string;
	let browser: Browser;
	let origin: string;
	/** Nycode, the root workspace (its id), once the landing went there. */
	let nycode: string;
	/** The owner's person id. */
	let ownerId: string;
	/** The owner's client. */
	let owner: Host<P3Principal>;
	/** The session the session cases share (its id: its workspace's), made through the picker. */
	let session: string;
	/** The Sketch, a canvas linked in Nycode, made through the picker. */
	let sketch: string;
	/** Family, a workspace in Nycode, made through the picker. */
	let family: string;
	/** Ada, invited and put into Nycode (her person id). */
	let ada: string;

	/** A person the owner made, and a browser cookie signing them in (what an invite link they redeemed gives). */
	const invite = (name: string) =>
		t.host.root(async (ctx) => {
			const things = await ctx.get(ThingsStore, {});
			const person = await things.createPerson({ name, madeBy: { kind: "person", person: ownerId } }, ctx);
			const principal = { kind: "person", id: person, name } as const;
			const issued = await (await ctx.get(SignIns, {})).issue({ principal, kind: "browser", label: "test" }, ctx);
			return { person, cookie: issued.cookie.split(";")[0]! };
		}, context);

	before(async () => {
		await mkdir(SHOTS, { recursive: true });
		const dataDir = await mkdtemp(join(tmpdir(), "p3-page-"));
		builtIn = join(dataDir, "builtin");
		await cp(BUILT_IN, builtIn, { recursive: true, filter: (path) => basename(path) !== "test" });
		t = await testServer({ dataDir, builtIn, plugins: [KINDS, FAUX] }, context);
		owner = await t.client(context);
		const me = await until((await owner.get(Me, {}, context)).me, () => true, context);
		if (me.kind !== "person") assert.fail(me.kind);
		ownerId = me.id;
		origin = `http://127.0.0.1:${t.port}`;
		browser = await Browser.start();
		await browser.signIn(origin, await t.cookie(context));
	});

	after(async () => {
		await browser?.close();
		await t?.close(context);
	});

	/** Clicks the first element `selector` matches once it exists, scrolled into the middle of its scroller first. */
	async function press(selector: string): Promise<void> {
		const at = JSON.stringify(selector);
		await browser.wait(`document.querySelector(${at}) !== null`);
		await browser.evaluate(`document.querySelector(${at}).scrollIntoView({ block: "center" })`);
		// Two frames for whatever follows the scroll (a popup's position) before the click looks where to land.
		await browser.evaluate("new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))");
		await browser.click(selector);
	}

	/** Screenshots `name` in light and dark. */
	async function shots(name: string): Promise<void> {
		await browser.screenshot(join(SHOTS, `${name}.png`));
		await browser.colorScheme("dark");
		await browser.screenshot(join(SHOTS, `${name}-dark.png`));
		await browser.colorScheme("light");
	}

	/**
	 * Sets the app's titlebar area on the root as the host bridge does (`--titlebar-area-*`, CSS pixels), or clears it
	 * (`undefined`: a browser), then lets two frames pass.
	 */
	async function titlebarArea(area: Area | undefined): Promise<void> {
		const names = ["x", "y", "width", "height"] as const;
		const set = names.map((name) =>
			area === undefined
				? `style.removeProperty("--titlebar-area-${name}");`
				: `style.setProperty("--titlebar-area-${name}", "${area[name]}px");`,
		);
		await browser.evaluate(`(() => { const style = document.documentElement.style; ${set.join(" ")} })()`);
		await browser.evaluate("new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))");
	}

	/** A length design token's value in px, measured on a probe (tokens are in rem). */
	function token(name: string): Promise<number> {
		return browser.evaluate<number>(
			`(() => { const probe = document.createElement("div"); probe.style.blockSize = "var(${name})"; document.body.append(probe); const px = probe.getBoundingClientRect().height; probe.remove(); return px; })()`,
		);
	}

	/** The look of `party`'s checkbox for `tick` in the who-may table on a wide screen. */
	function look(party: string, tick: string): Promise<string | undefined> {
		return browser.evaluate<string | undefined>(
			`document.querySelector('[data-who-may-row="${party}"] [data-tick="${tick}"]')?.dataset.look`,
		);
	}

	/** Asserts the page idles: the main thread busy under 0.2 s of one second with no input (no render loop). */
	async function idles(): Promise<void> {
		await browser.call("Performance.enable");
		const busy = async () =>
			(
				(await browser.call("Performance.getMetrics")) as { metrics: { name: string; value: number }[] }
			).metrics.find((metric) => metric.name === "TaskDuration")!.value;
		const first = await busy();
		await new Promise((resolve) => setTimeout(resolve, 1000));
		const spent = (await busy()) - first;
		assert.ok(spent < 0.2, `the idle page was busy ${spent} s of 1 s`);
	}

	/** Makes a thing of `offer` (`make:<kind>`) named `name` through the add-thing picker of the open Settings view. */
	async function add(offer: string, name: string, untick: readonly string[] = []): Promise<void> {
		await press('[data-settings-tab="what"]');
		await press("[data-add-thing]");
		await browser.settled("[data-add-thing-dialog]");
		await press(`[data-add-offer="${offer}"]`);
		await browser.type("[data-add-name]", name);
		for (const tick of untick) await press(`[data-add-default="${tick}"]`);
		await press("[data-add-confirm-button]");
		await browser.wait(`document.querySelector("[data-add-thing-dialog]") === null`);
	}

	/** Nycode's session defaults thing, its defaults before, this device's machine, and a write of their location. */
	async function nycodeDefaults() {
		const { thing, before, machine } = await t.host.root(async (ctx) => {
			const store = await ctx.get(ThingsStore, {});
			const found = (await store.links.here.page({ workspace: nycode }, 50, ctx)).items.find(
				(link) => link.of === SessionDefaultsKind.name,
			)!.thing;
			const set = (await (await ctx.get(DefaultsSettings, {})).settings.of.page({ thing: found }, 1, ctx)).items[0];
			const device = await until((await ctx.get(OneThing, { kind: MACHINE_KIND })).thing, (id) => id !== "", ctx);
			return { thing: found, before: set?.defaults ?? DEFAULTS, machine: device };
		}, context);
		const configure = (location: { machine: string; folder: string } | null) =>
			t.host.root(
				async (ctx) =>
					(await ctx.get(ThingsStore, {})).configure(
						{ thing, settings: { defaults: { ...before, location } } },
						ctx,
					),
				context,
			);
		return { before, machine, configure };
	}

	/** The new-session step's folder field's value. */
	const folderShown = () => browser.evaluate<string>(`document.querySelector('[data-field="folder"]')?.value`);

	/** Waits for the new-session step's folder field to show `folder`. */
	const folderShows = (folder: string) =>
		browser.wait(`document.querySelector('[data-field="folder"]')?.value === ${JSON.stringify(folder)}`);

	/** Sets the new-session step's folder field to `folder` as a person does (its value setter, then its input event). */
	const setFolder = (folder: string) =>
		browser.evaluate(
			`(() => { const field = document.querySelector('[data-field="folder"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(field, ${jsLiteral(folder)}); field.dispatchEvent(new Event("input", { bubbles: true })); })()`,
		);

	/** The id of the workspace named `name` once the navigator lists it. */
	async function madeId(name: string): Promise<string> {
		const entry = `[...document.querySelectorAll("[data-nav-workspace]")].find((e) => e.textContent === ${jsLiteral(name)})`;
		await browser.wait(`${entry} !== undefined`);
		return browser.evaluate<string>(`${entry}.dataset.navWorkspace`);
	}

	/** The sessions store's row of session `id`. */
	function rowOf(id: string) {
		return t.host.root(
			async (ctx) => (await (await ctx.get(SessionsStore, {})).sessions.one.page({ id }, 1, ctx)).items[0],
			context,
		);
	}

	/** Applies an edit of the things plugin's add dialog (marked `marker`), which remounts the open dialog. */
	async function applyAddDialog(marker: string): Promise<void> {
		const file = join(builtIn, "things/add-thing.tsx");
		await writeFile(
			file,
			(await readFile(file, "utf8")).replace(
				'data-add-confirm-button=""',
				`data-add-confirm-button="" ${marker}=""`,
			),
		);
		await until(t.plugins, (state) => state.dirty.length > 0, within("the edit seen", context));
		await t.apply(context);
		await browser.wait(`document.querySelector("[${marker}]") && document.querySelector("[data-new-session]")`);
	}

	/** The live shared state and helpers. The mutable ids' setters keep later cases on the same things. */
	const usePage = (): PageContext => ({
		get t() {
			return t;
		},
		get builtIn() {
			return builtIn;
		},
		get browser() {
			return browser;
		},
		get origin() {
			return origin;
		},
		get nycode() {
			return nycode;
		},
		set nycode(value: string) {
			nycode = value;
		},
		get ownerId() {
			return ownerId;
		},
		get owner() {
			return owner;
		},
		get session() {
			return session;
		},
		set session(value: string) {
			session = value;
		},
		get sketch() {
			return sketch;
		},
		set sketch(value: string) {
			sketch = value;
		},
		get family() {
			return family;
		},
		set family(value: string) {
			family = value;
		},
		get ada() {
			return ada;
		},
		set ada(value: string) {
			ada = value;
		},
		LEAST_BAR,
		MISSING_COMPONENT,
		titlebarAreas,
		invite,
		press,
		shots,
		titlebarArea,
		token,
		look,
		idles,
		add,
		nycodeDefaults,
		folderShown,
		folderShows,
		setFolder,
		madeId,
		rowOf,
		applyAddDialog,
	});

	// Registered in the one file's original order: every case keeps the same server, browser and shared things.
	registerNavigationTests(usePage);
	registerAccessTests(usePage);
	registerLifecycleTests(usePage);
});
