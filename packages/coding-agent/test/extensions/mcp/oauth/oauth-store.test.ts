import { describe, expect, it } from "vitest";
import { InMemoryAuthStorageBackend } from "../../../../src/core/auth/auth-storage.ts";
import { McpOAuthCredentialStore } from "../../../../src/extensions/mcp/oauth/oauth.ts";

const SERVER_URL = "https://mcp.example.com/mcp";

function state(accessToken: string) {
	return { serverUrl: SERVER_URL, tokens: { access_token: accessToken, token_type: "Bearer" } };
}

function storedKeys(backend: InMemoryAuthStorageBackend): string[] {
	return Object.keys(JSON.parse(backend.withLock((current) => ({ result: current ?? "{}" }))));
}

describe("MCP OAuth credential store", () => {
	// https://github.com/earendil-works/pi/issues/10252
	it("keeps separate credentials for servers sharing a SERVER_URL", async () => {
		const store = new McpOAuthCredentialStore(new InMemoryAuthStorageBackend());
		await store.forServer("work", SERVER_URL).save(state("work-token"));
		await store.forServer("personal", SERVER_URL).save(state("personal-token"));

		expect((await store.forServer("work", SERVER_URL).load())?.tokens?.access_token).toBe("work-token");
		expect((await store.forServer("personal", SERVER_URL).load())?.tokens?.access_token).toBe("personal-token");

		expect(store.remove("work", SERVER_URL)).toBe(true);
		expect(await store.forServer("work", SERVER_URL).load()).toBeUndefined();
		expect(store.tokens("personal", SERVER_URL)?.access_token).toBe("personal-token");
	});

	it("treats names differing only in - and _ as the same server", async () => {
		const backend = new InMemoryAuthStorageBackend();
		const store = new McpOAuthCredentialStore(backend);
		await store.forServer("my_work", SERVER_URL).save(state("work-token"));

		expect(store.tokens("my-work", SERVER_URL)?.access_token).toBe("work-token");
		expect(storedKeys(backend)).toEqual([`mcp__my_work|${SERVER_URL}`]);
	});

	it("ignores credentials stored by SERVER_URL alone, so the server signs in again", async () => {
		const backend = new InMemoryAuthStorageBackend();
		backend.withLock(() => ({ result: undefined, next: JSON.stringify({ [SERVER_URL]: state("old-token") }) }));
		const store = new McpOAuthCredentialStore(backend);

		expect(store.tokens("work", SERVER_URL)).toBeUndefined();
		expect(await store.forServer("work", SERVER_URL).load()).toBeUndefined();
		expect(store.remove("work", SERVER_URL)).toBe(false);
		expect(storedKeys(backend)).toEqual([SERVER_URL]);
	});
});
