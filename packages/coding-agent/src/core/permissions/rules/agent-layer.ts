/**
 * The per-agent permission layer: `NYCODE_AGENT_PERMISSIONS`, a JSON object (or an array of them, one per restricted
 * ancestor) the subagent extension writes into a child's environment from the agent's frontmatter. `mode` and the
 * chained layers only narrow: `mode` is limited to `dontAsk` and `plan` (no value turns bypass on), and an unreadable
 * value fails closed instead of being ignored. The allow/ask/deny lists count as settings rules of the origin of the
 * agent file (user agent = user settings; project agent, only in a trusted project = project settings; plugin agents
 * lose `permissions`), so an `allow` without a `mode` widens like any settings rule.
 */

import { isRecord } from "../../../extensions/_shared/util/values.ts";

export const AGENT_PERMISSIONS_ENV = "NYCODE_AGENT_PERMISSIONS";

/** One agent's rules. `default` narrows nothing and is read as unset. */
export interface AgentLayerRules {
	allow: string[];
	ask: string[];
	deny: string[];
	mode?: "dontAsk" | "plan";
}

/**
 * The value holds one layer per restricted ancestor: a restricted agent that spawns another restricted agent passes
 * both, so the grandchild can never be wider than its parent (each restricting layer must allow a call by itself).
 */
export type AgentPermissionsLayer =
	| { kind: "none" }
	| { kind: "layers"; layers: AgentLayerRules[] }
	| { kind: "invalid"; reason: string };

const KEYS: ReadonlySet<string> = new Set(["allow", "ask", "deny", "mode"]);

/** Rule list for `key`, or undefined when it is not an array of strings. */
function ruleList(source: Record<string, unknown>, key: string): string[] | undefined {
	const value = source[key];
	if (value === undefined) return [];
	return Array.isArray(value) && value.every((entry) => typeof entry === "string") ? (value as string[]) : undefined;
}

/** One layer object, or the reason it is refused. */
function parseLayer(value: unknown): AgentLayerRules | string {
	if (!isRecord(value)) return `${AGENT_PERMISSIONS_ENV} is not a JSON object or an array of objects`;
	const unknownKey = Object.keys(value).find((key) => !KEYS.has(key));
	if (unknownKey !== undefined) return `${AGENT_PERMISSIONS_ENV} has unknown key "${unknownKey}"`;
	const allow = ruleList(value, "allow");
	const ask = ruleList(value, "ask");
	const deny = ruleList(value, "deny");
	if (allow === undefined || ask === undefined || deny === undefined) {
		return `${AGENT_PERMISSIONS_ENV} allow, ask and deny must be arrays of strings`;
	}
	const { mode } = value;
	if (mode === undefined || mode === "default") return { allow, ask, deny };
	if (mode === "dontAsk" || mode === "plan") return { allow, ask, deny, mode };
	return `${AGENT_PERMISSIONS_ENV} mode must be "default", "dontAsk" or "plan"`;
}

/** Parses the env value (a trust boundary: another process wrote it). Unknown keys and values are refused. */
export function parseAgentPermissions(raw: string | undefined): AgentPermissionsLayer {
	if (raw === undefined || raw.trim() === "") return { kind: "none" };
	let parsed: unknown;
	try {
		parsed = JSON.parse(raw);
	} catch {
		return { kind: "invalid", reason: `${AGENT_PERMISSIONS_ENV} is not valid JSON` };
	}
	// Nothing writes an empty list: read it as tampering, not as "no restriction".
	if (Array.isArray(parsed) && parsed.length === 0)
		return { kind: "invalid", reason: `${AGENT_PERMISSIONS_ENV} is empty` };
	const layers: AgentLayerRules[] = [];
	for (const entry of Array.isArray(parsed) ? parsed : [parsed]) {
		const layer = parseLayer(entry);
		if (typeof layer === "string") return { kind: "invalid", reason: layer };
		layers.push(layer);
	}
	return { kind: "layers", layers };
}

/**
 * Env value for a child whose own agent asks for `own`: this process's layers (inherited from its own parent) come
 * first. An unreadable inherited value is passed on unchanged, so the child fails closed like this process does.
 */
export function chainAgentPermissions(
	inherited: string | undefined,
	own: { allow?: string[]; ask?: string[]; deny?: string[]; mode?: "default" | "dontAsk" | "plan" },
): string {
	const current = parseAgentPermissions(inherited);
	if (current.kind === "invalid") return inherited ?? "";
	return JSON.stringify(current.kind === "layers" ? [...current.layers, own] : own);
}
