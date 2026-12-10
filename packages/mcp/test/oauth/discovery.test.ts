import { describe, expect, it } from "vitest";
import { parseWwwAuthenticate } from "../../src/oauth/discovery.ts";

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
