/**
 * Normalize an MCP tool's input schema into the shape LLM tool APIs accept.
 *
 * - Ensures the root schema is an object schema (`type: "object"`, `properties: {}` when omitted).
 * - Flattens `allOf` branches into merged object schemas (`properties`, `required`, and safe
 *   keywords) without prototype pollution (`__proto__`, `constructor`, `prototype` are rejected).
 * - Normalizes null-first `anyOf`/`oneOf` unions so non-null branches always precede `{ type: "null" }`.
 */

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNullSchema(value: unknown): boolean {
	return isRecord(value) && value.type === "null" && Object.keys(value).length === 1;
}

function safeCopyRecord(input: Record<string, unknown>): Record<string, unknown> {
	const out: Record<string, unknown> = {};
	for (const [key, value] of Object.entries(input)) {
		if (FORBIDDEN_KEYS.has(key)) continue;
		out[key] = value;
	}
	return out;
}

function mergePropertyMaps(
	base: Record<string, unknown>,
	addition: Record<string, unknown>,
	seen: WeakSet<object>,
): Record<string, unknown> {
	const merged: Record<string, unknown> = { ...base };
	for (const [propName, propSchema] of Object.entries(addition)) {
		if (FORBIDDEN_KEYS.has(propName)) continue;
		const normalizedProp = isRecord(propSchema) ? normalizeSubschema(propSchema, seen) : propSchema;
		const existing = merged[propName];
		if (isRecord(existing) && isRecord(normalizedProp)) {
			merged[propName] = mergeSchemaObjects(existing, normalizedProp, seen);
		} else {
			merged[propName] = normalizedProp;
		}
	}
	return merged;
}

function mergeRequiredLists(base: unknown, addition: unknown): string[] | undefined {
	const list: string[] = [];
	const seenNames = new Set<string>();
	for (const source of [base, addition]) {
		if (!Array.isArray(source)) continue;
		for (const item of source) {
			if (typeof item !== "string" || FORBIDDEN_KEYS.has(item) || seenNames.has(item)) continue;
			seenNames.add(item);
			list.push(item);
		}
	}
	return list.length > 0 ? list : undefined;
}

function mergeSchemaObjects(
	base: Record<string, unknown>,
	addition: Record<string, unknown>,
	seen: WeakSet<object>,
): Record<string, unknown> {
	const out: Record<string, unknown> = safeCopyRecord(base);
	for (const [key, value] of Object.entries(addition)) {
		if (FORBIDDEN_KEYS.has(key)) continue;
		if (key === "properties" && isRecord(value)) {
			const existingProps = isRecord(out.properties) ? out.properties : {};
			out.properties = mergePropertyMaps(existingProps, value, seen);
		} else if (key === "required") {
			const required = mergeRequiredLists(out.required, value);
			if (required) out.required = required;
		} else if (key === "additionalProperties") {
			// Preserve the stricter restriction if one branch forbids additional properties.
			out.additionalProperties = out.additionalProperties === false || value === false ? false : value;
		} else if (out[key] === undefined) {
			out[key] = value;
		} else if (key === "description" || key === "title") {
			out[key] = value;
		}
	}
	return out;
}

function normalizeUnionBranches(branches: readonly unknown[], seen: WeakSet<object>): unknown[] {
	const nonNull: unknown[] = [];
	const nullBranches: unknown[] = [];
	for (const branch of branches) {
		const normalized = isRecord(branch) ? normalizeSubschema(branch, seen) : branch;
		if (isNullSchema(normalized)) nullBranches.push(normalized);
		else nonNull.push(normalized);
	}
	return [...nonNull, ...nullBranches];
}

function normalizeSchemaMap(map: Record<string, unknown>, seen: WeakSet<object>): Record<string, unknown> {
	const out: Record<string, unknown> = {};
	for (const [key, value] of Object.entries(map)) {
		if (FORBIDDEN_KEYS.has(key)) continue;
		out[key] = isRecord(value) ? normalizeSubschema(value, seen) : value;
	}
	return out;
}

function normalizeSubschema(schema: Record<string, unknown>, seen: WeakSet<object>): Record<string, unknown> {
	if (seen.has(schema)) return safeCopyRecord(schema);
	seen.add(schema);
	try {
		let mergedFromAllOf: Record<string, unknown> = {};
		const unmergedAllOf: unknown[] = [];
		const hasAllOf = Array.isArray(schema.allOf);
		if (hasAllOf) {
			for (const branch of schema.allOf as unknown[]) {
				if (isRecord(branch)) {
					const normalizedBranch = normalizeSubschema(branch, seen);
					mergedFromAllOf = mergeSchemaObjects(mergedFromAllOf, normalizedBranch, seen);
				} else {
					unmergedAllOf.push(branch);
				}
			}
		}

		const own: Record<string, unknown> = {};
		for (const [key, value] of Object.entries(schema)) {
			if (FORBIDDEN_KEYS.has(key) || key === "allOf") continue;
			if (key === "properties" && isRecord(value)) {
				own.properties = normalizeSchemaMap(value, seen);
			} else if ((key === "$defs" || key === "definitions") && isRecord(value)) {
				own[key] = normalizeSchemaMap(value, seen);
			} else if (key === "items" && isRecord(value)) {
				own.items = normalizeSubschema(value, seen);
			} else if (key === "items" && Array.isArray(value)) {
				own.items = value.map((entry) => (isRecord(entry) ? normalizeSubschema(entry, seen) : entry));
			} else if (key === "additionalProperties" && isRecord(value)) {
				own.additionalProperties = normalizeSubschema(value, seen);
			} else if ((key === "anyOf" || key === "oneOf") && Array.isArray(value)) {
				own[key] = normalizeUnionBranches(value, seen);
			} else if (key === "required" && Array.isArray(value)) {
				const filtered = mergeRequiredLists(value, undefined);
				if (filtered) own.required = filtered;
			} else {
				own[key] = value;
			}
		}

		const combined = hasAllOf ? mergeSchemaObjects(mergedFromAllOf, own, seen) : own;
		if (unmergedAllOf.length > 0) {
			combined.allOf = unmergedAllOf;
		}
		return combined;
	} finally {
		seen.delete(schema);
	}
}

/**
 * The tool's input schema as an object schema. Tool parameters must be objects, MCP servers may omit
 * `type`, and some providers reject object schemas without `properties`. `allOf` branches are merged
 * safely without prototype pollution, and null-first `anyOf`/`oneOf` unions are reordered so
 * non-null branches come first. Other keywords are kept.
 */
export function normalizeMcpInputSchema(schema: Record<string, unknown>): Record<string, unknown> {
	const normalized = normalizeSubschema(schema, new WeakSet<object>());
	return {
		...normalized,
		type: normalized.type ?? "object",
		...(normalized.properties === undefined ? { properties: {} } : {}),
	};
}
