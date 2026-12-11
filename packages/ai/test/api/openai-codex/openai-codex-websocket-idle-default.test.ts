import { afterEach, describe, expect, it, vi } from "vitest";
import { stream as streamOpenAICodexResponses } from "../../../src/api/openai-codex/openai-codex-responses.ts";
import type { ProviderEnv } from "../../../src/types/request-options.ts";
import { normalizeContext } from "../../../src/utils/transcript.ts";
import { buildCodexModel, mockToken } from "./openai-codex-stream/openai-codex-stream-test-support.ts";

type Listener = (event: unknown) => void;

/** Opens, answers the request with one in-progress item, then goes silent. */
class SilentWebSocket {
	static OPEN = 1;
	readyState = SilentWebSocket.OPEN;
	private listeners = new Map<string, Set<Listener>>();

	constructor() {
		queueMicrotask(() => this.dispatch("open", {}));
	}

	addEventListener(type: string, listener: Listener): void {
		const listeners = this.listeners.get(type) ?? new Set<Listener>();
		listeners.add(listener);
		this.listeners.set(type, listeners);
	}

	removeEventListener(type: string, listener: Listener): void {
		this.listeners.get(type)?.delete(listener);
	}

	send(): void {
		queueMicrotask(() =>
			this.dispatch("message", {
				data: JSON.stringify({
					type: "response.output_item.added",
					item: { type: "message", id: "msg_1", role: "assistant", status: "in_progress", content: [] },
				}),
			}),
		);
	}

	close(): void {
		this.readyState = 3;
	}

	private dispatch(type: string, event: unknown): void {
		for (const listener of this.listeners.get(type) ?? []) listener(event);
	}
}

async function runSilentStream(options: { timeoutMs?: number; env?: ProviderEnv }, advanceMs: number) {
	vi.useFakeTimers();
	vi.stubGlobal("WebSocket", SilentWebSocket);
	vi.stubGlobal(
		"fetch",
		vi.fn(async () => new Response("unexpected fetch", { status: 500 })),
	);
	const context = normalizeContext({
		systemPrompt: "You are a helpful assistant.",
		messages: [{ role: "user", content: "Say hello", timestamp: 1 }],
	});
	const resultPromise = streamOpenAICodexResponses(buildCodexModel("gpt-5.1-codex"), context, {
		apiKey: mockToken(),
		transport: "auto",
		...options,
	}).result();
	await vi.advanceTimersByTimeAsync(0);
	await vi.advanceTimersByTimeAsync(advanceMs);
	return resultPromise;
}

// A Codex WebSocket that goes silent no longer holds the turn open forever when the caller sets no `timeoutMs`.
// The SSE path has no such default (`withEnvStreamIdleTimeout` stays off without `NYCODE_STREAM_IDLE_MS`), so
// `transport: "auto"` falling back to SSE also drops this watchdog.
describe("Codex WebSocket idle watchdog default", () => {
	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	it("arms a 900 s watchdog when the caller passes no timeoutMs", async () => {
		const result = await runSilentStream({}, 900_000);
		expect(result.stopReason).toBe("error");
		expect(result.errorMessage).toBe("WebSocket idle timeout after 900000ms");
	});

	it("does not fire before the default elapses", async () => {
		vi.useFakeTimers();
		vi.stubGlobal("WebSocket", SilentWebSocket);
		const resultPromise = streamOpenAICodexResponses(
			buildCodexModel("gpt-5.1-codex"),
			normalizeContext({ systemPrompt: "s", messages: [{ role: "user", content: "hi", timestamp: 1 }] }),
			{ apiKey: mockToken(), transport: "websocket" },
		).result();
		let settled = false;
		void resultPromise.then(() => {
			settled = true;
		});
		await vi.advanceTimersByTimeAsync(899_999);
		expect(settled).toBe(false);
		await vi.advanceTimersByTimeAsync(1);
		expect((await resultPromise).errorMessage).toBe("WebSocket idle timeout after 900000ms");
	});

	it("takes the NYCODE_STREAM_IDLE_MS override, as the SSE path does", async () => {
		const result = await runSilentStream({ env: { NYCODE_STREAM_IDLE_MS: "5000" } }, 5000);
		expect(result.errorMessage).toBe("WebSocket idle timeout after 5000ms");
	});

	it("lets an explicit timeoutMs win over the default and the override", async () => {
		const result = await runSilentStream({ timeoutMs: 50, env: { NYCODE_STREAM_IDLE_MS: "5000" } }, 50);
		expect(result.errorMessage).toBe("WebSocket idle timeout after 50ms");
	});
});
