/**
 * Registration of the cross-extension seams the mcp extension serves, with its live
 * connection manager:
 *
 * - the mcp-call seam (`setMcpToolCaller`), which Claude `type: "mcp_tool"` hooks call
 *   through `callMcpTool` (H-065: it never had a registrant, so every mcp_tool hook failed
 *   with "no MCP server connected");
 * - the `rpc-mcp-control` slot, which the RPC control plane reads for the `mcp_status`,
 *   `mcp_reconnect` and `mcp_toggle` commands. The slot handle is created here through
 *   `sharedSlot` with the same registered key instead of importing `modes/rpc`: the mcp
 *   extension loads in every session and must not pull the RPC control plane module in.
 *   `RpcMcpControl` is a type-only import, which Node erases.
 */

import { toLlmContent } from "@nycode/mcp";
import type { RpcMcpControl } from "../../../modes/rpc/rpc-control.ts";
import { setMcpToolCaller } from "../../_shared/seams/mcp-call.ts";
import { sharedSlot } from "../../_shared/seams/shared-slot.ts";
import { firstLine, isEnabled, type McpServer } from "./state.ts";

export interface McpSeamDeps {
	getServers: () => readonly McpServer[];
	findServer: (name: string) => McpServer | undefined;
	/** Both return an error message on failure, undefined on success. */
	reconnect: (server: McpServer) => Promise<string | undefined>;
	setEnabled: (server: McpServer, enabled: boolean) => Promise<string | undefined>;
}

function transportOf(server: McpServer): string {
	return "command" in server.entry.config ? "stdio" : "http";
}

/** Register both seams; the registration lives as long as the extension instance. */
export function registerMcpSeams(deps: McpSeamDeps): void {
	setMcpToolCaller(async (server, tool, input) => {
		const found = deps.findServer(server);
		const connection = found?.connection;
		if (!found || !connection) {
			throw new Error(`MCP server "${server}" is not connected`);
		}
		const result = await connection.callTool(tool, input);
		// toLlmContent owns the content-block conversion (resource links, images, structuredContent);
		// a hook result is text-only, like command stdout.
		let text = toLlmContent(result)
			.filter((block) => block.type === "text")
			.map((block) => block.text)
			.join("\n");
		// An error result can echo server secrets (header values in a message); redact like the tool path.
		if (result.isError) text = connection.redactErrorText(text);
		return { text, isError: result.isError === true };
	});

	sharedSlot<RpcMcpControl>("rpc-mcp-control").set({
		getStatus: () =>
			deps.getServers().map((server) => {
				const enabled = isEnabled(server);
				const connection = server.connection;
				return {
					name: server.entry.name,
					enabled,
					status: !enabled ? "disabled" : (connection?.state ?? "starting"),
					transport: transportOf(server),
					toolCount: connection?.tools.length ?? 0,
					...(connection?.state === "failed" && connection.error ? { error: firstLine(connection.error) } : {}),
				};
			}),
		reconnect: async (serverName) => {
			const server = deps.findServer(serverName);
			if (!server) throw new Error(`MCP server not found: ${serverName}`);
			const failure = await deps.reconnect(server);
			if (failure !== undefined) return { serverName, reconnected: false, error: failure };
			return { serverName, reconnected: true, ...(server.connection ? { status: server.connection.state } : {}) };
		},
		toggle: async (serverName, enabled) => {
			const server = deps.findServer(serverName);
			if (!server) throw new Error(`MCP server not found: ${serverName}`);
			const failure = await deps.setEnabled(server, enabled);
			if (failure !== undefined) throw new Error(failure);
			return { serverName, enabled };
		},
	});
}
