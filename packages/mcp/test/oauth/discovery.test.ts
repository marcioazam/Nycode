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

	it("still discovers an https authorization server and a loopback http one", async () => {
		for (const server of ["https://as.example", "http://127.0.0.1:9"]) {
			const { fetch, requests } = resourceServer({
				resource: "https://mcp.example/mcp",
				authorization_servers: [server],
			});
			const info = await discoverOAuthServerInfo("https://mcp.example/mcp", { fetch });
			expect(info.authorizationServerUrl).toBe(server);
			expect(asRequests(requests)[0]).toBe(`${server}/.well-known/oauth-authorization-server`);
		}
	});
});
