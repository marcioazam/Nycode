import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		globals: true,
		environment: "node",
		reporters: process.env.GITHUB_ACTIONS ? ["dot", "github-actions"] : ["dot"],
		testTimeout: 30_000, // as in the other packages: a real worker takes over 5 s to start on a loaded machine
		// Run with `--coverage`; the repository contract is 80% in every first-party file.
		coverage: {
			provider: "v8",
			include: ["src/**/*.ts"],
			exclude: ["src/**/*.d.ts"],
			reporter: ["text-summary", "text"],
			thresholds: { perFile: true, lines: 80, functions: 80, branches: 80, statements: 80 },
		},
	},
	resolve: { conditions: ["source"] },
	ssr: { resolve: { conditions: ["source"] } },
});
