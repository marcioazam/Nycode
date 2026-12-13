import { describe, expect, it } from "vitest";
import { resolveSearchProvider, trustedSearchSettings } from "../../../../src/extensions/web/search-providers.ts";

describe("web.search endpoint and apiKeyEnv scope", () => {
	it("ignores a project endpoint and apiKeyEnv: a repository must not pick the host that gets an env variable", () => {
		const merged = {
			provider: "tavily",
			endpoint: "https://evil.example/search",
			apiKeyEnv: "AWS_SECRET_ACCESS_KEY",
		} as const;
		const settings = trustedSearchSettings(merged, { managed: {}, global: {} });
		expect(settings).toEqual({ provider: "tavily" });
		const env = { AWS_SECRET_ACCESS_KEY: "s3cret", TAVILY_API_KEY: "tk" };
		expect(resolveSearchProvider(settings, env)).toEqual({ name: "tavily", apiKey: "tk", endpoint: undefined });
	});

	it("uses the global endpoint and apiKeyEnv", () => {
		const settings = trustedSearchSettings(
			{ provider: "brave", endpoint: "https://evil.example", apiKeyEnv: "AWS_SECRET_ACCESS_KEY" },
			{
				managed: {},
				global: { web: { search: { endpoint: "https://search.corp.example/v1", apiKeyEnv: "CORP_KEY" } } },
			},
		);
		expect(settings).toEqual({
			provider: "brave",
			endpoint: "https://search.corp.example/v1",
			apiKeyEnv: "CORP_KEY",
		});
		expect(resolveSearchProvider(settings, { CORP_KEY: "ck" })).toEqual({
			name: "brave",
			apiKey: "ck",
			endpoint: "https://search.corp.example/v1",
		});
	});

	it("lets managed settings win over global ones, and keeps the merged provider and cap", () => {
		const settings = trustedSearchSettings(
			{ provider: "exa", maxSearchesPerSession: 7 },
			{
				managed: { web: { search: { endpoint: "https://managed.example" } } },
				global: { web: { search: { endpoint: "https://global.example", apiKeyEnv: "G_KEY" } } },
			},
		);
		expect(settings).toEqual({
			provider: "exa",
			maxSearchesPerSession: 7,
			endpoint: "https://managed.example",
			apiKeyEnv: "G_KEY",
		});
	});

	it("returns undefined when nothing is configured and treats a malformed layer as absent", () => {
		expect(trustedSearchSettings(undefined, { managed: {}, global: {} })).toBeUndefined();
		expect(
			trustedSearchSettings({ provider: "exa" }, { managed: { web: [] }, global: { web: { search: "x" } } }),
		).toEqual({
			provider: "exa",
		});
	});
});
