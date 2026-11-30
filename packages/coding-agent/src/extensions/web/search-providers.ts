/**
 * Pluggable web search adapters (`brave`, `tavily`, `exa`, `searxng`, `duckduckgo`) over
 * nycode's DNS-pinned HTTP transport, with fail-closed `NYCODE_OFFLINE` gating and domain
 * filtering (`allowed_domains` / `blocked_domains`).
 */

import { existsSync, readFileSync } from "node:fs";
import { request as httpRequest, type IncomingHttpHeaders } from "node:http";
import { request as httpsRequest } from "node:https";
import type { LookupFunction } from "node:net";
import { Readable } from "node:stream";
import { removeTags } from "../_shared/web/html-markdown.ts";
import { httpFetch } from "../_shared/web/web-transport.ts";

export type SearchProviderId = "brave" | "tavily" | "exa" | "searxng" | "duckduckgo";

export const SEARCH_PROVIDER_IDS: readonly SearchProviderId[] = ["brave", "tavily", "exa", "searxng", "duckduckgo"];

export interface WebSearchConfig {
	readonly provider: SearchProviderId;
	readonly endpoint?: string;
	readonly apiKeyEnv?: string;
}

export interface SearchResult {
	readonly title: string;
	readonly url: string;
	readonly snippet: string;
}

export interface PinnedRequestOptions {
	readonly method?: "GET" | "POST";
	readonly headers?: Record<string, string>;
	readonly body?: string;
	readonly signal: AbortSignal;
	readonly lookup: LookupFunction;
	readonly userAgent: string;
}

export type SearchTransport = (url: URL, options: PinnedRequestOptions) => Promise<Response>;

export interface ExecuteWebSearchOptions {
	readonly config: WebSearchConfig;
	readonly query: string;
	readonly count?: number;
	readonly allowedDomains?: readonly string[];
	readonly blockedDomains?: readonly string[];
	readonly signal?: AbortSignal;
	readonly env?: NodeJS.ProcessEnv;
	readonly userAgent?: string;
	/** Resolves and pins DNS for each outbound URL. `allowLoopback` is only true for user-configured SearXNG. */
	readonly resolveAndPin: (url: URL, options?: { allowLoopback?: boolean }) => Promise<LookupFunction>;
	/** Optional transport override (defaults to DNS-pinned `httpFetch` / `pinnedHttpRequest`). */
	readonly transport?: SearchTransport;
}

const DEFAULT_USER_AGENT = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) nycode-web/0.1";
const SEARCH_TIMEOUT_MS = 20_000;
const SEARCH_MAX_BYTES = 512 * 1024;
const NULL_BODY_STATUSES = new Set([101, 103, 204, 205, 304]);

const DEFAULT_ENDPOINTS: Readonly<Record<SearchProviderId, string>> = {
	brave: "https://api.search.brave.com/res/v1/web/search",
	tavily: "https://api.tavily.com/search",
	exa: "https://api.exa.ai/search",
	searxng: "",
	duckduckgo: "https://html.duckduckgo.com/html/?q=",
};

const DEFAULT_API_KEY_ENV: Readonly<Partial<Record<SearchProviderId, string>>> = {
	brave: "BRAVE_API_KEY",
	tavily: "TAVILY_API_KEY",
	exa: "EXA_API_KEY",
};

const ENTITIES: Record<string, string> = {
	"&amp;": "&",
	"&lt;": "<",
	"&gt;": ">",
	"&quot;": '"',
	"&#x27;": "'",
	"&#39;": "'",
	"&nbsp;": " ",
};

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isSearchProviderId(value: unknown): value is SearchProviderId {
	return typeof value === "string" && (SEARCH_PROVIDER_IDS as readonly string[]).includes(value);
}

/** Fail-closed offline check: true when `NYCODE_OFFLINE` is `"1"`, `"true"`, or `"yes"`. */
export function isOfflineEnv(env: NodeJS.ProcessEnv = process.env): boolean {
	const raw = env.NYCODE_OFFLINE?.trim().toLowerCase();
	return raw === "1" || raw === "true" || raw === "yes";
}

function readSearchConfigFromSettings(settingsPath: string): WebSearchConfig | undefined {
	if (!existsSync(settingsPath)) return undefined;
	try {
		const parsed: unknown = JSON.parse(readFileSync(settingsPath, "utf8"));
		if (!isRecord(parsed) || !isRecord(parsed.web) || !isRecord(parsed.web.search)) return undefined;
		const search = parsed.web.search;
		if (!isSearchProviderId(search.provider)) return undefined;
		return {
			provider: search.provider,
			...(typeof search.endpoint === "string" && search.endpoint.trim() ? { endpoint: search.endpoint.trim() } : {}),
			...(typeof search.apiKeyEnv === "string" && search.apiKeyEnv.trim()
				? { apiKeyEnv: search.apiKeyEnv.trim() }
				: {}),
		};
	} catch {
		return undefined;
	}
}

/**
 * Resolve the configured web search provider with zero network requests.
 * Returns `undefined` in a default session where neither `NYCODE_WEB_SEARCH_PROVIDER`,
 * `settings.web.search`, nor `NYCODE_KEEP_WEB_SEARCH=1` is set (preserving ADR D-52).
 */
export function resolveWebSearchConfig(
	options: { readonly env?: NodeJS.ProcessEnv; readonly settingsPath?: string } = {},
): WebSearchConfig | undefined {
	const env = options.env ?? process.env;
	const fromEnv = env.NYCODE_WEB_SEARCH_PROVIDER?.trim().toLowerCase();
	if (isSearchProviderId(fromEnv)) {
		return {
			provider: fromEnv,
			...(env.NYCODE_WEB_SEARCH_ENDPOINT?.trim() ? { endpoint: env.NYCODE_WEB_SEARCH_ENDPOINT.trim() } : {}),
			...(env.NYCODE_WEB_SEARCH_API_KEY_ENV?.trim() ? { apiKeyEnv: env.NYCODE_WEB_SEARCH_API_KEY_ENV.trim() } : {}),
		};
	}
	if (options.settingsPath) {
		const fromSettings = readSearchConfigFromSettings(options.settingsPath);
		if (fromSettings) return fromSettings;
	}
	if (env.NYCODE_KEEP_WEB_SEARCH === "1") {
		return { provider: "duckduckgo" };
	}
	return undefined;
}

export function decodeEntities(text: string): string {
	return text.replace(/&(?:amp|lt|gt|quot|#x27|#39|nbsp);/g, (m) => ENTITIES[m] ?? m);
}

export function stripTags(html: string): string {
	return decodeEntities(removeTags(html)).replace(/\s+/g, " ").trim();
}

/** Resolve DuckDuckGo's redirect links (`/l/?uddg=<encoded>`) to the target URL. */
export function resolveResultUrl(href: string): string {
	const match = /[?&]uddg=([^&]+)/.exec(href);
	if (match) {
		try {
			return decodeURIComponent(match[1]);
		} catch {
			return href;
		}
	}
	return href.startsWith("//") ? `https:${href}` : href;
}

/**
 * Keep results whose host matches an allowed domain (or is not blocked). A domain matches the host
 * itself or any subdomain of it; when both lists are provided, `allowed` takes precedence.
 */
export function filterByDomain(
	results: readonly SearchResult[],
	allowed: readonly string[] | undefined,
	blocked: readonly string[] | undefined,
): SearchResult[] {
	const hostOf = (url: string): string => {
		try {
			return new URL(url).hostname.toLowerCase();
		} catch {
			return "";
		}
	};
	const matches = (host: string, domain: string): boolean => {
		const d = domain.toLowerCase().replace(/^\.+/, "");
		return d.length > 0 && (host === d || host.endsWith(`.${d}`));
	};
	let out = [...results];
	if (allowed && allowed.length > 0) out = out.filter((r) => allowed.some((d) => matches(hostOf(r.url), d)));
	else if (blocked && blocked.length > 0) out = out.filter((r) => !blocked.some((d) => matches(hostOf(r.url), d)));
	return out;
}

function isDuckDuckGoAdUrl(rawUrl: string): boolean {
	try {
		const parsed = new URL(rawUrl);
		const host = parsed.hostname.toLowerCase();
		return (host === "duckduckgo.com" || host.endsWith(".duckduckgo.com")) && parsed.pathname === "/y.js";
	} catch {
		return false;
	}
}

export function parseSearchResults(html: string, limit: number): SearchResult[] {
	const results: SearchResult[] = [];
	const anchorPattern = /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g;
	const snippetPattern = /<a[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/a>/;
	const anchors = [...html.matchAll(anchorPattern)];
	for (let i = 0; i < anchors.length && results.length < limit; i++) {
		const match = anchors[i];
		const url = resolveResultUrl(match[1]);
		const title = stripTags(match[2]);
		if (!title || isDuckDuckGoAdUrl(url)) continue;
		const block = html.slice((match.index ?? 0) + match[0].length, anchors[i + 1]?.index ?? html.length);
		const snippet = snippetPattern.exec(block);
		results.push({ title, url, snippet: snippet ? stripTags(snippet[1]) : "" });
	}
	return results;
}

function toHeaders(incoming: IncomingHttpHeaders): Headers {
	const headers = new Headers();
	for (const [key, value] of Object.entries(incoming)) {
		if (typeof value === "string") headers.set(key, value);
		else if (Array.isArray(value)) headers.set(key, value.join(", "));
	}
	return headers;
}

/**
 * DNS-pinned HTTP(S) request built on nycode's `httpFetch` transport. Uses `httpFetch` directly for
 * standard GET requests with default headers, and uses the exact same DNS-pinned `lookup` socket
 * mechanism when custom request headers or a POST JSON body are required.
 */
export function pinnedHttpRequest(url: URL, options: PinnedRequestOptions): Promise<Response> {
	const method = options.method ?? "GET";
	const headerKeys = options.headers !== undefined ? Object.keys(options.headers) : [];
	const onlyAcceptHeader =
		headerKeys.length === 0 || (headerKeys.length === 1 && headerKeys[0].toLowerCase() === "accept");
	if (method === "GET" && onlyAcceptHeader && options.body === undefined) {
		const accept = headerKeys.length === 1 ? options.headers?.[headerKeys[0]] : undefined;
		return httpFetch(url, {
			signal: options.signal,
			lookup: options.lookup,
			userAgent: options.userAgent,
			...(accept !== undefined ? { accept } : {}),
		});
	}

	const request = url.protocol === "https:" ? httpsRequest : httpRequest;
	const bodyBuffer = options.body !== undefined ? Buffer.from(options.body, "utf8") : undefined;
	const headers: Record<string, string> = {
		"User-Agent": options.userAgent,
		...(options.headers ?? {}),
		...(bodyBuffer !== undefined ? { "Content-Length": String(bodyBuffer.byteLength) } : {}),
	};

	return new Promise((resolve, reject) => {
		const req = request(
			url,
			{
				method,
				headers,
				signal: options.signal,
				lookup: options.lookup,
			},
			(res) => {
				try {
					const responseHeaders = toHeaders(res.headers);
					const status = res.statusCode ?? 0;
					const body = NULL_BODY_STATUSES.has(status) ? null : (Readable.toWeb(res) as ReadableStream<Uint8Array>);
					resolve(new Response(body, { status, headers: responseHeaders }));
				} catch (err) {
					res.resume();
					reject(err);
				}
			},
		);
		req.on("error", reject);
		if (bodyBuffer !== undefined) req.write(bodyBuffer);
		req.end();
	});
}

async function readBoundedText(response: Response, maxBytes: number): Promise<string> {
	const reader = response.body?.getReader();
	if (!reader) {
		const bytes = new Uint8Array(await response.arrayBuffer());
		return new TextDecoder().decode(bytes.subarray(0, maxBytes));
	}
	const decoder = new TextDecoder();
	let text = "";
	let read = 0;
	while (read < maxBytes) {
		const { done, value } = await reader.read();
		if (done) break;
		if (!value) continue;
		const take = Math.min(value.byteLength, maxBytes - read);
		text += decoder.decode(value.subarray(0, take), { stream: true });
		read += take;
	}
	text += decoder.decode();
	await reader.cancel().catch(() => {});
	return text;
}

function searchSignal(signal: AbortSignal | undefined): AbortSignal {
	const timeout = AbortSignal.timeout(SEARCH_TIMEOUT_MS);
	return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

function requireApiKey(config: WebSearchConfig, env: NodeJS.ProcessEnv): string {
	const envVar = config.apiKeyEnv ?? DEFAULT_API_KEY_ENV[config.provider];
	const key = envVar ? env[envVar]?.trim() : undefined;
	if (!key) {
		throw new Error(`web_search provider "${config.provider}" requires environment variable ${envVar ?? "API key"}`);
	}
	return key;
}

function isLoopbackHost(hostname: string): boolean {
	const h = hostname.toLowerCase().replace(/^\[|\]$/g, "");
	return h === "localhost" || h === "127.0.0.1" || h === "::1";
}

function parseBraveResults(raw: unknown): SearchResult[] {
	if (!isRecord(raw) || !isRecord(raw.web) || !Array.isArray(raw.web.results)) return [];
	const results: SearchResult[] = [];
	for (const item of raw.web.results) {
		if (!isRecord(item) || typeof item.url !== "string") continue;
		const title = typeof item.title === "string" ? item.title.trim() : item.url;
		const snippet = typeof item.description === "string" ? item.description.trim() : "";
		results.push({ title, url: item.url, snippet });
	}
	return results;
}

function parseTavilyResults(raw: unknown): SearchResult[] {
	if (!isRecord(raw) || !Array.isArray(raw.results)) return [];
	const results: SearchResult[] = [];
	for (const item of raw.results) {
		if (!isRecord(item) || typeof item.url !== "string") continue;
		const title = typeof item.title === "string" ? item.title.trim() : item.url;
		const snippet =
			typeof item.content === "string"
				? item.content.trim()
				: typeof item.snippet === "string"
					? item.snippet.trim()
					: "";
		results.push({ title, url: item.url, snippet });
	}
	return results;
}

function parseExaResults(raw: unknown): SearchResult[] {
	if (!isRecord(raw) || !Array.isArray(raw.results)) return [];
	const results: SearchResult[] = [];
	for (const item of raw.results) {
		if (!isRecord(item) || typeof item.url !== "string") continue;
		const title = typeof item.title === "string" && item.title.trim() ? item.title.trim() : item.url;
		let snippet = "";
		if (typeof item.text === "string" && item.text.trim()) {
			snippet = item.text.trim();
		} else if (Array.isArray(item.highlights)) {
			snippet = item.highlights
				.filter((part): part is string => typeof part === "string")
				.join(" ")
				.trim();
		}
		results.push({ title, url: item.url, snippet });
	}
	return results;
}

function parseSearxngResults(raw: unknown): SearchResult[] {
	if (!isRecord(raw) || !Array.isArray(raw.results)) return [];
	const results: SearchResult[] = [];
	for (const item of raw.results) {
		if (!isRecord(item) || typeof item.url !== "string") continue;
		const title = typeof item.title === "string" && item.title.trim() ? item.title.trim() : item.url;
		const snippet = typeof item.content === "string" ? item.content.trim() : "";
		results.push({ title, url: item.url, snippet });
	}
	return results;
}

/** Execute a web search query through the configured pluggable provider over DNS-pinned HTTP. */
export async function executeWebSearch(options: ExecuteWebSearchOptions): Promise<SearchResult[]> {
	const env = options.env ?? process.env;
	if (isOfflineEnv(env)) {
		throw new Error("web_search is disabled while NYCODE_OFFLINE is set");
	}

	const { config, query, allowedDomains, blockedDomains } = options;
	const limit = Math.max(1, Math.min(options.count ?? 5, 10));
	const fetchCount = Math.min(10, Math.max(limit, 10));
	const transport = options.transport ?? pinnedHttpRequest;
	const userAgent = options.userAgent ?? DEFAULT_USER_AGENT;
	const signal = searchSignal(options.signal);

	const send = async (
		url: URL,
		init: { method?: "GET" | "POST"; headers?: Record<string, string>; body?: string },
		allowLoopback = false,
	): Promise<Response> => {
		const lookup = await options.resolveAndPin(url, { allowLoopback });
		const response = await transport(url, {
			method: init.method,
			headers: init.headers,
			body: init.body,
			signal,
			lookup,
			userAgent,
		});
		if (!response.ok) {
			void response.body?.cancel().catch(() => {});
			throw new Error(`Search provider "${config.provider}" returned HTTP ${response.status}`);
		}
		return response;
	};

	let rawResults: SearchResult[];
	switch (config.provider) {
		case "brave": {
			const apiKey = requireApiKey(config, env);
			const url = new URL(config.endpoint ?? DEFAULT_ENDPOINTS.brave);
			url.searchParams.set("q", query);
			url.searchParams.set("count", String(fetchCount));
			const response = await send(url, {
				method: "GET",
				headers: { Accept: "application/json", "X-Subscription-Token": apiKey },
			});
			const text = await readBoundedText(response, SEARCH_MAX_BYTES);
			rawResults = parseBraveResults(JSON.parse(text));
			break;
		}
		case "tavily": {
			const apiKey = requireApiKey(config, env);
			const url = new URL(config.endpoint ?? DEFAULT_ENDPOINTS.tavily);
			const payload: Record<string, unknown> = {
				api_key: apiKey,
				query,
				max_results: fetchCount,
			};
			if (allowedDomains && allowedDomains.length > 0) payload.include_domains = [...allowedDomains];
			else if (blockedDomains && blockedDomains.length > 0) payload.exclude_domains = [...blockedDomains];
			const response = await send(url, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Accept: "application/json",
					Authorization: `Bearer ${apiKey}`,
				},
				body: JSON.stringify(payload),
			});
			const text = await readBoundedText(response, SEARCH_MAX_BYTES);
			rawResults = parseTavilyResults(JSON.parse(text));
			break;
		}
		case "exa": {
			const apiKey = requireApiKey(config, env);
			const url = new URL(config.endpoint ?? DEFAULT_ENDPOINTS.exa);
			const payload: Record<string, unknown> = {
				query,
				numResults: fetchCount,
				contents: { text: { maxCharacters: 400 } },
			};
			if (allowedDomains && allowedDomains.length > 0) payload.includeDomains = [...allowedDomains];
			else if (blockedDomains && blockedDomains.length > 0) payload.excludeDomains = [...blockedDomains];
			const response = await send(url, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Accept: "application/json",
					"x-api-key": apiKey,
				},
				body: JSON.stringify(payload),
			});
			const text = await readBoundedText(response, SEARCH_MAX_BYTES);
			rawResults = parseExaResults(JSON.parse(text));
			break;
		}
		case "searxng": {
			const base = config.endpoint ?? env.SEARXNG_URL?.trim();
			if (!base) {
				throw new Error('web_search provider "searxng" requires endpoint or SEARXNG_URL');
			}
			const parsedBase = new URL(base);
			const searchUrl = parsedBase.pathname.endsWith("/search")
				? parsedBase
				: new URL("search", parsedBase.href.endsWith("/") ? parsedBase.href : `${parsedBase.href}/`);
			searchUrl.searchParams.set("q", query);
			searchUrl.searchParams.set("format", "json");
			const response = await send(
				searchUrl,
				{ method: "GET", headers: { Accept: "application/json" } },
				isLoopbackHost(searchUrl.hostname),
			);
			const text = await readBoundedText(response, SEARCH_MAX_BYTES);
			rawResults = parseSearxngResults(JSON.parse(text));
			break;
		}
		case "duckduckgo": {
			const endpoint = config.endpoint ?? DEFAULT_ENDPOINTS.duckduckgo;
			const url = new URL(`${endpoint}${encodeURIComponent(query)}`);
			const response = await send(url, { method: "GET" });
			const html = await readBoundedText(response, 200_000);
			rawResults = parseSearchResults(html, fetchCount);
			break;
		}
	}

	return filterByDomain(rawResults, allowedDomains, blockedDomains).slice(0, limit);
}
