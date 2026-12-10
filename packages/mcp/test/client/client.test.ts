import { afterEach, describe, expect, it, vi } from "vitest";
import {
	createMcpResultSchema,
	DEFAULT_MAX_LIST_ITEMS,
	JSON_RPC_ERROR_CODES,
	LATEST_PROTOCOL_VERSION,
	McpAbortError,
	McpClient,
	McpError,
	McpTimeoutError,
	normalizeMcpInputSchema,
} from "../../src/index.ts";
import { isTool } from "../../src/server-result-validation.ts";

import { createServer, type TestServer } from "./test-server.ts";

async function connect(): Promise<{ client: McpClient; server: TestServer }> {
	const { clientTransport, server } = await createServer();
	const client = new McpClient({ name: "test-client", version: "2.0.0" });
	await client.connect(clientTransport);
	return { client, server };
}

/** Sends `notifications/progress` for `request` every `everyMs` until the returned function runs. */
function sendProgress(server: TestServer, request: { params?: unknown }, everyMs: number): () => void {
	const token = ((request.params as Record<string, unknown>)._meta as Record<string, unknown>).progressToken;
	let progress = 0;
	const ticker = setInterval(() => {
		progress++;
		void server.transport.send({
			jsonrpc: "2.0",
			method: "notifications/progress",
			params: { progressToken: token, progress },
		});
	}, everyMs);
	return () => clearInterval(ticker);
}

/** Records how `promise` settles, so a fake-timer test asserts on it without awaiting it. */
function track(promise: Promise<unknown>): { settled: boolean; value: unknown } {
	const state: { settled: boolean; value: unknown } = { settled: false, value: undefined };
	const settle = (value: unknown) => {
		state.settled = true;
		state.value = value;
	};
	void promise.then(settle, settle);
	return state;
}

/** `k` object layers around a string schema: `2k + 1` levels, one more as a property of a tool. */
function nestSchema(k: number): Record<string, unknown> {
	let schema: Record<string, unknown> = { type: "string" };
	for (let layer = 0; layer < k; layer++) schema = { type: "object", properties: { a: schema } };
	return schema;
}

afterEach(() => {
	vi.useRealTimers();
});

describe("McpClient", () => {
	it("initializes the connection before exposing server information", async () => {
		const { client, server } = await connect();
		expect(client.connectionState).toBe("connected");
		expect(client.protocolVersion).toBe(LATEST_PROTOCOL_VERSION);
		expect(client.serverInfo).toEqual({ name: "test-server", version: "1.0.0" });
		expect(client.serverCapabilities).toEqual({ tools: { listChanged: true } });
		expect(client.instructions).toBe("Use test tools.");
		expect(server.messages).toEqual([
			{
				jsonrpc: "2.0",
				id: 1,
				method: "initialize",
				params: {
					protocolVersion: LATEST_PROTOCOL_VERSION,
					capabilities: {},
					clientInfo: { name: "test-client", version: "2.0.0" },
				},
			},
			{ jsonrpc: "2.0", method: "notifications/initialized" },
		]);
		await client.close();
	});

	it("paginates tools and preserves protocol tool definitions", async () => {
		const { client, server } = await connect();
		server.setHandler("tools/list", (request) => {
			const cursor = (request.params as { cursor?: string } | undefined)?.cursor;
			return cursor === undefined
				? {
						tools: [{ name: "search", description: "Search", inputSchema: { type: "object" } }],
						nextCursor: "page-2",
					}
				: {
						tools: [
							{
								name: "read",
								inputSchema: { type: "object" },
								outputSchema: { type: "object" },
								annotations: { readOnlyHint: true },
							},
						],
						// Some servers end pagination with an empty cursor instead of omitting it.
						nextCursor: "",
					};
		});
		expect(await client.listTools()).toEqual([
			{ name: "search", description: "Search", inputSchema: { type: "object" } },
			{
				name: "read",
				inputSchema: { type: "object" },
				outputSchema: { type: "object" },
				annotations: { readOnlyHint: true },
			},
		]);
		await client.close();
	});

	it("rejects tools/list entries nested deeper than 128 levels without recursing", async () => {
		const { client, server } = await connect();
		const tool = (k: number) => ({ name: `deep_${k}`, inputSchema: nestSchema(k), outputSchema: nestSchema(k) });
		server.setHandler("tools/list", () => ({ tools: [tool(100)] }));
		await expect(client.listTools()).rejects.toMatchObject({
			name: "McpError",
			code: JSON_RPC_ERROR_CODES.invalidRequest,
			message: 'MCP tool "deep_100" nests deeper than 128 levels',
		});
		// Far deeper than a recursive walk survives.
		expect(() => isTool(tool(5_000))).toThrow(McpError);

		// 63 layers: the tool nests exactly 128 levels, which the schema consumers still handle.
		const edge = tool(63);
		server.setHandler("tools/list", () => ({ tools: [edge] }));
		expect(await client.listTools()).toEqual([edge]);
		expect(() => normalizeMcpInputSchema(edge.inputSchema)).not.toThrow();
		expect(() => createMcpResultSchema(edge.outputSchema)).not.toThrow();

		// Arrays count like objects: 128 levels pass, 129 fail.
		const nested = (levels: number, wrap: (inner: unknown) => unknown) => {
			let value: unknown;
			for (let level = 3; level <= levels; level++) value = wrap(value);
			return { name: "nested", inputSchema: { type: "object", default: value } };
		};
		expect(isTool(nested(128, (inner) => [inner]))).toBe(true);
		expect(() => isTool(nested(129, (inner) => [inner]))).toThrow(McpError);
		expect(() => isTool(nested(129, (inner) => ({ a: inner })))).toThrow(McpError);
		await client.close();
	});

	it("lists and reads resources", async () => {
		const { client, server } = await connect();
		server.setHandler("resources/list", (request) =>
			(request.params as { cursor?: string } | undefined)?.cursor === undefined
				? { resources: [{ uri: "file:///a", name: "a", mimeType: "text/plain" }], nextCursor: "2" }
				: { resources: [{ uri: "file:///b" }] },
		);
		server.setHandler("resources/templates/list", () => ({
			resourceTemplates: [{ uriTemplate: "repo://{owner}/{repo}", name: "repo" }],
		}));
		server.setHandler("resources/read", (request) => ({
			contents: [{ uri: (request.params as { uri: string }).uri, text: "hello" }],
		}));
		// A missing name falls back to the URI.
		expect(await client.listResources()).toEqual([
			{ uri: "file:///a", name: "a", mimeType: "text/plain" },
			{ uri: "file:///b", name: "file:///b" },
		]);
		expect(await client.listResourceTemplates()).toEqual([{ uriTemplate: "repo://{owner}/{repo}", name: "repo" }]);
		// Single pages pass the cursor through.
		expect(await client.listResourcesPage()).toEqual({
			resources: [{ uri: "file:///a", name: "a", mimeType: "text/plain" }],
			nextCursor: "2",
		});
		expect(await client.listResourcesPage("2")).toEqual({ resources: [{ uri: "file:///b", name: "file:///b" }] });
		expect(await client.readResource("file:///a")).toEqual({ contents: [{ uri: "file:///a", text: "hello" }] });

		server.setHandler("resources/read", () => ({ contents: [{ uri: "file:///a" }] }));
		await expect(client.readResource("file:///a")).rejects.toThrow("Invalid contents in MCP resources/read result");
		server.setHandler("resources/list", () => ({ resources: [{ name: "no uri" }] }));
		await expect(client.listResources()).rejects.toThrow("Invalid entry in MCP resources/list result");
		await client.close();
	});

	it("returns structured tool content and surfaces JSON-RPC errors", async () => {
		const { client, server } = await connect();
		server.setHandler("tools/call", (request) => {
			const params = request.params as { name: string; arguments?: Record<string, unknown> };
			if (params.name === "fail") throw new McpError(1234, "tool failed", { retryable: false });
			return {
				content: [{ type: "text", text: "ok" }],
				structuredContent: { count: params.arguments?.count },
			};
		});
		expect(await client.callTool("count", { count: 3 })).toEqual({
			content: [{ type: "text", text: "ok" }],
			structuredContent: { count: 3 },
		});
		await expect(client.callTool("fail")).rejects.toMatchObject({
			name: "McpError",
			code: 1234,
			message: "tool failed",
			data: { retryable: false },
		});
		await client.close();
	});

	it("renews the timeout on progress", async () => {
		vi.useFakeTimers();
		const { client, server } = await connect();
		server.setHandler("tools/call", async (request) => {
			const token = ((request.params as Record<string, unknown>)._meta as Record<string, unknown>)
				.progressToken as number;
			setTimeout(() => {
				void server.transport.send({
					jsonrpc: "2.0",
					method: "notifications/progress",
					params: { progressToken: token, progress: 1, total: 2 },
				});
			}, 40);
			await new Promise((resolve) => setTimeout(resolve, 80));
			return { content: [{ type: "text", text: "done" }] };
		});
		const progress = vi.fn();
		const result = client.callTool("slow", {}, { timeoutMs: 50, onProgress: progress });
		await vi.advanceTimersByTimeAsync(40);
		await vi.advanceTimersByTimeAsync(40);
		expect(await result).toEqual({ content: [{ type: "text", text: "done" }] });
		expect(progress).toHaveBeenCalledWith({ progressToken: 2, progress: 1, total: 2 });
		await client.close();
	});

	it("sends the caller's _meta entries, under the client's own progress token", async () => {
		const { client, server } = await connect();
		const seen: unknown[] = [];
		server.setHandler("tools/call", (request) => {
			seen.push((request.params as Record<string, unknown>)._meta);
			return { content: [] };
		});
		const traceparent = "00-0123456789abcdef0123456789abcdef-0123456789abcdef-01";
		await client.callTool("a", {}, { meta: { traceparent } });
		await client.callTool("b", {}, { meta: { traceparent, progressToken: "mine" }, onProgress: () => {} });
		await client.callTool("c", {});
		expect(seen).toEqual([{ traceparent }, { traceparent, progressToken: 3 }, undefined]);
		await client.close();
	});

	it("caps the whole request even while progress keeps renewing the timeout", async () => {
		vi.useFakeTimers();
		const { client, server } = await connect();
		server.setHandler("tools/call", (request) => {
			sendProgress(server, request, 40);
			return new Promise(() => {});
		});
		const call = track(client.callTool("busy", {}, { timeoutMs: 50, maxTotalTimeoutMs: 200, onProgress: () => {} }));
		await vi.advanceTimersByTimeAsync(199);
		expect(call.settled).toBe(false);
		await vi.advanceTimersByTimeAsync(1);
		expect(call.value).toBeInstanceOf(McpTimeoutError);
		expect((call.value as McpTimeoutError).timeoutMs).toBe(200);
		expect(server.messages).toContainEqual({
			jsonrpc: "2.0",
			method: "notifications/cancelled",
			params: { requestId: 2, reason: "Request timed out" },
		});
		vi.clearAllTimers();
		await client.close();
	});

	it("caps progress at one hour by default, or at the request timeout when longer", async () => {
		vi.useFakeTimers();
		const { client, server } = await connect();
		server.setHandler("tools/call", (request) => {
			sendProgress(server, request, 1_000_000);
			return new Promise(() => {});
		});
		for (const [timeoutMs, capMs] of [
			[2_000_000, 3_600_000],
			[7_200_000, 7_200_000],
		] as const) {
			const call = track(client.callTool("long", {}, { timeoutMs, onProgress: () => {} }));
			await vi.advanceTimersByTimeAsync(capMs - 1);
			expect(call.settled).toBe(false);
			await vi.advanceTimersByTimeAsync(1);
			expect(call.value).toBeInstanceOf(McpTimeoutError);
			expect((call.value as McpTimeoutError).timeoutMs).toBe(capMs);
		}
		vi.clearAllTimers();
		await client.close();
	});

	it("arms no timer when timeoutMs is not positive and finite", async () => {
		vi.useFakeTimers();
		const { client, server } = await connect();
		server.setHandler("tools/call", () => new Promise(() => {}));
		for (const timeoutMs of [Number.POSITIVE_INFINITY, 0, -1]) {
			const call = track(client.callTool("forever", {}, { timeoutMs }));
			await vi.advanceTimersByTimeAsync(2 * 60 * 60 * 1000);
			expect(call.settled).toBe(false);
		}
		await client.close();
	});

	it("lets progress extend a request with no total cap when maxTotalTimeoutMs is not positive and finite", async () => {
		vi.useFakeTimers();
		const { client, server } = await connect();
		let respond = () => {};
		server.setHandler("tools/call", (request) => {
			const stop = sendProgress(server, request, 40);
			return new Promise((resolve) => {
				respond = () => {
					stop();
					resolve({ content: [] });
				};
			});
		});
		for (const maxTotalTimeoutMs of [Number.POSITIVE_INFINITY, 0]) {
			const call = track(client.callTool("long", {}, { timeoutMs: 50, maxTotalTimeoutMs, onProgress: () => {} }));
			await vi.advanceTimersByTimeAsync(400);
			expect(call.settled).toBe(false);
			respond();
			await vi.advanceTimersByTimeAsync(0);
			expect(call.value).toEqual({ content: [] });
		}
		await client.close();
	});

	it("reports the cap of a list page, not the list timeout, when the cap fires first", async () => {
		vi.useFakeTimers();
		const { client, server } = await connect();
		server.setHandler("tools/list", () => new Promise(() => {}));
		const listing = track(client.listTools({ timeoutMs: 500, maxTotalTimeoutMs: 20 }));
		await vi.advanceTimersByTimeAsync(20);
		expect(listing.value).toBeInstanceOf(McpTimeoutError);
		expect((listing.value as McpTimeoutError).timeoutMs).toBe(20);
		await client.close();
	});

	it("cancels aborted and timed-out requests", async () => {
		const { client, server } = await connect();
		server.setHandler("tools/call", () => new Promise(() => {}));
		const controller = new AbortController();
		const aborted = client.callTool("wait", {}, { signal: controller.signal });
		controller.abort("stop");
		await expect(aborted).rejects.toBeInstanceOf(McpAbortError);
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(server.messages).toContainEqual({
			jsonrpc: "2.0",
			method: "notifications/cancelled",
			params: { requestId: 2, reason: "stop" },
		});

		await expect(client.callTool("wait", {}, { timeoutMs: 5 })).rejects.toBeInstanceOf(McpTimeoutError);
		await client.close();
	});

	// Node fires a timer above 2^31-1 ms after 1 ms, so such a timeout used to fail the request at once.
	it("keeps waiting when the timeout exceeds the timer limit", async () => {
		const { client, server } = await connect();
		server.setHandler("tools/call", () => new Promise((resolve) => setTimeout(() => resolve({ content: [] }), 50)));
		expect(await client.callTool("slow", {}, { timeoutMs: 3_000_000_000 })).toEqual({ content: [] });
		await client.close();
	});

	it("reports transport errors without failing pending requests", async () => {
		const { clientTransport, server } = await createServer();
		const client = new McpClient({ name: "test-client", version: "1.0.0" });
		await client.connect(clientTransport);
		const errors: Error[] = [];
		client.onError((error) => errors.push(error));
		let respond = () => {};
		server.setHandler(
			"tools/call",
			() =>
				new Promise((resolve) => {
					respond = () => resolve({ content: [] });
				}),
		);
		const call = client.callTool("wait");
		await new Promise((resolve) => setTimeout(resolve, 0));
		clientTransport.emitError(new Error("stray log line"));
		respond();
		expect(await call).toEqual({ content: [] });
		expect(errors.map((error) => error.message)).toEqual(["stray log line"]);
		await client.close();
	});

	it("accepts servers that answer with an older protocol version", async () => {
		const { clientTransport, server } = await createServer();
		server.setHandler("initialize", () => ({
			protocolVersion: "2024-11-05",
			capabilities: {},
			serverInfo: { name: "old-server", version: "0.1.0" },
		}));
		const client = new McpClient({ name: "test-client", version: "1.0.0" });
		await client.connect(clientTransport);
		expect(client.protocolVersion).toBe("2024-11-05");
		await client.close();

		const unsupported = await createServer();
		unsupported.server.setHandler("initialize", () => ({
			protocolVersion: "1999-01-01",
			capabilities: {},
			serverInfo: { name: "ancient-server", version: "0.1.0" },
		}));
		const rejected = new McpClient({ name: "test-client", version: "1.0.0" });
		await expect(rejected.connect(unsupported.clientTransport)).rejects.toThrow("unsupported protocol version");
		expect(rejected.connectionState).toBe("closed");
	});

	it("defaults missing tool result content to an empty list", async () => {
		const { client, server } = await connect();
		server.setHandler("tools/call", () => ({ structuredContent: { ok: true } }));
		expect(await client.callTool("structured")).toEqual({ content: [], structuredContent: { ok: true } });
		server.setHandler("tools/call", () => ({ content: "not a list" }));
		await expect(client.callTool("broken")).rejects.toThrow("Invalid MCP tools/call result");
		await client.close();
	});

	// #10416: MCP 2026-07-28 allows any JSON value as structured content.
	it("accepts structured content that is not an object", async () => {
		const { client, server } = await connect();
		for (const structuredContent of [[{ id: 1 }, { id: 2 }], null, "text", 3, false]) {
			server.setHandler("tools/call", () => ({ content: [], structuredContent }));
			expect(await client.callTool("structured")).toEqual({ content: [], structuredContent });
		}
		await client.close();
	});

	it("rejects malformed content blocks in tools/call results with invalidRequest", async () => {
		const { client, server } = await connect();
		const malformedBlocks: unknown[] = [
			null,
			{ type: "resource" },
			{ type: "resource", resource: { uri: "file:///a" } },
			{ type: "text" },
			{ type: "image", data: "YWJj" },
			{ type: "audio", mimeType: "audio/wav" },
			{ type: "resource_link", uri: "file:///a" },
		];
		for (const block of malformedBlocks) {
			server.setHandler("tools/call", () => ({ content: [block] }));
			await expect(client.callTool("malformed")).rejects.toMatchObject({
				name: "McpError",
				code: JSON_RPC_ERROR_CODES.invalidRequest,
			});
		}

		const validContent = [
			{ type: "text", text: "ok" },
			{ type: "image", data: "YWJj", mimeType: "image/png" },
			{ type: "audio", data: "YWJj", mimeType: "audio/wav" },
			{ type: "resource_link", uri: "file:///a", name: "a", size: 12 },
			{ type: "resource", resource: { uri: "file:///b", text: "hello" } },
			{ type: "resource", resource: { uri: "file:///c", blob: "YWJj", mimeType: "application/octet-stream" } },
		];
		validContent.push({ type: "vendor_extension", value: 1 } as never);
		server.setHandler("tools/call", () => ({ content: validContent }));
		expect(await client.callTool("valid")).toEqual({ content: validContent });
		await client.close();
	});

	it("does not send notifications/cancelled for a timed-out initialize", async () => {
		const { clientTransport, server } = await createServer();
		server.setHandler("initialize", () => new Promise(() => {}));
		const client = new McpClient({ name: "test-client", version: "1.0.0", requestTimeoutMs: 5 });
		await expect(client.connect(clientTransport)).rejects.toBeInstanceOf(McpTimeoutError);
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(
			server.messages.some((message) => "method" in message && message.method === "notifications/cancelled"),
		).toBe(false);
	});

	it("notifies close listeners once when the transport drops", async () => {
		const { client, server } = await connect();
		const closed = vi.fn();
		client.onClose(closed);
		server.setHandler("tools/call", () => new Promise(() => {}));
		const pending = client.callTool("wait");
		await new Promise((resolve) => setTimeout(resolve, 0));
		await server.transport.close();
		await expect(pending).rejects.toThrow("MCP connection closed");
		expect(client.connectionState).toBe("closed");
		await client.close();
		expect(closed).toHaveBeenCalledTimes(1);
	});

	it("answers roots/list and dispatches notifications", async () => {
		const { clientTransport, server } = await createServer();
		const client = new McpClient({
			name: "test-client",
			version: "1.0.0",
			roots: [{ uri: "file:///workspace", name: "workspace" }],
		});
		await client.connect(clientTransport);
		const changed = vi.fn();
		client.onNotification("notifications/tools/list_changed", changed);
		await server.transport.send({ jsonrpc: "2.0", id: "roots", method: "roots/list" });
		await server.transport.send({ jsonrpc: "2.0", method: "notifications/tools/list_changed" });
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(server.messages).toContainEqual({
			jsonrpc: "2.0",
			id: "roots",
			result: { roots: [{ uri: "file:///workspace", name: "workspace" }] },
		});
		expect(changed).toHaveBeenCalledWith(undefined);
		await client.close();
	});

	it("enforces maxTotalItems, seen-cursor cycle detection, and overall timeout in paginated listAll loops", async () => {
		const { client, server } = await connect();

		// Duplicate cursor cycle guard.
		server.setHandler("tools/list", (request) => {
			const cursor = (request.params as { cursor?: string } | undefined)?.cursor;
			return {
				tools: [{ name: cursor ?? "first", inputSchema: { type: "object" } }],
				nextCursor: cursor === undefined ? "c1" : "c1",
			};
		});
		await expect(client.listTools()).rejects.toThrow("MCP tools/list returned duplicate cursor: c1");

		// Aggregate item cap (custom and default 5,000).
		expect(DEFAULT_MAX_LIST_ITEMS).toBe(5_000);
		server.setHandler("tools/list", (request) => {
			const page = Number((request.params as { cursor?: string } | undefined)?.cursor ?? "0");
			return {
				tools: Array.from({ length: 1_500 }, (_, i) => ({
					name: `t_${page}_${i}`,
					inputSchema: { type: "object" },
				})),
				nextCursor: String(page + 1),
			};
		});
		await expect(client.listTools({ maxItems: 2_000 })).rejects.toThrow("MCP tools/list exceeded 2000 items");
		await expect(client.listTools()).rejects.toThrow("MCP tools/list exceeded 5000 items");

		// Overall timeout across pages: each page takes 20ms (< 50ms), 3 pages take 60ms (> 50ms).
		vi.useFakeTimers();
		server.setHandler("resources/list", async (request) => {
			const page = Number((request.params as { cursor?: string } | undefined)?.cursor ?? "0");
			await new Promise((resolve) => setTimeout(resolve, 20));
			return {
				resources: [{ uri: `file:///${page}`, name: `r${page}` }],
				nextCursor: page < 5 ? String(page + 1) : undefined,
			};
		});
		const timedListing = client.listResources({ timeoutMs: 50 });
		const settled = timedListing.catch((error: unknown) => error);
		await vi.advanceTimersByTimeAsync(60);
		const timeoutError = await settled;
		expect(timeoutError).toBeInstanceOf(McpTimeoutError);
		expect((timeoutError as McpTimeoutError).message).toContain("50ms");

		vi.useRealTimers();
		await client.close();
	});
});
