import { afterEach, describe, expect, it, vi } from "vitest";
import { anthropicOAuth } from "../../../src/auth/oauth/authorization-code/anthropic.ts";
import { openaiChatGPTOAuth } from "../../../src/auth/oauth/authorization-code/openai-chatgpt.ts";
import { kimiCodingOAuth } from "../../../src/auth/oauth/device-code/kimi-coding.ts";
import { openaiCodexOAuth } from "../../../src/auth/oauth/openai-codex.ts";
import type { OAuthCredential, ProviderAuthInteraction } from "../../../src/auth/types.ts";

const stored: OAuthCredential = { type: "oauth", access: "access", refresh: "refresh", expires: 0 };

// OWASP API4:2023: an OAuth endpoint (or whatever answers in its place) must not make a login or refresh buffer an
// unbounded error body. Every flow reads at most 256 KiB, as the Radius and GitHub Copilot flows already do.
const READ_LIMIT_BYTES = 512 * 1024;
// The 4000-character body cap and its marker; the Anthropic refresh error carries the body twice (message and stack).
const MESSAGE_LIMIT_CHARS = 12_000;

/** A 1 MiB error body served in 64 KiB pulls; `pulled()` reports the bytes read so far. */
function oversizedBody(status: number): { response: Response; pulled: () => number } {
	const chunkBytes = 64 * 1024;
	let sent = 0;
	const stream = new ReadableStream<Uint8Array>(
		{
			pull(controller) {
				if (sent >= chunkBytes * 16) {
					controller.close();
					return;
				}
				controller.enqueue(new Uint8Array(chunkBytes).fill(120));
				sent += chunkBytes;
			},
		},
		{ highWaterMark: 0 },
	);
	return { response: new Response(stream, { status }), pulled: () => sent };
}

function stubOversizedFetch(status: number): () => number {
	const body = oversizedBody(status);
	vi.stubGlobal(
		"fetch",
		vi.fn(async () => body.response),
	);
	return body.pulled;
}

async function messageOf(promise: Promise<unknown>): Promise<string> {
	const error = await promise.then(
		() => new Error("expected a rejection"),
		(caught: unknown) => caught,
	);
	return error instanceof Error ? error.message : String(error);
}

function interaction(method?: string): ProviderAuthInteraction {
	return {
		signal: new AbortController().signal,
		prompt: async () => method ?? "",
		notify: () => {},
	};
}

describe("OAuth error bodies are read up to the cap", () => {
	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	it("OpenAI Codex token refresh", async () => {
		const pulled = stubOversizedFetch(400);
		const message = await messageOf(openaiCodexOAuth.refresh(stored, new AbortController().signal));
		expect(message).toContain("OpenAI Codex token refresh failed (400)");
		expect(message.length).toBeLessThan(MESSAGE_LIMIT_CHARS);
		expect(pulled()).toBeLessThanOrEqual(READ_LIMIT_BYTES);
	});

	it("OpenAI Codex device code request", async () => {
		const pulled = stubOversizedFetch(500);
		const message = await messageOf(openaiCodexOAuth.login(interaction("device_code")));
		expect(message).toContain("OpenAI Codex device code request failed with status 500");
		expect(message.length).toBeLessThan(MESSAGE_LIMIT_CHARS);
		expect(pulled()).toBeLessThanOrEqual(READ_LIMIT_BYTES);
	});

	it("OpenAI ChatGPT token request", async () => {
		const pulled = stubOversizedFetch(400);
		const message = await messageOf(
			openaiChatGPTOAuth.refresh({ ...stored, clientId: "client" }, new AbortController().signal),
		);
		expect(message).toContain("OpenAI OAuth token request failed (400)");
		expect(message.length).toBeLessThan(MESSAGE_LIMIT_CHARS);
		expect(pulled()).toBeLessThanOrEqual(READ_LIMIT_BYTES);
	});

	it("Anthropic token request", async () => {
		const pulled = stubOversizedFetch(400);
		const message = await messageOf(anthropicOAuth.refresh(stored, new AbortController().signal));
		expect(message).toContain("status=400");
		expect(message.length).toBeLessThan(MESSAGE_LIMIT_CHARS);
		expect(pulled()).toBeLessThanOrEqual(READ_LIMIT_BYTES);
	});

	it("Kimi Code device authorization", async () => {
		const pulled = stubOversizedFetch(500);
		const message = await messageOf(kimiCodingOAuth.login(interaction()));
		expect(message).toContain("Kimi Code device authorization failed with status 500");
		expect(message.length).toBeLessThan(MESSAGE_LIMIT_CHARS);
		expect(pulled()).toBeLessThanOrEqual(READ_LIMIT_BYTES);
	});
});
