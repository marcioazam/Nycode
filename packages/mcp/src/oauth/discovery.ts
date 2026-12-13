/*
 * Adapted from modelcontextprotocol/typescript-sdk v1.29.0 src/client/auth.ts.
 * Copyright (c) 2024 Anthropic, PBC. Licensed under MIT; see THIRD_PARTY_NOTICES/.
 * Modified to remove Zod/CORS shims and enforce authorization-server issuer validation.
 */

import { LATEST_PROTOCOL_VERSION } from "../protocol/types.ts";
import type { McpFetch } from "../transports/http/auth-provider.ts";
import { discardBody } from "../transports/http/response-body.ts";
import { createSameOriginFetch, isLoopbackHost } from "../transports/http/same-origin-fetch.ts";
import { OAuthInsecureEndpointError, OAuthIssuerMismatchError } from "./errors.ts";
import {
	type AuthorizationServerMetadata,
	isHttpUrl,
	type OAuthChallenge,
	type OAuthProtectedResourceMetadata,
	type OAuthServerInfo,
	parseAuthorizationServerMetadata,
	parseProtectedResourceMetadata,
	readOAuthJson,
} from "./types.ts";

/** 4xx and 502 mean "not here", so discovery tries the next candidate URL. */
function isDiscoveryMiss(status: number): boolean {
	return (status >= 400 && status < 500) || status === 502;
}

/** Path suffix for `/.well-known/<kind><path>`; empty for the root path. */
function pathSuffix(pathname: string): string {
	return pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
}

/** `value` as a URL, refusing plain http away from loopback: OAuth requests and credentials go only to https servers. */
export function secureEndpoint(value: string | URL): URL {
	const url = new URL(value);
	if (url.protocol === "https:" || (url.protocol === "http:" && isLoopbackHost(url.hostname))) return url;
	throw new OAuthInsecureEndpointError(url.href);
}

/** Expands a WHATWG `[...]` IPv6 hostname (already compressed and lower-cased) into its 8 hextets. */
function ipv6Hextets(hostname: string): number[] | undefined {
	const [head = "", tail, ...extra] = hostname.slice(1, -1).split("::");
	if (extra.length > 0) return undefined;
	const parse = (part: string) => (part ? part.split(":").map((hextet) => Number.parseInt(hextet, 16)) : []);
	const first = parse(head);
	const last = tail === undefined ? [] : parse(tail);
	const missing = 8 - first.length - last.length;
	if (tail === undefined ? missing !== 0 : missing < 1) return undefined;
	return [...first, ...new Array<number>(Math.max(missing, 0)).fill(0), ...last];
}

/** Private, loopback, link-local, CGNAT, benchmarking, multicast, reserved and unspecified IPv4 ranges. */
function isLocalIPv4(a: number, b: number, c: number): boolean {
	return (
		a === 0 ||
		a === 10 ||
		(a === 100 && b >= 64 && b < 128) || // 100.64.0.0/10 (CGNAT, cloud metadata on some providers)
		a === 127 ||
		(a === 169 && b === 254) ||
		(a === 172 && b >= 16 && b < 32) ||
		(a === 192 && b === 0 && c === 0) || // 192.0.0.0/24
		(a === 192 && b === 168) ||
		(a === 198 && (b === 18 || b === 19)) || // 198.18.0.0/15
		a >= 224 // 224.0.0.0/4 multicast, 240.0.0.0/4 reserved (255.255.255.255 included)
	);
}

/** Judges the IPv4 address held in two hextets (`a.b` and `c.d`). */
function isLocalEmbeddedIPv4(high: number, low: number): boolean {
	return isLocalIPv4(high >> 8, high & 0xff, low >> 8);
}

/**
 * Whether `hostname` (a WHATWG `URL.hostname`) is `localhost`, `*.localhost` or an IP literal in a loopback,
 * link-local, private, reserved or unspecified range. Names are not resolved, so a public name that resolves to a
 * local address (DNS rebinding) is not caught: that needs a check on the connected address.
 */
function isLocalNetworkHost(rawHostname: string): boolean {
	// WHATWG keeps a trailing dot (`localhost.`), which names the same host.
	const hostname = rawHostname.replace(/\.$/, "");
	if (hostname === "localhost" || hostname.endsWith(".localhost")) return true;
	const v4 = hostname.match(/^(\d+)\.(\d+)\.(\d+)\.\d+$/);
	if (v4) return isLocalIPv4(Number(v4[1]), Number(v4[2]), Number(v4[3]));
	if (!hostname.startsWith("[")) return false;
	const hextets = ipv6Hextets(hostname);
	if (!hextets || hextets.length !== 8) return false;
	const [first = 0, second = 0, third = 0, , , mappedMarker = 0, high = 0, low = 0] = hextets;
	const zero = (from: number, to: number) => hextets.slice(from, to).every((hextet) => hextet === 0);
	// IPv4-mapped (::ffff:a.b.c.d), IPv4-compatible (::a.b.c.d, which also covers :: and ::1) and NAT64
	// (64:ff9b::a.b.c.d) forms are judged as their IPv4 address.
	if ((zero(0, 5) && mappedMarker === 0xffff) || zero(0, 6) || (first === 0x64 && second === 0xff9b && zero(2, 6))) {
		return isLocalEmbeddedIPv4(high, low);
	}
	if (first === 0x2002) return isLocalEmbeddedIPv4(second, third); // 6to4: IPv4 in bits 16-47
	// fe80::/10 link-local, fec0::/10 site-local, fc00::/7 unique local, ff00::/8 multicast
	return (
		(first & 0xffc0) === 0xfe80 ||
		(first & 0xffc0) === 0xfec0 ||
		(first & 0xfe00) === 0xfc00 ||
		(first & 0xff00) === 0xff00
	);
}

/**
 * Refuses an endpoint that the MCP server (or its authorization server) announced on a local network address
 * when the MCP server itself is not on one: a public server must not steer requests, and the credentials in them,
 * to `http://localhost:6379/` or a cloud metadata address (MCP security best practices, SSRF; RFC 9728 section 7.7).
 * A server on loopback or a private network may announce local endpoints.
 */
function assertAnnouncedEndpoint(serverUrl: string | URL, endpoint: string | URL): void {
	const url = new URL(endpoint);
	if (isLocalNetworkHost(url.hostname) && !isLocalNetworkHost(new URL(serverUrl).hostname)) {
		throw new Error(
			`Refusing OAuth endpoint ${url.href}: a non-local MCP server announced a local or private address`,
		);
	}
}

/** `assertAnnouncedEndpoint` for the authorization server and every endpoint its metadata gives. */
export function assertAnnouncedServerInfo(
	serverUrl: string | URL,
	info: {
		authorizationServerUrl: string | URL;
		authorizationServerMetadata?: AuthorizationServerMetadata | undefined;
	},
): void {
	const metadata = info.authorizationServerMetadata;
	for (const endpoint of [
		info.authorizationServerUrl,
		metadata?.issuer,
		metadata?.authorization_endpoint,
		metadata?.token_endpoint,
		metadata?.registration_endpoint,
	]) {
		if (endpoint) assertAnnouncedEndpoint(serverUrl, endpoint);
	}
}

function field(header: string, name: string): string | undefined {
	const match = header.match(new RegExp(String.raw`(?:^|[,\s])${name}=(?:"([^"]*)"|([^\s,]+))`, "i"));
	// An empty value (`scope=""`) carries no information, so it counts as absent.
	return match?.[1] || match?.[2] || undefined;
}

export function parseWwwAuthenticate(header: string | null): OAuthChallenge {
	if (!header) return {};
	const scheme = header.trimStart().split(/\s+/, 1)[0]?.toLowerCase();
	if (scheme !== "bearer" && scheme !== "dpop") return {};
	const resourceMetadata = field(header, "resource_metadata");
	// A value that is not an http(s) URL is ignored, like an absent one: discovery fetches it.
	const url = resourceMetadata && URL.canParse(resourceMetadata) ? new URL(resourceMetadata) : undefined;
	return {
		resourceMetadataUrl: url && isHttpUrl(url) ? url : undefined,
		scope: field(header, "scope"),
		error: field(header, "error"),
		errorDescription: field(header, "error_description"),
	};
}

async function fetchMetadata(
	url: URL,
	fetch: McpFetch,
	protocolVersion: string,
	signal: AbortSignal | undefined,
): Promise<Response> {
	return fetch(url, {
		headers: { Accept: "application/json", "MCP-Protocol-Version": protocolVersion },
		signal: signal ?? null,
	});
}

async function discoverProtectedResourceMetadata(
	serverUrl: string | URL,
	options: {
		resourceMetadataUrl?: string | URL | undefined;
		protocolVersion?: string | undefined;
		fetch?: McpFetch | undefined;
		signal?: AbortSignal | undefined;
	} = {},
): Promise<OAuthProtectedResourceMetadata> {
	const server = new URL(serverUrl);
	const fetch = createSameOriginFetch(options.fetch ?? globalThis.fetch);
	const version = options.protocolVersion ?? LATEST_PROTOCOL_VERSION;
	let response = await fetchMetadata(
		options.resourceMetadataUrl
			? new URL(options.resourceMetadataUrl)
			: new URL(`/.well-known/oauth-protected-resource${pathSuffix(server.pathname)}`, server.origin),
		fetch,
		version,
		options.signal,
	);
	if (!options.resourceMetadataUrl && server.pathname !== "/" && isDiscoveryMiss(response.status)) {
		void discardBody(response);
		response = await fetchMetadata(
			new URL("/.well-known/oauth-protected-resource", server.origin),
			fetch,
			version,
			options.signal,
		);
	}
	if (!response.ok) {
		void discardBody(response);
		throw new Error(`HTTP ${response.status} loading OAuth protected resource metadata`);
	}
	return parseProtectedResourceMetadata(await readOAuthJson(response));
}

function buildAuthorizationServerDiscoveryUrls(
	authorizationServerUrl: string | URL,
): { url: URL; type: "oauth" | "oidc" }[] {
	const issuer = new URL(authorizationServerUrl);
	const path = pathSuffix(issuer.pathname);
	const urls: { url: URL; type: "oauth" | "oidc" }[] = [
		{ url: new URL(`/.well-known/oauth-authorization-server${path}`, issuer.origin), type: "oauth" },
		{ url: new URL(`/.well-known/openid-configuration${path}`, issuer.origin), type: "oidc" },
	];
	if (path) urls.push({ url: new URL(`${path}/.well-known/openid-configuration`, issuer.origin), type: "oidc" });
	return urls;
}

export async function discoverAuthorizationServerMetadata(
	authorizationServerUrl: string | URL,
	options: {
		fetch?: McpFetch | undefined;
		protocolVersion?: string | undefined;
		skipIssuerValidation?: boolean | undefined;
		signal?: AbortSignal | undefined;
	} = {},
): Promise<AuthorizationServerMetadata | undefined> {
	const fetch = createSameOriginFetch(options.fetch ?? globalThis.fetch);
	for (const { url } of buildAuthorizationServerDiscoveryUrls(authorizationServerUrl)) {
		const response = await fetchMetadata(
			url,
			fetch,
			options.protocolVersion ?? LATEST_PROTOCOL_VERSION,
			options.signal,
		);
		if (!response.ok) {
			void discardBody(response);
			if (isDiscoveryMiss(response.status)) continue;
			throw new Error(`HTTP ${response.status} loading authorization server metadata from ${url}`);
		}
		const metadata = parseAuthorizationServerMetadata(await readOAuthJson(response));
		if (!options.skipIssuerValidation) {
			const expected = String(authorizationServerUrl);
			// URL parsing adds a trailing slash to bare origins, so compare without one on either side.
			const trim = (value: string) => (value.endsWith("/") ? value.slice(0, -1) : value);
			if (trim(metadata.issuer) !== trim(expected)) throw new OAuthIssuerMismatchError(expected, metadata.issuer);
		}
		return metadata;
	}
	return undefined;
}

export async function discoverOAuthServerInfo(
	serverUrl: string | URL,
	options: {
		resourceMetadataUrl?: URL | undefined;
		/** Metadata document to use instead of discovery. Its issuer is not checked; its endpoints must be of the same network class as this URL. */
		authorizationServerMetadataUrl?: URL | undefined;
		fetch?: McpFetch | undefined;
		skipIssuerValidation?: boolean | undefined;
		signal?: AbortSignal | undefined;
	} = {},
): Promise<OAuthServerInfo> {
	const safeFetch = createSameOriginFetch(options.fetch ?? globalThis.fetch);
	let resourceMetadata: OAuthProtectedResourceMetadata | undefined;
	// Outside the try below, which swallows errors: it comes from a WWW-Authenticate header the server sent.
	if (options.resourceMetadataUrl) assertAnnouncedEndpoint(serverUrl, options.resourceMetadataUrl);
	try {
		resourceMetadata = await discoverProtectedResourceMetadata(serverUrl, {
			resourceMetadataUrl: options.resourceMetadataUrl,
			fetch: safeFetch,
			signal: options.signal,
		});
	} catch (error) {
		if (error instanceof TypeError) throw error;
		if (error instanceof Error && error.message.includes("redirect")) throw error;
	}
	// RFC 9728 section 3.3: metadata for another resource is not used, so its authorization servers are never asked.
	selectResource(serverUrl, resourceMetadata);
	if (options.authorizationServerMetadataUrl) {
		const url = options.authorizationServerMetadataUrl;
		const response = await fetchMetadata(url, safeFetch, LATEST_PROTOCOL_VERSION, options.signal);
		if (!response.ok) {
			void discardBody(response);
			throw new Error(`HTTP ${response.status} loading authorization server metadata from ${url}`);
		}
		const metadata = parseAuthorizationServerMetadata(await readOAuthJson(response));
		const info = { authorizationServerUrl: metadata.issuer, authorizationServerMetadata: metadata, resourceMetadata };
		// The configured URL is user-trusted and anchors the class: a local one may list local endpoints, a public one may not.
		assertAnnouncedServerInfo(url, info);
		return info;
	}
	const authorizationServerUrl = resourceMetadata?.authorization_servers?.[0] ?? String(new URL("/", serverUrl));
	// RFC 8414 section 2: the issuer is an https URL. The flow refuses http endpoints away from loopback anyway.
	secureEndpoint(authorizationServerUrl);
	assertAnnouncedEndpoint(serverUrl, authorizationServerUrl);
	const info = {
		authorizationServerUrl,
		authorizationServerMetadata: await discoverAuthorizationServerMetadata(authorizationServerUrl, {
			fetch: safeFetch,
			skipIssuerValidation: options.skipIssuerValidation,
			signal: options.signal,
		}),
		resourceMetadata,
	};
	assertAnnouncedServerInfo(serverUrl, info);
	return info;
}

function resourceUrlFromServerUrl(value: string | URL): URL {
	const url = new URL(value);
	url.hash = "";
	return url;
}

export function selectResource(serverUrl: string | URL, metadata?: OAuthProtectedResourceMetadata): string | undefined {
	if (!metadata) return undefined;
	const requested = resourceUrlFromServerUrl(serverUrl);
	const configured = new URL(metadata.resource);
	if (requested.origin !== configured.origin) {
		throw new Error(`Protected resource ${metadata.resource} does not match MCP server ${requested}`);
	}
	const requestedPath = requested.pathname.endsWith("/") ? requested.pathname : `${requested.pathname}/`;
	const configuredPath = configured.pathname.endsWith("/") ? configured.pathname : `${configured.pathname}/`;
	if (!requestedPath.startsWith(configuredPath)) {
		throw new Error(`Protected resource ${metadata.resource} does not match MCP server ${requested}`);
	}
	return metadata.resource;
}
