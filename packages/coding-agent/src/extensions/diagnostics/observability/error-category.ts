// Error taxonomy on the trail: every error span carries `nycode.error.category`, so a trace backend can group failures
// by where they came from (model, tool, permission, hook, MCP, budget, loop) without parsing messages.

import { redigir } from "../issue-log.ts";
import type { criarTrilha } from "./span-trail.ts";

export type ErrorCategory = "model" | "tool" | "permission" | "hook" | "mcp" | "budget" | "loop";
export const ERROR_CATEGORY_ATTR = "nycode.error.category";

const BUDGET_ERROR =
	/\b(?:429|rate[_ -]?limit|quota|context[_ -]?length|token[_ -]?limit|max[_ -]?tokens|context[_ -]?window|prompt is too long|too many tokens|budget|insufficient_quota)\b/i;
const MCP_RESOURCE_TOOLS: ReadonlySet<string> = new Set([
	"list_mcp_resources",
	"list_mcp_resource_templates",
	"read_mcp_resource",
]);

/** A failed model call: rate, quota and context-size limits are `budget`, anything else `model`. */
export function classifyModelError(message: string): ErrorCategory {
	return BUDGET_ERROR.test(message) ? "budget" : "model";
}

/** A failed tool call: MCP tools (`mcp__*` and the resource tools) are `mcp`, the rest `tool`. */
export function classifyToolError(toolName: string): ErrorCategory {
	return toolName.startsWith("mcp__") || MCP_RESOURCE_TOOLS.has(toolName) ? "mcp" : "tool";
}

/** A permission denial or engine error reported to the sink by the permission gate (`fonte: "permissions"`) becomes a
 * `permission` event on the trail, and the entry points at it (`spanId`). */
export function recordPermissionError(
	trilha: Pick<ReturnType<typeof criarTrilha>, "evento">,
	e: { fonte: string; tipo: string; sev: number; msg: string; spanId?: string },
): void {
	if (e.fonte !== "permissions" || e.sev < 13) return;
	const attrs = { [ERROR_CATEGORY_ATTR]: "permission", "nycode.permission.decision": e.tipo };
	e.spanId = trilha.evento("nycode.permission_denied", attrs, redigir(e.msg).slice(0, 300)).spanId;
}
