import { PassThrough } from "node:stream";
import { describe, expect, it, vi } from "vitest";
import {
	createStdioMcpServer,
	JSON_RPC_ERROR_CODES,
	LATEST_PROTOCOL_VERSION,
	McpClient,
	type McpServerToolDefinition,
	PipeTransport,
} from "../src/index.ts";

describe("StdioMcpServer", () => {
	it("serves initialize, ping, tools/list, tools/call, and notifications/cancelled over stdio streams", async () => {
		const clientToServer = new PassThrough();
		const serverToClient = new PassThrough();
		let aborted = false;

		const server = createStdioMcpServer({
			serverInfo: { name: "nycode-stdio-test", version: "1.0.0" },
			input: clientToServer,
			output: serverToClient,
			tools: [
				{
					name: "echo",
					description: "Echo text",
					inputSchema: { type: "object", properties: { text: { type: "string" } }, required: ["text"] },
					execute: async (args) => ({
						content: [{ type: "text", text: `echo:${String(args.text ?? "")}` }],
					}),
				},
				{
					name: "slow",
					description: "Wait until aborted",
					inputSchema: { type: "object", properties: {} },
					execute: async (_args, { signal }) =>
						new Promise((resolve) => {
							signal.addEventListener(
								"abort",
								() => {
									aborted = true;
									resolve({ content: [{ type: "text", text: "aborted" }], isError: true });
								},
								{ once: true },
							);
						}),
				},
			],
		});
		server.start();

		let resolveExited!: () => void;
		const exited = new Promise<void>((r) => {
			resolveExited = r;
		});
		const transport = new PipeTransport({
			open: async (handlers) => {
				serverToClient.on("data", (chunk: Buffer) => handlers.onStdout(new Uint8Array(chunk)));
				serverToClient.on("end", resolveExited);
				return {
					write: (data) => {
						clientToServer.write(data);
					},
					closeStdin: () => {
						clientToServer.end();
					},
					close: () => {
						clientToServer.end();
						serverToClient.end();
						resolveExited();
					},
					exited,
				};
			},
		});
		const client = new McpClient({ name: "client", version: "1.0.0" });
		const init = await client.connect(transport);
		expect(init.protocolVersion).toBe(LATEST_PROTOCOL_VERSION);
		expect(init.serverInfo.name).toBe("nycode-stdio-test");

		await client.ping();
		const tools = await client.listTools();
		expect(tools.map((t) => t.name)).toEqual(["echo", "slow"]);

		const res = await client.callTool("echo", { text: "hello" });
		expect(res.content).toEqual([{ type: "text", text: "echo:hello" }]);

		const ac = new AbortController();
		const slowPromise = client.callTool("slow", {}, { signal: ac.signal });
		setTimeout(() => ac.abort("user-cancel"), 20);
		await expect(slowPromise).rejects.toThrow();
		await new Promise((r) => setTimeout(r, 30));
		expect(aborted).toBe(true);

		await client.close();
		await server.stop();
	});

	// Spec 0010 A7: `nycode mcp serve` speaks only the legacy revisions; 2026-07-28 has no `initialize`.
	it("answers an initialize that asks for 2026-07-28 with the latest legacy revision", async () => {
		const clientToServer = new PassThrough();
		const serverToClient = new PassThrough();
		const server = createStdioMcpServer({
			serverInfo: { name: "nycode-stdio-test", version: "1.0.0" },
			input: clientToServer,
			output: serverToClient,
			tools: [],
		});
		server.start();
		const firstLine = new Promise<string>((resolve) => {
			let buffered = "";
			serverToClient.on("data", (chunk: Buffer) => {
				buffered += chunk.toString("utf8");
				const newline = buffered.indexOf("\n");
				if (newline !== -1) resolve(buffered.slice(0, newline));
			});
		});
		const params = { protocolVersion: "2026-07-28", capabilities: {}, clientInfo: { name: "c", version: "1" } };
		clientToServer.write(`${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params })}\n`);
		const response = JSON.parse(await firstLine) as { result?: { protocolVersion?: string } };
		expect(response.result?.protocolVersion).toBe("2025-11-25");
		await server.stop();
	});
});

describe("StdioMcpServer framing", () => {
	function startEchoServer(extraTools: McpServerToolDefinition[] = []) {
		const input = new PassThrough();
		const output = new PassThrough();
		const errors: Error[] = [];
		const server = createStdioMcpServer({
			serverInfo: { name: "framing", version: "1.0.0" },
			input,
			output,
			onError: (error) => errors.push(error),
			tools: [
				{
					name: "echo",
					inputSchema: { type: "object" },
					execute: async (args) => ({ content: [{ type: "text", text: String(args.text) }] }),
				},
				...extraTools,
			],
		});
		server.start();
		const replies: unknown[] = [];
		let text = "";
		output.on("data", (chunk: Buffer) => {
			text += chunk.toString("utf8");
			const lines = text.split("\n");
			text = lines.pop() ?? "";
			for (const line of lines) replies.push(JSON.parse(line));
		});
		return { input, server, replies, errors };
	}

	it("decodes a multibyte character split across two chunks", async () => {
		const { input, server, replies } = startEchoServer();
		const line = Buffer.from(
			`${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "echo", arguments: { text: "é" } } })}\n`,
		);
		const split = line.indexOf(Buffer.from("é")) + 1;
		input.write(line.subarray(0, split));
		input.write(line.subarray(split));
		await vi.waitFor(() => expect(replies).toHaveLength(1));
		expect(replies[0]).toEqual({ jsonrpc: "2.0", id: 1, result: { content: [{ type: "text", text: "é" }] } });
		await server.stop();
	});

	it("answers valid JSON that is not a JSON-RPC message with Invalid Request, and bad JSON with Parse error", async () => {
		const { input, server, replies } = startEchoServer();
		input.write('{"jsonrpc":"2.0","id":1}\n');
		input.write("{not json\n");
		await vi.waitFor(() => expect(replies).toHaveLength(2));
		expect(replies.map((reply) => (reply as { error: { code: number } }).error.code)).toEqual([-32600, -32700]);
		await server.stop();
	});

	it("sends no result or error for a tools/call the client cancelled", async () => {
		const { input, server, replies } = startEchoServer([
			{
				name: "slow",
				inputSchema: { type: "object" },
				// Ignores the signal and answers anyway.
				execute: () => new Promise((resolve) => setTimeout(() => resolve({ content: [] }), 50)),
			},
			{
				name: "abortable",
				inputSchema: { type: "object" },
				execute: (_args, { signal }) =>
					new Promise((_resolve, reject) => {
						signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
					}),
			},
		]);
		for (const name of ["slow", "abortable"]) {
			replies.length = 0;
			input.write(`${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name } })}\n`);
			input.write(
				`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: 1 } })}\n`,
			);
			input.write(`${JSON.stringify({ jsonrpc: "2.0", id: 2, method: "ping" })}\n`);
			await vi.waitFor(() => expect(replies).toHaveLength(1));
			await new Promise((resolve) => setTimeout(resolve, 100));
			expect(replies).toEqual([{ jsonrpc: "2.0", id: 2, result: {} }]);
		}
		await server.stop();
	});

	it("still answers a tools/call that fails without cancellation", async () => {
		const { input, server, replies } = startEchoServer([
			{
				name: "fails",
				inputSchema: { type: "object" },
				execute: async () => {
					throw new Error("boom");
				},
			},
		]);
		input.write(`${JSON.stringify({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "fails" } })}\n`);
		await vi.waitFor(() => expect(replies).toHaveLength(1));
		expect(replies).toEqual([
			{ jsonrpc: "2.0", id: 3, error: { code: JSON_RPC_ERROR_CODES.internalError, message: "boom" } },
		]);
		await server.stop();
	});

	it("reports a line over 16 MiB once and drops it through its newline", async () => {
		const { input, server, replies, errors } = startEchoServer();
		const mebibyte = "x".repeat(1024 * 1024);
		for (let chunk = 0; chunk < 17; chunk++) input.write(mebibyte);
		input.write(`${"x".repeat(1024)}\n`);
		input.write(`${JSON.stringify({ jsonrpc: "2.0", id: 2, method: "ping" })}\n`);
		await vi.waitFor(() => expect(replies).toHaveLength(1));
		expect(replies).toEqual([{ jsonrpc: "2.0", id: 2, result: {} }]);
		expect(errors.map((error) => error.message)).toEqual(["MCP stdio server line exceeded 16777216 bytes"]);
		await server.stop();
	});
});
