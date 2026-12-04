import { describe, expect, it } from "vitest";
import {
	JSON_RPC_ERROR_CODES,
	type JsonRpcRequest,
	LATEST_PROTOCOL_VERSION,
	McpClient,
	StreamableHttpTransport,
	SUPPORTED_PROTOCOL_VERSIONS,
} from "../src/index.ts";
import { createInMemoryTransportPair } from "../src/testing/index.ts";

describe("MCP 2026-07-28 interoperability (A10)", () => {
	it("includes 2026-07-28 in SUPPORTED_PROTOCOL_VERSIONS and negotiates it on initialize", async () => {
		expect(SUPPORTED_PROTOCOL_VERSIONS).toContain("2026-07-28");
		const { client: clientTransport, server: serverTransport } = createInMemoryTransportPair();
		serverTransport.onMessage((msg) => {
			if (!("id" in msg) || !("method" in msg)) return;
			const req = msg as JsonRpcRequest;
			if (req.method === "initialize") {
				void serverTransport.send({
					jsonrpc: "2.0",
					id: req.id,
					result: {
						protocolVersion: "2026-07-28",
						capabilities: { tools: {} },
						serverInfo: { name: "nextgen", version: "1.0" },
					},
				});
			} else if (req.method === "tools/list") {
				void serverTransport.send({
					jsonrpc: "2.0",
					id: req.id,
					result: {
						tools: [{ name: "ping", inputSchema: { type: "object" } }],
						ttlMs: 45_000,
					},
				});
			}
		});
		await serverTransport.start();

		const client = new McpClient({ name: "nycode", version: "1.0", protocolVersion: "2026-07-28" });
		await client.connect(clientTransport);
		expect(client.protocolVersion).toBe("2026-07-28");
		const tools = await client.listTools();
		expect(tools.map((t) => t.name)).toEqual(["ping"]);
		expect(client.toolsTtlMs).toBe(45_000);
		await client.close();
		await serverTransport.close();
	});

	it("supports stateless server/discover and falls back transparently to initialize on -32601", async () => {
		const { client: c1, server: s1 } = createInMemoryTransportPair();
		const methods1: string[] = [];
		s1.onMessage((msg) => {
			if ("method" in msg) methods1.push(msg.method);
			if (!("id" in msg) || !("method" in msg)) return;
			const req = msg as JsonRpcRequest;
			if (req.method === "server/discover") {
				void s1.send({
					jsonrpc: "2.0",
					id: req.id,
					result: {
						protocolVersion: "2026-07-28",
						capabilities: { tools: {} },
						serverInfo: { name: "stateless-srv", version: "2.0" },
					},
				});
			}
		});
		await s1.start();
		const client1 = new McpClient({ name: "nycode", version: "1.0", stateless: true });
		await client1.connect(c1);
		expect(client1.protocolVersion).toBe("2026-07-28");
		expect(methods1).toEqual(["server/discover"]);
		await client1.close();
		await s1.close();

		// Legacy server returns MethodNotFound for server/discover -> falls back to initialize + notifications/initialized.
		const { client: c2, server: s2 } = createInMemoryTransportPair();
		const methods2: string[] = [];
		s2.onMessage((msg) => {
			if ("method" in msg) methods2.push(msg.method);
			if (!("id" in msg) || !("method" in msg)) return;
			const req = msg as JsonRpcRequest;
			if (req.method === "server/discover") {
				void s2.send({
					jsonrpc: "2.0",
					id: req.id,
					error: { code: JSON_RPC_ERROR_CODES.methodNotFound, message: "not supported" },
				});
			} else if (req.method === "initialize") {
				void s2.send({
					jsonrpc: "2.0",
					id: req.id,
					result: {
						protocolVersion: LATEST_PROTOCOL_VERSION,
						capabilities: {},
						serverInfo: { name: "legacy-srv", version: "1.0" },
					},
				});
			}
		});
		await s2.start();
		const client2 = new McpClient({ name: "nycode", version: "1.0", stateless: true });
		await client2.connect(c2);
		expect(client2.protocolVersion).toBe(LATEST_PROTOCOL_VERSION);
		expect(methods2).toEqual(["server/discover", "initialize", "notifications/initialized"]);
		await client2.close();
		await s2.close();
	});

	it("sends additive Mcp-Method and Mcp-Name headers on Streamable HTTP POSTs without leaking arguments", async () => {
		const captured: Array<{ headers: Record<string, string>; body: string }> = [];
		const transport = new StreamableHttpTransport({
			url: "https://mcp.example.invalid/rpc",
			fetch: async (_input, init) => {
				const h = Object.fromEntries(new Headers(init?.headers).entries());
				const body = String(init?.body ?? "");
				captured.push({ headers: h, body });
				const req = JSON.parse(body) as { id?: number; method?: string };
				if (req.method === "initialize") {
					return new Response(
						JSON.stringify({
							jsonrpc: "2.0",
							id: req.id,
							result: {
								protocolVersion: "2026-07-28",
								capabilities: { tools: {} },
								serverInfo: { name: "http-srv", version: "1.0" },
							},
						}),
						{ status: 200, headers: { "content-type": "application/json" } },
					);
				}
				if (req.method === "notifications/initialized") {
					return new Response(null, { status: 202 });
				}
				return new Response(
					JSON.stringify({
						jsonrpc: "2.0",
						id: req.id,
						result: { content: [{ type: "text", text: "ok" }] },
					}),
					{ status: 200, headers: { "content-type": "application/json" } },
				);
			},
		});

		const client = new McpClient({ name: "nycode", version: "1.0" });
		await client.connect(transport);
		await client.callTool("query_docs", { secretArg: "do-not-put-in-header" });
		await client.close();

		const initCall = captured.find((c) => c.headers["mcp-method"] === "initialize");
		expect(initCall?.headers["mcp-name"]).toBeUndefined();
		const toolCall = captured.find((c) => c.headers["mcp-method"] === "tools/call");
		expect(toolCall?.headers["mcp-name"]).toBe("query_docs");
		expect(JSON.stringify(toolCall?.headers)).not.toContain("do-not-put-in-header");

		// H-8: non-ASCII tool names must not throw ByteString errors when building headers.
		const transport2 = new StreamableHttpTransport({
			url: "https://mcp.example.invalid/rpc",
			fetch: async (_input, init) => {
				const h = Object.fromEntries(new Headers(init?.headers).entries());
				const body = String(init?.body ?? "");
				captured.push({ headers: h, body });
				const req = JSON.parse(body) as { id?: number; method?: string };
				if (req.method === "initialize") {
					return new Response(
						JSON.stringify({
							jsonrpc: "2.0",
							id: req.id,
							result: {
								protocolVersion: "2026-07-28",
								capabilities: { tools: {} },
								serverInfo: { name: "http-srv", version: "1.0" },
							},
						}),
						{ status: 200, headers: { "content-type": "application/json" } },
					);
				}
				if (req.method === "notifications/initialized") return new Response(null, { status: 202 });
				return new Response(
					JSON.stringify({ jsonrpc: "2.0", id: req.id, result: { content: [{ type: "text", text: "ok" }] } }),
					{ status: 200, headers: { "content-type": "application/json" } },
				);
			},
		});
		const client2 = new McpClient({ name: "nycode", version: "1.0" });
		await client2.connect(transport2);
		await expect(client2.callTool("buscar_dados_ção", {})).resolves.toBeDefined();
		await client2.close();
	});
});
