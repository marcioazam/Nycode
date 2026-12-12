// Shared by the integration scenarios: fixture servers declared the way the CLI reads them.
import { fileURLToPath } from "node:url";
import type { Sandbox } from "../../support/sandbox.ts";

export const NODE_BIN = process.execPath;

/** Absolute path of a script under `fixtures/`. */
export const fixturePath = (name: string): string => fileURLToPath(new URL(`./${name}`, import.meta.url));

/** Declares the stdio fixture MCP server as `fx` in the user-level mcp.json of the sandbox. */
export function declareMcpFixture(box: Sandbox, server: Record<string, unknown> = {}): void {
	box.writeAgent(
		"mcp.json",
		JSON.stringify({ mcpServers: { fx: { command: NODE_BIN, args: [fixturePath("mcp-server.mjs")], ...server } } }),
	);
}
