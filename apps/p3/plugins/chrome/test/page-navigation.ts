import assert from "node:assert/strict";
import { hostname } from "node:os";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context, type Host, type P3Principal } from "@nycode/p3/v1";
import type { TestServer } from "@nycode/p3/v1/testing";
import { eventually } from "../../../test/until.ts";
import type { SessionDefaults, SessionRow } from "../../sessions/contract.ts";
import { SignIns } from "../../sign-in/contract.ts";
import { ThingsStore } from "../../things/contract.server.ts";
import { Browser, DESKTOP, jsLiteral, PHONE } from "./browser.ts";

/** A titlebar area, as the host bridge sets it: CSS pixels of the viewport. */
export type Area = { readonly x: number; readonly y: number; readonly width: number; readonly height: number };

/** The server, browser, ids and helpers the page cases share, registered in their original order. */
export type PageContext = {
	t: TestServer;
	builtIn: string;
	browser: Browser;
	origin: string;
	nycode: string;
	ownerId: string;
	owner: Host<P3Principal>;
	session: string;
	sketch: string;
	family: string;
	ada: string;
	LEAST_BAR: number;
	MISSING_COMPONENT: string;
	titlebarAreas(width: number): readonly Area[];
	invite(name: string): Promise<{ person: string; cookie: string }>;
	press(selector: string): Promise<void>;
	shots(name: string): Promise<void>;
	titlebarArea(area: Area | undefined): Promise<void>;
	token(name: string): Promise<number>;
	look(party: string, tick: string): Promise<string | undefined>;
	idles(): Promise<void>;
	add(offer: string, name: string, untick?: readonly string[]): Promise<void>;
	nycodeDefaults(): Promise<{
		before: SessionDefaults;
		machine: string;
		configure: (location: { machine: string; folder: string } | null) => Promise<unknown>;
	}>;
	folderShown(): Promise<string>;
	folderShows(folder: string): Promise<void>;
	setFolder(folder: string): Promise<unknown>;
	madeId(name: string): Promise<string>;
	rowOf(id: string): Promise<SessionRow | undefined>;
	applyAddDialog(marker: string): Promise<void>;
};

export type UsePage = () => PageContext;

/** The navigator, things, terminals, whole-page views and the titlebar. */
export function registerNavigationTests(usePage: UsePage): void {
	it("goes from / to the person's topmost workspace, with the navigator beside its Settings view", async () => {
		const fixture = usePage();
		let { browser, origin, nycode, shots, idles } = fixture;
		await browser.size(DESKTOP);
		await browser.open(`${origin}/`);
		await browser.wait(`location.pathname.startsWith("/w/")`);
		nycode = decodeURIComponent((await browser.evaluate<string>("location.pathname")).split("/")[2]!);
		fixture.nycode = nycode;
		await browser.wait(`document.querySelector('[data-nav-workspace="${nycode}"]')?.textContent === "Nycode"`);
		await browser.wait(`document.querySelector("[data-nav-me]")?.textContent.length > 0`);
		await browser.wait(
			`document.querySelector('[data-settings="${nycode}"] [data-settings-title]')?.textContent === "Nycode"`,
		);
		await browser.wait(`document.querySelector('[data-connection="connected"]')`);
		// The navigator's path settles: an idle page does no work (review round 1: a render loop kept it busy).
		await idles();
		// Going back leaves the page: `/` was replaced, not pushed.
		assert.equal(await browser.evaluate("history.length"), 2);
		await shots("01-nycode-settings-desktop");
	});

	it("folds a workspace's Make ticks into one column", async () => {
		const { browser, press, shots, look } = usePage();
		await press('[data-settings-tab="may"]');
		await browser.wait(`document.querySelector('[data-who-may-row="everyone"]')`);
		assert.equal(await look("everyone", "link"), "empty");
		await press('[data-make="everyone"]');
		await browser.settled("[data-make-popup]");
		await browser.wait(`document.querySelector('[data-make-popup] [data-tick="@make:canvas.board"]')`);
		await shots("02-make-popup-desktop");
		await browser.evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`);
		await browser.wait(`document.querySelector("[data-make-popup]") === null`);
	});

	it("previews a kind's default grants in the picker; what is unticked is not written, a view-less thing opens its Settings view", async () => {
		const { browser, press, shots, look } = usePage();
		await press('[data-settings-tab="what"]');
		await press("[data-add-thing]");
		await browser.settled("[data-add-thing-dialog]");
		await shots("03-picker-desktop");
		await press('[data-add-offer="make:page-kinds.note"]');
		await browser.wait(
			`document.querySelector('[data-add-defaults="everyone"]')?.textContent.includes("Everyone here may Read")`,
		);
		await browser.wait(
			`document.querySelector('[data-add-defaults="agents"]')?.textContent.includes("Agents here may Write")`,
		);
		await browser.type("[data-add-name]", "Plans");
		await press('[data-add-default="agents/write"]');
		await shots("04-picker-defaults-desktop");
		await press("[data-add-confirm-button]");
		await browser.wait(`document.querySelector("[data-add-thing-dialog]") === null`);
		await browser.wait(
			`[...document.querySelectorAll('[data-nav-group="here"] [data-nav-thing]')].some((e) => e.textContent === "Plans")`,
		);
		const plansEntry = await browser.evaluate<string>(
			`[...document.querySelectorAll('[data-nav-group="here"] [data-nav-thing]')].find((e) => e.textContent === "Plans").dataset.navThing`,
		);
		await press(`[data-nav-thing="${plansEntry}"]`);
		await browser.wait(`document.querySelector('[data-settings] [data-settings-title]')?.textContent === "Plans"`);
		// A thing with no view of its own shows its Settings view, with no gear to the same view (Mario, on p3-base).
		await browser.wait(`document.querySelector("[data-gear]") === null`);
		await eventually(
			() => look("everyone", "read"),
			(found) => found === "given",
		);
		assert.equal(await look("agents", "write"), "empty");
		// The kind's plugin wrote everyone's Read at the link: the cell says so (93, test 7a).
		assert.equal(
			await browser.evaluate(
				`document.querySelector('[data-who-may-row="everyone"] [data-tick="read"] [data-source]')?.dataset.source`,
			),
			"kind-default",
		);
		await shots("05-thing-settings-desktop");
		// One checkbox is one row: unticking a given tick deletes it, ticking writes it again.
		await press('[data-who-may-row="everyone"] [data-tick="read"] [role="checkbox"]');
		await eventually(
			() => look("everyone", "read"),
			(found) => found === "empty",
		);
		await press('[data-who-may-row="everyone"] [data-tick="read"] [role="checkbox"]');
		await eventually(
			() => look("everyone", "read"),
			(found) => found === "given",
		);
	});

	it("opens a thing with a view in it: a canvas made through the picker", async () => {
		const fixture = usePage();
		let { browser, nycode, sketch, press, shots, add } = fixture;
		await press(`[data-nav-workspace="${nycode}"]`);
		await browser.wait(`document.querySelector('[data-settings="${nycode}"]')`);
		await add("make:canvas.board", "Sketch");
		await browser.wait(`[...document.querySelectorAll('[data-nav-thing]')].some((e) => e.textContent === "Sketch")`);
		sketch = await browser.evaluate<string>(
			`[...document.querySelectorAll('[data-nav-thing]')].find((e) => e.textContent === "Sketch").dataset.navThing`,
		);
		fixture.sketch = sketch;
		await press(`[data-nav-thing="${sketch}"]`);
		await browser.wait(`document.querySelector('[data-canvas="drawer"]')`);
		await browser.wait(`document.querySelector("[data-gear]")`);
		await shots("06-canvas-desktop");
		await press("[data-gear]");
		await browser.wait(`location.pathname.endsWith("/settings")`);
		await browser.wait(`document.querySelector('[data-settings="${sketch}"]')`);
		await browser.wait(`document.querySelector("[data-gear]") === null`);
	});

	it("opens Nycode's Files, Terminals and machine in their views, on a desktop and a phone (ERNDL-1172-1174)", async () => {
		const { browser, origin, nycode, press, shots } = usePage();
		/** The navigator's entry named `name` in Nycode: its thing's id. */
		const entry = (name: string) =>
			browser.evaluate<string>(
				`[...document.querySelectorAll('[data-nav-thing]')].find((e) => e.textContent === ${jsLiteral(name)})?.dataset.navThing`,
			);
		await press(`[data-nav-workspace="${nycode}"]`);
		await browser.wait(`[...document.querySelectorAll('[data-nav-thing]')].some((e) => e.textContent === "Files")`);
		const views = [
			// The owner has Edit by the owner flag: the browser's writer, on this device's root.
			[await entry("Files"), 'section[aria-label="Files"][data-files="writer"]', "files"],
			[await entry("Terminals"), 'section[aria-label="Terminals"][data-terminals]', "terminals"],
			[await entry(hostname()), '[data-machine="ready"]', "machine"],
		] as const;
		for (const [thing, shown, name] of views) {
			await browser.open(`${origin}/w/${nycode}/t/${thing}`);
			await browser.wait(`document.querySelector(${JSON.stringify(shown)})`);
			await shots(`07-${name}-desktop`);
			await browser.size(PHONE);
			await browser.wait(`document.querySelector(${JSON.stringify(shown)})?.offsetParent !== null`);
			await shots(`07-${name}-phone`);
			await browser.size(DESKTOP);
		}
		await browser.open(`${origin}/w/${nycode}`);
	});

	// Opus, round 5 (S4): the views as a person with Browse and Watch only, and as one with neither (the kinds' default).
	it("shows Files and Terminals to a person with Browse and Watch only, read only, and nothing to one without", async () => {
		const { t, browser, origin, nycode } = usePage();
		await browser.wait(
			`["Files", "Terminals"].every((name) => [...document.querySelectorAll('[data-nav-thing]')].some((e) => e.textContent === name))`,
		);
		const [files, terminals] = await Promise.all(
			["Files", "Terminals"].map((name) =>
				browser.evaluate<string>(
					`[...document.querySelectorAll('[data-nav-thing]')].find((e) => e.textContent === ${jsLiteral(name)})?.dataset.navThing`,
				),
			),
		);
		/** A person put into Nycode, with Browse and Watch (`ticks`) or none, and their browser cookie. */
		const personWith = (name: string, ticks: boolean) =>
			t.host.root(async (ctx) => {
				const things = await ctx.get(ThingsStore, {});
				const by = { kind: "plugin", plugin: "test" } as const;
				const id = await things.createPerson({ name, madeBy: by }, ctx);
				const party = { kind: "person", person: id } as const;
				await things.putParty({ workspace: nycode, party, source: by }, ctx);
				if (ticks) {
					const grants = [
						{ workspace: nycode, thing: files!, party, tick: "browse", gives: true },
						{ workspace: nycode, thing: terminals!, party, tick: "watch", gives: true },
					];
					await things.setGrants({ source: by, grants }, ctx);
				}
				const principal = { kind: "person", id, name } as const;
				const issued = await (await ctx.get(SignIns, {})).issue({ principal, kind: "browser", label: "test" }, ctx);
				return issued.cookie.split(";")[0]!;
			}, context);
		const other = await Browser.start();
		try {
			await other.signIn(origin, await personWith("Bea", true));
			for (const size of [DESKTOP, PHONE]) {
				await other.size(size);
				await other.open(`${origin}/w/${nycode}/t/${files}`);
				await other.wait(
					`document.querySelector('section[aria-label="Files"][data-files="reader"] [data-files-entry]')`,
				);
				assert.equal(
					await other.evaluate<boolean>(
						`!!document.querySelector("[data-files-upload], [data-files-rename], [data-files-remove]")`,
					),
					false,
				);
				await other.open(`${origin}/w/${nycode}/t/${terminals}`);
				await other.wait(`document.querySelector('section[aria-label="Terminals"][data-terminals]')`);
				assert.equal(
					await other.evaluate<boolean>(
						`!!document.querySelector("[data-terminals-open], [data-terminal-close]")`,
					),
					false,
				);
			}
			// Not let in on either: the page says so in place of the view.
			await other.signIn(origin, await personWith("Cal", false));
			await other.open(`${origin}/w/${nycode}/t/${files}`);
			await other.wait(
				`!document.querySelector('[data-files]') && document.body.textContent.includes("You have no access to this here.")`,
			);
			await other.open(`${origin}/w/${nycode}/t/${terminals}`);
			await other.wait(
				`!document.querySelector('[data-terminals]') && document.body.textContent.includes("You have no access to this here.")`,
			);
		} finally {
			await other.close();
		}
	});

	// Decision 133: this device's terminals run in nycode-env's daemon, the page draws them with libghostty-vt.
	it("runs a shell on this device in the Terminals view: drawn, typed into, sized, its queries answered only live", async () => {
		const { t, browser, origin, nycode, press, shots } = usePage();
		await browser.wait(
			`[...document.querySelectorAll('[data-nav-thing]')].some((e) => e.textContent === "Terminals")`,
		);
		const terminals = await browser.evaluate<string>(
			`[...document.querySelectorAll('[data-nav-thing]')].find((e) => e.textContent === "Terminals")?.dataset.navThing`,
		);
		await browser.open(`${origin}/w/${nycode}/t/${terminals}`);
		await press("[data-terminals-open]");
		const screen = `document.querySelector("[data-terminal-screen] [role=log]")`;
		/** Types `line` into the terminal, Enter after it, as a keyboard does (text, then the Enter key), once it takes input. */
		const line = async (text: string) => {
			await browser.wait(`document.querySelector('[data-terminal-input="ready"]') !== null`);
			await browser.click("[data-terminal-screen]");
			await browser.wait(`document.activeElement?.matches('[data-terminal-input="ready"]') === true`);
			await browser.call("Input.insertText", { text });
			await browser.enter();
		};
		/** Waits until the screen shows `text`. */
		const shows = (text: string) => browser.wait(`${screen}?.textContent.includes(${JSON.stringify(text)})`);
		await line("echo page-$((6*7))");
		await shows("page-42");
		await line("printf '\\033[31mred-text\\033[0m\\n'");
		// Drawn in its colour: a span of its own (the typed command's text is one run of the default colour).
		await browser.wait(
			`[...${screen}.querySelectorAll("span")].some((e) => e.textContent.startsWith("red-text") && e.style.color !== "")`,
		);
		// The screen sized the terminal to itself: not the size it opened with.
		await line("echo size-$(stty size | tr ' ' x)");
		await browser.wait(
			`/size-\\d+x\\d+/.test(${screen}?.textContent) && !${screen}.textContent.includes("size-24x80")`,
		);
		// A query in the output replayed at attaching is not answered (it would be typed into the shell); a live one is.
		await line("printf '\\033[c'; read -rs -t 1 -d c a; echo before-$((3*3))");
		await shows("before-9");
		await browser.open(`${origin}/w/${nycode}/t/${terminals}`);
		await shows("before-9");
		await line("read -rs -t 1 -n 1 x && echo stray-$((1*1)) || echo clean-$((5*5))");
		await shows("clean-25");
		await line("printf '\\033[c'; read -rs -t 2 -d c a; [ -n \"$a\" ] && echo live-$((40+2))");
		await shows("live-42");
		// A second page with Use on the same terminal: one query, one answer (Opus, Astra, round 1, S2).
		const second = await Browser.start();
		try {
			await second.signIn(origin, await t.cookie(context));
			await second.size(DESKTOP);
			await second.open(`${origin}/w/${nycode}/t/${terminals}`);
			await second.wait(`${screen}?.textContent.includes("live-42")`);
			await line(
				"printf '\\033[c'; read -rs -t 2 -d c a; read -rs -t 1 -d c b; [ -n \"$b\" ] && echo replies-$((1+1)) || echo replies-$((0+1))",
			);
			await browser.wait(`/replies-[12]/.test(${screen}?.textContent)`);
			assert.equal(await browser.evaluate(`/replies-[12]/.exec(${screen}.textContent)[0]`), "replies-1");
			// Astra, rounds 2 and 3: the second page draws late (its frames held, its socket still reading), then becomes
			// the one that answers by typing: the query it draws afterwards was the first page's, answered once.
			await second.evaluate(`(() => {
				const frame = window.requestAnimationFrame;
				const held = [];
				window.requestAnimationFrame = (fn) => { held.push(fn); return 1; };
				window.drawAgain = () => { window.requestAnimationFrame = frame; for (const fn of held) frame(fn); };
			})()`);
			await line(
				// 320,000 bytes first, more than the window: the second page's socket still has the query to send when it
				// becomes the one that answers (Astra, round 3, M1): one point of the output decides for both.
				'head -c 320000 /dev/zero; printf \'\\033[c\'; read -rs -t 2 -d c a; [ -n "$a" ] && echo first-$((5*5)); read -rs -t 4 -n1 key; echo next-$((4*4)); read -rs -t 2 -d c b; [ -n "$b" ] && echo handover-$((1+1)) || echo handover-$((0+1))',
			);
			await shows("first-25");
			await second.evaluate(`document.querySelector('[data-terminal-input]').focus()`);
			await second.call("Input.insertText", { text: "v" });
			await shows("next-16");
			await second.evaluate("window.drawAgain()");
			await browser.wait(`/handover-[12]/.test(${screen}?.textContent)`);
			assert.equal(await browser.evaluate(`/handover-[12]/.exec(${screen}.textContent)[0]`), "handover-1");
		} finally {
			await second.close();
		}
		await browser.size(PHONE);
		await browser.wait(`document.querySelector('[data-terminal-input="ready"]') !== null`);
		// A phone's keyboard composes a word, then corrects it: the field's change is what the shell gets (Opus, round
		// 1, S4): "ehco" typed, corrected to "echo", sends three Backspaces and "cho".
		// A finger's tap on the output focuses the field the keyboard types into (Astra, round 3: wait for the focus).
		const output = await browser.box(`[data-terminal-screen] [role=log]`);
		const finger = { x: output.x + output.width / 2, y: output.y + output.height / 3 };
		await browser.call("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [finger] });
		await browser.call("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
		await browser.wait(`document.activeElement?.matches('[data-terminal-input="ready"]') === true`);
		await browser.call("Input.imeSetComposition", { text: "ehco", selectionStart: 4, selectionEnd: 4 });
		await browser.call("Input.insertText", { text: "echo" });
		await browser.call("Input.insertText", { text: " typed-$((2*21))" });
		await browser.enter();
		await shows("typed-42");
		await line("echo phone-$(stty size | tr ' ' x)");
		await browser.wait(`/phone-\\d+x\\d+/.test(${screen}?.textContent)`);
		const columns = await browser.evaluate<number>(`Number(/phone-\\d+x(\\d+)/.exec(${screen}.textContent)[1])`);
		assert.ok(columns < 60, `the phone's ${columns} columns`);
		await shots("terminals-phone");
		await browser.size(DESKTOP);
		await shots("terminals");
		// Astra, round 4: a program redraws the row under the mouse between press and release, the browser sends no
		// click; the release still focuses the field.
		await line("for i in $(seq 1 100); do printf '\\0337\\033[5;1Hframe-%s\\0338' \"$i\"; sleep .05; done");
		const row = `[...${screen}.querySelectorAll("span")].find((e) => /^frame-[0-9]/.test(e.textContent))`;
		await browser.wait(`Boolean(${row})`);
		const point = await browser.evaluate<{ x: number; y: number }>(
			`(() => { const r = ${row}.getBoundingClientRect(); return { x: r.x + 4, y: r.y + r.height / 2 }; })()`,
		);
		await browser.evaluate(
			`document.activeElement.blur(); document.addEventListener("mousedown", (event) => { window.pressed = event.target; }, { capture: true, once: true })`,
		);
		await browser.call("Input.dispatchMouseEvent", {
			type: "mousePressed",
			...point,
			button: "left",
			buttons: 1,
			clickCount: 1,
		});
		await browser.wait("window.pressed !== undefined && !window.pressed.isConnected");
		await browser.call("Input.dispatchMouseEvent", {
			type: "mouseReleased",
			...point,
			button: "left",
			buttons: 0,
			clickCount: 1,
		});
		await browser.wait(`document.activeElement?.matches('[data-terminal-input="ready"]') === true`);
		await browser.call("Input.dispatchKeyEvent", {
			type: "keyDown",
			key: "c",
			code: "KeyC",
			windowsVirtualKeyCode: 67,
			modifiers: 2,
		});
		await browser.call("Input.dispatchKeyEvent", {
			type: "keyUp",
			key: "c",
			code: "KeyC",
			windowsVirtualKeyCode: 67,
			modifiers: 2,
		});
		// An ended terminal takes no input and says it ended, never "Connecting…" (Astra, round 3).
		await line("exit 7");
		await browser.wait(`document.querySelector("[data-terminals]")?.textContent.includes("Ended with code 7.")`);
		await browser.wait(`document.querySelector('[data-terminal-input="closed"]') !== null`);
		assert.equal(
			await browser.evaluate<boolean>(
				`document.querySelector("[data-terminals]").textContent.includes("Connecting…")`,
			),
			false,
		);
		await press("[data-terminal-close]");
		await browser.wait(
			`document.querySelector("[data-terminals]")?.textContent.includes("No terminals are open here.")`,
		);
		await browser.open(`${origin}/w/${nycode}`);
	});

	// Astra, round 4: the screen alone (its socket's frames written by the test): a page whose connection skipped over the
	// kept output's end answers the live queries it draws after it.
	it("answers the live queries after a skip over the kept output's end, none before", async () => {
		const { browser, origin, nycode, press } = usePage();
		await browser.wait(
			`[...document.querySelectorAll('[data-nav-thing]')].some((e) => e.textContent === "Terminals")`,
		);
		const terminals = await browser.evaluate<string>(
			`[...document.querySelectorAll('[data-nav-thing]')].find((e) => e.textContent === "Terminals")?.dataset.navThing`,
		);
		await browser.open(`${origin}/w/${nycode}/t/${terminals}`);
		// Only this terminal's socket is the test's: everything else on the page is real.
		await browser.evaluate(`(() => {
			const Real = WebSocket;
			window.writes = [];
			window.WebSocket = new Proxy(Real, { construct(target, args) {
				if (!String(args[0]).includes("/terminals/socket")) return Reflect.construct(target, args);
				const socket = { readyState: 1, close() {}, send(data) { if (typeof data === "string") window.writes.push(JSON.parse(data)); } };
				window.frame = (data) => socket.onmessage({ data: typeof data === "string" || data instanceof ArrayBuffer ? data : JSON.stringify(data) });
				setTimeout(() => socket.onopen?.());
				return socket;
			} });
		})()`);
		await press("[data-terminals-open]");
		await browser.wait("typeof window.frame === 'function'");
		const drawn = "window.writes.filter((m) => m.kind === 'drawn').reduce((n, m) => n + m.bytes, 0)";
		const replies = "window.writes.filter((m) => m.kind === 'reply').length";
		await browser.evaluate(
			"frame({ kind: 'kept', end: 262144 }); frame({ kind: 'size', columns: 80, rows: 24 }); frame({ kind: 'answer', yes: true, at: 262144 }); frame({ kind: 'from', offset: 0 }); for (let at = 0; at < 262016; at += 65536) frame(new Uint8Array(Math.min(65536, 262016 - at)).buffer)",
		);
		await browser.wait(`${drawn} === 262016`);
		await browser.evaluate("frame({ kind: 'from', offset: 300000 }); frame(new Uint8Array([27, 91, 99]).buffer)");
		await browser.wait(`${drawn} === 262019`);
		assert.equal(await browser.evaluate<number>(replies), 1, "the first live query is answered");
		await browser.evaluate("frame(new Uint8Array(200).buffer); frame(new Uint8Array([27, 91, 99]).buffer)");
		await browser.wait(`${drawn} === 262222`);
		assert.equal(await browser.evaluate<number>(replies), 2, "and the next");
		await press("[data-terminal-close]");
		await browser.open(`${origin}/w/${nycode}`);
	});

	it("shows things from above greyed in a workspace below, and folds a hidden one", async () => {
		const fixture = usePage();
		let { browser, origin, nycode, sketch, family, press, shots, look, idles, add } = fixture;
		await press(`[data-nav-workspace="${nycode}"]`);
		await add("make:things.workspace", "Family");
		await browser.wait(
			`[...document.querySelectorAll('[data-nav-group="sessions"] [data-nav-workspace]')].some((e) => e.textContent === "Family")`,
		);
		await press('[data-nav-group="sessions"] [data-nav-workspace]');
		await browser.wait(`document.querySelector('[data-settings-title]')?.textContent === "Family"`);
		// Nycode's things come down: the Sketch and Plans among them (beside what plugins seed in Nycode, the session defaults).
		await browser.wait(
			`["Sketch", "Plans"].every((name) => [...document.querySelectorAll('[data-nav-group="above"] [data-nav-thing]')].some((e) => e.textContent.startsWith(name)))`,
		);
		await browser.wait(`document.querySelector('[data-nav-group="above"]')?.textContent.includes("from Nycode")`);
		await press('[data-settings-tab="what"]');
		// Plans is hidden here by name: the rows' order is no promise.
		await browser.wait(
			`[...document.querySelectorAll("[data-here-thing]")].some((e) => e.textContent.includes("Plans"))`,
		);
		const plans = await browser.evaluate<string>(
			`[...document.querySelectorAll('[data-here-thing]')].find((e) => e.textContent.includes("Plans")).dataset.hereThing`,
		);
		await press(`[data-here-thing="${plans}"] [data-switch]`);
		await browser.wait(`document.querySelector("[data-nav-hidden]")?.textContent === "1 hidden"`);
		await shots("07-family-desktop");
		// Below the root too, the path settles.
		await idles();
		// Below the link (a thing hidden here gives nothing here, so the Sketch): everyone's Draw is inherited; unticking it
		// withholds it here, ticking it again resets the cell; an empty box (everyone's Moderate) is disabled.
		assert.equal(
			await browser.evaluate<string>(
				`[...document.querySelectorAll('[data-here-thing]')].find((e) => e.textContent.includes("Sketch")).dataset.hereThing`,
			),
			sketch,
		);
		family = decodeURIComponent((await browser.evaluate<string>("location.pathname")).split("/")[2]!);
		fixture.family = family;
		await browser.open(`${origin}/w/${family}/t/${sketch}/settings`);
		await eventually(
			() => look("everyone", "draw"),
			(found) => found === "inherited",
		);
		const box = `document.querySelector('[data-who-may-row="everyone"] [data-tick="moderate"] [role="checkbox"]')`;
		assert.equal(
			await browser.evaluate(
				`${box}?.getAttribute("aria-disabled") === "true" || ${box}?.hasAttribute("data-disabled")`,
			),
			true,
		);
		await press('[data-who-may-row="everyone"] [data-tick="draw"] [role="checkbox"]');
		await eventually(
			() => look("everyone", "draw"),
			(found) => found === "withheld",
		);
		await shots("08-withheld-desktop");
		await press('[data-who-may-row="everyone"] [data-tick="draw"] [role="checkbox"]');
		await eventually(
			() => look("everyone", "draw"),
			(found) => found === "inherited",
		);
		await browser.open(`${origin}/w/${family}`);
		await browser.wait(`document.querySelector("[data-nav-hidden]")`);
		await browser.size(PHONE);
		await browser.wait(`document.querySelector("[data-navigator]")?.offsetParent !== null`);
		await shots("09-family-navigator-phone");
		await press('[data-nav-group="above"] [data-nav-thing]');
		await browser.wait(`document.querySelector("[data-back]")?.offsetParent !== null`);
		await shots("10-thing-phone");
		await press("[data-back]");
		await browser.wait(`document.querySelector("[data-navigator]")?.offsetParent !== null`);
		await browser.size(DESKTOP);
	});

	it("gives a view that takes the whole page the page, with the corner button and its navigator", async () => {
		const { browser, nycode, press, shots, titlebarArea, titlebarAreas, token, add } = usePage();
		await press(`[data-nav-workspace="${nycode}"]`);
		await add("make:page-kinds.wall", "Wall");
		await browser.wait(`[...document.querySelectorAll('[data-nav-thing]')].some((e) => e.textContent === "Wall")`);
		const wall = await browser.evaluate<string>(
			`[...document.querySelectorAll('[data-nav-thing]')].find((e) => e.textContent === "Wall").dataset.navThing`,
		);
		await press(`[data-nav-thing="${wall}"]`);
		await browser.wait(`document.querySelector("[data-wall]") && document.querySelector('[data-area="page"]')`);
		assert.equal(await browser.evaluate(`document.querySelector("[data-navigator]")`), null);
		// The chrome learns the view's area from the view itself: giving it the page must not mount it a second time.
		assert.equal(await browser.evaluate("window.wallMounts"), 1);
		// The wall lays a fixed overlay over everything it can reach; the corner button stays on top (decision 64).
		const onTop = await browser.evaluate<boolean>(
			`(() => { const e = document.querySelector("[data-corner-menu]"); const r = e.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return hit !== null && (e === hit || e.contains(hit)); })()`,
		);
		assert.equal(onTop, true, "the whole-page view covers the corner button");
		// In an app the corner button keeps to the titlebar area's top and end, and the view's area starts at the area's
		// top (the wall itself is fixed over the whole viewport: its own choice).
		const inset = await token("--semantic-dimension-space-padding-small");
		for (const area of titlebarAreas(DESKTOP.width)) {
			await titlebarArea(area);
			const corner = await browser.box("[data-corner-menu]");
			const at = `area ${JSON.stringify(area)}`;
			assert.deepEqual([corner.y, corner.x + corner.width], [area.y + inset, area.x + area.width - inset], at);
			assert.equal((await browser.box('[data-area="page"] main')).y, area.y, at);
		}
		await titlebarArea(undefined);
		await press("[data-corner-menu]");
		await press("[data-corner-navigator]");
		await browser.settled("[data-corner-drawer]");
		await shots("11-page-view-drawer-desktop");
		await press(`[data-corner-drawer] [data-nav-workspace="${nycode}"]`);
		await browser.wait(`document.querySelector('[data-area="main"] [data-settings="${nycode}"]')`);
	});

	it("keeps its bar in an app's titlebar area, and in a browser full width at its own height (ERNDL-1209)", async () => {
		const { browser, shots, titlebarArea, titlebarAreas, token, LEAST_BAR } = usePage();
		for (const viewport of [DESKTOP, PHONE]) {
			const size = viewport.phone ? "phone" : "desktop";
			const width = viewport.width;
			await browser.size(viewport);
			await browser.wait(`document.querySelector("[data-top-bar] [data-person-menu]") !== null`);
			const middle = async (selector: string) => {
				const box = await browser.box(selector);
				return box.y + box.height / 2;
			};
			const end = async (selector: string) => {
				const box = await browser.box(selector);
				return box.x + box.width;
			};
			// A browser: no area. The top navigation's own height, full width, the bar's own padding at both edges.
			const padding = await token(
				viewport.phone ? "--semantic-dimension-space-padding-small" : "--semantic-dimension-space-padding-large",
			);
			const own = await browser.box("[data-top-bar]");
			assert.deepEqual(
				[own.y, own.width, own.height],
				[0, width, await token("--semantic-dimension-size-top-navigation")],
				size,
			);
			assert.equal((await browser.box("[data-wordmark]")).x, padding, size);
			assert.equal(await end("[data-person-menu]"), width - padding, size);
			for (const area of titlebarAreas(width)) {
				const at = `${size}, area ${JSON.stringify(area)}`;
				await titlebarArea(area);
				// At the area's top, the area's height but at least the least height.
				const bar = await browser.box("[data-top-bar]");
				assert.deepEqual([bar.y, bar.height], [area.y, Math.max(area.height, LEAST_BAR)], at);
				// The content inside the area: the bar's own padding only where the area reaches the window's edge.
				assert.equal((await browser.box("[data-wordmark]")).x, Math.max(padding, area.x), at);
				assert.equal(await end("[data-person-menu]"), Math.min(width - padding, area.x + area.width), at);
				// The content in the bar's middle, which is the area's row where the area is high enough.
				for (const selector of ["[data-wordmark]", "[data-person-menu]"]) {
					assert.ok(Math.abs((await middle(selector)) - (bar.y + bar.height / 2)) <= 2, `${at}: ${selector}`);
				}
			}
			await titlebarArea(titlebarAreas(width)[0]);
			await shots(`40-titlebar-area-${size}`);
			await titlebarArea(undefined);
			assert.deepEqual(await browser.box("[data-top-bar]"), own, size);
		}
		await browser.size(DESKTOP);
	});

	it("mounts a view anew for another thing of its kind", async () => {
		const { browser, nycode, press, add } = usePage();
		await add("make:page-kinds.wall", "Wall 2");
		const walls = `[...document.querySelectorAll('[data-nav-thing]')].filter((e) => e.textContent.startsWith("Wall"))`;
		await browser.wait(`${walls}.length === 2`);
		const [first, second] = await browser.evaluate<string[]>(`${walls}.map((e) => e.dataset.navThing)`);
		await press(`[data-nav-thing="${first}"]`);
		await browser.wait(`document.querySelector('[data-wall="${first}"]')`);
		const mounted = await browser.evaluate<number>("window.wallMounts");
		await press("[data-corner-menu]");
		await press("[data-corner-navigator]");
		await browser.settled("[data-corner-drawer]");
		await press(`[data-corner-drawer] [data-nav-thing="${second}"]`);
		await browser.wait(`document.querySelector('[data-wall="${second}"]')`);
		// A view's own state (a draft, a selection, what it has seen) is one thing's: it never moves on to the next.
		assert.equal(await browser.evaluate("window.wallMounts"), mounted + 1);
		await press("[data-corner-menu]");
		await press("[data-corner-navigator]");
		await browser.settled("[data-corner-drawer]");
		await press(`[data-corner-drawer] [data-nav-workspace="${nycode}"]`);
		await browser.wait(`document.querySelector('[data-area="main"] [data-settings="${nycode}"]')`);
	});
}
