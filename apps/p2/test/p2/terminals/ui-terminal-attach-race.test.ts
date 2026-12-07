import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { Browser, browserTests } from "../browser.ts";

async function withFixturePage(run: (browser: Browser) => Promise<void>): Promise<void> {
	const server = createServer((_request, response) => {
		response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
		response.end("<!doctype html><html><body></body></html>");
	});
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	const { port } = server.address() as AddressInfo;
	const browser = await Browser.start();
	try {
		await browser.metrics(900, 600);
		await browser.open(`http://127.0.0.1:${port}/`);
		await browser.loadFixture("panels/terminal-attach-race.ts");
		await browser.wait("window.termRace.sockets.length === 1 && window.termRace.sockets[0].readyState === 1");
		await run(browser);
	} finally {
		await browser.close();
		server.close();
	}
}

const termInfo = (id: string, index: number) => ({
	id,
	index,
	name: `Shell ${id}`,
	title: "",
	cols: 80,
	rows: 24,
	createdAt: index * 1000,
	exited: false,
});

test(
	"s07-p2-visual-term-attach-race: closed arriving while loadGhostty() is pending does not resurrect the closed terminal or leak VtTerminal",
	{ skip: !browserTests && "no Chromium binary" },
	async () => {
		await withFixturePage(async (browser) => {
			const termA = termInfo("term-a", 1);
			await browser.evaluate(`window.termRace.emitEvent({ type: 'list', terminals: [${JSON.stringify(termA)}] })`);
			await browser.evaluate(`window.termRace.emitEvent({ type: 'attached', terminal: ${JSON.stringify(termA)} })`);
			await browser.wait("window.termRace.wasmRequests === 1");
			// Terminal A closes before WASM finishes loading.
			await browser.evaluate(`window.termRace.emitEvent({ type: 'closed', terminalId: 'term-a' })`);
			await browser.evaluate("window.termRace.resolveWasm()");
			await browser.evaluate("new Promise((resolve) => setTimeout(resolve, 60))");
			const state = await browser.evaluate<{
				onTerminalCalls: string[];
				onEmptyCalls: number;
				allocated: number;
				freed: number;
				text: string;
			}>(
				`({
					onTerminalCalls: window.termRace.onTerminalCalls,
					onEmptyCalls: window.termRace.onEmptyCalls,
					allocated: window.termRace.allocated,
					freed: window.termRace.freed,
					text: document.body.textContent ?? '',
				})`,
			);
			assert.deepEqual(state.onTerminalCalls, []);
			assert.equal(state.onEmptyCalls >= 1, true);
			assert.equal(state.allocated - state.freed, 0);
			assert.equal(state.text.includes("Shell term-a"), false);
		});
	},
);

test(
	"s07-p2-visual-term-attach-race: unmounting/stopping while loadGhostty() is pending does not allocate or leak VtTerminal",
	{ skip: !browserTests && "no Chromium binary" },
	async () => {
		await withFixturePage(async (browser) => {
			const termA = termInfo("term-a", 1);
			await browser.evaluate(`window.termRace.emitEvent({ type: 'attached', terminal: ${JSON.stringify(termA)} })`);
			await browser.wait("window.termRace.wasmRequests === 1");
			// Unmount TerminalView (calls TerminalSession.stop()) before WASM finishes loading.
			await browser.evaluate("window.termRace.unmount()");
			await browser.wait("document.querySelector('#unmounted')");
			await browser.evaluate("window.termRace.resolveWasm()");
			await browser.evaluate("new Promise((resolve) => setTimeout(resolve, 60))");
			const state = await browser.evaluate<{
				onTerminalCalls: string[];
				allocated: number;
				freed: number;
			}>(
				`({
					onTerminalCalls: window.termRace.onTerminalCalls,
					allocated: window.termRace.allocated,
					freed: window.termRace.freed,
				})`,
			);
			assert.deepEqual(state.onTerminalCalls, []);
			assert.equal(state.allocated, 0);
			assert.equal(state.allocated - state.freed, 0);
		});
	},
);

test(
	"s07-p2-visual-term-attach-race: superseding attached(B) while attached(A) awaits loadGhostty() only attaches B",
	{ skip: !browserTests && "no Chromium binary" },
	async () => {
		await withFixturePage(async (browser) => {
			const termA = termInfo("term-a", 1);
			const termB = termInfo("term-b", 2);
			await browser.evaluate(`window.termRace.emitEvent({ type: 'attached', terminal: ${JSON.stringify(termA)} })`);
			await browser.wait("window.termRace.wasmRequests === 1");
			await browser.evaluate(`window.termRace.emitEvent({ type: 'attached', terminal: ${JSON.stringify(termB)} })`);
			await browser.evaluate("window.termRace.resolveWasm()");
			await browser.wait("window.termRace.onTerminalCalls.includes('term-b')");
			await browser.evaluate("new Promise((resolve) => setTimeout(resolve, 60))");
			const state = await browser.evaluate<{
				onTerminalCalls: string[];
				allocated: number;
				freed: number;
			}>(
				`({
					onTerminalCalls: window.termRace.onTerminalCalls,
					allocated: window.termRace.allocated,
					freed: window.termRace.freed,
				})`,
			);
			assert.deepEqual(state.onTerminalCalls, ["term-b"]);
			assert.equal(state.allocated, 1);
			assert.equal(state.freed, 0);
		});
	},
);
