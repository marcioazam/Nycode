import { describe, expect, it } from "vitest";
import { discoverOAuthServerInfo, parseWwwAuthenticate } from "../../src/oauth/discovery.ts";
import { OAuthInsecureEndpointError } from "../../src/oauth/errors.ts";
import type { McpFetch } from "../../src/transports/http/auth-provider.ts";

describe("parseWwwAuthenticate", () => {
	it("keeps an http(s) resource_metadata URL", () => {
		const url = "https://mcp.example/.well-known/oauth-protected-resource";
		expect(parseWwwAuthenticate(`Bearer resource_metadata="${url}"`).resourceMetadataUrl?.href).toBe(url);
	});

	// Discovery fetches this URL, so only http(s) may reach it (RFC 9728 section 5.1, MCP SSRF guidance).
	it("ignores a resource_metadata URL of another scheme, like an absent one", () => {
		for (const url of ["file:///etc/passwd", "data:application/json,{}", "javascript:alert(1)"]) {
			expect(parseWwwAuthenticate(`Bearer resource_metadata="${url}", scope="read"`)).toEqual({
				resourceMetadataUrl: undefined,
				scope: "read",
				error: undefined,
				errorDescription: undefined,
			});
		}
	});
});

/** A fetch that serves one protected resource document and answers 404 to every other URL, recording them all. */
function resourceServer(document: object): { fetch: McpFetch; requests: string[] } {
	const requests: string[] = [];
	const fetch: McpFetch = async (input) => {
		const url = String(input);
		requests.push(url);
		return url.includes("/.well-known/oauth-protected-resource")
			? new Response(JSON.stringify(document), { headers: { "content-type": "application/json" } })
			: new Response("", { status: 404 });
	};
	return { fetch, requests };
}

const asRequests = (requests: string[]) => requests.filter((url) => !url.includes("/oauth-protected-resource"));

describe("discoverOAuthServerInfo", () => {
	// RFC 9728 section 3.3: metadata whose `resource` is not the requested server must not be used, so its
	// authorization server is never contacted.
	it("sends no request to the authorization server of a resource document for another resource", async () => {
		const { fetch, requests } = resourceServer({
			resource: "https://other.example/mcp",
			authorization_servers: ["https://as.example"],
		});
		await expect(discoverOAuthServerInfo("https://mcp.example/mcp", { fetch })).rejects.toThrow(/does not match/);
		expect(asRequests(requests)).toEqual([]);
	});

	// RFC 8414 section 2: the issuer is an https URL; the flow refuses plain-http endpoints anyway, so asking
	// such a server for its metadata only sends it a request.
	it("refuses an http authorization server away from loopback without a request to it", async () => {
		const { fetch, requests } = resourceServer({
			resource: "https://mcp.example/mcp",
			authorization_servers: ["http://as.example"],
		});
		await expect(discoverOAuthServerInfo("https://mcp.example/mcp", { fetch })).rejects.toBeInstanceOf(
			OAuthInsecureEndpointError,
		);
		expect(asRequests(requests)).toEqual([]);
	});

	it("still discovers an https authorization server, and a loopback http one for a loopback server", async () => {
		for (const [serverUrl, server] of [
			["https://mcp.example/mcp", "https://as.example"],
			["http://127.0.0.1:8080/mcp", "http://127.0.0.1:9"],
		] as const) {
			const { fetch, requests } = resourceServer({ resource: serverUrl, authorization_servers: [server] });
			const info = await discoverOAuthServerInfo(serverUrl, { fetch });
			expect(info.authorizationServerUrl).toBe(server);
			expect(asRequests(requests)[0]).toBe(`${server}/.well-known/oauth-authorization-server`);
		}
	});
});

/** Serves the protected resource document, and for `as.example` an authorization server document with `endpoints`. */
function fullServer(resource: string, endpoints: Record<string, string>, authorizationServer = "https://as.example") {
	const requests: string[] = [];
	const json = (body: object) =>
		new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
	const fetch: McpFetch = async (input) => {
		const url = String(input);
		requests.push(url);
		if (url.includes("/.well-known/oauth-protected-resource")) {
			return json({ resource, authorization_servers: [authorizationServer] });
		}
		if (url.includes("/.well-known/oauth-authorization-server")) {
			return json({
				issuer: authorizationServer,
				authorization_endpoint: `${authorizationServer}/authorize`,
				token_endpoint: `${authorizationServer}/token`,
				response_types_supported: ["code"],
				...endpoints,
			});
		}
		return new Response("", { status: 404 });
	};
	return { fetch, requests };
}

// MCP security best practices (SSRF) and RFC 9728 section 7.7: a public server must not point OAuth requests at
// private or reserved addresses.
describe("discoverOAuthServerInfo announced endpoints", () => {
	const announced = [
		"http://127.0.0.1/token",
		"http://localhost:6379/",
		"http://api.localhost/token",
		"https://10.0.0.1/token",
		"https://172.16.5.5/token",
		"https://172.31.255.1/token",
		"https://192.168.1.1/token",
		"https://169.254.169.254/latest/meta-data",
		"https://0.0.0.0/token",
		"https://[::1]/token",
		"https://[::]/token",
		"https://[fd00::1]/token",
		"https://[fe80::1]/token",
		"https://[::ffff:127.0.0.1]/token",
		"https://[::ffff:10.1.2.3]/token",
		"https://0x7f.1/token",
		// A trailing dot is the same name: WHATWG keeps it in `hostname`.
		"https://localhost.:8443/token",
		"https://foo.localhost./t",
		// Reserved ranges (RFC 9728 section 7.7: "private and reserved").
		"https://100.100.100.200/latest/meta-data",
		"https://100.64.0.1/token",
		"https://192.0.0.8/token",
		"https://198.18.0.1/token",
		"https://224.0.0.1/token",
		"https://255.255.255.255/token",
		"https://[fec0::1]/token",
		"https://[ff02::1]/token",
		// IPv4-embedding IPv6 forms are judged by the embedded IPv4 address: NAT64, IPv4-compatible and 6to4.
		"https://[64:ff9b::7f00:1]/token",
		"https://[::7f00:1]/token",
		"https://[2002:7f00:1::]/token",
	];

	it.each(announced)("refuses %s announced as token_endpoint by a public server", async (token) => {
		const { fetch } = fullServer("https://mcp.example/mcp", { token_endpoint: token });
		await expect(discoverOAuthServerInfo("https://mcp.example/mcp", { fetch })).rejects.toThrow(
			/Refusing OAuth endpoint .* non-local MCP server announced a local or private address/,
		);
	});

	it("refuses a local authorization, registration endpoint and authorization server from a public server", async () => {
		for (const endpoints of [
			{ authorization_endpoint: "https://10.0.0.1/authorize" },
			{ registration_endpoint: "https://192.168.0.9/register" },
		]) {
			const { fetch } = fullServer("https://mcp.example/mcp", endpoints);
			await expect(discoverOAuthServerInfo("https://mcp.example/mcp", { fetch })).rejects.toThrow(
				/local or private/,
			);
		}
		const { fetch, requests } = fullServer("https://mcp.example/mcp", {}, "https://10.0.0.1");
		await expect(discoverOAuthServerInfo("https://mcp.example/mcp", { fetch })).rejects.toThrow(/local or private/);
		expect(asRequests(requests)).toEqual([]);
	});

	it("refuses a resource_metadata URL on a local address from a public server, without a request", async () => {
		const { fetch, requests } = fullServer("https://mcp.example/mcp", {});
		await expect(
			discoverOAuthServerInfo("https://mcp.example/mcp", {
				fetch,
				resourceMetadataUrl: new URL("http://127.0.0.1:6379/"),
			}),
		).rejects.toThrow(/local or private/);
		expect(requests).toEqual([]);
	});

	it("accepts public https endpoints, and public addresses next to the local ranges", async () => {
		for (const token of [
			"https://as.example/token",
			"https://8.8.8.8/token",
			"https://172.32.0.1/token",
			"https://172.15.0.1/token",
			"https://192.169.0.1/token",
			"https://[2001:db8::1]/token",
			"https://[::ffff:8.8.8.8]/token",
		]) {
			const { fetch } = fullServer("https://mcp.example/mcp", { token_endpoint: token });
			const info = await discoverOAuthServerInfo("https://mcp.example/mcp", { fetch });
			expect(info.authorizationServerMetadata?.token_endpoint).toBe(token);
		}
	});

	it("lets a loopback or private-network server announce local endpoints", async () => {
		for (const [server, as, token] of [
			["http://127.0.0.1:8080/mcp", "http://127.0.0.1:9", "http://127.0.0.1:9/token"],
			["http://localhost:8080/mcp", "http://localhost:9", "http://127.0.0.1:6379/"],
			["https://10.0.0.5/mcp", "https://10.0.0.6", "https://192.168.1.1/token"],
		] as const) {
			const { fetch } = fullServer(server, { token_endpoint: token }, as);
			const info = await discoverOAuthServerInfo(server, { fetch });
			expect(info.authorizationServerMetadata?.token_endpoint).toBe(token);
		}
	});
});

describe("discoverOAuthServerInfo with a configured metadata URL", () => {
	/** Serves one metadata document at `metadataUrl` and 404 for every other URL. */
	function metadataServer(metadataUrl: string, endpoints: Record<string, string>) {
		const requests: string[] = [];
		const fetch: McpFetch = async (input) => {
			const url = String(input);
			requests.push(url);
			if (url !== metadataUrl) return new Response("", { status: 404 });
			return new Response(
				JSON.stringify({
					issuer: "https://idp.example",
					authorization_endpoint: "https://idp.example/authorize",
					token_endpoint: "https://idp.example/token",
					response_types_supported: ["code"],
					...endpoints,
				}),
				{ headers: { "content-type": "application/json" } },
			);
		};
		return fetch;
	}

	// The configured URL is user-trusted and anchors the class: a public document may not list local endpoints.
	it("refuses a local endpoint in a document at a public configured URL", async () => {
		const metadataUrl = "https://idp.example/metadata.json";
		const fetch = metadataServer(metadataUrl, { token_endpoint: "https://10.0.0.1/token" });
		await expect(
			discoverOAuthServerInfo("https://mcp.example/mcp", {
				fetch,
				authorizationServerMetadataUrl: new URL(metadataUrl),
			}),
		).rejects.toThrow(/local or private/);
	});

	it("lets a document at a local configured URL list local endpoints", async () => {
		const metadataUrl = "http://127.0.0.1:9/metadata.json";
		const fetch = metadataServer(metadataUrl, { token_endpoint: "http://127.0.0.1:9/token" });
		const info = await discoverOAuthServerInfo("https://mcp.example/mcp", {
			fetch,
			authorizationServerMetadataUrl: new URL(metadataUrl),
		});
		expect(info.authorizationServerMetadata?.token_endpoint).toBe("http://127.0.0.1:9/token");
	});
});
