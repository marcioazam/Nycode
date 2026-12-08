// Regression test for S07G2R0-001: on narrow viewports (<900px), the closed phone drawer must not remain
// focusable via sequential keyboard navigation or exposed to assistive technologies.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Browser, browserTests } from "../../browser.ts";
import { startFixture } from "../../helpers.ts";

async function pressTab(browser: Browser): Promise<void> {
	await browser.call("Input.dispatchKeyEvent", {
		type: "rawKeyDown",
		key: "Tab",
		code: "Tab",
		windowsVirtualKeyCode: 9,
	});
	await browser.call("Input.dispatchKeyEvent", {
		type: "keyUp",
		key: "Tab",
		code: "Tab",
		windowsVirtualKeyCode: 9,
	});
}

test(
	"S07G2R0-001: closed phone drawer is inert, hidden and skipped by Tab navigation; opening restores access",
	{ skip: !browserTests, timeout: 90_000 },
	async (t) => {
		const fixture = await startFixture({ web: true });
		t.after(() => fixture.close());
		const browser = await Browser.start();
		await browser.signIn(fixture.owner);
		t.after(() => browser.close());

		await browser.metrics(800, 844);
		await browser.open(`http://127.0.0.1:${fixture.server.port}/new`);
		await browser.wait(`document.querySelector('.drawer button') && !document.querySelector('.offline')`);

		// Closed phone drawer: must be inert, hidden, and never receive focus during Tab navigation.
		assert.equal(await browser.evaluate<boolean>(`document.querySelector('.drawer').inert`), true);
		await browser.wait(`getComputedStyle(document.querySelector('.drawer')).visibility === 'hidden'`);
		await browser.evaluate(`document.activeElement?.blur()`);
		for (let step = 0; step < 6; step++) {
			await pressTab(browser);
			const insideDrawer = await browser.evaluate<boolean>(
				`Boolean(document.activeElement && document.querySelector('.drawer').contains(document.activeElement))`,
			);
			assert.equal(insideDrawer, false, `Tab step ${step + 1} entered closed phone drawer`);
		}

		// Opening the drawer makes it interactive and focusable again.
		await browser.click(".topbar button[aria-label=Sessions]");
		await browser.wait(`document.querySelector('.app.drawer-open')`);
		assert.equal(await browser.evaluate<boolean>(`document.querySelector('.drawer').inert`), false);
		assert.equal(
			await browser.evaluate<string>(`getComputedStyle(document.querySelector('.drawer')).visibility`),
			"visible",
		);
		const drawerFocused = await browser.evaluate<boolean>(
			`(() => { const b = document.querySelector('.drawer button:not([tabindex="-1"]):not(:disabled)'); b.focus(); return document.activeElement === b; })()`,
		);
		assert.equal(drawerFocused, true);

		// Closing the drawer immediately makes it inert and hides it from Tab navigation again.
		await browser.evaluate("history.back()");
		await browser.wait(`!document.querySelector('.app.drawer-open')`);
		assert.equal(await browser.evaluate<boolean>(`document.querySelector('.drawer').inert`), true);
		await browser.wait(`getComputedStyle(document.querySelector('.drawer')).visibility === 'hidden'`);
		await browser.evaluate(`document.activeElement?.blur()`);
		for (let step = 0; step < 6; step++) {
			await pressTab(browser);
			const insideDrawer = await browser.evaluate<boolean>(
				`Boolean(document.activeElement && document.querySelector('.drawer').contains(document.activeElement))`,
			);
			assert.equal(insideDrawer, false, `Tab step ${step + 1} entered re-closed phone drawer`);
		}

		// Wide viewport (>=900px): docked sidebar is visible and focusable.
		await browser.metrics(1280, 900);
		await browser.wait(`!document.querySelector('.drawer').inert`);
		assert.equal(
			await browser.evaluate<string>(`getComputedStyle(document.querySelector('.drawer')).visibility`),
			"visible",
		);
	},
);
