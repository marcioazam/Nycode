import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { Browser, browserTests } from "../browser.ts";

async function withFixturePage(query: string, run: (browser: Browser) => Promise<void>): Promise<void> {
	const server = createServer((_request, response) => {
		response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
		response.end("<!doctype html><html><body></body></html>");
	});
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	const { port } = server.address() as AddressInfo;
	const browser = await Browser.start();
	try {
		await browser.metrics(420, 844);
		await browser.open(`http://127.0.0.1:${port}/${query}`);
		await browser.loadFixture("discord/discord-linked-races.ts");
		await run(browser);
	} finally {
		await browser.close();
		server.close();
	}
}

test(
	"S07R1-2: LinkedView does not expose or save unloaded defaults before lock arrives",
	{ skip: !browserTests && "no Chromium binary" },
	async () => {
		await withFixturePage("?mode=unloaded", async (browser) => {
			await browser.wait("document.querySelector('.discord-form')");
			// While lock is undefined, no access checkboxes should be editable and Loading should be shown.
			const checkCount = await browser.evaluate<number>(
				"document.querySelectorAll('.discord-form label.check input').length",
			);
			assert.equal(checkCount, 0);
			assert.equal(
				await browser.evaluate<boolean>("document.querySelector('.discord-form').textContent.includes('Loading')"),
				true,
			);
			assert.equal(
				await browser.evaluate<boolean>("document.querySelector('.discord-form button[type=submit]').disabled"),
				true,
			);
			// Once lock resolves, real wake and lock settings appear.
			await browser.evaluate(
				"window.discordRace.setLock({ mcp: ['docs'], projectMcp: false, instructions: true, capabilities: [] })",
			);
			await browser.wait("document.querySelectorAll('.discord-form label.check input').length > 0");
			const checked = (label: string) =>
				browser.evaluate<boolean>(
					`[...document.querySelectorAll('.discord-form label.check')].find(e => e.textContent.includes(${JSON.stringify(label)})).querySelector('input').checked`,
				);
			assert.equal(await checked("@maintainers"), true);
			assert.equal(await checked("docs"), true);
			assert.equal(await checked("Your global AGENTS.md"), true);
		});
	},
);

test(
	"S07R1-2: LinkedView preserves edits made while a save is in flight",
	{ skip: !browserTests && "no Chromium binary" },
	async () => {
		await withFixturePage("?mode=loaded", async (browser) => {
			await browser.wait("document.querySelectorAll('.discord-form label.check input').length > 0");
			const checked = (label: string) =>
				browser.evaluate<boolean>(
					`[...document.querySelectorAll('.discord-form label.check')].find(e => e.textContent.includes(${JSON.stringify(label)})).querySelector('input').checked`,
				);
			const tick = (label: string) =>
				browser.evaluate(
					`[...document.querySelectorAll('.discord-form label.check')].find(e => e.textContent.includes(${JSON.stringify(label)})).querySelector('input').click()`,
				);
			// Edit A: tick @helpers and submit.
			await tick("@helpers");
			await browser.wait("!document.querySelector('.discord-form button[type=submit]').disabled");
			await browser.evaluate("document.querySelector('.discord-form button[type=submit]').click()");
			await browser.wait("window.discordRace.saves.length === 1");
			// Edit B while save A is still pending: tick tracker.
			await tick("tracker");
			assert.equal(await checked("tracker"), true);
			// Save A completes (updating saved props to include @helpers, not tracker).
			await browser.evaluate("window.discordRace.resolveNextSave(true)");
			await browser.wait("document.querySelector('.discord-form button[type=submit]').textContent === 'Save'");
			// Edit B must still be in the form, Save must still be enabled, and 'Saved: in effect now.' must not claim edit B is saved.
			assert.equal(await checked("tracker"), true);
			assert.equal(
				await browser.evaluate<boolean>("document.querySelector('.discord-form button[type=submit]').disabled"),
				false,
			);
			assert.equal(
				await browser.evaluate<boolean>(
					"document.querySelector('.discord-form').textContent.includes('Saved: in effect now.')",
				),
				false,
			);
		});
	},
);
