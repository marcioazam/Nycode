// The app starts without its server once it was opened (public/sw.js keeps the page and its bundle files), and shows
// the conversation kept on the device (src/web/chat/conversation-cache.ts) with a usable composer.

import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { BACKGROUND_CONTEXT, follow } from "@p2/app/v1";
import { CHAT_PARTICIPANT, Chat } from "../../../plugins/chat/contract.ts";
import { Models } from "../../../plugins/models/contract.ts";
import { SESSIONS_OWNER, Sessions } from "../../../plugins/sessions/contract.ts";
import { Browser, browserTests, COMPOSER } from "../browser.ts";
import { type Fixture, holdWith, poll, startFixture, until } from "../helpers.ts";

describe("the app without its server", { skip: !browserTests }, () => {
	let fixture: Fixture | undefined;
	let browser: Browser;
	before(async () => {
		fixture = await startFixture({ web: true });
		browser = await Browser.start();
		await browser.signIn(fixture.owner);
	});
	after(async () => {
		await browser?.close();
		await fixture?.close();
	});

	it("starts from the service worker and shows the kept conversation", async () => {
		const server = fixture;
		assert.ok(server);
		const owner = server.browser();
		await owner
			.hold(Models, {}, BACKGROUND_CONTEXT)
			.setDefault({ provider: "faux", modelId: "faux-1", thinkingLevel: "off" }, BACKGROUND_CONTEXT);
		const session = await (await holdWith(owner, Sessions, {}, ...SESSIONS_OWNER)).create(
			{
				cwd: server.workspace,
				title: "Away",
			},
			BACKGROUND_CONTEXT,
		);
		const chat = await holdWith(owner, Chat, { session: session.id, conversation: 1 }, ...CHAT_PARTICIPANT);
		const stop = follow(chat.view, () => {});
		await chat.send({ text: "still here offline", requestId: "away" }, BACKGROUND_CONTEXT);
		await until(chat.view, (view) => JSON.stringify(view?.entries ?? []).includes("Echo: still here offline"));
		stop();
		chat.release();

		const origin = `http://127.0.0.1:${server.server.port}`;
		const page = `${origin}/s/${session.id}`;
		await browser.metrics(390, 844);
		await browser.open(page);
		await browser.wait(`document.querySelector('.messages')?.textContent.includes('Echo: still here offline')`);
		// The worker kept the page and the bundle it names; wait deterministically for the shell cache and IndexedDB.
		await poll(
			() =>
				browser.evaluate<boolean>(`(async () => {
					const shell = await (await caches.open('p2-app-shell')).match('/');
					if (!shell) return false;
					const script = /src="(\\/_chord\\/web\\/base\\.[^"]+)"/.exec(await shell.text())?.[1];
					if (!script || !(await caches.match(script))) return false;
					const dbs = await indexedDB.databases();
					if (!dbs.some((info) => info.name === 'p2-conversations' && info.version === 2)) return false;
					const db = await new Promise((resolve) => {
						const req = indexedDB.open('p2-conversations', 2);
						req.onsuccess = () => resolve(req.result);
						req.onerror = () => resolve(null);
					});
					if (!db) return false;
					try {
						if (!db.objectStoreNames.contains('kept')) return false;
						const kept = await new Promise((resolve) => {
							const req = db.transaction('kept').objectStore('kept').get(${JSON.stringify(`${session.id}#1`)});
							req.onsuccess = () => resolve(req.result);
							req.onerror = () => resolve(null);
						});
						return JSON.stringify(kept?.view?.entries ?? []).includes('Echo: still here offline');
					} finally {
						db.close();
					}
				})()`),
			"service worker shell and conversation cache",
		);

		// The server is gone: the app still opens, with the conversation and a composer, and says it is offline.
		await server.close();
		fixture = undefined;
		await browser.open(page);
		await browser.wait(`Boolean(document.querySelector('.offline'))`);
		await browser.wait(`document.querySelector('.messages')?.textContent.includes('Echo: still here offline')`);
		assert.ok(await browser.evaluate<boolean>(`Boolean(document.querySelector('${COMPOSER}'))`));

		// Direct offline navigation to /new must also receive the cached app shell (mirrors src/hosts/web.ts PAGE).
		await browser.open(`${origin}/new`);
		await browser.wait(`Boolean(document.querySelector('.offline'))`);
		assert.equal(await browser.evaluate<string>("location.pathname"), "/new");
	});
});
