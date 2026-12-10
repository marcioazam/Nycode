import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const AMBIENT_PROXY_ENV_NAMES = [
	"HTTP_PROXY",
	"HTTPS_PROXY",
	"ALL_PROXY",
	"NO_PROXY",
	"http_proxy",
	"https_proxy",
	"all_proxy",
	"no_proxy",
	"NODE_USE_ENV_PROXY",
] as const;

export function scrubAmbientTestProxyEnv(env: NodeJS.ProcessEnv = process.env): void {
	if (env.NYCODE_TEST_LIVE) return;
	for (const key of AMBIENT_PROXY_ENV_NAMES) {
		delete env[key];
	}
}

scrubAmbientTestProxyEnv();

export const workspaceSourcePaths = {
	telemetryIndex: fileURLToPath(new URL("./packages/telemetry/src/index.ts", import.meta.url)),
	telemetryRender: fileURLToPath(new URL("./packages/telemetry/src/render.ts", import.meta.url)),
	telemetryTesting: fileURLToPath(new URL("./packages/telemetry/src/testing/index.ts", import.meta.url)),
	schemaIndex: fileURLToPath(new URL("./packages/schema/src/index.ts", import.meta.url)),
	schemaFormats: fileURLToPath(new URL("./packages/schema/src/formats/index.ts", import.meta.url)),
	mcpIndex: fileURLToPath(new URL("./packages/mcp/src/index.ts", import.meta.url)),
	mcpConfigSchema: fileURLToPath(new URL("./packages/mcp/src/config-schema.ts", import.meta.url)),
	mcpOAuth: fileURLToPath(new URL("./packages/mcp/src/oauth/index.ts", import.meta.url)),
	mcpTesting: fileURLToPath(new URL("./packages/mcp/src/testing/index.ts", import.meta.url)),
	aiIndex: fileURLToPath(new URL("./packages/ai/src/index.ts", import.meta.url)),
	aiCompat: fileURLToPath(new URL("./packages/ai/src/compat.ts", import.meta.url)),
	aiModels: fileURLToPath(new URL("./packages/ai/src/models/models.ts", import.meta.url)),
	aiOAuth: fileURLToPath(new URL("./packages/ai/src/oauth.ts", import.meta.url)),
	aiApi: fileURLToPath(new URL("./packages/ai/src/api", import.meta.url)),
	aiProviders: fileURLToPath(new URL("./packages/ai/src/providers", import.meta.url)),
	aiUtils: fileURLToPath(new URL("./packages/ai/src/utils", import.meta.url)),
	agentIndex: fileURLToPath(new URL("./packages/agent/src/index.ts", import.meta.url)),
	codemodeIndex: fileURLToPath(new URL("./packages/codemode/src/index.ts", import.meta.url)),
	codemodeDeclarations: fileURLToPath(new URL("./packages/codemode/src/declarations.ts", import.meta.url)),
	codemodeSource: fileURLToPath(new URL("./packages/codemode/src/source.ts", import.meta.url)),
	codingAgentIndex: fileURLToPath(new URL("./packages/coding-agent/src/index.ts", import.meta.url)),
	tuiIndex: fileURLToPath(new URL("./packages/tui/src/index.ts", import.meta.url)),
} as const;

/**
 * Aliases for the `@nycode/ai` subpaths whose source lives in a topic subdirectory (`./utils/retry` is
 * `src/utils/retry/retry.ts`). The package's `exports` map owns that mapping: `./dist/<path>.js` is `src/<path>.ts`.
 * The eval image ships this file without `packages/ai` (`packages/evals/docker/install-runtime.mjs`) and uses none
 * of these aliases, so there a missing manifest yields none.
 */
const aiManifestUrl = new URL("./packages/ai/package.json", import.meta.url);
const aiManifest: { exports: Record<string, { import: string }> } = existsSync(aiManifestUrl)
	? JSON.parse(readFileSync(aiManifestUrl, "utf8"))
	: { exports: {} };
const aiGroupedSubpathAliases = Object.entries(aiManifest.exports)
	.filter(([subpath]) => /^\.\/(?:api|utils|providers)\/[^*]+$/.test(subpath) || /^\.\/[^*/]+$/.test(subpath))
	.map(([subpath, target]) => ({
		find: `@nycode/ai/${subpath.slice(2)}`,
		replacement: fileURLToPath(
			new URL(target.import.replace(/^\.\/dist\/(.+)\.js$/, "./packages/ai/src/$1.ts"), import.meta.url),
		),
	}));

export default defineConfig({
	resolve: {
		alias: [
			{ find: /^@nycode\/telemetry$/, replacement: workspaceSourcePaths.telemetryIndex },
			{ find: /^@nycode\/telemetry\/render$/, replacement: workspaceSourcePaths.telemetryRender },
			{ find: /^@nycode\/telemetry\/testing$/, replacement: workspaceSourcePaths.telemetryTesting },
			{ find: /^@nycode\/schema$/, replacement: workspaceSourcePaths.schemaIndex },
			{ find: /^@nycode\/schema\/formats$/, replacement: workspaceSourcePaths.schemaFormats },
			{ find: /^@nycode\/mcp$/, replacement: workspaceSourcePaths.mcpIndex },
			{ find: /^@nycode\/mcp\/config-schema$/, replacement: workspaceSourcePaths.mcpConfigSchema },
			{ find: /^@nycode\/mcp\/oauth$/, replacement: workspaceSourcePaths.mcpOAuth },
			{ find: /^@nycode\/mcp\/testing$/, replacement: workspaceSourcePaths.mcpTesting },
			{ find: /^@nycode\/ai$/, replacement: workspaceSourcePaths.aiIndex },
			{ find: /^@nycode\/ai\/compat$/, replacement: workspaceSourcePaths.aiCompat },
			{ find: /^@nycode\/ai\/models$/, replacement: workspaceSourcePaths.aiModels },
			{ find: /^@nycode\/ai\/oauth$/, replacement: workspaceSourcePaths.aiOAuth },
			...aiGroupedSubpathAliases,
			{
				find: /^@nycode\/ai\/utils\/(.+)$/,
				replacement: `${workspaceSourcePaths.aiUtils}/$1.ts`,
			},
			{
				find: /^@nycode\/ai\/api\/(.+)$/,
				replacement: `${workspaceSourcePaths.aiApi}/$1.ts`,
			},
			{
				find: /^@nycode\/ai\/providers\/(.+)$/,
				replacement: `${workspaceSourcePaths.aiProviders}/$1.ts`,
			},
			{ find: /^@nycode\/agent-core$/, replacement: workspaceSourcePaths.agentIndex },
			{ find: /^@nycode\/codemode$/, replacement: workspaceSourcePaths.codemodeIndex },
			{ find: /^@nycode\/codemode\/declarations$/, replacement: workspaceSourcePaths.codemodeDeclarations },
			{ find: /^@nycode\/codemode\/source$/, replacement: workspaceSourcePaths.codemodeSource },
			{ find: /^@nycode\/tui$/, replacement: workspaceSourcePaths.tuiIndex },
		],
	},
});
