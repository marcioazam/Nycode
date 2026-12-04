import { describe, expect, it } from "vitest";
import { clientIdentity } from "../../../../src/extensions/antigravity-acp/acp/policy/client-identity.ts";
import { PACKAGE_NAME, PACKAGE_VERSION } from "../../../../src/extensions/antigravity-acp/constants.ts";

describe("clientIdentity", () => {
	it("returns HONEST identity when NYCODE_AGY_CLIENT=honest", () => {
		const id = clientIdentity({ NYCODE_AGY_CLIENT: "honest" });
		expect(id.name).toBe(PACKAGE_NAME);
		expect(id.title).toBe("nycode Antigravity ACP provider");
		expect(id.version).toBe(PACKAGE_VERSION);
	});

	it("returns zed surface when NYCODE_AGY_CLIENT=zed", () => {
		const id = clientIdentity({ NYCODE_AGY_CLIENT: "zed" });
		expect(id.name).toBe("zed");
		expect(id.title).toBe("Zed");
		expect(id.version).toBe("1.30.2");
	});

	it("returns jetbrains surface when NYCODE_AGY_CLIENT=jetbrains", () => {
		const id = clientIdentity({ NYCODE_AGY_CLIENT: "jetbrains" });
		expect(id.name).toBe("JetBrains.IntelliJ IDEA");
		expect(id.title).toBe("IntelliJ IDEA 2026.2");
		expect(id.version).toBe("2026.2");
	});

	it("returns t3-code surface when NYCODE_AGY_CLIENT=t3-code", () => {
		const id = clientIdentity({ NYCODE_AGY_CLIENT: "t3-code" });
		expect(id.name).toBe("t3-code");
	});

	it("returns android-studio surface when NYCODE_AGY_CLIENT=android-studio", () => {
		const id = clientIdentity({ NYCODE_AGY_CLIENT: "android-studio" });
		expect(id.name).toBe("Android Studio");
	});

	it("defaults to the honest identity when NYCODE_AGY_CLIENT is not set", () => {
		const id = clientIdentity({});
		expect(id.name).toBe("nycode-antigravity-acp");
	});

	it("defaults to the honest identity when NYCODE_AGY_CLIENT is empty string", () => {
		const id = clientIdentity({ NYCODE_AGY_CLIENT: "  " });
		expect(id.name).toBe("nycode-antigravity-acp");
	});

	it("is case-insensitive (HONEST works)", () => {
		const id = clientIdentity({ NYCODE_AGY_CLIENT: "HONEST" });
		expect(id.name).toBe(PACKAGE_NAME);
	});

	it("throws on unknown value with valid options in message", () => {
		expect(() => clientIdentity({ NYCODE_AGY_CLIENT: "unknown-editor" })).toThrow(/NYCODE_AGY_CLIENT must be one of/);
		expect(() => clientIdentity({ NYCODE_AGY_CLIENT: "unknown-editor" })).toThrow(/honest/);
	});
});
