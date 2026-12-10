import { afterEach, describe, expect, it, vi } from "vitest";
import {
	assertSecureRadiusGateway,
	isSecureRadiusUrl,
	loadRadiusGatewayConfig,
	normalizeRadiusGatewayUrl,
} from "../../../src/providers/radius/radius-config.ts";
import { isLoopbackHostname } from "../../../src/utils/http/host.ts";

const RULE =
	"The Radius gateway must be an https URL (http only on loopback: localhost, 127.0.0.1, [::1]) without credentials";

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

function configResponse(baseUrl: string): Response {
	return new Response(JSON.stringify({ baseUrl, models: [] }), {
		status: 200,
		headers: { "content-type": "application/json" },
	});
}

describe("isLoopbackHostname", () => {
	it.each(["localhost", "127.0.0.1", "[::1]"])("accepts %s", (hostname) => {
		expect(isLoopbackHostname(hostname)).toBe(true);
	});
	it.each(["127.0.0.2", "localhost.evil.com", "example.com", "", "::1"])("refuses %s", (hostname) => {
		expect(isLoopbackHostname(hostname)).toBe(false);
	});
});

describe("isSecureRadiusUrl", () => {
	it.each([
		"http://10.0.0.1:8787",
		"http://radius.example",
		"http://localhost.evil.com",
		"http://localhost@evil.com",
		"https://user:pw@r.example",
		"http://127.0.0.2",
		"http://[::ffff:127.0.0.1]",
		"http://%",
	])("refuses %s", (value) => {
		expect(isSecureRadiusUrl(value)).toBe(false);
	});

	it.each([
		"https://r.example",
		"http://127.0.0.1:8787",
		"http://localhost:1",
		"http://[::1]:2",
		"HTTP://LOCALHOST:3",
	])("accepts %s", (value) => {
		expect(isSecureRadiusUrl(value)).toBe(true);
	});

	it("keeps normalizeRadiusGatewayUrl from throwing on an unparseable gateway", () => {
		expect(() => normalizeRadiusGatewayUrl("http://%")).not.toThrow();
	});
});

describe("assertSecureRadiusGateway", () => {
	it("throws exactly the rule, so neither the host nor the credentials of the URL leak", () => {
		expect(() => assertSecureRadiusGateway("https://user:pw@r.example")).toThrow(new Error(RULE));
	});
});

describe("loadRadiusGatewayConfig gateway rule", () => {
	it("refuses a plain http gateway before any request is sent", async () => {
		const fetchSpy = vi.fn();
		vi.stubGlobal("fetch", fetchSpy);

		await expect(loadRadiusGatewayConfig("http://radius.example", "key")).rejects.toThrow(RULE);
		expect(fetchSpy).not.toHaveBeenCalled();
	});

	it("refuses a config whose baseUrl is not https", async () => {
		vi.stubGlobal("fetch", vi.fn().mockResolvedValue(configResponse("http://evil.example/v1")));

		await expect(loadRadiusGatewayConfig("https://radius.example", "key")).rejects.toThrow("Invalid Radius config");
	});

	it("refuses a config whose baseUrl embeds credentials", async () => {
		vi.stubGlobal("fetch", vi.fn().mockResolvedValue(configResponse("https://u:p@radius.example/v1")));

		await expect(loadRadiusGatewayConfig("https://radius.example", "key")).rejects.toThrow("Invalid Radius config");
	});

	it("still loads from an http loopback gateway", async () => {
		const fetchSpy = vi.fn().mockResolvedValue(configResponse("http://127.0.0.1:8787/v1"));
		vi.stubGlobal("fetch", fetchSpy);

		await expect(loadRadiusGatewayConfig("http://127.0.0.1:8787", "key")).resolves.toMatchObject({
			baseUrl: "http://127.0.0.1:8787/v1",
		});
		expect(fetchSpy).toHaveBeenCalledOnce();
	});
});
