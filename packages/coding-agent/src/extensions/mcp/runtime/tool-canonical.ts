/** Deterministic ordering and fingerprints of MCP tool definitions, for prompt-cache prefix stability. */

import type { Tool as McpTool } from "@nycode/mcp";

function canonicalizeJson(value: unknown): unknown {
	if (Array.isArray(value)) return value.map(canonicalizeJson);
	if (value === null || typeof value !== "object") return value;
	const out: Record<string, unknown> = {};
	for (const key of Object.keys(value as Record<string, unknown>).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))) {
		const entry = (value as Record<string, unknown>)[key];
		if (entry !== undefined) out[key] = canonicalizeJson(entry);
	}
	return out;
}

/** Sort MCP tool definitions deterministically by code-unit tool name for prompt-cache prefix stability. */
export function canonicalizeMcpTools(tools: readonly McpTool[]): McpTool[] {
	return [...tools].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

/** Canonical sorted-key JSON fingerprint of an MCP server's tool definitions. */
export function mcpToolsFingerprint(tools: readonly McpTool[]): string {
	return JSON.stringify(canonicalizeJson(canonicalizeMcpTools(tools)));
}
