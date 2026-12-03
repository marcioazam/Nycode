import { describe, expect, it, vi } from "vitest";
import { InMemoryCredentialStore } from "../../src/auth/credential-store.ts";
import { recoverProviderAuthOnUnauthorized } from "../../src/auth/resolve.ts";
import type { AuthContext, OAuthCredential, ProviderAuth } from "../../src/auth/types.ts";
import { computeModelsStoreIdentityHash, createModelsStoreIdentityHint } from "../../src/models-store.ts";
import { detectCloudflareHtmlError } from "../../src/utils/errors/error-body.ts";
import { classifyProviderError } from "../../src/utils/retry/provider-retry.ts";
import { stripTrailingSlashes } from "../../src/utils/text/text.ts";

// Hostile inputs sized so a quadratic matcher takes seconds while a linear one takes milliseconds.
const HOSTILE = 200_000;
const LINEAR_BUDGET_MS = 1_000;

function elapsedMs(run: () => unknown): number {
	const start = performance.now();
	run();
	return performance.now() - start;
}

describe("stripTrailingSlashes", () => {
	it("removes only trailing slashes", () => {
		expect(stripTrailingSlashes("https://a.example/v1///")).toBe("https://a.example/v1");
		expect(stripTrailingSlashes("https://a.example/v1")).toBe("https://a.example/v1");
		expect(stripTrailingSlashes("///")).toBe("");
		expect(stripTrailingSlashes("")).toBe("");
	});

	it("stays linear on a long slash run followed by a non-slash", () => {
		const hostile = `${"/".repeat(HOSTILE)}x`;
		expect(elapsedMs(() => stripTrailingSlashes(hostile))).toBeLessThan(LINEAR_BUDGET_MS);
	});
});

describe("models-store identity normalization", () => {
	it("normalizes trailing slashes the same way for hints and raw identities", () => {
		const hint = createModelsStoreIdentityHint("https://gw.example/v1//", undefined);
		expect(hint).toEqual({ baseUrl: "https://gw.example/v1" });
		expect(computeModelsStoreIdentityHash({ baseUrl: "https://gw.example/v1///" })).toBe(
			computeModelsStoreIdentityHash({ baseUrl: "https://gw.example/v1" }),
		);
		expect(createModelsStoreIdentityHint(" /// ", undefined)).toBeUndefined();
	});

	it("stays linear on hostile base URLs", () => {
		const hostile = `${"/".repeat(HOSTILE)}x`;
		expect(elapsedMs(() => createModelsStoreIdentityHint(hostile, undefined))).toBeLessThan(LINEAR_BUDGET_MS);
		expect(elapsedMs(() => computeModelsStoreIdentityHash({ baseUrl: hostile }))).toBeLessThan(LINEAR_BUDGET_MS);
	});
});

describe("WebSocket 1009 detection", () => {
	it("keeps the same matches for message text", () => {
		expect(classifyProviderError(new Error("websocket closed: code 1009")).kind).toBe("fallback-http");
		expect(classifyProviderError(new Error("Close code 1009")).kind).toBe("fallback-http");
		expect(classifyProviderError(new Error("websocket1009")).kind).not.toBe("fallback-http");
		expect(classifyProviderError(new Error("code 1009\nwebsocket closed")).kind).not.toBe("fallback-http");
	});

	it("stays linear on many websocket mentions without a close code", () => {
		const hostile = new Error("websocket ".repeat(HOSTILE / 10));
		expect(elapsedMs(() => classifyProviderError(hostile))).toBeLessThan(LINEAR_BUDGET_MS);
	});
});

describe("Cloudflare cf-ray extraction", () => {
	const headers = { "content-type": "text/html", server: "cloudflare" };

	it("still reads the ray id from the three HTML forms", () => {
		for (const body of [
			"<html>Ray ID: 8abc1234def56789</html>",
			"<html>ray id # 8abc1234def56789</html>",
			'<html><strong class="x">8abc1234def56789</strong></html>',
			"<html><span data-ray='8abc1234def56789'></span></html>",
		]) {
			expect(detectCloudflareHtmlError({ status: 403, body, headers })).toContain("cf-ray: 8abc1234def56789");
		}
	});

	it("stays linear on hostile HTML bodies", () => {
		const spaces = `<html>${"ray id".concat(" ".repeat(HOSTILE))}</html>`;
		const strongs = `<html>${"<strong".repeat(HOSTILE / 7)}</html>`;
		expect(elapsedMs(() => detectCloudflareHtmlError({ status: 403, body: spaces, headers }))).toBeLessThan(
			LINEAR_BUDGET_MS,
		);
		expect(elapsedMs(() => detectCloudflareHtmlError({ status: 403, body: strongs, headers }))).toBeLessThan(
			LINEAR_BUDGET_MS,
		);
	});
});

describe("Bearer token extraction on 401 recovery", () => {
	const emptyAuthContext: AuthContext = { env: async () => undefined, fileExists: async () => false };

	async function setup() {
		const credentials = new InMemoryCredentialStore();
		const refresh = vi.fn(
			async (cred: OAuthCredential): Promise<OAuthCredential> => ({
				...cred,
				access: "refreshed",
				expires: Date.now() + 3_600_000,
			}),
		);
		const auth: ProviderAuth = {
			oauth: {
				name: "Bearer OAuth",
				login: async () => {
					throw new Error("not used");
				},
				refresh,
				toAuth: async (cred) => ({ apiKey: cred.access }),
			},
		};
		await credentials.modify("bearer-provider", async () => ({
			type: "oauth",
			access: "rotated",
			refresh: "r",
			expires: Date.now() + 3_600_000,
		}));
		return { credentials, refresh, provider: { id: "bearer-provider", auth } };
	}

	it("reads the token from a Bearer header, case-insensitively", async () => {
		const { credentials, refresh, provider } = await setup();
		const result = await recoverProviderAuthOnUnauthorized(provider, credentials, emptyAuthContext, {
			failedAuthorizationHeader: "bearer   stale ",
		});
		expect(result?.auth.apiKey).toBe("rotated");
		expect(refresh).not.toHaveBeenCalled();
	});

	it("treats leading whitespace, line breaks included, like the old `\\s+` match", async () => {
		const { credentials, refresh, provider } = await setup();
		const result = await recoverProviderAuthOnUnauthorized(provider, credentials, emptyAuthContext, {
			failedAuthorizationHeader: "Bearer\n  stale",
		});
		expect(result?.auth.apiKey).toBe("rotated");
		expect(refresh).not.toHaveBeenCalled();
	});

	it("ignores a token with an inner line break and stays linear on whitespace runs", async () => {
		const { credentials, refresh, provider } = await setup();
		const start = performance.now();
		const result = await recoverProviderAuthOnUnauthorized(provider, credentials, emptyAuthContext, {
			failedAuthorizationHeader: `Bearer${" ".repeat(HOSTILE)}\nsta\nle`,
		});
		expect(performance.now() - start).toBeLessThan(LINEAR_BUDGET_MS);
		// No usable failed token: recovery falls through to the locked refresh.
		expect(result?.auth.apiKey).toBe("refreshed");
		expect(refresh).toHaveBeenCalledTimes(1);
	});
});
