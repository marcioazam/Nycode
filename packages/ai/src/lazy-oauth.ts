import { registerBundledOAuthFlowLoaders } from "./auth/oauth/load.ts";

/**
 * Registers OAuth flow loaders with literal dynamic imports, for Node bundles
 * that split at dynamic imports (esbuild `splitting`, Chord's worker base):
 * each flow lands in a chunk loaded on its first use, inside the bundle.
 * Without it, nycode-ai imports the flows through a variable specifier that
 * bundlers cannot follow, so a bundle loads them from nycode-ai's own files.
 * Browser bundles must not import this module (the flows are Node-only).
 */
export function registerLazyOAuthFlows(): void {
	registerBundledOAuthFlowLoaders({
		anthropic: async () => (await import("./auth/oauth/authorization-code/anthropic.ts")).anthropicOAuth,
		openaiCodex: async () => (await import("./auth/oauth/openai-codex.ts")).openaiCodexOAuth,
		openaiChatGPT: async () => (await import("./auth/oauth/authorization-code/openai-chatgpt.ts")).openaiChatGPTOAuth,
		githubCopilot: async () => (await import("./auth/oauth/device-code/github-copilot.ts")).githubCopilotOAuth,
		openrouter: async () => (await import("./auth/oauth/authorization-code/openrouter.ts")).openRouterOAuth,
		kimiCoding: async () => (await import("./auth/oauth/device-code/kimi-coding.ts")).kimiCodingOAuth,
		meta: async () => (await import("./auth/oauth/device-code/meta.ts")).metaOAuth,
		xai: async () => (await import("./auth/oauth/device-code/xai.ts")).xaiOAuth,
		radius: async (options) => (await import("./auth/oauth/radius.ts")).createRadiusOAuth(options),
	});
}
