import { PassThrough } from "node:stream";
import { describe, expect, it } from "vitest";
import { createStdioMcpServer, LATEST_PROTOCOL_VERSION, McpClient, PipeTransport } from "../src/index.ts";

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
