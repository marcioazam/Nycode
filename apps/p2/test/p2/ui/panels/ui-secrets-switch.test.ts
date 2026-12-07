import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { Browser, browserTests } from "../../browser.ts";

async function withFixturePage(run: (browser: Browser) => Promise<void>): Promise<void> {
	const server = createServer((_request, response) => {
		response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
		response.end("<!doctype html><html><body></body></html>");
	});
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	const { port } = server.address() as AddressInfo;
	const browser = await Browser.start();
	try {
		await browser.metrics(640, 800);
		await browser.open(`http://127.0.0.1:${port}/`);
		await browser.loadFixture("ui/secrets-section.ts");
		await run(browser);
	} finally {
		await browser.close();
		server.close();
	}
}

test(
	"S07R3-6: switching sandboxes immediately clears previous secret list and edit draft and ignores stale list responses",
	{ skip: !browserTests && "no Chromium binary" },
	async () => {
		await withFixturePage(async (browser) => {
			// Wait for box-a list() call and resolve it with SECRET_A.
			await browser.wait("window.secretsTest.lists.length === 1 && window.secretsTest.lists[0].sandbox === 'box-a'");
			await browser.evaluate(
				"window.secretsTest.resolveList(0, [{ name: 'SECRET_A', hosts: ['a.example.com'], setAt: Date.now() }])",
			);
			await browser.wait("document.querySelector('.sandbox-secrets')?.textContent.includes('SECRET_A')");
			// Open edit draft for SECRET_A.
			await browser.evaluate("document.querySelector('.sandbox-secrets button.row-button').click()");
			await browser.wait("document.querySelector('.sandbox-secrets form.env-form')");
			assert.equal(
				await browser.evaluate<boolean>(
					"document.querySelector('.sandbox-secrets form.env-form').textContent.includes('SECRET_A')",
				),
				true,
			);
			// Switch to box-b while box-b's list() is still pending.
			await browser.evaluate("window.secretsTest.setSandbox('box-b')");
			await browser.wait("window.secretsTest.lists.length === 2 && window.secretsTest.lists[1].sandbox === 'box-b'");
			// Neither box-a's list nor box-a's edit draft may appear under box-b.
			assert.equal(
				await browser.evaluate<boolean>(
					"document.querySelector('.sandbox-secrets').textContent.includes('SECRET_A')",
				),
				false,
			);
			assert.equal(
				await browser.evaluate<boolean>("Boolean(document.querySelector('.sandbox-secrets form.env-form'))"),
				false,
			);
			// Now test out-of-order responses: switch back to box-a (call #2), then quickly to box-b (call #3).
			await browser.evaluate("window.secretsTest.setSandbox('box-a')");
			await browser.wait("window.secretsTest.lists.length === 3 && window.secretsTest.lists[2].sandbox === 'box-a'");
			await browser.evaluate("window.secretsTest.setSandbox('box-b')");
			await browser.wait("window.secretsTest.lists.length === 4 && window.secretsTest.lists[3].sandbox === 'box-b'");
			// Resolve box-b (call #3) first, then stale box-a (call #2) second.
			await browser.evaluate(
				"window.secretsTest.resolveList(3, [{ name: 'SECRET_B', hosts: ['b.example.com'], setAt: Date.now() }])",
			);
			await browser.wait("document.querySelector('.sandbox-secrets').textContent.includes('SECRET_B')");
			await browser.evaluate(
				"window.secretsTest.resolveList(2, [{ name: 'STALE_A', hosts: ['a.example.com'], setAt: Date.now() }])",
			);
			// Give microtasks a turn, then verify box-b's list is NOT overwritten by stale box-a response.
			await browser.evaluate("new Promise((resolve) => setTimeout(resolve, 50))");
			const text = await browser.evaluate<string>("document.querySelector('.sandbox-secrets').textContent");
			assert.equal(text.includes("SECRET_B"), true);
			assert.equal(text.includes("STALE_A"), false);
		});
	},
);
