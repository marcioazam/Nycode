// Regression test for H-065: the mcp extension must register the mcp-call seam (Claude
// `type: "mcp_tool"` hooks) and the rpc-mcp-control slot (RPC `mcp_*` commands) with its
// real connection manager. Without the registration, mcp_tool hooks always fail with
// "no MCP server connected" and RPC mcp_reconnect/mcp_toggle have no live control.
import { type JsonRpcRequest, LATEST_PROTOCOL_VERSION } from "@nycode/mcp";
import { createInMemoryTransportPair } from "@nycode/mcp/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { callMcpTool } from "../../../src/extensions/_shared/seams/mcp-call.ts";
import type { HookCommand } from "../../../src/extensions/claude-hooks/config.ts";
import { runMcpToolHook } from "../../../src/extensions/claude-hooks/runners.ts";
import type { McpServerEntry } from "../../../src/extensions/mcp/config.ts";
import { createMcpExtension } from "../../../src/extensions/mcp/index.ts";
import { rpcMcpControlSlot } from "../../../src/modes/rpc/rpc-control.ts";
import { createHarness, createTestUiContext, type Harness } from "../../suite/harness.ts";

function createFakeMcpServer(): ReturnType<typeof createInMemoryTransportPair> {
	const pair = createInMemoryTransportPair();
	pair.server.onMessage((message) => {
		if (!("id" in message) || !("method" in message)) return;
		const request = message as JsonRpcRequest;
		let result: unknown = {};
		if (request.method === "initialize") {
			result = {
				protocolVersion: LATEST_PROTOCOL_VERSION,
				capabilities: { tools: {} },
				serverInfo: { name: "fake", version: "1.0.0" },
			};
		} else if (request.method === "tools/list") {
			result = {
				tools: [{ name: "search", description: "Search docs", inputSchema: { type: "object", properties: {} } }],
			};
		} else if (request.method === "tools/call") {
			const params = request.params as { name?: string; arguments?: Record<string, unknown> } | undefined;
			result = {
				content: [
					{
						type: "text",
						text: `fake answer for ${params?.name ?? "?"}: ${JSON.stringify(params?.arguments ?? {})}`,
					},
				],
			};
		}
		queueMicrotask(() => {
			void pair.server.send({ jsonrpc: "2.0", id: request.id, result });
		});
	});
	void pair.server.start();
	return pair;
}

const waitFor: typeof vi.waitFor = (callback) => vi.waitFor(callback, { timeout: 10_000 });

describe("mcp extension seam registration (H-065)", () => {
	const harnesses: Harness[] = [];

	afterEach(() => {
		while (harnesses.length > 0) harnesses.pop()?.cleanup();
	});

	async function startSession(): Promise<Harness> {
		const docsEntry: McpServerEntry = {
			name: "docs",
			config: { url: "http://docs.invalid", exposure: "direct" },
			source: "test",
		};
		const harness = await createHarness({
			extensionFactories: [
				createMcpExtension({
					loadConfig: () => ({ servers: [docsEntry], errors: [] }),
					createTransport: () => createFakeMcpServer().client,
					updateConfig: () => {},
				}),
			],
		});
		harnesses.push(harness);
		await harness.session.bindExtensions({ uiContext: createTestUiContext() });
		// The seam is registered at extension load; the connection finishes asynchronously.
		await waitFor(async () => {
			const status = await rpcMcpControlSlot.get()?.getStatus();
			expect(status?.[0]?.status).toBe("connected");
		});
		return harness;
	}

	it("callMcpTool reaches a connected server through the registered mcp-call seam", async () => {
		await startSession();
		// Red without the fix: rejects with "no MCP server connected to serve docs/search".
		const result = await callMcpTool("docs", "search", { q: "x" });
		expect(result.isError).toBe(false);
		expect(result.text).toBe('fake answer for search: {"q":"x"}');
	});

	it("a Claude type mcp_tool hook runs against the connected server", async () => {
		await startSession();
		const hook: HookCommand = { command: "", type: "mcp_tool", server: "docs", tool: "search", input: { q: "hook" } };
		// Red without the fix: code 1, stderr "no MCP server connected to serve docs/search".
		const result = await runMcpToolHook(hook, {}, 5000);
		expect(result.code).toBe(0);
		expect(result.stdout).toBe('fake answer for search: {"q":"hook"}');
		expect(result.timedOut).toBe(false);
	});

	it("callMcpTool rejects for a server that is not connected, even with the seam registered", async () => {
		await startSession();
		await expect(callMcpTool("ghost", "search", {})).rejects.toThrow(/ghost/);
	});

	it("the rpc-mcp-control slot drives the live connection manager (status, reconnect, toggle)", async () => {
		await startSession();
		const control = rpcMcpControlSlot.get();
		// Red without the fix: nothing registered the slot, so get() is undefined.
		expect(control).toBeDefined();
		if (!control) throw new Error("rpc-mcp-control slot is empty");

		const status = await control.getStatus();
		expect(status).toHaveLength(1);
		expect(status[0]).toMatchObject({
			name: "docs",
			enabled: true,
			status: "connected",
			transport: "http",
			toolCount: 1,
		});

		const reconnected = await control.reconnect("docs");
		expect(reconnected).toMatchObject({ serverName: "docs", reconnected: true });

		const toggled = await control.toggle("docs", false);
		expect(toggled).toEqual({ serverName: "docs", enabled: false });
		const afterToggle = await control.getStatus();
		expect(afterToggle[0]).toMatchObject({ name: "docs", enabled: false, status: "disabled" });

		await expect(control.reconnect("ghost")).rejects.toThrow(/ghost/);
		await expect(control.toggle("ghost", true)).rejects.toThrow(/ghost/);
	});
});
