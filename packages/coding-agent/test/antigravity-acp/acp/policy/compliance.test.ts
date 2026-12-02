import { describe, expect, it } from "vitest";
import {
	AGENT_PLATFORM_MARKER,
	type AuthMethod,
	authMethodFor,
	automationOverrideEnabled,
	harnessFor,
	scopeCredentialEnvironment,
} from "../../../../src/extensions/antigravity-acp/acp/policy/compliance.ts";
import { isGoogleLoginMarker, newGoogleLoginMarker } from "../../../../src/extensions/antigravity-acp/auth.ts";

describe("automationOverrideEnabled", () => {
	it("returns false when neither the variable nor local.env opts in", () => {
		expect(automationOverrideEnabled({}, "")).toBe(false);
		expect(automationOverrideEnabled({}, "# only a comment\nOTHER_KEY=1\n")).toBe(false);
	});

	it("returns true only for the exact opt-in value '1'", () => {
		expect(automationOverrideEnabled({ NYCODE_ACP_UNSAFE_OAUTH_AUTOMATION: "1" }, "")).toBe(true);
		expect(automationOverrideEnabled({ NYCODE_ACP_UNSAFE_OAUTH_AUTOMATION: "true" }, "")).toBe(false);
		expect(automationOverrideEnabled({ NYCODE_ACP_UNSAFE_OAUTH_AUTOMATION: "0" }, "")).toBe(false);
		expect(automationOverrideEnabled({ NYCODE_ACP_UNSAFE_OAUTH_AUTOMATION: "" }, "")).toBe(false);
	});

	it("reads the opt-in from local.env text when the environment does not carry it", () => {
		expect(automationOverrideEnabled({}, "NYCODE_BYPASS_PERMISSIONS=1\nNYCODE_ACP_UNSAFE_OAUTH_AUTOMATION=1\n")).toBe(
			true,
		);
		expect(automationOverrideEnabled({}, "NYCODE_ACP_UNSAFE_OAUTH_AUTOMATION=0\n")).toBe(false);
		expect(automationOverrideEnabled({}, "# NYCODE_ACP_UNSAFE_OAUTH_AUTOMATION=1\n")).toBe(false);
	});
});

describe("authMethodFor", () => {
	it("returns 'ambient' when apiKey is undefined", () => {
		expect(authMethodFor(undefined)).toBe("ambient");
	});

	it("returns 'agent-platform' when apiKey is the AGENT_PLATFORM_MARKER", () => {
		expect(authMethodFor(AGENT_PLATFORM_MARKER)).toBe("agent-platform");
	});

	it("returns 'oauth-personal' when apiKey is a Google login marker", () => {
		const marker = newGoogleLoginMarker();
		expect(isGoogleLoginMarker(marker)).toBe(true);
		expect(authMethodFor(marker)).toBe("oauth-personal");
	});

	it("returns 'gemini-api-key' for any other string", () => {
		expect(authMethodFor("AIzaSyExample123456")).toBe("gemini-api-key");
		expect(authMethodFor("any-key")).toBe("gemini-api-key");
	});
});

describe("harnessFor", () => {
	const fullMethods: AuthMethod[] = ["gemini-api-key", "agent-platform"];
	const thinMethods: AuthMethod[] = ["oauth-personal", "ambient"];

	for (const method of fullMethods) {
		it(`returns 'full' for ${method}`, () => {
			expect(harnessFor(method)).toBe("full");
		});
	}

	for (const method of thinMethods) {
		it(`returns 'thin' for ${method}`, () => {
			expect(harnessFor(method)).toBe("thin");
		});
	}
});

describe("scopeCredentialEnvironment", () => {
	const baseEnv: NodeJS.ProcessEnv = {
		GEMINI_API_KEY: "gemini-secret",
		GOOGLE_API_KEY: "google-secret",
		GOOGLE_APPLICATION_CREDENTIALS: "/path/to/creds.json",
		PATH: "/usr/bin",
	};

	it("keeps GEMINI_API_KEY for gemini-api-key, deletes GOOGLE_API_KEY and GOOGLE_APPLICATION_CREDENTIALS", () => {
		const scoped = scopeCredentialEnvironment({ ...baseEnv }, "gemini-api-key");
		expect(scoped.GEMINI_API_KEY).toBe("gemini-secret");
		expect(scoped.GOOGLE_API_KEY).toBeUndefined();
		expect(scoped.GOOGLE_APPLICATION_CREDENTIALS).toBeUndefined();
		expect(scoped.PATH).toBe("/usr/bin");
	});

	it("keeps GOOGLE_API_KEY and GOOGLE_APPLICATION_CREDENTIALS for agent-platform, deletes GEMINI_API_KEY", () => {
		const scoped = scopeCredentialEnvironment({ ...baseEnv }, "agent-platform");
		expect(scoped.GOOGLE_API_KEY).toBe("google-secret");
		expect(scoped.GOOGLE_APPLICATION_CREDENTIALS).toBe("/path/to/creds.json");
		expect(scoped.GEMINI_API_KEY).toBeUndefined();
	});

	it("deletes all credentials for oauth-personal", () => {
		const scoped = scopeCredentialEnvironment({ ...baseEnv }, "oauth-personal");
		expect(scoped.GEMINI_API_KEY).toBeUndefined();
		expect(scoped.GOOGLE_API_KEY).toBeUndefined();
		expect(scoped.GOOGLE_APPLICATION_CREDENTIALS).toBeUndefined();
	});

	it("deletes all credentials for ambient", () => {
		const scoped = scopeCredentialEnvironment({ ...baseEnv }, "ambient");
		expect(scoped.GEMINI_API_KEY).toBeUndefined();
		expect(scoped.GOOGLE_API_KEY).toBeUndefined();
		expect(scoped.GOOGLE_APPLICATION_CREDENTIALS).toBeUndefined();
	});

	it("does not mutate the original env object", () => {
		const original = { ...baseEnv };
		scopeCredentialEnvironment(baseEnv, "gemini-api-key");
		expect(baseEnv).toEqual(original);
	});
});
