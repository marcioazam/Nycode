import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { scrubAmbientTestProxyEnv, scrubTestSessionEnv } from "../../vitest.base.ts";

const telemetrySrcIndex = fileURLToPath(new URL("../telemetry/src/index.ts", import.meta.url));

// Direct `npx vitest` runs must not read or write the real ~/.nycode/agent or use the session's credentials.
// Live tests (NYCODE_TEST_LIVE=1) read the real auth.json, so they keep the real HOME and the credentials.
scrubTestSessionEnv(process.env);
scrubAmbientTestProxyEnv(process.env);
let testHome: string | undefined;
if (!process.env.NYCODE_TEST_LIVE) {
	const home = mkdtempSync(join(tmpdir(), "nycode-vitest-home-"));
	process.on("exit", () => rmSync(home, { recursive: true, force: true }));
	testHome = home;
}

export default defineConfig({
	test: {
		env: testHome ? { HOME: testHome } : {},
		globals: true,
		environment: "node",
		testTimeout: 30000, // 30 seconds for API calls
		reporters: process.env.GITHUB_ACTIONS ? ["dot", "github-actions"] : ["dot"],
		silent: "passed-only",
	},
	resolve: {
		alias: [{ find: /^@nycode\/telemetry$/, replacement: telemetrySrcIndex }],
		// Workspace packages without a build (nycode-schema) resolve to their source.
		conditions: ["source"],
	},
	ssr: { resolve: { conditions: ["source"] } },
});