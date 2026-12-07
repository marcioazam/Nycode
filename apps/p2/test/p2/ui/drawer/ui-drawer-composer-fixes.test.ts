import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { Browser, browserTests } from "../../browser.ts";

async function withFixture(mode: string, run: (browser: Browser) => Promise<void>): Promise<void> {
	const server = createServer((_request, response) => {
		response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
		response.end("<!doctype html><html><body></body></html>");
	});
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	const { port } = server.address() as AddressInfo;
	const browser = await Browser.start();
	try {
		await browser.metrics(900, 700);
		await browser.open(`http://127.0.0.1:${port}/?mode=${mode}`);
		await browser.loadFixture("ui/drawer-composer-fixes.ts");
		await run(browser);
	} finally {
		await browser.close();
		server.close();
	}
}

test(
	"S07R1-4: DrawerPage smooth auto-scroll does not drop follow mode mid-animation, while user upward scroll pauses it",
	{ skip: !browserTests },
	async () => {
		await withFixture("drawer", async (browser) => {
			await browser.wait(`Boolean(document.querySelector(".el-drawer-page"))`);

			// Scroll to bottom initially (instant).
			await browser.evaluate(`(() => {
				const page = document.querySelector(".el-drawer-page");
				page.scrollTo({ top: page.scrollHeight, behavior: "instant" });
			})()`);
			await browser.wait(`(() => {
				const page = document.querySelector(".el-drawer-page");
				return page.scrollHeight - page.clientHeight - page.scrollTop < 2;
			})()`);

			// Append a tall block (600px >> END=96px) to start a smooth auto-scroll.
			await browser.evaluate(`window.drawerTest.append(600)`);
			// Wait until smooth scroll has emitted an intermediate scroll event while still > 96px from the end.
			await browser.wait(`window.drawerTest.scrollEvents.some((e) => e.remaining > 96)`);

			// While mid-smooth-scroll (remaining > 96), append another 600px block.
			await browser.evaluate(`window.drawerTest.append(600)`);
			// Wait for smooth scroll to settle, then verify it reached the newest bottom.
			await browser.evaluate(`new Promise((resolve) => setTimeout(resolve, 700))`);
			const afterBurst = await browser.evaluate<{ top: number; max: number; remaining: number }>(`(() => {
				const page = document.querySelector(".el-drawer-page");
				const max = page.scrollHeight - page.clientHeight;
				return { top: page.scrollTop, max, remaining: max - page.scrollTop };
			})()`);
			assert.ok(
				afterBurst.remaining < 4,
				`DrawerPage should still auto-scroll to newest bottom after mid-animation updates, remaining=${afterBurst.remaining} (top=${afterBurst.top}, max=${afterBurst.max})`,
			);

			// One more append after settling should also follow to the bottom.
			await browser.evaluate(`window.drawerTest.append(400)`);
			await browser.evaluate(`new Promise((resolve) => setTimeout(resolve, 600))`);
			const afterSecond = await browser.evaluate<number>(`(() => {
				const page = document.querySelector(".el-drawer-page");
				return page.scrollHeight - page.clientHeight - page.scrollTop;
			})()`);
			assert.ok(afterSecond < 4, `DrawerPage should keep following after settling, remaining=${afterSecond}`);

			// Now simulate user scrolling upward away from the end -> auto-follow must stop.
			await browser.evaluate(`(() => {
				const page = document.querySelector(".el-drawer-page");
				page.dispatchEvent(new WheelEvent("wheel", { deltaY: -120, bubbles: true }));
				page.scrollTo({ top: 100, behavior: "instant" });
			})()`);
			await browser.wait(`document.querySelector(".el-drawer-page").scrollTop === 100`);

			await browser.evaluate(`window.drawerTest.append(400)`);
			await browser.evaluate(`new Promise((resolve) => setTimeout(resolve, 300))`);
			const afterUserScrollUp = await browser.evaluate<number>(
				`document.querySelector(".el-drawer-page").scrollTop`,
			);
			assert.equal(afterUserScrollUp, 100, "DrawerPage must stay paused after user scrolls up");
		});
	},
);

test(
	"S07R3-9: image preview object URLs are revoked on removal, settled send, and unmount, but kept on refused send restore",
	{ skip: !browserTests },
	async () => {
		await withFixture("composer", async (browser) => {
			await browser.wait(`document.querySelector(".file-count")?.textContent === "0"`);

			// 1. Pick an image and remove/clear it -> its exact preview URL must be revoked.
			await browser.evaluate(`window.composerTest.pickImage("one.png")`);
			await browser.wait(`window.composerTest.files().length === 1`);
			const [firstUrl] = await browser.evaluate<string[]>(`window.composerTest.created`);
			assert.ok(firstUrl, "expected a preview URL for picked image");

			await browser.evaluate(`window.composerTest.clearFiles()`);
			await browser.wait(`window.composerTest.files().length === 0`);
			await browser.evaluate(`new Promise((resolve) => requestAnimationFrame(() => resolve()))`);
			const revokedAfterClear = await browser.evaluate<string[]>(`window.composerTest.revoked`);
			assert.deepEqual(revokedAfterClear, [firstUrl], "clearing picked image must revoke its preview URL");

			// 2. Pick an image, send through Outbox with server refusal -> restored to composer, URL NOT revoked!
			await browser.evaluate(`window.composerTest.pickImage("two.png")`);
			await browser.wait(`window.composerTest.files().length === 1`);
			const secondUrl = await browser.evaluate<string>(`window.composerTest.created[1]`);

			await browser.evaluate(`window.composerTest.sendThroughOutbox(true)`);
			await browser.wait(`window.composerTest.files().length === 1`);
			await browser.evaluate(`new Promise((resolve) => requestAnimationFrame(() => resolve()))`);
			const revokedAfterRefuse = await browser.evaluate<string[]>(`window.composerTest.revoked`);
			assert.equal(
				revokedAfterRefuse.includes(secondUrl),
				false,
				"refused send that restores file into composer must NOT revoke its preview URL",
			);

			// 3. Re-send the restored image, server accepts, transcript settles -> URL must be revoked!
			await browser.evaluate(`window.composerTest.sendThroughOutbox(false)`);
			await browser.wait(`window.composerTest.files().length === 0`);
			await browser.evaluate(`new Promise((resolve) => setTimeout(resolve, 50))`);
			await browser.evaluate(`window.composerTest.settleOutbox()`);
			const revokedAfterSettle = await browser.evaluate<string[]>(`window.composerTest.revoked`);
			assert.equal(
				revokedAfterSettle.includes(secondUrl),
				true,
				"settling a sent message must revoke its image preview URL",
			);

			// 4. Pick an image and unmount ComposerState -> URL must be revoked!
			await browser.evaluate(`window.composerTest.pickImage("three.png")`);
			await browser.wait(`window.composerTest.files().length === 1`);
			const thirdUrl = await browser.evaluate<string>(`window.composerTest.created[2]`);
			await browser.evaluate(`window.composerTest.unmount()`);
			await browser.wait(`document.querySelector(".file-count") === null`);
			const revokedAfterUnmount = await browser.evaluate<string[]>(`window.composerTest.revoked`);
			assert.equal(
				revokedAfterUnmount.includes(thirdUrl),
				true,
				"unmounting ComposerState must revoke remaining image preview URLs",
			);
		});
	},
);
