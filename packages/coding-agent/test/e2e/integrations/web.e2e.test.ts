// web: with NYCODE_OFFLINE=1 (the suite's rule) web_fetch makes no request and web_search is not offered.
// The happy path against a local server is not reachable by design: web_fetch upgrades http to https and refuses
// private addresses, and web_search only registers online (see the matrix note in the lane handback).
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { runCli } from "../support/cli.ts";
import { type FakeLlm, reply, startFakeLlm, toolCall, toolNames, toolResults } from "../support/fake-llm.ts";
import { createSandbox, type Sandbox } from "../support/sandbox.ts";

let llm: FakeLlm;
let box: Sandbox;
let site: Server;
let hits: string[];
let siteUrl: string;

beforeEach(async () => {
	llm = await startFakeLlm();
	// web_fetch is the tool under test: harness.headless.parity drops it from -p runs, so it is off here
	box = createSandbox({ llm, settings: { harness: { headless: { parity: false } } } });
	hits = [];
	site = createServer((req, res) => {
		hits.push(`${req.method} ${req.url}`);
		res.writeHead(200, { "content-type": "text/html" });
		res.end("<html><body><h1>LOCAL-PAGE-HEADING</h1></body></html>");
	});
	await new Promise<void>((resolve) => site.listen(0, "127.0.0.1", resolve));
	siteUrl = `http://127.0.0.1:${(site.address() as AddressInfo).port}`;
});

afterEach(async () => {
	box.cleanup();
	await llm.close();
	await new Promise<void>((resolve) => site.close(() => resolve()));
});

describe("web under NYCODE_OFFLINE=1", () => {
	test("web_fetch answers that it is off and never reaches the server", async () => {
		llm.script(toolCall("web_fetch", { url: `${siteUrl}/page` }), reply("FETCH-DONE"));
		const run = await runCli(box, ["--tools", "web_fetch", "-p", "fetch it"]);
		expect(run.code, run.stderr).toBe(0);
		expect(run.stdout).toContain("FETCH-DONE");
		const [first, second] = llm.turns();
		expect(first && toolNames(first)).toContain("web_fetch");
		expect(second && toolResults(second).join("\n")).toContain("web_fetch is off: NYCODE_OFFLINE is set.");
		expect(second && toolResults(second).join("\n")).not.toContain("LOCAL-PAGE-HEADING");
		expect(hits).toEqual([]);
	});

	test("web_fetch refuses a non-http URL before anything else", async () => {
		llm.script(toolCall("web_fetch", { url: "file:///etc/hostname" }), reply("SCHEME-DONE"));
		const run = await runCli(box, ["--tools", "web_fetch", "-p", "fetch it"]);
		expect(run.code, run.stderr).toBe(0);
		const [, second] = llm.turns();
		expect(second && toolResults(second).join("\n")).toContain("Only http(s) URLs are supported.");
	});

	test("a configured SearXNG endpoint does not make web_search appear offline", async () => {
		llm.script(reply("NO-SEARCH"));
		const run = await runCli(box, ["--tools", "web_fetch,tool_search", "-p", "hello"], {
			env: { SEARXNG_URL: siteUrl },
		});
		expect(run.code, run.stderr).toBe(0);
		const [first] = llm.turns();
		expect(first && toolNames(first)).not.toContain("web_search");
		expect(hits).toEqual([]);
	});
});
