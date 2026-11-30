/**
 * Monotonic compositional capability ceiling across nested subagent spawns:
 * - `allowedTools`: strict intersection (never widens; empty intersection stays empty).
 * - `allowedAgents`: strict intersection (never widens; empty intersection stays empty).
 * - `denyExtensions`: logical OR (once denied at any ancestor, every descendant inherits deny).
 * - `maxThinkingLevel`: ordinal minimum (`off < minimal < low < medium < high < xhigh < max`).
 */

export type ThinkingCeilingLevel = "off" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max";

export interface SubagentCapabilityCeiling {
	readonly allowedTools?: readonly string[];
	readonly allowedAgents?: readonly string[];
	readonly denyExtensions: boolean;
	readonly maxThinkingLevel?: ThinkingCeilingLevel;
	readonly sources: readonly string[];
}

export const CAPABILITY_CEILING_ENV = "NYCODE_SUBAGENT_CAPABILITY_CEILING";

const THINKING_ORDER: readonly ThinkingCeilingLevel[] = ["off", "minimal", "low", "medium", "high", "xhigh", "max"];

const fold = (name: string): string => name.toLowerCase().replaceAll("-", "_");

function isThinkingCeilingLevel(value: unknown): value is ThinkingCeilingLevel {
	return typeof value === "string" && (THINKING_ORDER as readonly string[]).includes(value);
}

/** Return the lower (more restrictive) of two thinking levels. */
export function minThinkingLevel(
	a: ThinkingCeilingLevel | undefined,
	b: ThinkingCeilingLevel | undefined,
): ThinkingCeilingLevel | undefined {
	if (a === undefined) return b;
	if (b === undefined) return a;
	return THINKING_ORDER.indexOf(a) <= THINKING_ORDER.indexOf(b) ? a : b;
}

/** Clamp a requested thinking effort string against a ceiling's `maxThinkingLevel`. */
export function clampThinkingLevel(
	requested: string | undefined,
	ceilingMax: ThinkingCeilingLevel | undefined,
): string | undefined {
	if (ceilingMax === undefined) return requested;
	if (requested === undefined) return ceilingMax;
	if (!isThinkingCeilingLevel(requested)) return ceilingMax;
	return minThinkingLevel(requested, ceilingMax);
}

/** Does grant pattern `entry` (exact name or `prefix*`) cover `candidate`? */
function coversPattern(entry: string, candidate: string): boolean {
	if (entry.endsWith("*")) {
		const prefix = fold(entry.slice(0, -1));
		const candBody = candidate.endsWith("*") ? fold(candidate.slice(0, -1)) : fold(candidate);
		return candBody.startsWith(prefix);
	}
	return !candidate.endsWith("*") && fold(entry) === fold(candidate);
}

/** Strict monotonic intersection of two tool allowlists (supports `prefix*` patterns). */
function intersectToolLists(
	a: readonly string[] | undefined,
	b: readonly string[] | undefined,
): readonly string[] | undefined {
	if (a === undefined) return b === undefined ? undefined : [...b];
	if (b === undefined) return [...a];
	const result: string[] = [];
	const seen = new Set<string>();
	const add = (value: string): void => {
		const key = fold(value);
		if (!seen.has(key)) {
			seen.add(key);
			result.push(value);
		}
	};
	for (const itemB of b) {
		if (a.some((itemA) => coversPattern(itemA, itemB))) {
			add(itemB);
		}
	}
	for (const itemA of a) {
		if (b.some((itemB) => coversPattern(itemB, itemA))) {
			add(itemA);
		}
	}
	return result;
}

/** Strict monotonic intersection of two agent allowlists. */
function intersectAgentLists(
	a: readonly string[] | undefined,
	b: readonly string[] | undefined,
): readonly string[] | undefined {
	if (a === undefined) return b === undefined ? undefined : [...b];
	if (b === undefined) return [...a];
	const setB = new Set(b);
	return [...new Set(a.filter((name) => setB.has(name)))];
}

/**
 * Monotonically intersect any number of capability ceilings into one immutable ceiling.
 * Guarantees no child can widen `allowedTools`, `allowedAgents`, `maxThinkingLevel`, or clear `denyExtensions`.
 */
export function intersectCapabilityCeilings(
	...ceilings: readonly (SubagentCapabilityCeiling | undefined)[]
): SubagentCapabilityCeiling {
	let allowedTools: readonly string[] | undefined;
	let allowedAgents: readonly string[] | undefined;
	let denyExtensions = false;
	let maxThinkingLevel: ThinkingCeilingLevel | undefined;
	const sources: string[] = [];
	const seenSources = new Set<string>();

	for (const ceiling of ceilings) {
		if (!ceiling) continue;
		allowedTools = intersectToolLists(allowedTools, ceiling.allowedTools);
		allowedAgents = intersectAgentLists(allowedAgents, ceiling.allowedAgents);
		denyExtensions = denyExtensions || ceiling.denyExtensions;
		maxThinkingLevel = minThinkingLevel(maxThinkingLevel, ceiling.maxThinkingLevel);
		for (const source of ceiling.sources) {
			if (!seenSources.has(source)) {
				seenSources.add(source);
				sources.push(source);
			}
		}
	}

	return Object.freeze({
		...(allowedTools !== undefined ? { allowedTools: Object.freeze([...allowedTools]) } : {}),
		...(allowedAgents !== undefined ? { allowedAgents: Object.freeze([...allowedAgents]) } : {}),
		denyExtensions,
		...(maxThinkingLevel !== undefined ? { maxThinkingLevel } : {}),
		sources: Object.freeze(sources),
	});
}

/** Serialize a ceiling to JSON for child environment propagation. */
export function serializeCapabilityCeiling(ceiling: SubagentCapabilityCeiling): string {
	return JSON.stringify({
		...(ceiling.allowedTools !== undefined ? { allowedTools: ceiling.allowedTools } : {}),
		...(ceiling.allowedAgents !== undefined ? { allowedAgents: ceiling.allowedAgents } : {}),
		denyExtensions: ceiling.denyExtensions,
		...(ceiling.maxThinkingLevel !== undefined ? { maxThinkingLevel: ceiling.maxThinkingLevel } : {}),
		sources: ceiling.sources,
	});
}

/** Parse a serialized capability ceiling from env; returns undefined if absent or invalid. */
export function parseCapabilityCeiling(raw: string | undefined): SubagentCapabilityCeiling | undefined {
	if (!raw) return undefined;
	try {
		const parsed = JSON.parse(raw) as Record<string, unknown> | null;
		if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return undefined;
		const allowedTools = Array.isArray(parsed.allowedTools)
			? parsed.allowedTools.filter((v): v is string => typeof v === "string" && v.trim() !== "")
			: undefined;
		const allowedAgents = Array.isArray(parsed.allowedAgents)
			? parsed.allowedAgents.filter((v): v is string => typeof v === "string" && v.trim() !== "")
			: undefined;
		const denyExtensions = parsed.denyExtensions === true;
		const maxThinkingLevel = isThinkingCeilingLevel(parsed.maxThinkingLevel) ? parsed.maxThinkingLevel : undefined;
		const sources = Array.isArray(parsed.sources)
			? parsed.sources.filter((v): v is string => typeof v === "string" && v.trim() !== "")
			: [];
		return Object.freeze({
			...(allowedTools !== undefined ? { allowedTools: Object.freeze(allowedTools) } : {}),
			...(allowedAgents !== undefined ? { allowedAgents: Object.freeze(allowedAgents) } : {}),
			denyExtensions,
			...(maxThinkingLevel !== undefined ? { maxThinkingLevel } : {}),
			sources: Object.freeze(sources),
		});
	} catch {
		return undefined;
	}
}

export function readInheritedCeiling(
	env: Record<string, string | undefined> = process.env,
): SubagentCapabilityCeiling | undefined {
	return parseCapabilityCeiling(env[CAPABILITY_CEILING_ENV]);
}

export function ceilingChildEnv(ceiling: SubagentCapabilityCeiling): Record<string, string> {
	const hasRestriction =
		ceiling.allowedTools !== undefined ||
		ceiling.allowedAgents !== undefined ||
		ceiling.denyExtensions ||
		ceiling.maxThinkingLevel !== undefined;
	if (!hasRestriction) return {};
	return { [CAPABILITY_CEILING_ENV]: serializeCapabilityCeiling(ceiling) };
}
