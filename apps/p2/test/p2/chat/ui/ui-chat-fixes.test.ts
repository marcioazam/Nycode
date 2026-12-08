import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import type { ConversationView } from "@nycode/durable";
import { Browser, browserTests } from "../../browser.ts";

async function withChatFixture(run: (browser: Browser) => Promise<void>): Promise<void> {
	const server = createServer((_request, response) => {
		response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
		response.end("<!doctype html><html><body></body></html>");
	});
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	const { port } = server.address() as AddressInfo;
	const browser = await Browser.start();
	try {
		await browser.metrics(900, 700);
		await browser.open(`http://127.0.0.1:${port}/`);
		await browser.loadFixture("ui/chat-fixes.ts");
		await run(browser);
	} finally {
		await browser.close();
		server.close();
	}
}

function userEntry(
	id: number,
	text: string,
	options: {
		author?: { kind: "owner" | "guest"; id: string; name: string };
		attachments?: { id: string; name: string; path: string; mimeType?: string }[];
	} = {},
): ConversationView["entries"][number] {
	return {
		id,
		conversationId: 1,
		kind: "app.user",
		data: {
			version: 1,
			text,
			author: options.author ?? { kind: "owner", id: "owner", name: "Alice" },
			attachments: options.attachments ?? [],
		},
		model: [{ role: "user", content: [{ type: "text", text }], timestamp: 1_700_000_000_000 + id }],
	} as unknown as ConversationView["entries"][number];
}

test(
	"S07G3R2-001: Clamped incoming message remeasures on layout width change and shows Show more",
	{ skip: !browserTests && "no Chromium binary" },
	async () => {
		await withChatFixture(async (browser) => {
			// Fits comfortably in < 12em at 800px width, overflows 12em when narrowed to 160px.
			const body = "This incoming message fits easily on a wide screen without clamping. ".repeat(6);
			const view: ConversationView = {
				conversation: 1,
				entries: [userEntry(1, body, { author: { kind: "guest", id: "g1", name: "Bob" } })],
				docs: {},
			} as unknown as ConversationView;
			await browser.evaluate(`window.chatFix.show(${JSON.stringify(view)})`);
			await browser.wait("document.querySelector('.incoming-body.clamped')");
			// Wide layout: does not overflow, so no Show more button.
			assert.equal(await browser.evaluate("document.querySelector('.incoming-more')"), null);
			// Narrow the container without changing text or remounting.
			await browser.evaluate("window.chatFix.setWidth(160)");
			await browser.wait("document.querySelector('.incoming-more')?.textContent === 'Show more'");
			// Clicking Show more expands the clamped body.
			await browser.evaluate("document.querySelector('.incoming-more').click()");
			await browser.wait("document.querySelector('.incoming-more')?.textContent === 'Show less'");
			assert.equal(await browser.evaluate("document.querySelector('.incoming-body.clamped')"), null);
		});
	},
);

test(
	"S07G3R2-002: concurrent revealEntry calls honor last-request-wins so a slow older reveal cannot hijack the scroll",
	{ skip: !browserTests && "no Chromium binary" },
	async () => {
		await withChatFixture(async (browser) => {
			const entries = Array.from({ length: 40 }, (_, i) =>
				userEntry(i + 100, `Message ${i + 100} ${"padding text ".repeat(12)}`),
			);
			const initialView: ConversationView = {
				conversation: 1,
				entries,
				docs: {},
			} as unknown as ConversationView;
			await browser.evaluate(`window.chatFix.show(${JSON.stringify(initialView)})`);
			await browser.wait("document.querySelectorAll('.row').length > 0");

			// Start slow reveal for entry 10 (not yet loaded), then newer reveal for entry 20 (also not yet loaded).
			await browser.evaluate(`(() => {
				window.__revealA = window.chatFix.startReveal(10);
				window.__revealB = window.chatFix.startReveal(20);
			})()`);

			// Load entry 20 first and resolve reveal B -> B wins and highlights/scrolls to entry 20.
			const with20: ConversationView = {
				conversation: 1,
				entries: [userEntry(20, "Target B"), ...entries],
				docs: {},
			} as unknown as ConversationView;
			await browser.evaluate(`window.chatFix.show(${JSON.stringify(with20)})`);
			await browser.evaluate("window.chatFix.finishReveal(20, true)");
			const resultB = await browser.evaluate<boolean>("window.__revealB");
			assert.equal(resultB, true);
			await browser.wait("Boolean(document.querySelector('[data-entry=\"20\"]')?.classList.contains('flash'))");

			// Now load entry 10 and resolve the older reveal A -> stale reveal A must NOT hijack scroll or return true.
			const with10And20: ConversationView = {
				conversation: 1,
				entries: [userEntry(10, "Stale Target A"), userEntry(20, "Target B"), ...entries],
				docs: {},
			} as unknown as ConversationView;
			await browser.evaluate(`window.chatFix.show(${JSON.stringify(with10And20)})`);
			await browser.evaluate("window.chatFix.finishReveal(10, true)");
			const resultA = await browser.evaluate<boolean>("window.__revealA");
			assert.equal(resultA, false);
			assert.equal(
				await browser.evaluate(
					"Boolean(document.querySelector('[data-entry=\"10\"]')?.classList.contains('flash'))",
				),
				false,
			);
		});
	},
);

test(
	"S07G3R2-003: attachment look-alikes not in the message attachments stay literal in display and copy output",
	{ skip: !browserTests && "no Chromium binary" },
	async () => {
		await withChatFixture(async (browser) => {
			const view: ConversationView = {
				conversation: 1,
				entries: [
					userEntry(1, "See ![real.png](attachment:real1) and ![other](attachment:unknown)", {
						attachments: [{ id: "real1", name: "real.png", path: "/tmp/real.png", mimeType: "image/png" }],
					}),
					userEntry(2, "Check [doc.txt](attachment:real2) and literal ![fake](attachment:unknown)", {
						author: { kind: "guest", id: "g1", name: "Bob" },
						attachments: [{ id: "real2", name: "doc.txt", path: "/tmp/doc.txt" }],
					}),
				],
				docs: {},
			} as unknown as ConversationView;
			await browser.evaluate(`window.chatFix.show(${JSON.stringify(view)})`);
			await browser.wait("document.querySelector('[data-entry=\"1\"] .bubble')");

			// Only the real attachment renders as a .message-ref chip; the unknown look-alike stays literal text.
			const chips = await browser.evaluate<string[]>(
				"[...document.querySelectorAll('[data-entry=\"1\"] .message-ref')].map((el) => el.textContent)",
			);
			assert.deepEqual(chips, ["real.png"]);
			const bubbleText = await browser.evaluate<string>(
				"document.querySelector('[data-entry=\"1\"] .bubble').textContent",
			);
			assert.ok(
				bubbleText.includes("![other](attachment:unknown)"),
				`expected literal look-alike in bubble, got: ${bubbleText}`,
			);

			// CopyButton converts only the real attachment to [real.png], preserving the unknown look-alike verbatim.
			await browser.evaluate("document.querySelector('[data-entry=\"1\"] .copy').click()");
			await browser.wait("window.chatFix.copied.length === 1");
			assert.equal(
				await browser.evaluate<string>("window.chatFix.copied[0]"),
				"See [real.png] and ![other](attachment:unknown)",
			);

			// Incoming message converts only known attachment IDs and does not turn unknown ones into [fake].
			const incomingText = await browser.evaluate<string>(
				"document.querySelector('[data-entry=\"2\"] .incoming-body').textContent",
			);
			assert.ok(incomingText.includes("[doc.txt]"), `expected known attachment label, got: ${incomingText}`);
			assert.equal(
				incomingText.includes("literal [fake]"),
				false,
				`unknown look-alike was rewritten to [fake]: ${incomingText}`,
			);
		});
	},
);
