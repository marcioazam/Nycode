/**
 * Central tool and integration timeout registry.
 *
 * Keeps default, minimum, and maximum bounds for built-in tools, MCP calls, LSP requests,
 * and extension hooks in one place so callers do not drift on magic numbers.
 */

export interface ToolTimeoutBounds {
	defaultMs: number;
	minMs: number;
	maxMs: number;
}

export const TOOL_TIMEOUTS_MS = {
	// Same default and cap as the bash timeout policy (bash-timeout.ts: 600 s / 1800 s).
	bash: { defaultMs: 600_000, minMs: 1_000, maxMs: 1_800_000 },
	web_fetch: { defaultMs: 20_000, minMs: 1_000, maxMs: 120_000 },
	// grep (rg) and find (fd): past it the tool returns what it found so far.
	search: { defaultMs: 20_000, minMs: 100, maxMs: 600_000 },
	web_search: { defaultMs: 20_000, minMs: 1_000, maxMs: 120_000 },
	mcp_startup: { defaultMs: 10_000, minMs: 500, maxMs: 120_000 },
	mcp_call: { defaultMs: 60_000, minMs: 1_000, maxMs: 3_600_000 },
	lsp_startup: { defaultMs: 15_000, minMs: 1_000, maxMs: 120_000 },
	lsp_request: { defaultMs: 10_000, minMs: 500, maxMs: 120_000 },
	lsp_post_write: { defaultMs: 500, minMs: 50, maxMs: 10_000 },
	extension_tool_call: { defaultMs: 30_000, minMs: 50, maxMs: 600_000 },
	subagent: { defaultMs: 600_000, minMs: 5_000, maxMs: 7_200_000 },
} as const satisfies Record<string, ToolTimeoutBounds>;

export type ToolTimeoutKind = keyof typeof TOOL_TIMEOUTS_MS;

/** Configured timeout clamped to the kind's bounds; the kind's default when none is configured. */
export function resolveToolTimeoutMs(kind: ToolTimeoutKind, configuredMs?: number): number {
	const bounds = TOOL_TIMEOUTS_MS[kind];
	if (configuredMs === undefined || !Number.isFinite(configuredMs)) return bounds.defaultMs;
	return Math.min(bounds.maxMs, Math.max(bounds.minMs, Math.floor(configuredMs)));
}
