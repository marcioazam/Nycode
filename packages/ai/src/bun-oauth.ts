import { anthropicOAuth } from "./auth/oauth/authorization-code/anthropic.ts";
import { openaiChatGPTOAuth } from "./auth/oauth/authorization-code/openai-chatgpt.ts";
import { openRouterOAuth } from "./auth/oauth/authorization-code/openrouter.ts";
import { githubCopilotOAuth } from "./auth/oauth/device-code/github-copilot.ts";
import { kimiCodingOAuth } from "./auth/oauth/device-code/kimi-coding.ts";
import { metaOAuth } from "./auth/oauth/device-code/meta.ts";
import { xaiOAuth } from "./auth/oauth/device-code/xai.ts";
import { registerBundledOAuthFlowLoaders } from "./auth/oauth/load.ts";
import { openaiCodexOAuth } from "./auth/oauth/openai-codex.ts";
import { createRadiusOAuth } from "./auth/oauth/radius.ts";

/** Register OAuth flows statically embedded in the standalone Bun binary. */
export function registerBunOAuthFlows(): void {
	registerBundledOAuthFlowLoaders({
		anthropic: () => anthropicOAuth,
		openaiCodex: () => openaiCodexOAuth,
		openaiChatGPT: () => openaiChatGPTOAuth,
		githubCopilot: () => githubCopilotOAuth,
		openrouter: () => openRouterOAuth,
		kimiCoding: () => kimiCodingOAuth,
		meta: () => metaOAuth,
		xai: () => xaiOAuth,
		radius: createRadiusOAuth,
	});
}
