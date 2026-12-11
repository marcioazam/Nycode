import { configDefaults, defineConfig, mergeConfig } from "vitest/config";
import defaultConfig from "./vitest.config.ts";

// The E2E suite (test/e2e, docs/specs/0013-suite-e2e.md): the built CLI against a fake provider on 127.0.0.1, driven
// through its public interfaces. It needs `npm run build` first. vitest.config.ts excludes test/e2e, so ./test.sh and
// CI's unit runs don't run it twice; this config drops that exclude. No retries: a flaky scenario is a defect.
const merged = mergeConfig(
	defaultConfig,
	defineConfig({
		test: {
			include: ["test/e2e/**/*.e2e.test.ts"],
			testTimeout: 120_000,
			hookTimeout: 60_000,
			retry: 0,
			maxWorkers: 8,
		},
	}),
);

export default { ...merged, test: { ...merged.test, exclude: [...configDefaults.exclude] } };
