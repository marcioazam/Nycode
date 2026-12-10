import { vi } from "vitest";
import { githubCopilotOAuth } from "../../../../src/auth/oauth/device-code/github-copilot.ts";

export const neverAbortedSignal = new AbortController().signal;

export const testCopilotAccessToken = "tid=test;exp=9999999999;proxy-ep=proxy.individual.githubcopilot.com;";
export const testCopilotModelsUrl = "https://api.individual.githubcopilot.com/models";

export function jsonResponse(body: unknown, status: number = 200, headers?: Record<string, string>): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: {
			"Content-Type": "application/json",
			...headers,
		},
	});
}

export function getUrl(input: unknown): string {
	if (typeof input === "string") {
		return input;
	}
	if (input instanceof URL) {
		return input.toString();
	}
	if (input instanceof Request) {
		return input.url;
	}
	throw new Error(`Unsupported fetch input: ${String(input)}`);
}

export function requireModelId(models: readonly { id: string }[], index: number): string {
	const model = models[index];
	if (!model) throw new Error(`Expected a GitHub Copilot model at index ${index}`);
	return model.id;
}

export function stubGitHubCopilotLoginFetch(options: {
	models: () => Response;
	policy?: (modelId: string) => Response;
}): void {
	const fetchMock = vi.fn(async (input: string | URL | Request): Promise<Response> => {
		const url = getUrl(input);
		if (url.endsWith("/login/device/code")) {
			return jsonResponse({
				device_code: "device-code",
				user_code: "ABCD-EFGH",
				verification_uri: "https://github.com/login/device",
				interval: 1,
				expires_in: 900,
			});
		}
		if (url.endsWith("/login/oauth/access_token")) {
			return jsonResponse({ access_token: "ghu_refresh_token" });
		}
		if (url.includes("/copilot_internal/v2/token")) {
			return jsonResponse({ token: testCopilotAccessToken, expires_at: 9999999999 });
		}
		if (url === testCopilotModelsUrl) return options.models();
		if (url.startsWith(`${testCopilotModelsUrl}/`) && url.endsWith("/policy")) {
			if (!options.policy) throw new Error(`Unexpected policy request: ${url}`);
			return options.policy(url.slice(`${testCopilotModelsUrl}/`.length, -"/policy".length));
		}
		throw new Error(`Unexpected fetch URL: ${url}`);
	});
	vi.stubGlobal("fetch", fetchMock);
}

export function loginGitHubCopilotForTest(options: {
	onDeviceCode(info: {
		userCode: string;
		verificationUri: string;
		intervalSeconds?: number;
		expiresInSeconds?: number;
	}): void;
	onPrompt(prompt: { message: string; placeholder?: string | undefined; allowEmpty?: boolean }): Promise<string>;
	onProgress?(message: string): void;
	signal?: AbortSignal;
}) {
	return githubCopilotOAuth.login({
		signal: options.signal ?? neverAbortedSignal,
		prompt: (prompt) => {
			if (prompt.type !== "text") throw new Error(`Unexpected prompt: ${prompt.type}`);
			return options.onPrompt({ message: prompt.message, placeholder: prompt.placeholder, allowEmpty: true });
		},
		notify: (event) => {
			if (event.type === "device_code") {
				const { type: _, ...info } = event;
				options.onDeviceCode(info);
			}
			if (event.type === "progress") options.onProgress?.(event.message);
		},
	});
}
