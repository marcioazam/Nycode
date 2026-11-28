import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { Browser, browserTests } from "./browser.ts";
import { poll } from "./helpers.ts";

async function withFixturePage(query: string, run: (browser: Browser) => Promise<void>): Promise<void> {
	const server = createServer((_request, response) => {
		response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
		response.end("<!doctype html><html><body></body></html>");
	});
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	const { port } = server.address() as AddressInfo;
	const browser = await Browser.start();
	try {
		await browser.metrics(1100, 800);
		await browser.open(`http://127.0.0.1:${port}/${query}`);
		await browser.loadFixture("workspace-panel.ts");
		await run(browser);
	} finally {
		await browser.close();
		server.close();
	}
}

test(
	"S07G3R1-001: sending review comments preserves edits/deletes made while send is in flight",
	{ skip: !browserTests && "no Chromium binary" },
	async () => {
		await withFixturePage("?tab=comments&seed=comments", async (browser) => {
			await browser.wait(`document.querySelectorAll('.comment-row').length === 2`);
			// Start sending c1 while c2 is also present.
			await browser.evaluate(`document.querySelector('.comment-row .comment-actions button.text-action').click()`);
			await browser.wait(`window.workspaceTest.pendingSends.length === 1`);
			// While c1 is in flight, delete c2.
			await browser.evaluate(
				`document.querySelectorAll('.comment-row')[1].querySelector('button[aria-label="Delete comment"]').click()`,
			);
			await browser.wait(`document.querySelectorAll('.comment-row').length === 1`);
			// Switch to Files, open a.ts, and add a third comment while c1's send is still pending.
			await browser.evaluate(`window.workspaceTest.setTab("files")`);
			await browser.wait(
				`[...document.querySelectorAll('.workspace-row')].some(e => e.textContent.includes('a.ts'))`,
			);
			await browser.evaluate(
				`[...document.querySelectorAll('.workspace-row')].find(e => e.textContent.includes('a.ts')).click()`,
			);
			await browser.wait(`document.querySelector('button.diff-number')`);
			await browser.evaluate(`document.querySelector('button.diff-number').click()`);
			await browser.wait(`document.querySelector('textarea[aria-label="Comment"]')`);
			await browser.evaluate(`(() => {
				const area = document.querySelector('textarea[aria-label="Comment"]');
				const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
				setter.call(area, 'third comment');
				area.dispatchEvent(new Event('input', { bubbles: true }));
			})()`);
			await browser.evaluate(
				`[...document.querySelectorAll('.line-comment-actions button')].find(b => b.textContent === 'Add comment').click()`,
			);
			await browser.wait(`JSON.parse(localStorage.getItem('nycode-review:s1:1') ?? '[]').length === 2`);
			// Resolve the in-flight send for c1.
			await browser.evaluate(`window.workspaceTest.resolveNextSend()`);
			await browser.wait(`JSON.parse(localStorage.getItem('nycode-review:s1:1') ?? '[]').every(c => c.id !== 'c1')`);
			const remaining = await browser.evaluate<Array<{ id: string; text: string }>>(
				`JSON.parse(localStorage.getItem('nycode-review:s1:1') ?? '[]').map(c => ({ id: c.id, text: c.text }))`,
			);
			assert.deepEqual(
				remaining.map((c) => c.text),
				["third comment"],
			);
			// Also verify conversation switch while a send is in flight does not overwrite the new conversation's drafts.
			await browser.evaluate(`document.querySelector('button[title="Comments"]').click()`);
			await browser.wait(`document.querySelectorAll('.comment-row').length === 1`);
			await browser.evaluate(`document.querySelector('.comment-row .comment-actions button.text-action').click()`);
			await browser.wait(`window.workspaceTest.pendingSends.length === 1`);
			await browser.evaluate(`window.workspaceTest.setConversation(2)`);
			await browser.wait(`document.querySelector('.comment-row .comment-text')?.textContent === 'conv2 comment'`);
			await browser.evaluate(`window.workspaceTest.resolveNextSend()`);
			await browser.wait(`localStorage.getItem('nycode-review:s1:1') === null`);
			const conv2 = await browser.evaluate<Array<{ id: string; text: string }>>(
				`JSON.parse(localStorage.getItem('nycode-review:s1:2') ?? '[]')`,
			);
			assert.deepEqual(
				conv2.map((c) => c.id),
				["other"],
			);
		});
	},
);

test(
	"S07G3R1-002: Refresh button invalidates fresh cache entries and refetches the listing",
	{ skip: !browserTests && "no Chromium binary" },
	async () => {
		await withFixturePage("?tab=files", async (browser) => {
			await browser.wait(
				`[...document.querySelectorAll('.workspace-row')].some(e => e.textContent.includes('a.ts'))`,
			);
			const before = await browser.evaluate<number>(
				`window.workspaceTest.queries.filter(q => q.kind === 'list' && q.path === '').length`,
			);
			assert.equal(before, 1);
			await browser.evaluate(`window.workspaceTest.setFiles(['a.ts', 'b.ts'])`);
			await browser.evaluate(`document.querySelector('button[aria-label="Refresh"]').click()`);
			await poll(
				() =>
					browser.evaluate<boolean>(
						`[...document.querySelectorAll('.workspace-row')].some(e => e.textContent.includes('b.ts'))`,
					),
				2000,
				"refetched b.ts after Refresh",
			);
			const after = await browser.evaluate<number>(
				`window.workspaceTest.queries.filter(q => q.kind === 'list' && q.path === '').length`,
			);
			assert.equal(after, 2);
		});
	},
);

test(
	"S07G3R1-S1-F: previous-comment navigation from initial state lands on the last comment instead of skipping it",
	{ skip: !browserTests && "no Chromium binary" },
	async () => {
		await withFixturePage("?tab=files&seed=three", async (browser) => {
			await browser.wait(
				`[...document.querySelectorAll('.workspace-row')].some(e => e.textContent.includes('a.ts'))`,
			);
			await browser.evaluate(
				`[...document.querySelectorAll('.workspace-row')].find(e => e.textContent.includes('a.ts')).click()`,
			);
			await browser.wait(`document.querySelectorAll('[data-comment]').length === 3`);
			// Initial counter shows total (3), no comment marked current yet.
			assert.equal(await browser.evaluate(`document.querySelector('.comment-nav span')?.textContent`), "3");
			// First gesture: Previous comment must land on 3/3 (c3), not 2/3 (c2).
			await browser.evaluate(`document.querySelector('button[aria-label="Previous comment"]').click()`);
			await browser.wait(`document.querySelector('.comment-nav span')?.textContent?.includes('/')`);
			assert.equal(await browser.evaluate(`document.querySelector('.comment-nav span')?.textContent`), "3/3");
			assert.equal(
				await browser.evaluate(`document.querySelector('[data-comment].current')?.getAttribute('data-comment')`),
				"c3",
			);
			// Next wraps to 1/3 (c1).
			await browser.evaluate(`document.querySelector('button[aria-label="Next comment"]').click()`);
			await browser.wait(`document.querySelector('.comment-nav span')?.textContent === '1/3'`);
			assert.equal(
				await browser.evaluate(`document.querySelector('[data-comment].current')?.getAttribute('data-comment')`),
				"c1",
			);
		});
	},
);
