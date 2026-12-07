// Browser: the command menu (Cmd+K) keys and filtering at 1280×800: the key per platform (Cmd on macOS,
// Ctrl elsewhere, emulated through navigator.platform) from anywhere and from the composer, focus and caret back on
// close, a key a focused component consumed (the terminal's Ctrl+K) left alone, filtering and ranking, the keys, pages
// with Backspace and Back. Fake provider; disposable data, every test makes its own sessions.

import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { connectTerminalHost } from "../../../plugins/terminals/daemon/detached.ts";
import { encodeFrame } from "../../../plugins/terminals/protocol/protocol.ts";
import { browserTests, COMPOSER, composerText } from "../browser.ts";
import { APP } from "../helpers.ts";
import {
	browser,
	CLOSED,
	COUNTED,
	closeMenuFixture,
	commandK,
	create,
	fixture,
	hover,
	menu,
	OPEN,
	openMenu,
	openSession,
	press,
	run,
	SELECTED,
	startMenuFixture,
	TITLES,
	terminalUnavailable,
	type,
} from "./shared/menu-fixture.ts";

describe("command menu keys and filtering", { skip: !browserTests }, () => {
	before(startMenuFixture);
	after(closeMenuFixture);

	describe("keys and focus", () => {
		it("opens and closes with Cmd+K on macOS, Ctrl+K elsewhere, from the composer, and gives the composer its caret back", async () => {
			for (const platform of ["mac", "other"] as const) {
				// A session per platform: the composer's draft is kept per session.
				await openSession(await create(`Keys ${platform}`), `Keys ${platform}`, platform);
				// The composer has the focus and a caret in the middle of its text.
				await browser.evaluate(`document.querySelector('${COMPOSER}').focus()`);
				await type("hello world");
				await browser.evaluate(
					`(() => { const r = document.createRange(); r.setStart(document.querySelector('${COMPOSER}').firstChild, 5); getSelection().removeAllRanges(); getSelection().addRange(r); })()`,
				);
				// The other platform's chord does nothing.
				await press("k", platform === "mac" ? { ctrl: true } : { meta: true });
				await new Promise((resolve) => setTimeout(resolve, 200));
				assert.equal(await browser.evaluate<boolean>(OPEN), false, `${platform}: the other modifier`);
				await openMenu(platform);
				const open = await menu();
				assert.equal(open?.focused, true);
				assert.equal(open?.placeholder, "Type a command or search…");
				// Focus stays in the menu: Tab does not leave the input.
				await press("Tab");
				assert.equal((await menu())?.focused, true);
				// The chord again closes it; the composer has its focus and caret back, its text untouched.
				await commandK(platform);
				await browser.wait(CLOSED);
				assert.deepEqual(
					await browser.evaluate(
						`(() => { const e = document.querySelector('${COMPOSER}'); const r = getSelection().getRangeAt(0); const at = (node, offset) => { const p = document.createRange(); p.setStart(e, 0); p.setEnd(node, offset); return p.toString().length; }; return [document.activeElement === e, at(r.startContainer, r.startOffset), at(r.endContainer, r.endOffset), ${composerText}]; })()`,
					),
					[true, 5, 5, "hello world"],
					platform,
				);
				// Escape closes it too, with the same focus return; so does a click on the scrim.
				await openMenu(platform);
				await press("Escape");
				await browser.wait(CLOSED);
				assert.equal(
					await browser.evaluate<boolean>(`document.activeElement === document.querySelector('${COMPOSER}')`),
					true,
				);
				await openMenu(platform);
				await browser.clickPoint(20, 780);
				await browser.wait(CLOSED);
			}
			// From anywhere in the page: focus on the body (the page is the other platform's now).
			await browser.evaluate(`document.activeElement.blur()`);
			await openMenu("other");
			await press("Escape");
			await browser.wait(CLOSED);
		});

		it("leaves a Ctrl+K a focused component consumed first", async () => {
			const id = await create("Consumed");
			await openSession(id, "Consumed", "other");
			// A component that handles Ctrl+K itself (as the terminal does) calls preventDefault on its keydown.
			await browser.evaluate(
				`(() => { const e = document.createElement('textarea'); e.id = 'consumer'; e.addEventListener('keydown', (event) => { if (event.key === 'k') event.preventDefault(); }); document.body.append(e); e.focus(); })()`,
			);
			await press("k", { ctrl: true });
			await new Promise((resolve) => setTimeout(resolve, 200));
			assert.equal(await browser.evaluate<boolean>(OPEN), false);
			await browser.evaluate(`document.getElementById('consumer').remove()`);
			await openMenu("other");
			await press("Escape");
			await browser.wait(CLOSED);
		});

		it(
			"sends Ctrl+K inside the terminal to the shell, while Cmd+K opens the menu there",
			{ skip: terminalUnavailable },
			async () => {
				const shell = process.env.SHELL;
				process.env.SHELL = "/bin/sh";
				// The bytes the terminal sends to its shell, recorded at its socket on every page of this test.
				const { identifier } = (await browser.call("Page.addScriptToEvaluateOnNewDocument", {
					source: `window.terminalBytes=[];const send=WebSocket.prototype.send;WebSocket.prototype.send=function(data){if(String(this.url).includes('/terminal')&&data instanceof Uint8Array)window.terminalBytes.push(...data);return send.call(this,data);};`,
				})) as { identifier: string };
				try {
					const id = await create("Terminal keys");
					for (const platform of ["other", "mac"] as const) {
						await openSession(id, "Terminal keys", platform);
						// The second page load restores the session's terminal panel (its route says so at once, before its
						// rows render): the button only opens it when it is not shown, as a click would hide it.
						const button = ".topbar button[aria-label=Terminal]";
						await browser.wait(`document.querySelector(${JSON.stringify(button)})`);
						if (
							(await browser.evaluate<string | null>(
								`document.querySelector(${JSON.stringify(button)}).getAttribute('aria-pressed')`,
							)) !== "true"
						)
							await browser.click(button);
						await browser.wait(
							`[...document.querySelectorAll('.terminal-row')].some((row) => /[$#]/.test(row.textContent))`,
						);
						await browser.evaluate(`document.querySelector('.terminal-input').focus()`);
						await press("k", { ctrl: true });
						// Ctrl+K is the shell's (0x0b, kill to the end of the line): the menu stays closed.
						await browser.wait(`window.terminalBytes.includes(11)`);
						assert.equal(await browser.evaluate<boolean>(OPEN), false, platform);
						if (platform === "mac") {
							// Cmd+K is never the shell's: it opens the menu from the terminal, and closing gives the terminal its focus back.
							await press("k", { meta: true });
							await browser.wait(OPEN);
							await press("Escape");
							await browser.wait(`${CLOSED} && document.activeElement?.matches('.terminal-input')`);
						}
					}
				} finally {
					await browser.call("Page.removeScriptToEvaluateOnNewDocument", { identifier });
					const host = await connectTerminalHost(fixture.dataDir, APP);
					host.resume();
					host.write(encodeFrame({ type: "shutdown" }));
					await new Promise((resolve) => host.once("close", resolve));
					if (shell === undefined) delete process.env.SHELL;
					else process.env.SHELL = shell;
				}
			},
		);
	});
	describe("filtering and pages", () => {
		it("filters and ranks as the reader types, hides empty groups and updates the count", async () => {
			const id = await create("Filtering");
			await openSession(id, "Filtering");
			await openMenu();
			// Rows behind `Shown` wrappers render once their state arrived: count once the last of them (Archive session) shows.
			await browser.wait(`${TITLES}.includes('Archive session') && ${COUNTED}`);
			const all = await menu();
			assert.equal(all?.chip, "Session · Filtering");
			const total = all!.groups.flatMap(([, rows]) => rows).length;
			assert.equal(all?.count, `${total} results`);
			// The session's commands come before the global ones.
			const headings = all!.groups.map(([heading]) => heading);
			assert.ok(
				headings.includes("Model") && headings.indexOf("Session") < headings.indexOf("Model"),
				String(headings),
			);
			// "arch": the Archive command, best first; the Model group has no row and hides.
			await type("arch");
			await browser.wait(`${SELECTED}==='Archive session'`);
			const typed = await menu();
			assert.ok(!typed!.groups.some(([heading]) => heading === "Model"), JSON.stringify(typed?.groups));
			// A group without rows stays in the list, hidden by CSS (the session search's group renders its own rows).
			assert.equal(
				await browser.evaluate<boolean>(
					`[...document.querySelectorAll('.command-menu .command-group')].every((g) => g.querySelector('[role=option]') || getComputedStyle(g).display === 'none')`,
				),
				true,
			);
			assert.ok(typed!.groups.every(([, rows]) => rows.length > 0));
			const rows = typed!.groups.flatMap(([, titles]) => titles);
			assert.equal(typed?.count, rows.length === 1 ? "1 result" : `${rows.length} results`);
			// Groups keep their order while typing: "switch" puts the Session group (Switch session…) before the Model group
			// (Change model…, by its keyword "switch model").
			for (let i = 0; i < 4; i++) await press("Backspace");
			await type("switch");
			await browser.wait(`${TITLES}.includes('Switch session…')`);
			assert.equal(await browser.evaluate(SELECTED), "Switch session…", JSON.stringify(await menu()));
			// "model": ranked inside the Model group, "Change model…" (a word start) above "Set default model…".
			for (let i = 0; i < 6; i++) await press("Backspace");
			await type("model");
			await browser.wait(`${SELECTED}==='Change model…'`);
			const model = (await menu())!.groups.find(([heading]) => heading === "Model")?.[1] ?? [];
			assert.ok(model.indexOf("Change model…") < model.indexOf("Set default model…"), String(model));
			// Nothing matches: "No results", and the count says so.
			await browser.evaluate(`(() => { const e = document.querySelector('.command-menu input'); e.select(); })()`);
			await type("zzqx");
			await browser.wait(`document.querySelector('.command-menu .empty-note')?.textContent==='No results'`);
			assert.equal((await menu())?.count, "0 results");
			await press("Escape");
			await browser.wait(CLOSED);
		});

		it("moves the highlight with Up/Down (wrapping) and runs it with Enter", async () => {
			const id = await create("Highlight");
			await openSession(id, "Highlight");
			await openMenu();
			// Archive session renders behind its `Shown` wrapper a moment later: read the rows once it is there.
			await browser.wait(`${TITLES}.includes('Archive session')`);
			const titles = await browser.evaluate<string[]>(TITLES);
			assert.ok(titles.length > 2);
			assert.equal(await browser.evaluate(SELECTED), titles[0]);
			await press("ArrowDown");
			assert.equal(await browser.evaluate(SELECTED), titles[1]);
			await press("ArrowUp");
			await press("ArrowUp");
			assert.equal(await browser.evaluate(SELECTED), titles.at(-1));
			await press("ArrowDown");
			assert.equal(await browser.evaluate(SELECTED), titles[0]);
			// The input keeps the focus and points at the highlighted option.
			assert.equal(
				await browser.evaluate<boolean>(
					`document.activeElement.getAttribute('aria-activedescendant') === document.querySelector('.command-menu [role=option][aria-selected=true]').id`,
				),
				true,
			);
			// A query starts again at its first row; Enter runs "New session…".
			await run("new sess", "New session…");
			await browser.wait(`document.querySelector('.command-menu .command-crumb')?.textContent==='New session'`);
		});

		it("keeps the first row highlighted when rows appear above it later; a real mouse move highlights the row under it", async () => {
			const id = await create("Late rows");
			await openSession(id, "Late rows");
			await openMenu();
			await run("change model", "Change model…");
			await browser.wait(`document.querySelector('.command-menu .command-crumb')`);
			await press("Escape");
			await browser.wait(CLOSED);
			// "Change model…" is now in Recent, behind a `Shown` wrapper that renders it a moment after the menu opens: the
			// first row before it arrives (Rename session…) must not keep the highlight.
			await openMenu();
			await browser.wait(`${TITLES}[0]==='Change model…'`);
			assert.equal(await browser.evaluate(SELECTED), "Change model…");
			// A mouse move highlights the row under it.
			const third = `document.querySelectorAll('.command-menu [role=option]')[2]`;
			const title = await browser.evaluate<string>(`${third}.querySelector('.command-title').textContent`);
			await hover(third);
			await browser.wait(`${SELECTED}===${JSON.stringify(title)}`);
			await press("Escape");
			await browser.wait(CLOSED);
		});

		it("goes up a page with Backspace, restoring its query, then removes the chip", async () => {
			const id = await create("Backspace pages");
			await openSession(id, "Backspace pages");
			await openMenu();
			assert.equal((await menu())?.chip, "Session · Backspace pages");
			await run("switch sess", "Switch session…");
			await browser.wait(`document.querySelector('.command-menu .command-crumb')`);
			await browser.wait(`${TITLES}.includes('Backspace pages')`);
			const page = await menu();
			assert.deepEqual([page?.crumbs, page?.query, page?.placeholder], [["Sessions"], "", "Search sessions…"]);
			await type("ba");
			await press("Backspace");
			await press("Backspace");
			await browser.wait(`document.querySelector('.command-menu input').value===''`);
			assert.deepEqual((await menu())?.crumbs, ["Sessions"]);
			// On the empty input: up to the root, whose query is back.
			await press("Backspace");
			await browser.wait(`!document.querySelector('.command-menu .command-crumb')`);
			assert.equal((await menu())?.query, "switch sess");
			for (let i = 0; i < "switch sess".length; i++) await press("Backspace");
			await browser.wait(`document.querySelector('.command-menu input').value===''`);
			assert.equal((await menu())?.chip, "Session · Backspace pages");
			// At the root's empty input: the chip goes, and the session's commands with it.
			await press("Backspace");
			await browser.wait(`!document.querySelector('.command-menu .command-chip')`);
			await browser.wait(`${TITLES}.includes('New session…') && !${TITLES}.includes('Archive session')`);
			// Nothing more to remove: the menu stays.
			await press("Backspace");
			assert.equal(await browser.evaluate<boolean>(OPEN), true);
			await press("Escape");
			await browser.wait(CLOSED);
			assert.equal(await browser.evaluate<string>(`location.pathname`), `/s/${id}`);
		});

		it("goes up a page with history.back(), then closes", async () => {
			const id = await create("Back pages");
			await openSession(id, "Back pages");
			await openMenu();
			await run("switch sess", "Switch session…");
			await browser.wait(`document.querySelector('.command-menu .command-crumb')`);
			await browser.evaluate("history.back()");
			await browser.wait(`${OPEN} && !document.querySelector('.command-menu .command-crumb')`);
			assert.equal((await menu())?.query, "switch sess");
			await browser.evaluate("history.back()");
			await browser.wait(CLOSED);
			assert.equal(await browser.evaluate<string>(`location.pathname`), `/s/${id}`);
		});
	});
});
