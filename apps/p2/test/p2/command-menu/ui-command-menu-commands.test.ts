// Browser: the command menu's session and model commands at 1280×800: the target chip, the sessions' and the chat's
// commands (new, switch, rename, archive and restore, session search, change model, thinking level, default model,
// current model as default), a sidebar item's menu on a phone's long press with Stop run and Archive subagent, the
// footer's model links that open the model pages, for the owner and a guest. Fake provider with a
// second, reasoning model from models.json and a key in auth.json (the pickers list signed-in providers only);
// disposable data, every test makes its own sessions.

import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { BACKGROUND_CONTEXT } from "@p2/app/v1";
import { CHAT_PARTICIPANT, Chat } from "../../../plugins/chat/contract.ts";
import { Models } from "../../../plugins/models/contract.ts";
import { Sharing } from "../../../plugins/sharing/contract.ts";
import { SessionStatus } from "../../../plugins/status/contract.ts";
import { Subagents } from "../../../plugins/subagents/contract.ts";
import { Browser, browserTests, COMPOSER } from "../browser.ts";
import { jsLiteral } from "../dev/js-literal.ts";
import { holdWith, poll, until } from "../helpers.ts";
import {
	base,
	browser,
	CLOSED,
	COUNTED,
	closeMenuFixture,
	configured,
	create,
	FOOTER,
	hover,
	load,
	menu,
	OPEN,
	openMenu,
	openSession,
	owner,
	press,
	run,
	SELECTED,
	sessions,
	sidebarRow,
	startMenuFixture,
	TITLES,
	type,
	userAgent,
} from "./shared/menu-fixture.ts";

describe("command menu commands", { skip: !browserTests }, () => {
	before(startMenuFixture);
	after(closeMenuFixture);

	describe("session commands", () => {
		it("starts a new session in the open session's folder by default", async () => {
			const id = await create("From here");
			await openSession(id, "From here");
			await openMenu();
			await run("new", "New session…");
			await browser.wait(`document.querySelector('.command-menu .command-crumb')?.textContent==='New session'`);
			// Select folder… comes first; the open session's folder is highlighted and checked.
			await browser.wait(`${TITLES}[0]==='Select folder…'`);
			await browser.wait(
				`document.querySelector('.command-menu [role=option][aria-selected=true]')?.getAttribute('aria-checked')==='true'`,
			);
			await press("Enter");
			await browser.wait(`${CLOSED} && location.pathname==='/new' && document.querySelector('.new-session-view')`);
		});

		it("switches session from its page; Back returns to the previous one without the menu", async () => {
			const from = await create("Switch from");
			const to = await create("Switch target");
			await openSession(from, "Switch from");
			await openMenu();
			await run("switch sess", "Switch session…");
			await run("target", "Switch target");
			await browser.wait(`${CLOSED} && location.pathname==='/s/${to}'`);
			await browser.wait(`document.querySelector('.topbar h1')?.textContent==='Switch target'`);
			await browser.evaluate("history.back()");
			await browser.wait(`location.pathname==='/s/${from}' && ${CLOSED}`);
			await browser.wait(`document.querySelector('.topbar h1')?.textContent==='Switch from'`);
		});

		it("opens a session typed at the root by its title", async () => {
			const from = await create("Root search from");
			const to = await create("Quokka notes");
			await openSession(from, "Root search from");
			await openMenu();
			await run("quokka", "Quokka notes");
			await browser.wait(`${CLOSED} && location.pathname==='/s/${to}'`);
			// Its composer takes the focus, also when the menu opened from a list page's search field, which goes, for the
			// session shown before the list page.
			await browser.wait(`document.activeElement === document.querySelector('${COMPOSER}')`);
			const search = 'input[aria-label="Search sessions and messages"]';
			// The Archive's list page, in the page: its link is below this file's many sessions.
			const archive = ".sidebar-section[data-key=archive] a.group-label";
			await browser.evaluate(
				`document.querySelector(${JSON.stringify(archive)}).scrollIntoView({ block: 'center' })`,
			);
			await browser.click(archive);
			await browser.wait(`document.querySelector(${JSON.stringify(search)})`);
			await browser.evaluate(`document.querySelector(${JSON.stringify(search)}).focus()`);
			await openMenu();
			await run("quokka", "Quokka notes");
			await browser.wait(`${CLOSED} && location.pathname==='/s/${to}'`);
			await browser.wait(`document.activeElement === document.querySelector('${COMPOSER}')`);
		});

		it("lists the sessions a query matches under Sessions, after the commands, the open one checked", async () => {
			const id = await create("Change model notes");
			await openSession(id, "Change model notes");
			await openMenu();
			// The command it names comes first; the session whose title matches follows in a group of its own.
			await type("change model");
			await browser.wait(`${SELECTED}==='Change model…'`);
			await poll(
				async () =>
					(await menu())!.groups.some(
						([heading, titles]) => heading === "Sessions" && titles.includes("Change model notes"),
					),
				"the session under Sessions",
			);
			const headings = (await menu())!.groups.map(([heading]) => heading);
			assert.ok(headings.indexOf("Model") < headings.indexOf("Sessions"), String(headings));
			assert.equal(
				await browser.evaluate(
					`[...document.querySelectorAll('.command-menu [role=option]')].find((e) => e.querySelector('.command-title').textContent === 'Change model notes').getAttribute('aria-checked')`,
				),
				"true",
			);
			await press("Escape");
			await browser.wait(CLOSED);
		});

		it("renames a session", async () => {
			const id = await create("Before rename");
			await openSession(id, "Before rename");
			await openMenu();
			await run("rename", "Rename session…");
			await browser.wait(`document.querySelector('.command-menu .command-crumb')`);
			await run("After rename", "Rename to “After rename”");
			await browser.wait(CLOSED);
			await browser.wait(`document.querySelector('.topbar h1')?.textContent==='After rename'`);
			await browser.wait(
				`document.querySelector(${JSON.stringify(`${sidebarRow(id)} .session-title`)})?.textContent==='After rename'`,
			);
			await until(sessions.sessions, (rows) => rows?.find((row) => row.id === id)?.title === "After rename");
		});

		it("says what an empty page needs, and Enter right after typing runs the row for the text typed", async () => {
			const id = await create("Quick rename");
			await openSession(id, "Quick rename");
			await openMenu();
			await run("rename", "Rename session…");
			await browser.wait(`document.querySelector('.command-menu .empty-note')?.textContent==='Type the new title'`);
			await type("First");
			await browser.wait(`${SELECTED}==='Rename to “First”'`);
			// One burst: the Enter arrives while the list may still show the rows for "First" (it filters on the deferred
			// query); it renders the list for the whole text first, then runs its row.
			await Promise.all([type(" second"), press("Enter")]);
			await browser.wait(CLOSED);
			await until(sessions.sessions, (rows) => rows?.find((row) => row.id === id)?.title === "First second");
		});

		it("runs a command entered with its text at once, before its row behind a Shown wrapper rendered", async () => {
			const id = await create("Enter at once");
			await openSession(id, "Enter at once");
			// Once run, "Change model…" is in Recent: typing moves it to the Model group, where its row (behind its
			// `Shown` wrapper, which reads the catalog) mounts empty and renders once the catalog arrives.
			await openMenu();
			await run("change model", "Change model…");
			await browser.wait(`document.querySelector('.command-menu .command-crumb')?.textContent==='Models'`);
			await press("Escape");
			await browser.wait(CLOSED);
			await openMenu();
			await browser.wait(`${SELECTED}==='Change model…'`);
			// The text and Enter in one task: the list for the text has no row yet when the Enter arrives.
			await browser.evaluate(
				`(() => { const input = document.querySelector('.command-menu input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'change model'); input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); })()`,
			);
			await browser.wait(`document.querySelector('.command-menu .command-crumb')?.textContent==='Models'`);
			await press("Escape");
			await browser.wait(CLOSED);
		});

		it("archives the open session (its row goes, the new-session screen shows) and restores it", async () => {
			const id = await create("To archive");
			await openSession(id, "To archive");
			await openMenu();
			await run("archive", "Archive session");
			await browser.wait(`${CLOSED} && location.pathname==='/new'`);
			await browser.wait(`!document.querySelector(${JSON.stringify(sidebarRow(id))})`);
			await until(sessions.sessions, (rows) => Boolean(rows?.find((row) => row.id === id)?.archivedAt));
			// An archived session does not open (its page gives way to the new-session screen): its row in the Archive's list
			// is the target, and offers Restore, not Archive.
			await load("/list/archive", "mac", ".list-page .session-row");
			const row = `[...document.querySelectorAll('.list-page .session-row')].find((e) => e.querySelector('.session-title')?.textContent === 'To archive')`;
			await browser.wait(row);
			await hover(row);
			await openMenu();
			assert.equal((await menu())?.chip, "Session · To archive");
			// Restore's `Shown` wrapper renders its row once the freshly loaded page has the session's archived state.
			await browser.wait(`${TITLES}.includes('Restore session')`);
			const titles = await browser.evaluate<string[]>(TITLES);
			assert.ok(!titles.includes("Archive session"), String(titles));
			// An archived session's worker does not start: no model change for it.
			assert.ok(!titles.some((title) => title === "Change model…" || title === "Thinking level…"), String(titles));
			await run("restore", "Restore session");
			await browser.wait(`${CLOSED} && location.pathname.startsWith('/s/${id}')`);
			await until(sessions.sessions, (rows) => rows?.find((row) => row.id === id)?.archivedAt === null);
			await browser.wait(`document.querySelector(${JSON.stringify(sidebarRow(id))})`);
		});

		it("targets the sidebar row under the mouse", async () => {
			const open = await create("Open one");
			const hovered = await create("Hovered one");
			await openSession(open, "Open one");
			await browser.wait(`document.querySelector(${JSON.stringify(sidebarRow(hovered))})`);
			await hover(`document.querySelector(${jsLiteral(sidebarRow(hovered))})`);
			await openMenu();
			assert.equal((await menu())?.chip, "Session · Hovered one");
			// Its commands act on that row's session, not on the open one.
			await run("rename", "Rename session…");
			await run("Hovered renamed", "Rename to “Hovered renamed”");
			await browser.wait(CLOSED);
			await until(sessions.sessions, (rows) => rows?.find((row) => row.id === hovered)?.title === "Hovered renamed");
			assert.equal(await browser.evaluate(`document.querySelector('.topbar h1')?.textContent`), "Open one");
			// The mouse leaves: the open session is the target again.
			await browser.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: 900, y: 300 });
			await openMenu();
			assert.equal((await menu())?.chip, "Session · Open one");
			await press("Escape");
			await browser.wait(CLOSED);
		});

		it("opens a session's and a subagent's menu with a long press on a phone: Stop run stops that target's run, Archive subagent archives it", async () => {
			const session = await create("Long press");
			const main = await holdWith(owner, Chat, { session, conversation: 1 }, ...CHAT_PARTICIPANT);
			const list = await holdWith(owner, Subagents, {}, "children");
			const status = await holdWith(owner, SessionStatus, {}, "statuses");
			await main.send({ text: "subagent", requestId: "press-spawn" }, BACKGROUND_CONTEXT);
			const helper = (await until(list.children, (value) => value?.[session]?.length === 1))![session]![0]!;
			const busy = (conversations: number[]) =>
				until(status.statuses, (states) => states?.[session]?.busy.toSorted().join() === conversations.join());
			await busy([]);
			const sub = await holdWith(owner, Chat, { session, conversation: helper.conversationId }, ...CHAT_PARTICIPANT);
			const sessionItem = `document.querySelector(${jsLiteral(sidebarRow(session))})`;
			const helperItem = `[...document.querySelectorAll('.session-row[data-session="${session}"] .conversation-row')].find((e) => e.querySelector('.session-title')?.textContent === 'helper')`;
			/** Long-presses the item `expression` evaluates to and waits for the menu on `chip`, its rows settled. */
			const longPress = async (expression: string, chip: string) => {
				// Once the drawer settled: no finite animation runs (Nycode's dots run forever).
				await browser.wait(
					`(${expression}).getBoundingClientRect().left >= 0 && !document.getAnimations().some((a) => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity)`,
				);
				const point = await browser.evaluate<{ x: number; y: number }>(
					`(() => { const r = (${expression}).querySelector('.session-title').getBoundingClientRect(); return { x: r.left + 4, y: r.top + r.height / 2 }; })()`,
				);
				await browser.call("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
				await new Promise((resolve) => setTimeout(resolve, 700));
				await browser.call("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
				await browser.wait(
					`document.querySelector('.command-menu .command-chip')?.textContent===${JSON.stringify(chip)}`,
				);
				await browser.wait(COUNTED);
			};
			/** Taps the open menu's row `title` once it shows. */
			const choose = async (title: string) => {
				const option = `[...document.querySelectorAll('.command-menu [role=option]')].find((o) => o.querySelector('.command-title')?.textContent === ${jsLiteral(title)})`;
				await browser.wait(option);
				await browser.evaluate(`${option}.click()`);
				await browser.wait(CLOSED);
			};
			// Long enough to outlast the test: the fake provider echoes it at 200 tokens a second.
			const long = `slow ${"run ".repeat(4000)}`;
			try {
				await browser.metrics(390, 844);
				await browser.call("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
				await browser.open(`${base}/s/${session}`);
				await browser.click(".topbar button[aria-label=Sessions]");
				await browser.wait(`document.querySelector('.app.drawer-open') && ${sessionItem}`);
				const toggle = `${sessionItem}.querySelector('.subagent-toggle')`;
				await browser.wait(toggle);
				if ((await browser.evaluate<string>(`${toggle}.getAttribute('aria-expanded')`)) === "false")
					await browser.evaluate(`${toggle}.click()`);
				await browser.wait(helperItem);
				// Both run: the subagent's Stop run stops its run only.
				await main.send({ text: long, requestId: "press-main" }, BACKGROUND_CONTEXT);
				await sub.send({ text: long, requestId: "press-helper" }, BACKGROUND_CONTEXT);
				await busy([1, helper.conversationId].toSorted());
				await longPress(helperItem, "Conversation · helper");
				assert.equal(
					await browser.evaluate<string>("location.pathname"),
					`/s/${session}`,
					"a long press opens nothing",
				);
				await choose("Stop run");
				await busy([1]);
				// The session's Stop run stops the rest.
				await longPress(sessionItem, "Session · Long press");
				await choose("Stop run");
				await busy([]);
				// Idle, neither offers Stop run; the idle subagent's Archive subagent archives it.
				await longPress(sessionItem, "Session · Long press");
				await browser.wait(`${TITLES}.includes('Archive session')`);
				assert.ok(!(await browser.evaluate<string[]>(TITLES)).includes("Stop run"));
				await press("Escape");
				await browser.wait(CLOSED);
				await longPress(helperItem, "Conversation · helper");
				await browser.wait(`${TITLES}.includes('Archive subagent')`);
				assert.ok(!(await browser.evaluate<string[]>(TITLES)).includes("Stop run"));
				await choose("Archive subagent");
				await browser.wait(
					`${sessionItem}.closest('.session-row').querySelector('.subagent-stored .session-title')?.textContent === '1 archived'`,
				);
				await until(list.children, (value) => value?.[session]?.[0]?.archived === true);
			} finally {
				await browser.call("Emulation.setTouchEmulationEnabled", { enabled: false });
				// A failed step leaves the runs going: the fixture would wait for them on close.
				await Promise.all([main, sub].map((chat) => chat.stop(BACKGROUND_CONTEXT).catch(() => {})));
				for (const held of [main, sub, list, status]) held.release();
			}
		});

		it("lists a command run from the menu in the Recent group next time", async () => {
			const id = await create("Recents");
			await openSession(id, "Recents");
			await openMenu();
			assert.ok(!(await menu())!.groups.some(([heading]) => heading === "Recent"));
			await run("switch sess", "Switch session…");
			await press("Escape");
			await browser.wait(CLOSED);
			await openMenu();
			const groups = (await menu())!.groups;
			assert.deepEqual(groups[0], ["Recent", ["Switch session…"]]);
			// Not twice: while it shows in Recent its own group leaves it out; typing ranks it in its group again.
			assert.ok(!groups.slice(1).some(([, titles]) => titles.includes("Switch session…")), JSON.stringify(groups));
			// The list filters on the deferred query: wait for the typed one's groups (no Recent group).
			await type("switch sess");
			await poll(async () => {
				const typed = (await menu())!.groups;
				return (
					!typed.some(([heading]) => heading === "Recent") &&
					typed.some(([heading, titles]) => heading === "Session" && titles.includes("Switch session…"))
				);
			}, "Switch session… in its group while typing");
			await press("Escape");
			await browser.wait(CLOSED);
		});
	});
	describe("model commands", () => {
		it("changes the model and the thinking level of the open session", async () => {
			const id = await create("Model change");
			await openSession(id, "Model change");
			await browser.wait(`${FOOTER}==='Faux Model · off'`);
			await openMenu();
			await run("change model", "Change model…");
			await browser.wait(`document.querySelector('.command-menu input')?.placeholder==='Search models…'`);
			await run("two", "Faux Two");
			await browser.wait(`${CLOSED} && ${FOOTER}==='Faux Two · off'`);
			await openMenu();
			await run("thinking", "Thinking level…");
			await browser.wait(`document.querySelector('.command-menu .command-crumb')`);
			await run("high", "high");
			await browser.wait(`${CLOSED} && ${FOOTER}==='Faux Two · high'`);
			// The footer shows the change at once; the session keeps it once its worker applied it.
			await configured(id, "faux-2", "high");
			await openSession(id, "Model change");
			await browser.wait(`${FOOTER}==='Faux Two · high'`);
			// The default for new sessions is untouched.
			const models = await holdWith(owner, Models, {});
			assert.deepEqual(models.defaultModel.value, { provider: "faux", modelId: "faux-1", thinkingLevel: "off" });
		});

		it("changes the model and the thinking level of a subagent's conversation only", async () => {
			const session = await create("With helper");
			const chat = await holdWith(owner, Chat, { session, conversation: 1 }, ...CHAT_PARTICIPANT);
			const list = await holdWith(owner, Subagents, {}, "children");
			await chat.send({ text: "subagent", requestId: "menu-spawn" }, BACKGROUND_CONTEXT);
			const children = await until(list.children, (value) => value?.[session]?.length === 1);
			const helper = children![session]![0]!;
			chat.release();
			await load(`/s/${session}/c/${helper.conversationId}`);
			await browser.wait(`${FOOTER}==='Faux Model · high'`);
			await openMenu();
			assert.equal((await menu())?.chip, "Conversation · helper");
			await run("change model", "Change model…");
			await run("two", "Faux Two");
			await browser.wait(`${CLOSED} && ${FOOTER}==='Faux Two · high'`);
			await openMenu();
			await run("thinking", "Thinking level…");
			await browser.wait(`document.querySelector('.command-menu .command-crumb')`);
			await run("low", "low");
			await browser.wait(`${CLOSED} && ${FOOTER}==='Faux Two · low'`);
			// The session's main conversation keeps its model.
			await openSession(session, "With helper");
			await browser.wait(`${FOOTER}==='Faux Model · off'`);
		});

		it("sets the default model for new sessions", async () => {
			const id = await create("Default model");
			await openSession(id, "Default model");
			const models = await holdWith(owner, Models, {});
			await openMenu();
			await run("default", "Set default model…");
			await browser.wait(`document.querySelector('.command-menu input')?.placeholder==='Search models…'`);
			await run("two", "Faux Two");
			await browser.wait(CLOSED);
			await until(models.defaultModel, (choice) => choice?.modelId === "faux-2");
			// The open session keeps its model.
			assert.equal(await browser.evaluate(FOOTER), "Faux Model · off");
			await models.setDefault({ provider: "faux", modelId: "faux-1", thinkingLevel: "off" }, BACKGROUND_CONTEXT);
		});

		it("opens the model and thinking pages from the footer's links, closing with Back and Escape", async () => {
			const id = await create("Footer links");
			await openSession(id, "Footer links");
			await browser.wait(`${FOOTER}==='Faux Model · off'`);
			await browser.click('button[aria-label="Model"]');
			await browser.wait(`${OPEN} && document.activeElement?.matches('.command-menu input')`);
			const models = (await menu())!;
			assert.equal(models.chip, "Session · Footer links");
			assert.deepEqual(models.crumbs, ["Models"]);
			assert.equal(models.placeholder, "Search models…");
			// One layer: Back closes the menu instead of showing its root.
			await browser.evaluate("history.back()");
			await browser.wait(CLOSED);
			await browser.click('button[aria-label="Thinking level"]');
			await browser.wait(`${OPEN} && document.activeElement?.matches('.command-menu input')`);
			assert.deepEqual((await menu())!.crumbs, ["Thinking level"]);
			await press("Escape");
			await browser.wait(CLOSED);
			await browser.click('button[aria-label="Thinking level"]');
			await browser.wait(`${OPEN} && document.activeElement?.matches('.command-menu input')`);
			await run("high", "high");
			await browser.wait(`${CLOSED} && ${FOOTER}==='Faux Model · high'`);
			await browser.click('button[aria-label="Model"]');
			await browser.wait(`${OPEN} && document.activeElement?.matches('.command-menu input')`);
			await run("two", "Faux Two");
			await browser.wait(`${CLOSED} && ${FOOTER}==='Faux Two · high'`);
			await configured(id, "faux-2", "high");
			await openSession(id, "Footer links");
			await browser.wait(`${FOOTER}==='Faux Two · high'`);
		});

		it("lists the models of the current provider first", async () => {
			/** The open model page's rows as "title provider". */
			const rows = `[...document.querySelectorAll('.command-menu [role=option]')].map((e) => e.querySelector('.command-title').textContent + ' ' + e.querySelector('.command-suffix-text').textContent)`;
			const id = await create("Provider first");
			await openSession(id, "Provider first");
			await browser.wait(`${FOOTER}==='Faux Model · off'`);
			await browser.click('button[aria-label="Model"]');
			await browser.wait(`${OPEN} && document.activeElement?.matches('.command-menu input')`);
			await type("two");
			await browser.wait(`${rows}.join()==='Faux Two faux,Faux Two mirror'`);
			// On the other provider's model, its models come first: without a query and with one.
			await browser.wait(`${SELECTED}==='Faux Two'`);
			await press("ArrowDown");
			await press("Enter");
			await browser.wait(`${CLOSED} && ${FOOTER}==='Faux Two'`);
			await browser.click('button[aria-label="Model"]');
			await browser.wait(`${OPEN} && document.activeElement?.matches('.command-menu input')`);
			await browser.wait(`${rows}.join()==='Faux Two mirror,Faux Model faux,Faux Two faux'`);
			await type("two");
			await browser.wait(`${rows}.join()==='Faux Two mirror,Faux Two faux'`);
			await press("Escape");
			await browser.wait(CLOSED);
		});

		it("saves the current model and thinking level as the default, from the footer's star or the menu", async () => {
			const id = await create("Make default");
			await openSession(id, "Make default");
			const models = await holdWith(owner, Models, {});
			const STAR = `document.querySelector('.model-controls .default-control')`;
			// The session has the default (faux-1, off): no star.
			await browser.wait(`${FOOTER}==='Faux Model · off'`);
			assert.equal(await browser.evaluate(`${STAR}===null`), true);
			// Another thinking level: the star shows, and the menu's command saves both.
			await browser.click('button[aria-label="Thinking level"]');
			await browser.wait(`${OPEN} && document.activeElement?.matches('.command-menu input')`);
			await run("high", "high");
			await browser.wait(`${CLOSED} && ${FOOTER}==='Faux Model · high' && ${STAR}`);
			await openMenu();
			await run("current model", "Set current model as default");
			await browser.wait(CLOSED);
			await until(models.defaultModel, (choice) => choice?.modelId === "faux-1" && choice.thinkingLevel === "high");
			await browser.wait(`${STAR}===null`);
			// Another model: the star saves it.
			await browser.click('button[aria-label="Model"]');
			await browser.wait(`${OPEN} && document.activeElement?.matches('.command-menu input')`);
			await run("two", "Faux Two");
			await browser.wait(`${CLOSED} && ${FOOTER}==='Faux Two · high' && ${STAR}`);
			assert.equal(
				await browser.evaluate(`${STAR}.getAttribute('title')`),
				"Make Faux Two · high the default for new sessions",
			);
			await browser.click(".model-controls .default-control");
			await browser.wait(`${STAR}===null`);
			await until(models.defaultModel, (choice) => choice?.modelId === "faux-2" && choice.thinkingLevel === "high");
			await models.setDefault({ provider: "faux", modelId: "faux-1", thinkingLevel: "off" }, BACKGROUND_CONTEXT);
		});
	});
	it("shows a guest no owner commands", async () => {
		const id = await create("Shared with guest");
		const sharing = owner.hold(Sharing, { session: id }, BACKGROUND_CONTEXT);
		await sharing.link({ mode: "view" }, BACKGROUND_CONTEXT);
		const links = await until(sharing.links, (value) => value?.length === 1);
		const guest = await Browser.start();
		try {
			await guest.metrics(1280, 800);
			await guest.call("Emulation.setUserAgentOverride", { userAgent, platform: "MacIntel" });
			// A fresh profile on loopback gets the join form and joins as a guest (loopback-join.test.ts).
			await guest.open(`${base}${new URL(links![0]!.url).pathname}`);
			await guest.wait(`document.querySelector('#join #name') && document.querySelector('#join button')`);
			await guest.evaluate(
				`(() => { const input = document.querySelector('#name'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Reader'); input.dispatchEvent(new Event('input', { bubbles: true })); })()`,
			);
			await guest.click("#join button");
			await guest.wait(`document.querySelector('.subagent-bar')?.textContent.includes('Joined as Reader')`);
			for (const type of ["rawKeyDown", "keyUp"])
				await guest.call("Input.dispatchKeyEvent", {
					type,
					key: "k",
					code: "KeyK",
					windowsVirtualKeyCode: 75,
					modifiers: 4,
				});
			await guest.wait(OPEN);
			await guest.wait(`${TITLES}.includes('Switch session…')`);
			const titles = await guest.evaluate<string[]>(TITLES);
			for (const title of [
				"New session…",
				"Rename session…",
				"Archive session",
				"Restore session",
				"Change model…",
				"Thinking level…",
				"Set default model…",
			])
				assert.ok(!titles.includes(title), `guest sees ${title}: ${titles}`);
		} finally {
			await guest.close();
			sharing.release();
		}
	});
});
