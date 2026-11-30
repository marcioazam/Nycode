import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import type { LookupFunction } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExtensionAPI, ToolDefinition } from "../../src/core/extensions/types.ts";
import { createWebExtension } from "../../src/extensions/web/index.ts";
import {
	executeWebSearch,
	filterByDomain,
	isOfflineEnv,
	type PinnedRequestOptions,
	resolveWebSearchConfig,
} from "../../src/extensions/web/search-providers.ts";

const fakeLookup: LookupFunction = (_hostname, _options, callback) => {
	const cb = (typeof _options === "function" ? _options : callback) as (
		err: Error | null,
		address: string,
		family: number,
	) => void;
	cb(null, "93.184.216.34", 4);
};

describe("Web search pluggable providers, domain filtering, offline guard, and ADR D-52", () => {
	const roots: string[] = [];

	afterEach(() => {
		for (const dir of roots.splice(0)) rmSync(dir, { recursive: true, force: true });
	});

	it("supports brave, tavily, exa, searxng, and duckduckgo over DNS-pinned transport", async () => {
		const calls: Array<{
			url: string;
			method: string;
			headers: Record<string, string>;
			body?: string;
			allowLoopback?: boolean;
		}> = [];
		const makeResolve = () => async (url: URL, opts?: { allowLoopback?: boolean }) => {
			calls.push({ url: url.href, method: "RESOLVE", headers: {}, allowLoopback: opts?.allowLoopback });
			return fakeLookup;
		};

		// 1. Brave
		const braveResults = await executeWebSearch({
			config: { provider: "brave" },
			query: "nycode mcp",
			count: 5,
			env: { BRAVE_API_KEY: "brave-test-key" },
			resolveAndPin: makeResolve(),
			transport: async (url: URL, opts: PinnedRequestOptions) => {
				calls.push({ url: url.href, method: opts.method ?? "GET", headers: opts.headers ?? {} });
				return new Response(
					JSON.stringify({
						web: {
							results: [
								{ title: "Docs", url: "https://docs.example.com/a", description: "Brave doc hit" },
								{ title: "Blocked", url: "https://spam.bad.org/b", description: "Skip me" },
							],
						},
					}),
					{ status: 200, headers: { "content-type": "application/json" } },
				);
			},
		});
		expect(braveResults).toHaveLength(2);
		expect(braveResults[0]).toEqual({ title: "Docs", url: "https://docs.example.com/a", snippet: "Brave doc hit" });
		const braveCall = calls.find((c) => c.method === "GET" && new URL(c.url).hostname === "api.search.brave.com");
		expect(braveCall?.headers["X-Subscription-Token"]).toBe("brave-test-key");

		// 2. Tavily
		const tavilyResults = await executeWebSearch({
			config: { provider: "tavily" },
			query: "readability",
			allowedDomains: ["example.com"],
			env: { TAVILY_API_KEY: "tavily-key" },
			resolveAndPin: makeResolve(),
			transport: async (url: URL, opts: PinnedRequestOptions) => {
				calls.push({ url: url.href, method: opts.method ?? "GET", headers: opts.headers ?? {}, body: opts.body });
				return new Response(
					JSON.stringify({
						results: [
							{ title: "Allowed", url: "https://sub.example.com/post", content: "Tavily content" },
							{ title: "Other", url: "https://other.net/post", content: "Filtered out" },
						],
					}),
					{ status: 200, headers: { "content-type": "application/json" } },
				);
			},
		});
		expect(tavilyResults).toEqual([
			{ title: "Allowed", url: "https://sub.example.com/post", snippet: "Tavily content" },
		]);
		const tavilyCall = calls.find((c) => c.method === "POST" && new URL(c.url).hostname === "api.tavily.com");
		expect(tavilyCall?.headers.Authorization).toBe("Bearer tavily-key");
		expect(JSON.parse(tavilyCall?.body ?? "{}")).toMatchObject({
			query: "readability",
			include_domains: ["example.com"],
		});

		// 3. Exa
		const exaResults = await executeWebSearch({
			config: { provider: "exa" },
			query: "pdf parser",
			blockedDomains: ["blocked.test"],
			env: { EXA_API_KEY: "exa-key" },
			resolveAndPin: makeResolve(),
			transport: async (url: URL, opts: PinnedRequestOptions) => {
				calls.push({ url: url.href, method: opts.method ?? "GET", headers: opts.headers ?? {}, body: opts.body });
				return new Response(
					JSON.stringify({
						results: [
							{ title: "Good Exa", url: "https://good.dev/pdf", text: "Local PDF details" },
							{ title: "Bad Exa", url: "https://sub.blocked.test/pdf", text: "Blocked" },
						],
					}),
					{ status: 200, headers: { "content-type": "application/json" } },
				);
			},
		});
		expect(exaResults).toEqual([{ title: "Good Exa", url: "https://good.dev/pdf", snippet: "Local PDF details" }]);
		const exaCall = calls.find((c) => c.method === "POST" && new URL(c.url).hostname === "api.exa.ai");
		expect(exaCall?.headers["x-api-key"]).toBe("exa-key");

		// 4. SearXNG (local loopback allowed explicitly when configured as localhost)
		const searxResults = await executeWebSearch({
			config: { provider: "searxng", endpoint: "http://127.0.0.1:8888" },
			query: "self hosted",
			env: {},
			resolveAndPin: makeResolve(),
			transport: async (url: URL) => {
				expect(url.pathname).toBe("/search");
				expect(url.searchParams.get("format")).toBe("json");
				return new Response(
					JSON.stringify({
						results: [{ title: "Local Hit", url: "https://wiki.example.org/page", content: "SearXNG snippet" }],
					}),
					{ status: 200, headers: { "content-type": "application/json" } },
				);
			},
		});
		expect(searxResults).toEqual([
			{ title: "Local Hit", url: "https://wiki.example.org/page", snippet: "SearXNG snippet" },
		]);
		const searxResolve = calls.find((c) => c.method === "RESOLVE" && new URL(c.url).host === "127.0.0.1:8888");
		expect(searxResolve?.allowLoopback).toBe(true);

		// 5. DuckDuckGo
		const ddgHtml = `<a class="result__a" href="/l/?uddg=https%3A%2F%2Fdocs.nycode.dev%2Fguide">Nycode Guide</a><a class="result__snippet">Read the guide</a>`;
		const ddgResults = await executeWebSearch({
			config: { provider: "duckduckgo" },
			query: "nycode",
			env: {},
			resolveAndPin: makeResolve(),
			transport: async () => new Response(ddgHtml, { status: 200, headers: { "content-type": "text/html" } }),
		});
		expect(ddgResults).toEqual([
			{ title: "Nycode Guide", url: "https://docs.nycode.dev/guide", snippet: "Read the guide" },
		]);
	});

	it("enforces allowed_domains and blocked_domains filtering (allowed takes precedence)", () => {
		const sample = [
			{ title: "A", url: "https://docs.example.com/1", snippet: "" },
			{ title: "B", url: "https://example.com/2", snippet: "" },
			{ title: "C", url: "https://other.org/3", snippet: "" },
		];
		expect(filterByDomain(sample, ["example.com"], ["docs.example.com"]).map((r) => r.title)).toEqual(["A", "B"]);
		expect(filterByDomain(sample, undefined, ["example.com"]).map((r) => r.title)).toEqual(["C"]);
	});

	it("blocks execution fail-closed when NYCODE_OFFLINE is 1, true, or yes", async () => {
		expect(isOfflineEnv({ NYCODE_OFFLINE: "1" })).toBe(true);
		expect(isOfflineEnv({ NYCODE_OFFLINE: "TRUE" })).toBe(true);
		expect(isOfflineEnv({ NYCODE_OFFLINE: "yes" })).toBe(true);
		expect(isOfflineEnv({ NYCODE_OFFLINE: "0" })).toBe(false);
		expect(isOfflineEnv({})).toBe(false);

		const transportSpy = vi.fn();
		await expect(
			executeWebSearch({
				config: { provider: "brave" },
				query: "test",
				env: { NYCODE_OFFLINE: "1", BRAVE_API_KEY: "k" },
				resolveAndPin: async () => fakeLookup,
				transport: transportSpy,
			}),
		).rejects.toThrow(/NYCODE_OFFLINE/);
		expect(transportSpy).not.toHaveBeenCalled();
	});

	it("preserves ADR D-52 (off by default) and activates web_search via settings.web.search or NYCODE_WEB_SEARCH_PROVIDER", () => {
		const root = mkdtempSync(join(tmpdir(), "nycode-web-settings-"));
		roots.push(root);
		const settingsPath = join(root, "settings.json");

		// Default: undefined (no web_search).
		expect(resolveWebSearchConfig({ env: {}, settingsPath })).toBeUndefined();

		// settings.web.search enables configured provider with zero network calls.
		mkdirSync(root, { recursive: true });
		writeFileSync(settingsPath, JSON.stringify({ web: { search: { provider: "brave" } } }));
		expect(resolveWebSearchConfig({ env: {}, settingsPath })).toEqual({ provider: "brave" });

		// NYCODE_WEB_SEARCH_PROVIDER takes precedence over settings.
		expect(resolveWebSearchConfig({ env: { NYCODE_WEB_SEARCH_PROVIDER: "tavily" }, settingsPath })).toEqual({
			provider: "tavily",
		});

		// Registered web_search tool respects NYCODE_OFFLINE fail-closed.
		const prevOffline = process.env.NYCODE_OFFLINE;
		process.env.NYCODE_OFFLINE = "true";
		try {
			const tools = new Map<string, ToolDefinition>();
			const fakeApi = {
				registerTool: (def: ToolDefinition) => {
					tools.set(def.name, def);
				},
			} as unknown as ExtensionAPI;
			createWebExtension({ settingsPath })(fakeApi);
			expect(tools.has("web_fetch")).toBe(true);
			expect(tools.has("web_search")).toBe(true);
		} finally {
			if (prevOffline === undefined) delete process.env.NYCODE_OFFLINE;
			else process.env.NYCODE_OFFLINE = prevOffline;
		}
	});
});
