/**
 * Deterministic ordering for MCP-owned tool slots.
 *
 * When multiple MCP servers connect concurrently or after `/tree`, their tools can appear in
 * non-deterministic order, invalidating LLM prompt caches and shifting `cache_control` /
 * `cachePoint` markers. These helpers sort ONLY the MCP-owned slots in place while leaving
 * non-MCP tools and cache markers anchored at their original slot indices across Anthropic,
 * OpenAI, Google/Vertex, and AWS Bedrock request payload shapes.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function compareNames(a: string, b: string): number {
	return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Sort only the MCP-owned names inside an `activeTools` list while keeping every non-MCP tool at
 * its exact original index.
 */
export function orderOwnedToolNames(activeTools: readonly string[], isOwned: (name: string) => boolean): string[] {
	const ownedIndices: number[] = [];
	const ownedNames: string[] = [];
	for (let i = 0; i < activeTools.length; i++) {
		const name = activeTools[i];
		if (isOwned(name)) {
			ownedIndices.push(i);
			ownedNames.push(name);
		}
	}
	if (ownedNames.length <= 1) return [...activeTools];
	const sorted = [...ownedNames].sort(compareNames);
	const out = [...activeTools];
	for (let k = 0; k < ownedIndices.length; k++) {
		out[ownedIndices[k]] = sorted[k];
	}
	return out;
}

interface CacheMarkerSlot {
	readonly hasTopCacheControl: boolean;
	readonly topCacheControl: unknown;
	readonly hasTopCachePoint: boolean;
	readonly topCachePoint: unknown;
	readonly hasFnCacheControl: boolean;
	readonly fnCacheControl: unknown;
}

/** Extract the tool name from Anthropic, OpenAI (Chat/Responses), Google, or Bedrock tool entries. */
export function extractToolEntryName(entry: unknown): string | undefined {
	if (!isRecord(entry)) return undefined;
	if (typeof entry.name === "string") return entry.name;
	if (isRecord(entry.function) && typeof entry.function.name === "string") return entry.function.name;
	if (isRecord(entry.toolSpec) && typeof entry.toolSpec.name === "string") return entry.toolSpec.name;
	return undefined;
}

function readCacheMarkers(entry: Record<string, unknown>): CacheMarkerSlot {
	const fn = isRecord(entry.function) ? entry.function : undefined;
	return {
		hasTopCacheControl: Object.hasOwn(entry, "cache_control"),
		topCacheControl: entry.cache_control,
		hasTopCachePoint: Object.hasOwn(entry, "cachePoint"),
		topCachePoint: entry.cachePoint,
		hasFnCacheControl: fn !== undefined && Object.hasOwn(fn, "cache_control"),
		fnCacheControl: fn?.cache_control,
	};
}

function applyCacheMarkers<T extends Record<string, unknown>>(entry: T, markers: CacheMarkerSlot): T {
	const copy: Record<string, unknown> = { ...entry };
	if (markers.hasTopCacheControl) copy.cache_control = markers.topCacheControl;
	else delete copy.cache_control;

	if (markers.hasTopCachePoint) copy.cachePoint = markers.topCachePoint;
	else delete copy.cachePoint;

	if (isRecord(copy.function)) {
		const fnCopy: Record<string, unknown> = { ...copy.function };
		if (markers.hasFnCacheControl) fnCopy.cache_control = markers.fnCacheControl;
		else delete fnCopy.cache_control;
		copy.function = fnCopy;
	}

	return copy as T;
}

/**
 * Sort only the MCP-owned slots inside a provider tool definition array while preserving every
 * non-owned entry (including built-in tools and standalone Bedrock `{ cachePoint }` items) and
 * anchoring `cache_control` / `cachePoint` markers at their original slot indices.
 */
export function orderOwnedMcpToolSlots<T extends Record<string, unknown>>(
	definitions: readonly T[],
	isOwned: (name: string) => boolean,
): T[] {
	const ownedSlots: Array<{ index: number; name: string; entry: T; markers: CacheMarkerSlot }> = [];
	for (let i = 0; i < definitions.length; i++) {
		const entry = definitions[i];
		const name = extractToolEntryName(entry);
		if (name !== undefined && isOwned(name)) {
			ownedSlots.push({ index: i, name, entry, markers: readCacheMarkers(entry) });
		}
	}
	if (ownedSlots.length <= 1) return [...definitions];

	const sortedEntries = [...ownedSlots].sort((a, b) => compareNames(a.name, b.name));
	const changed = sortedEntries.some((item, k) => item.index !== ownedSlots[k].index);
	if (!changed) return [...definitions];

	const result = [...definitions];
	for (let k = 0; k < ownedSlots.length; k++) {
		const targetSlot = ownedSlots[k];
		const moved = sortedEntries[k];
		result[targetSlot.index] = applyCacheMarkers(moved.entry, targetSlot.markers);
	}
	return result;
}

function arraysShallowEqual(a: readonly unknown[], b: readonly unknown[]): boolean {
	if (a.length !== b.length) return false;
	for (let i = 0; i < a.length; i++) {
		if (a[i] !== b[i]) return false;
	}
	return true;
}

/**
 * Normalize MCP-owned tool slot ordering in an outgoing `before_provider_request` payload across
 * Anthropic, OpenAI (Chat Completions & Responses), Google/Vertex (`functionDeclarations`), and
 * AWS Bedrock (`toolConfig.tools`). Returns `undefined` when no slot changed.
 */
export function orderProviderRequestMcpTools(payload: unknown, isOwned: (name: string) => boolean): unknown {
	if (!isRecord(payload)) return undefined;

	// AWS Bedrock Converse: payload.toolConfig.tools
	if (isRecord(payload.toolConfig) && Array.isArray(payload.toolConfig.tools)) {
		const tools = payload.toolConfig.tools as Record<string, unknown>[];
		const reordered = orderOwnedMcpToolSlots(tools, isOwned);
		if (!arraysShallowEqual(tools, reordered)) {
			return {
				...payload,
				toolConfig: {
					...payload.toolConfig,
					tools: reordered,
				},
			};
		}
		return undefined;
	}

	// Anthropic, OpenAI, Mistral, Google/Vertex: payload.tools
	if (Array.isArray(payload.tools)) {
		const tools = payload.tools;
		// Google/Vertex shape: [{ functionDeclarations: [...] }, ...]
		const hasGoogleDeclarations = tools.some((item) => isRecord(item) && Array.isArray(item.functionDeclarations));
		if (hasGoogleDeclarations) {
			let mutated = false;
			const nextTools = tools.map((item) => {
				if (!isRecord(item) || !Array.isArray(item.functionDeclarations)) return item;
				const decls = item.functionDeclarations as Record<string, unknown>[];
				const reordered = orderOwnedMcpToolSlots(decls, isOwned);
				if (arraysShallowEqual(decls, reordered)) return item;
				mutated = true;
				return { ...item, functionDeclarations: reordered };
			});
			return mutated ? { ...payload, tools: nextTools } : undefined;
		}

		// Anthropic / OpenAI / Mistral shape: flat array of tool objects
		const records = tools.filter(isRecord);
		if (records.length === tools.length) {
			const reordered = orderOwnedMcpToolSlots(records, isOwned);
			if (!arraysShallowEqual(records, reordered)) {
				return { ...payload, tools: reordered };
			}
		}
	}

	return undefined;
}
