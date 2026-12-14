import { homedir, userInfo } from "node:os";
import { describe, expect, it } from "vitest";
import { scrubTestSessionEnv } from "../../../../vitest.base.ts";

const KEPT_NAMES = new Set(["NYCODE_TEST_LIVE", "NYCODE_NO_LOCAL_LLM", "AWS_EC2_METADATA_DISABLED"]);

describe.skipIf(process.env.NYCODE_TEST_LIVE)("packages/ai vitest worker environment", () => {
	it("uses a throwaway HOME", () => {
		expect(homedir()).not.toBe(userInfo().homedir);
	});

	it("carries no session variable or provider credential", () => {
		const leaked = Object.keys(process.env).filter(
			(name) =>
				!KEPT_NAMES.has(name) &&
				(name.startsWith("NYCODE_") ||
					name.startsWith("AWS_") ||
					name === "GOOGLE_APPLICATION_CREDENTIALS" ||
					/_(API_KEY|TOKEN)$/.test(name)),
		);
		expect(leaked).toEqual([]);
	});
});

describe("scrubTestSessionEnv", () => {
	const sessionEnv = (): NodeJS.ProcessEnv => ({
		NYCODE_PERMISSION_MODE: "bypass",
		NYCODE_NO_LOCAL_LLM: "1",
		NYCODE_E2E_CLI: "/tmp/nycode-under-test/cli.js",
		OPENAI_API_KEY: "sk-fake",
		GH_TOKEN: "fake",
		CLAUDE_CODE_OAUTH_TOKEN: "fake",
		AWS_ACCESS_KEY_ID: "fake",
		AWS_SECRET_ACCESS_KEY: "fake",
		AWS_EC2_METADATA_DISABLED: "true",
		GOOGLE_APPLICATION_CREDENTIALS: "/nonexistent",
		PATH: "/usr/bin",
	});

	it("drops session variables and provider credentials when NYCODE_TEST_LIVE is unset", () => {
		const env = sessionEnv();
		scrubTestSessionEnv(env);
		// NYCODE_E2E_CLI names the built CLI the E2E tests run: no session state, no credential.
		expect(env).toEqual({
			NYCODE_NO_LOCAL_LLM: "1",
			NYCODE_E2E_CLI: "/tmp/nycode-under-test/cli.js",
			AWS_EC2_METADATA_DISABLED: "true",
			PATH: "/usr/bin",
		});
	});

	it("keeps the credentials but drops session variables when NYCODE_TEST_LIVE=1", () => {
		const env = { ...sessionEnv(), NYCODE_TEST_LIVE: "1" };
		scrubTestSessionEnv(env);
		expect(env).toEqual({
			NYCODE_TEST_LIVE: "1",
			NYCODE_NO_LOCAL_LLM: "1",
			NYCODE_E2E_CLI: "/tmp/nycode-under-test/cli.js",
			OPENAI_API_KEY: "sk-fake",
			GH_TOKEN: "fake",
			CLAUDE_CODE_OAUTH_TOKEN: "fake",
			AWS_ACCESS_KEY_ID: "fake",
			AWS_SECRET_ACCESS_KEY: "fake",
			AWS_EC2_METADATA_DISABLED: "true",
			GOOGLE_APPLICATION_CREDENTIALS: "/nonexistent",
			PATH: "/usr/bin",
		});
	});
});
