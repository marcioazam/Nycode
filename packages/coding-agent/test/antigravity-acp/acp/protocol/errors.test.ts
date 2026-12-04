import { describe, expect, it } from "vitest";

import { redact } from "../../../../src/extensions/antigravity-acp/acp/protocol/errors.ts";

describe("diagnostic redaction", () => {
	it("removes proxy URL credentials and Basic authorization values", () => {
		const proxyUrl = ["http://", "user", ":", "proxy-password", "@proxy.test:8080"].join("");
		const basicToken = Buffer.from("user:password").toString("base64");
		const output = redact(`HTTPS_PROXY=${proxyUrl}\nProxy-Authorization: Basic ${basicToken}`);
		expect(output).toContain("http://<redacted>@proxy.test:8080");
		expect(output).not.toContain("proxy-password");
		expect(output).not.toContain(basicToken);
	});
	it("removes common API key, OAuth, header, and cookie secrets", () => {
		const input = [
			`${"AIza"}1234567890abcdef`,
			`refresh_token=${"1//"}abcdefghijklmnopqrstuvwxyz`,
			`"access_token":"${"ya29."}abcdefghijklmnopqrstuvwxyz"`,
			"Authorization: Bearer header-secret-value",
			"Cookie: session=secret-value",
		].join("\n");
		const output = redact(input);
		expect(output).not.toContain("1234567890abcdef");
		expect(output).not.toContain("abcdefghijklmnopqrstuvwxyz");
		expect(output).not.toContain("header-secret-value");
		expect(output).not.toContain("session=secret-value");
		expect(output.match(/<redacted>/gu)?.length).toBeGreaterThanOrEqual(5);
	});
});
