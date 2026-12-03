import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { VERSION } from "../../src/config.ts";
import { ACP_SDK_VERSION, PACKAGE_NAME, PACKAGE_VERSION } from "../../src/extensions/antigravity-acp/constants.ts";

describe("antigravity-acp constants", () => {
	it("keeps ACP_SDK_VERSION equal to the pinned @agentclientprotocol/sdk dependency", () => {
		const pkg = JSON.parse(fs.readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as {
			dependencies: Record<string, string>;
		};
		expect(ACP_SDK_VERSION).toBe(pkg.dependencies["@agentclientprotocol/sdk"]);
	});

	it("reports the Nycode identity and core version", () => {
		expect(PACKAGE_NAME).toBe("nycode-antigravity-acp");
		expect(PACKAGE_VERSION).toBe(VERSION);
	});
});
