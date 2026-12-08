// API-first web_search backends and content negotiation helpers for web_fetch (audit finding 18).
// Every request goes through the caller's fetch, which resolves, validates and pins each hop: an
// API backend gets the same anti-SSRF guard as a fetched page.

import type { HttpRequestInit } from "../_shared/web/web-transport.ts";

/** One search hit, as web_search prints it. */
interface BackendResult {
	title: string;
	url: string;
	snippet: string;
}

/** A configured REST search backend: how to ask and how to read the answer. */
export interface SearchBackend {
	name: "searxng" | "brave" | "tavily" | "exa";
	/**
	 * The admin-configured origin exempt from public-address validation (U02-EXT39-204), as the
	 * settings provider allows for its searxng endpoint: the env variable carries the same trust.
	 * Only this exact origin is exempt; redirects anywhere else stay validated and pinned.
	 */
	allowPrivateOrigin?: string;
	request(query: string, count: number): { url: string; init: HttpRequestInit };
	parse(json: unknown): BackendResult[];
}

type Env = Record<string, string | undefined>;

/**
 * The backend chosen by `NYCODE_WEB_SEARCH_BACKEND`, when its key (or URL for SearXNG) is set:
 * `searxng` (`NYCODE_SEARXNG_URL`, public instances only), `brave` (`BRAVE_API_KEY`),
 * `tavily` (`TAVILY_API_KEY`) or `exa` (`EXA_API_KEY`). Undefined otherwise.
 */
export function configuredSearchBackend(env: Env = process.env): SearchBackend | undefined {
	switch (env.NYCODE_WEB_SEARCH_BACKEND) {
		case "searxng":
			return env.NYCODE_SEARXNG_URL ? searxng(env.NYCODE_SEARXNG_URL) : undefined;
		case "brave":
			return env.BRAVE_API_KEY ? brave(env.BRAVE_API_KEY) : undefined;
		case "tavily":
			return env.TAVILY_API_KEY ? tavily(env.TAVILY_API_KEY) : undefined;
		case "exa":
			return env.EXA_API_KEY ? exa(env.EXA_API_KEY) : undefined;
		default:
			return undefined;
	}
}

const JSON_HEADERS = { Accept: "application/json" };

function searxng(baseUrl: string): SearchBackend {
	// A malformed URL fails at fetch time with its own error; it must not keep the
	// extension from loading, so the origin stays undefined and nothing is exempt.
	let origin: string | undefined;
	try {
		origin = new URL(baseUrl).origin;
	} catch {
		origin = undefined;
	}
	return {
		name: "searxng",
		...(origin !== undefined && origin !== "null" ? { allowPrivateOrigin: origin } : {}),
		request: (query) => ({
			url: `${baseUrl.replace(/\/+$/, "")}/search?format=json&q=${encodeURIComponent(query)}`,
			init: { method: "GET", headers: JSON_HEADERS },
		}),
		parse: (json) => rows(json, "results").map((r) => hit(r.title, r.url, r.content)),
	};
}

function brave(key: string): SearchBackend {
	return {
		name: "brave",
		request: (query, count) => ({
			url: `https://api.search.brave.com/res/v1/web/search?count=${count}&q=${encodeURIComponent(query)}`,
			init: { method: "GET", headers: { ...JSON_HEADERS, "X-Subscription-Token": key } },
		}),
		parse: (json) => rows((json as { web?: unknown })?.web, "results").map((r) => hit(r.title, r.url, r.description)),
	};
}

function tavily(key: string): SearchBackend {
	return {
		name: "tavily",
		request: (query, count) => ({
			url: "https://api.tavily.com/search",
			init: {
				method: "POST",
				headers: { ...JSON_HEADERS, "Content-Type": "application/json", Authorization: `Bearer ${key}` },
				body: JSON.stringify({ query, max_results: count }),
			},
		}),
		parse: (json) => rows(json, "results").map((r) => hit(r.title, r.url, r.content)),
	};
}

function exa(key: string): SearchBackend {
	return {
		name: "exa",
		request: (query, count) => ({
			url: "https://api.exa.ai/search",
			init: {
				method: "POST",
				headers: { ...JSON_HEADERS, "Content-Type": "application/json", "x-api-key": key },
				body: JSON.stringify({ query, numResults: count, contents: { text: { maxCharacters: 300 } } }),
			},
		}),
		parse: (json) => rows(json, "results").map((r) => hit(r.title, r.url, r.text)),
	};
}

// The API answer is wire input: read only string fields and skip anything else.
function rows(container: unknown, key: string): Record<string, unknown>[] {
	const list = (container as Record<string, unknown> | undefined)?.[key];
	return Array.isArray(list)
		? list.filter((row): row is Record<string, unknown> => !!row && typeof row === "object")
		: [];
}

function hit(title: unknown, url: unknown, snippet: unknown): BackendResult {
	const text = (value: unknown) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");
	return { title: text(title), url: text(url), snippet: text(snippet).slice(0, 300) };
}

/** The `<link rel="alternate" type="text/markdown" href>` of a page, resolved against its URL. */
export function markdownAlternate(html: string, pageUrl: string): string | undefined {
	for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
		if (!/\brel\s*=\s*["']?alternate\b/i.test(tag) || !/\btype\s*=\s*["']?text\/(x-)?markdown\b/i.test(tag)) continue;
		const href = /\bhref\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
		if (!href) continue;
		try {
			const target = new URL(href, pageUrl);
			if (target.protocol === "https:" || target.protocol === "http:") return target.href;
		} catch {
			// a malformed href is no alternate
		}
	}
	return undefined;
}

/** Markdown shorter than this from an HTML page is treated as an empty client-rendered shell. */
export const SPA_SHELL_MAX_CHARS = 200;

/** The site's `/llms.txt`, probed when a page rendered to (almost) nothing. */
export function llmsTxtUrl(pageUrl: string): string {
	return new URL("/llms.txt", pageUrl).href;
}
