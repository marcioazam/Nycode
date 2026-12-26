import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { configDefaults, defineConfig, mergeConfig } from "vitest/config";
import baseConfig, { scrubAmbientTestProxyEnv, scrubTestSessionEnv, workspaceSourcePaths } from "../../vitest.base.ts";

// `import ".../config.ts?as-bun-binary"` loads config.ts as a compiled Bun binary sees it: from a `$bunfs`
// URL. Only an explicit query opts in; every normal import keeps the real file URL.
const asBunBinary = {
	name: "as-bun-binary",
	transform(code: string, id: string) {
		if (!id.endsWith("?as-bun-binary")) return undefined;
		return { code: code.replaceAll("import.meta.url", JSON.stringify("file:///$bunfs/root/nycode")), map: null };
	},
};

// Every test gets a throwaway home: sessions, plans and settings must never land in the user's ~/.nycode/agent.
// HOME and not NYCODE_CODING_AGENT_DIR, which would win over the fake homes many tests set up themselves.
const testHome = mkdtempSync(join(tmpdir(), "nycode-vitest-home-"));
process.on("exit", () => rmSync(testHome, { recursive: true, force: true }));
scrubTestSessionEnv(process.env);
scrubAmbientTestProxyEnv(process.env);

export default mergeConfig(
	baseConfig,
	defineConfig({
		plugins: [asBunBinary],
		test: {
			globals: true,
			environment: "node",
			// resources/ holds embedded skill tests and the status-line tests run under node:test (see the "test" script), not vitest.
			// test/e2e is the E2E suite over the built CLI: `npm run test:e2e` (vitest.e2e.config.ts) runs it.
			exclude: [...configDefaults.exclude, "resources/**", "test/resources/statusline/**", "test/e2e/**"],
			testTimeout: 30000,
			setupFiles: ["./test/vitest-environment/wait-for.ts"],
			// Tests run offline by default; opt in with allowNetwork() from test/vitest-environment/allow-network.ts.
			// NYCODE_SUBAGENT_SCRATCH=0: a test that loads the subagent extension as a child must not move the worker's TMPDIR.
			// USERPROFILE and the XDG base directories follow HOME as `test.sh` does, so a direct `npx vitest` never reads the real ones.
			env: {
				NYCODE_OFFLINE: "1",
				NYCODE_TUI_STRICT: "1",
				HOME: testHome,
				USERPROFILE: testHome,
				XDG_CONFIG_HOME: join(testHome, ".config"),
				XDG_CACHE_HOME: join(testHome, ".cache"),
				NYCODE_SUBAGENT_SCRATCH: "0",
			},
			unstubEnvs: true,
			reporters: process.env.GITHUB_ACTIONS ? ["dot", "github-actions"] : ["dot"],
			silent: "passed-only",
			server: {
				deps: {
					external: [/@silvia-odwyer\/photon-node/],
				},
			},
		},
		resolve: {
			alias: [
				{ find: /^@nycode\/ai$/, replacement: workspaceSourcePaths.aiIndex },
				{ find: /^@nycode\/agent-core$/, replacement: workspaceSourcePaths.agentIndex },
			],
		},
	}),
);
