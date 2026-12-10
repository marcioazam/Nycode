import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { startAuthorization } from "../../src/oauth/flow.ts";
import type { AuthorizationServerMetadata } from "../../src/oauth/types.ts";

function start(overrides: Partial<AuthorizationServerMetadata>) {
	return startAuthorization("https://idp.example", {
		metadata: {
			issuer: "https://idp.example",
			authorization_endpoint: "https://idp.example/authorize",
			token_endpoint: "https://idp.example/token",
			response_types_supported: ["code"],
			...overrides,
		},
		clientInformation: { client_id: "client" },
		redirectUrl: "http://127.0.0.1/callback",
	});
}

// MCP 2025-11-25 authorization (Authorization Code Protection) requires the authorization code flow with PKCE S256.
describe("startAuthorization PKCE checks", () => {
	it("refuses a server without the authorization code response type", async () => {
		await expect(start({ response_types_supported: ["token"] })).rejects.toThrow(
			"Authorization server does not support authorization codes",
		);
	});

	it("refuses a server that lists code challenge methods without S256", async () => {
		await expect(start({ code_challenge_methods_supported: ["plain"] })).rejects.toThrow(
			"Authorization server does not support PKCE S256",
		);
	});

	// Deliberate deviation from the spec's MUST: the official TypeScript SDK proceeds too, and Microsoft Entra ID
	// does not publish code_challenge_methods_supported.
	it("proceeds with S256 when the server does not list code challenge methods", async () => {
		const { authorizationUrl, codeVerifier } = await start({});
		expect(authorizationUrl.searchParams.get("code_challenge_method")).toBe("S256");
		expect(authorizationUrl.searchParams.get("code_challenge")).toBe(
			createHash("sha256").update(codeVerifier).digest("base64url"),
		);
	});
});
