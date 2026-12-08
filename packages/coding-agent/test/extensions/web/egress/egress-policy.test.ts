// web.allowedDomains / web.blockedDomains egress policy for web_fetch and web_search (port of #537 C05).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ExtensionAPI, ExtensionToolContext, ToolDefinition } from "../../../../src/core/extensions/types.ts";
import { checkWebEgress, domainMatches, resolveWebEgressPolicy } from "../../../../src/extensions/web/egress-policy.ts";
import webExtension from "../../../../src/extensions/web/index.ts";
import { filterByDomain } from "../../../../src/extensions/web/search-providers.ts";

beforeEach(() => vi.stubEnv("NYCODE_OFFLINE", ""));
afterEach(() => vi.unstubAllEnvs());

const verdict = (url: string, sources: Parameters<typeof resolveWebEgressPolicy>[0]) =>
	checkWebEgress(url, resolveWebEgressPolicy(sources));

describe("web egress policy", () => {
	it("matches a domain and its subdomains only", () => {
		expect(domainMatches("docs.github.com", "github.com")).toBe(true);
		expect(domainMatches("github.com.", ".GitHub.com")).toBe(true);
		expect(domainMatches("evilgithub.com", "github.com")).toBe(false);
		expect(domainMatches("github.com", "")).toBe(false);
	});

	it("imposes nothing when unset", () => {
		expect(verdict("https://example.com/", { managed: {}, global: {}, env: {} })).toEqual({ allowed: true });
	});

	it("allows only listed domains, and an empty allowlist denies every host", () => {
		const global = { web: { allowedDomains: ["github.com"] } };
		expect(verdict("https://api.github.com/x", { managed: {}, global, env: {} }).allowed).toBe(true);
		const denied = verdict("https://example.com/", { managed: {}, global, env: {} });
		expect(denied).toEqual({
			allowed: false,
			reason: 'Blocked by web.allowedDomains policy: host "example.com" is outside allowed domains (github.com).',
		});
		const empty = verdict("https://github.com/", { managed: {}, global: { web: { allowedDomains: [] } }, env: {} });
		expect(empty.allowed === false && empty.reason).toContain("none (empty allowlist)");
	});

	it("lets blocked win over allowed, and unions blocked lists across managed, global and env", () => {
		const sources = {
			managed: { web: { blockedDomains: ["tracker.io"] } },
			global: { web: { allowedDomains: ["github.com", "tracker.io"], blockedDomains: ["gist.github.com"] } },
			env: { NYCODE_WEB_BLOCKED_DOMAINS: " Bad.example , " },
		};
		expect(verdict("https://gist.github.com/", sources).allowed).toBe(false);
		expect(verdict("https://tracker.io/", sources).allowed).toBe(false);
		expect(verdict("https://www.bad.example/", sources).allowed).toBe(false);
		expect(verdict("https://github.com/", sources).allowed).toBe(true);
	});

	it("requires every allowlist layer to allow the host (managed narrows the user's list)", () => {
		const sources = {
			managed: { web: { allowedDomains: ["github.com"] } },
			global: { web: { allowedDomains: ["github.com", "npmjs.com"] } },
			env: { NYCODE_WEB_ALLOWED_DOMAINS: "npmjs.com,github.com" },
		};
		expect(verdict("https://github.com/", sources).allowed).toBe(true);
		expect(verdict("https://npmjs.com/", sources).allowed).toBe(false);
	});

	it("ignores malformed settings values and rejects an invalid URL", () => {
		const sources = { managed: { web: [] }, global: { web: { allowedDomains: "github.com" } }, env: {} };
		expect(verdict("https://example.com/", sources).allowed).toBe(true);
		expect(verdict("not a url", sources)).toEqual({ allowed: false, reason: 'Invalid URL "not a url".' });
	});

	it("keeps the per-call search domain filter on the shared matcher", () => {
		const results = [
			{ title: "a", url: "https://docs.github.com/x", snippet: "" },
			{ title: "b", url: "https://example.com/", snippet: "" },
		];
		expect(filterByDomain(results, ["github.com"], undefined).map((r) => r.title)).toEqual(["a"]);
		expect(filterByDomain(results, undefined, ["github.com"]).map((r) => r.title)).toEqual(["b"]);
	});
});

describe("web_fetch under the egress policy", () => {
	it("refuses a blocked host before any DNS lookup or request", async () => {
		vi.stubEnv("NYCODE_WEB_BLOCKED_DOMAINS", "blocked.invalid");
		const tools = new Map<string, ToolDefinition>();
		webExtension({
			registerTool: (tool: ToolDefinition) => tools.set(tool.name, tool),
			getSettings: () => ({}),
			on: () => {},
		} as unknown as ExtensionAPI);
		const tool = tools.get("web_fetch");
		if (!tool) throw new Error("web_fetch was not registered");
		// A .invalid host never resolves, so reaching DNS would fail with a different message.
		const message = await tool
			.execute(
				"call-1",
				{ url: "https://sub.blocked.invalid/" },
				undefined,
				undefined,
				undefined as unknown as ExtensionToolContext,
			)
			.then(
				() => "",
				(error: Error) => error.message,
			);
		expect(message).toBe('Blocked by web.blockedDomains policy: host "sub.blocked.invalid" is not allowed.');
	});
});
