import { afterEach, describe, expect, it, vi } from "vitest";
import {
	closeOpenAICodexWebSocketSessions,
	resetOpenAICodexWebSocketDebugStats,
	stream as streamOpenAICodexResponses,
} from "../src/api/openai-codex-responses.ts";
import type { Model } from "../src/types.ts";
import {
	computeMonotonicRetryDeadline,
	guardSseStream,
	preflightWsPayload,
	remainingRetryDelayMs,
	StreamStallError,
} from "../src/utils/stream-watchdog.ts";
import { normalizeContext } from "../src/utils/transcript.ts";

function mockJwtToken(): string {
	const header = btoa(JSON.stringify({ alg: "none", typ: "JWT" }));
	const payload = btoa(JSON.stringify({ "https://api.openai.com/auth": { chatgpt_account_id: "acct-test" } }));
	return `${header}.${payload}.sig`;
}

const codexModel: Model<"openai-codex-responses"> = {
	id: "gpt-5.1-codex",
	name: "GPT-5.1 Codex",
	api: "openai-codex-responses",
	provider: "openai-codex",
	baseUrl: "https://chatgpt.com/backend-api",
	reasoning: true,
	input: ["text"],
	cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
	contextWindow: 400_000,
	maxTokens: 128_000,
};

function makeSseText(text: string): string {
	return [
		`data: ${JSON.stringify({ type: "response.output_item.added", item: { type: "message", id: "msg_1", role: "assistant", status: "in_progress", content: [] } })}`,
		`data: ${JSON.stringify({ type: "response.content_part.added", part: { type: "output_text", text: "" } })}`,
		`data: ${JSON.stringify({ type: "response.output_text.delta", delta: text })}`,
		`data: ${JSON.stringify({ type: "response.completed", response: { id: "resp_sse", status: "completed", usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 } } })}`,
		"",
	].join("\n\n");
}

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	vi.useRealTimers();
	closeOpenAICodexWebSocketSessions();
	resetOpenAICodexWebSocketDebugStats();
});

describe("stream-watchdog utilities", () => {
	it("computes monotonic Retry-After deadlines immune to backward Date.now() jumps", () => {
		const headers1 = new Headers({ "retry-after": "5" });
		const d1 = computeMonotonicRetryDeadline(headers1, 1_000, undefined, undefined, 1_700_000_000_000);
		expect(d1).toEqual({ monotonicMs: 6_000, delayMs: 5_000 });

		// Even if a subsequent header asks for only 1s and wall-clock jumps backward by 1 hour,
		// combining monotonically with d1.monotonicMs preserves the later deadline.
		const headers2 = new Headers({ "retry-after": "1" });
		const d2 = computeMonotonicRetryDeadline(headers2, 2_000, undefined, d1!.monotonicMs, 1_699_996_400_000);
		expect(d2).toEqual({ monotonicMs: 6_000, delayMs: 4_000 });
		expect(remainingRetryDelayMs(d2!, 2_500)).toBe(3_500);
		expect(remainingRetryDelayMs(d2!, 7_000)).toBe(0);
	});

	it("clamps monotonic Retry-After delay when maxDelayMs is provided", () => {
		const headers = new Headers({ "retry-after-ms": "90000" });
		const deadline = computeMonotonicRetryDeadline(headers, 500, 10_000);
		expect(deadline).toEqual({ monotonicMs: 10_500, delayMs: 10_000 });
	});

	it("preflightWsPayload checks UTF-8 byte length accurately for multi-byte characters", () => {
		const ascii = "a".repeat(20);
		expect(preflightWsPayload(ascii, 20)).toEqual({ kind: "use-ws", utf8Bytes: 20 });

		// Multi-byte UTF-8 characters (3 bytes each) exceed byte limit even when .length is smaller.
		const multibyte = "é".repeat(12); // 24 UTF-8 bytes
		expect(preflightWsPayload(multibyte, 20)).toEqual({
			kind: "fallback-sse",
			reason: "payload-too-large",
		});
	});

	it("guardSseStream aborts stalled streams with StreamStallError", async () => {
		const stalled = new ReadableStream<Uint8Array>({
			start() {
				// Never enqueues or closes.
			},
		});
		const guarded = guardSseStream(stalled, { idleTimeoutMs: 40 });
		const reader = guarded.getReader();
		await expect(reader.read()).rejects.toBeInstanceOf(StreamStallError);
	});

	it("guardSseStream resets timer on every chunk and allows slow periodic streams", async () => {
		const encoder = new TextEncoder();
		let count = 0;
		const periodic = new ReadableStream<Uint8Array>({
			pull(controller) {
				if (count >= 4) {
					controller.close();
					return;
				}
				return new Promise((resolve) => {
					setTimeout(() => {
						count++;
						controller.enqueue(encoder.encode(`chunk-${count}`));
						resolve();
					}, 25);
				});
			},
		});

		// Total duration ~100ms > 60ms idle timeout, but each chunk arrives every 25ms.
		const guarded = guardSseStream(periodic, { idleTimeoutMs: 60 });
		const reader = guarded.getReader();
		const chunks: string[] = [];
		const decoder = new TextDecoder();
		while (true) {
			const { done, value } = await reader.read();
			if (done) break;
			chunks.push(decoder.decode(value));
		}
		expect(chunks).toEqual(["chunk-1", "chunk-2", "chunk-3", "chunk-4"]);
	});
});

describe("openai-codex-responses WS preflight, 1009 fallback, and SSE stall watchdog", () => {
	it("routes oversized WS payload directly to SSE without opening a WebSocket", async () => {
		let wsConstructed = 0;
		class FakeWebSocket {
			constructor() {
				wsConstructed++;
			}
			addEventListener() {}
			removeEventListener() {}
			send() {}
			close() {}
		}
		vi.stubGlobal("WebSocket", FakeWebSocket);

		const encoder = new TextEncoder();
		const fetchMock = vi.fn(
			async () =>
				new Response(
					new ReadableStream<Uint8Array>({
						start(controller) {
							controller.enqueue(encoder.encode(makeSseText("from-sse-preflight")));
							controller.close();
						},
					}),
					{ status: 200, headers: { "content-type": "text/event-stream" } },
				),
		);
		vi.stubGlobal("fetch", fetchMock);

		const context = normalizeContext({
			messages: [{ role: "user", content: "x".repeat(500), timestamp: Date.now() }],
		});
		const result = await streamOpenAICodexResponses(codexModel, context, {
			apiKey: mockJwtToken(),
			transport: "auto",
			maxWsFrameBytes: 128,
		}).result();

		expect(wsConstructed).toBe(0);
		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(result.content.find((c) => c.type === "text")?.text).toBe("from-sse-preflight");
	});

	it("falls back to SSE when WebSocket closes with 1009 after response.created but before any output delta", async () => {
		class Close1009BeforeOutputSocket {
			private listeners = new Map<string, Set<(event: unknown) => void>>();
			constructor() {
				queueMicrotask(() => this.emit("open", {}));
			}
			addEventListener(type: string, fn: (event: unknown) => void) {
				const set = this.listeners.get(type) ?? new Set();
				set.add(fn);
				this.listeners.set(type, set);
			}
			removeEventListener(type: string, fn: (event: unknown) => void) {
				this.listeners.get(type)?.delete(fn);
			}
			send() {
				queueMicrotask(() => {
					// Emit response.created (no text/tool delta yet), then close 1009.
					this.emit("message", {
						data: JSON.stringify({ type: "response.created", response: { id: "resp_ws" } }),
					});
					this.emit("close", { code: 1009, reason: "message too big", wasClean: false });
				});
			}
			close() {}
			private emit(type: string, event: unknown) {
				for (const fn of this.listeners.get(type) ?? []) fn(event);
			}
		}
		vi.stubGlobal("WebSocket", Close1009BeforeOutputSocket);

		const encoder = new TextEncoder();
		const fetchMock = vi.fn(
			async () =>
				new Response(
					new ReadableStream<Uint8Array>({
						start(controller) {
							controller.enqueue(encoder.encode(makeSseText("recovered-via-sse")));
							controller.close();
						},
					}),
					{ status: 200, headers: { "content-type": "text/event-stream" } },
				),
		);
		vi.stubGlobal("fetch", fetchMock);

		const context = normalizeContext({
			messages: [{ role: "user", content: "hello", timestamp: Date.now() }],
		});
		const result = await streamOpenAICodexResponses(codexModel, context, {
			apiKey: mockJwtToken(),
			transport: "auto",
		}).result();

		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(result.stopReason).toBe("stop");
		expect(result.content.find((c) => c.type === "text")?.text).toBe("recovered-via-sse");
	});

	it("does NOT fall back to SSE when WebSocket closes with 1009 AFTER output delta was emitted", async () => {
		class Close1009AfterOutputSocket {
			private listeners = new Map<string, Set<(event: unknown) => void>>();
			constructor() {
				queueMicrotask(() => this.emit("open", {}));
			}
			addEventListener(type: string, fn: (event: unknown) => void) {
				const set = this.listeners.get(type) ?? new Set();
				set.add(fn);
				this.listeners.set(type, set);
			}
			removeEventListener(type: string, fn: (event: unknown) => void) {
				this.listeners.get(type)?.delete(fn);
			}
			send() {
				queueMicrotask(() => {
					this.emit("message", {
						data: JSON.stringify({
							type: "response.output_item.added",
							item: { type: "message", id: "msg_1", role: "assistant", status: "in_progress", content: [] },
						}),
					});
					this.emit("message", {
						data: JSON.stringify({
							type: "response.content_part.added",
							part: { type: "output_text", text: "" },
						}),
					});
					this.emit("message", { data: JSON.stringify({ type: "response.output_text.delta", delta: "partial" }) });
					this.emit("close", { code: 1009, reason: "message too big", wasClean: false });
				});
			}
			close() {}
			private emit(type: string, event: unknown) {
				for (const fn of this.listeners.get(type) ?? []) fn(event);
			}
		}
		vi.stubGlobal("WebSocket", Close1009AfterOutputSocket);
		const fetchMock = vi.fn();
		vi.stubGlobal("fetch", fetchMock);

		const context = normalizeContext({
			messages: [{ role: "user", content: "hello", timestamp: Date.now() }],
		});
		const result = await streamOpenAICodexResponses(codexModel, context, {
			apiKey: mockJwtToken(),
			transport: "auto",
		}).result();

		expect(fetchMock).not.toHaveBeenCalled();
		expect(result.stopReason).toBe("error");
		expect(result.errorMessage).toContain("1009");
	});

	it("errors SSE stream with stall message when body stalls beyond sseIdleTimeoutMs", async () => {
		const fetchMock = vi.fn(
			async () =>
				new Response(
					new ReadableStream<Uint8Array>({
						start() {
							// Stalled SSE body.
						},
					}),
					{ status: 200, headers: { "content-type": "text/event-stream" } },
				),
		);
		vi.stubGlobal("fetch", fetchMock);

		const context = normalizeContext({
			messages: [{ role: "user", content: "hello", timestamp: Date.now() }],
		});
		const result = await streamOpenAICodexResponses(codexModel, context, {
			apiKey: mockJwtToken(),
			transport: "sse",
			sseIdleTimeoutMs: 40,
		}).result();

		expect(result.stopReason).toBe("error");
		expect(result.errorMessage).toContain("stalled");
	});
});
