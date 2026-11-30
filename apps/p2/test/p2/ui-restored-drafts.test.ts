import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { Browser, browserTests } from "./browser.ts";
import { poll } from "./helpers.ts";

async function withFixturePage(run: (browser: Browser) => Promise<void>): Promise<void> {
	const server = createServer((_request, response) => {
		response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
		response.end("<!doctype html><html><body></body></html>");
	});
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	const { port } = server.address() as AddressInfo;
	const browser = await Browser.start();
	try {
		await browser.metrics(640, 480);
		await browser.open(`http://127.0.0.1:${port}/`);
		await browser.loadFixture("restored-drafts.ts");
		await browser.wait("document.querySelector('#probe')");
		await run(browser);
	} finally {
		await browser.close();
		server.close();
	}
}

test(
	"s07-p2-visual-chat-draft-claim-loss: failed pre-commit claim reports error and retries on reconnect to restore draft",
	{ skip: !browserTests && "no Chromium binary" },
	async () => {
		await withFixturePage(async (browser) => {
			await browser.evaluate("window.draftClaimTest.setDrafts([{ id: 1, text: 'queued draft' }])");
			await browser.wait("window.draftClaimTest.claims.length === 1");
			// Claim fails before committing on the server; server still holds draft 1.
			await browser.evaluate("window.draftClaimTest.rejectClaim(0, 'socket closed')");
			await poll(
				() => browser.evaluate<boolean>("window.draftClaimTest.errors.length === 1"),
				2000,
				"failed claim reported via onError",
			);
			// Drop connection and reconnect with the same pending draft still present.
			await browser.evaluate("window.draftClaimTest.setConnected(false)");
			await browser.evaluate("window.draftClaimTest.setConnected(true)");
			await poll(
				() => browser.evaluate<boolean>("window.draftClaimTest.claims.length >= 2"),
				2000,
				"retried claim after reconnect",
			);
			await browser.evaluate("window.draftClaimTest.resolveClaim(1, ['queued draft'])");
			await browser.evaluate("window.draftClaimTest.setDrafts([])");
			await poll(
				() => browser.evaluate<boolean>("window.draftClaimTest.restored.length === 1"),
				2000,
				"draft restored after retry",
			);
			const restored = await browser.evaluate<string[][]>("window.draftClaimTest.restored");
			assert.deepEqual(restored, [["queued draft"]]);
		});
	},
);

test(
	"s07-p2-visual-chat-draft-claim-loss: committed-but-response-dropped claim restores locally retained text when draft leaves live list",
	{ skip: !browserTests && "no Chromium binary" },
	async () => {
		await withFixturePage(async (browser) => {
			await browser.evaluate("window.draftClaimTest.setDrafts([{ id: 2, text: 'withdrawn prompt' }])");
			await browser.wait("window.draftClaimTest.claims.length === 1");
			// Server committed the deletion (draft leaves live list), but RPC response dropped and rejected locally.
			await browser.evaluate("window.draftClaimTest.setDrafts([])");
			await browser.evaluate("window.draftClaimTest.rejectClaim(0, 'response dropped')");
			await poll(
				() => browser.evaluate<boolean>("window.draftClaimTest.restored.length === 1"),
				2000,
				"locally retained draft restored after dropped response",
			);
			const restored = await browser.evaluate<string[][]>("window.draftClaimTest.restored");
			const errors = await browser.evaluate<string[]>("window.draftClaimTest.errors");
			assert.deepEqual(restored, [["withdrawn prompt"]]);
			assert.equal(errors.length, 1);
		});
	},
);

test(
	"s07-p2-visual-chat-draft-claim-loss: clean empty claim from another tab does not restore locally",
	{ skip: !browserTests && "no Chromium binary" },
	async () => {
		await withFixturePage(async (browser) => {
			await browser.evaluate("window.draftClaimTest.setDrafts([{ id: 3, text: 'claimed elsewhere' }])");
			await browser.wait("window.draftClaimTest.claims.length === 1");
			await browser.evaluate("window.draftClaimTest.resolveClaim(0, [])");
			await browser.evaluate("window.draftClaimTest.setDrafts([])");
			await browser.evaluate("new Promise((resolve) => setTimeout(resolve, 60))");
			const restored = await browser.evaluate<string[][]>("window.draftClaimTest.restored");
			const errors = await browser.evaluate<string[]>("window.draftClaimTest.errors");
			assert.deepEqual(restored, []);
			assert.deepEqual(errors, []);
		});
	},
);
