/** An MCP tool's input schema in the shape LLM tool APIs accept, bounded in byte size. */

export const DEFAULT_MAX_MCP_INPUT_SCHEMA_BYTES = 5_000;

const INLINE_REF_MAX_BYTES = 120;
const METADATA_KEYS: ReadonlySet<string> = new Set([
	"description",
	"title",
	"examples",
	"example",
	"$comment",
	"default",
]);
const COMPOSITION_KEYS = ["anyOf", "oneOf", "allOf"] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function schemaByteLength(schema: unknown): number {
	return Buffer.byteLength(JSON.stringify(schema), "utf8");
}

function mapSchemaRecord(
	record: Record<string, unknown>,
	transform: (subschema: unknown) => unknown,
): Record<string, unknown> {
	const result: Record<string, unknown> = {};
	for (const [key, value] of Object.entries(record)) {
		result[key] = transform(value);
	}
	return result;
}

/** Pass 1: strip human-oriented metadata (`description`, `title`, `examples`, `$comment`, `default`). */
function stripDescriptionsNode(node: unknown, isRoot = false): unknown {
	if (Array.isArray(node)) return node.map((entry) => stripDescriptionsNode(entry, false));
	if (!isRecord(node)) return node;
	const result: Record<string, unknown> = {};
	for (const [key, value] of Object.entries(node)) {
		if (METADATA_KEYS.has(key)) continue;
		if (key === "properties" || key === "patternProperties" || key === "$defs" || key === "definitions") {
			result[key] = isRecord(value) ? mapSchemaRecord(value, (sub) => stripDescriptionsNode(sub, false)) : value;
		} else if (isRoot && key === "required") {
			result[key] = value;
		} else {
			result[key] = stripDescriptionsNode(value, false);
		}
	}
	return result;
}

function resolveLocalRef(ref: string, root: Record<string, unknown>): Record<string, unknown> | undefined {
	if (!ref.startsWith("#/")) return undefined;
	let current: unknown = root;
	for (const rawSegment of ref.slice(2).split("/")) {
		if (!isRecord(current)) return undefined;
		const segment = rawSegment.replace(/~1/g, "/").replace(/~0/g, "~");
		// Trust boundary: a `$ref` comes from a remote MCP server, so a pointer into the prototype chain
		// (`__proto__`, `constructor`, `prototype`) must not resolve to an inherited object.
		if (segment === "__proto__" || segment === "constructor" || segment === "prototype") return undefined;
		if (!Object.hasOwn(current, segment)) return undefined;
		// nosemgrep: javascript.lang.security.audit.prototype-pollution.prototype-pollution-loop.prototype-pollution-loop -- read-only lookup: the segment is an own property and prototype keys were rejected above
		current = current[segment];
	}
	return isRecord(current) ? current : undefined;
}

function containsRef(value: unknown, seen: Set<unknown> = new Set()): boolean {
	if (Array.isArray(value)) return value.some((item) => containsRef(item, seen));
	if (!isRecord(value)) return false;
	if (seen.has(value)) return true;
	seen.add(value);
	if (typeof value.$ref === "string") return true;
	return Object.values(value).some((child) => containsRef(child, seen));
}

function withoutDefinitions(record: Record<string, unknown>): Record<string, unknown> {
	const result: Record<string, unknown> = {};
	for (const [key, value] of Object.entries(record)) {
		if (key === "$ref" || key === "$defs" || key === "definitions") continue;
		result[key] = value;
	}
	return result;
}

/** Pass 2: inline tiny non-recursive local `$ref` targets and strip `$defs` / `definitions`. */
function dropDefinitionsNode(node: unknown, root: Record<string, unknown>, isRoot = false): unknown {
	if (Array.isArray(node)) return node.map((entry) => dropDefinitionsNode(entry, root, false));
	if (!isRecord(node)) return node;
	if (!isRoot && typeof node.$ref === "string") {
		const target = resolveLocalRef(node.$ref, root);
		if (target && !containsRef(target) && schemaByteLength(target) <= INLINE_REF_MAX_BYTES) {
			return withoutDefinitions(target);
		}
		return {};
	}
	const result: Record<string, unknown> = {};
	for (const [key, value] of Object.entries(node)) {
		if (key === "$defs" || key === "definitions" || (!isRoot && key === "$ref")) continue;
		if (key === "properties" || key === "patternProperties") {
			result[key] = isRecord(value) ? mapSchemaRecord(value, (sub) => dropDefinitionsNode(sub, root, false)) : value;
		} else if (isRoot && key === "required") {
			result[key] = value;
		} else {
			result[key] = dropDefinitionsNode(value, root, false);
		}
	}
	return result;
}

/** Pass 3: collapse nested object `properties` beyond depth 2 into `{ type: "object" }` and array `items` beyond depth 2 into `{}`. */
function collapseDeepNode(node: unknown, depth: number): unknown {
	if (Array.isArray(node)) return node.map((entry) => collapseDeepNode(entry, depth));
	if (!isRecord(node)) return node;

	if (depth >= 2) {
		const hasNestedObject =
			isRecord(node.properties) || isRecord(node.patternProperties) || isRecord(node.additionalProperties);
		if (hasNestedObject) return { type: "object" };
		if (node.items !== undefined || node.prefixItems !== undefined) {
			return node.type === "array" ? { type: "array", items: {} } : { items: {} };
		}
	}

	const result: Record<string, unknown> = {};
	for (const [key, value] of Object.entries(node)) {
		if (key === "properties" || key === "patternProperties") {
			result[key] = isRecord(value) ? mapSchemaRecord(value, (sub) => collapseDeepNode(sub, depth + 1)) : value;
		} else if (key === "items") {
			result[key] = depth + 1 > 2 ? {} : collapseDeepNode(value, depth + 1);
		} else if (key === "prefixItems") {
			if (depth + 1 <= 2 && Array.isArray(value)) {
				result[key] = value.map((item) => collapseDeepNode(item, depth + 1));
			}
		} else if (key === "additionalProperties") {
			result[key] = isRecord(value) ? (depth >= 2 ? {} : collapseDeepNode(value, depth + 1)) : value;
		} else if (COMPOSITION_KEYS.includes(key as (typeof COMPOSITION_KEYS)[number])) {
			result[key] = Array.isArray(value) ? value.map((branch) => collapseDeepNode(branch, depth)) : value;
		} else {
			result[key] = value;
		}
	}
	return result;
}

function inferCompositionStub(branches: readonly unknown[]): Record<string, unknown> {
	for (const branch of branches) {
		if (!isRecord(branch)) continue;
		if (typeof branch.type === "string" && branch.type !== "null") {
			return { type: branch.type };
		}
	}
	return {};
}

/** Pass 4a: simplify `anyOf` / `oneOf` / `allOf` compositions. */
function pruneCompositionsNode(node: unknown, isRoot = false): unknown {
	if (Array.isArray(node)) return node.map((entry) => pruneCompositionsNode(entry, false));
	if (!isRecord(node)) return node;

	if (!isRoot) {
		for (const key of COMPOSITION_KEYS) {
			const branches = node[key];
			if (Array.isArray(branches)) {
				if (typeof node.type === "string") return { type: node.type };
				return inferCompositionStub(branches);
			}
		}
	}

	const result: Record<string, unknown> = {};
	for (const [key, value] of Object.entries(node)) {
		if (
			isRoot &&
			(COMPOSITION_KEYS.includes(key as (typeof COMPOSITION_KEYS)[number]) ||
				key === "not" ||
				key === "if" ||
				key === "then" ||
				key === "else")
		) {
			continue;
		}
		if (key === "properties" || key === "patternProperties") {
			result[key] = isRecord(value) ? mapSchemaRecord(value, (sub) => pruneCompositionsNode(sub, false)) : value;
		} else if (key === "items" || key === "additionalProperties") {
			result[key] = isRecord(value) ? pruneCompositionsNode(value, false) : value;
		} else {
			result[key] = value;
		}
	}
	return result;
}

/** Pass 4b: stub largest top-level property schemas to `{ type }` (then `{}`) until `<= maxBytes`. */
function stubLargeProperties(root: Record<string, unknown>, maxBytes: number): Record<string, unknown> {
	const properties = isRecord(root.properties) ? { ...root.properties } : {};
	const current: Record<string, unknown> = {
		type: "object",
		properties,
		...(Array.isArray(root.required) ? { required: root.required } : {}),
		...(typeof root.additionalProperties === "boolean" ? { additionalProperties: root.additionalProperties } : {}),
	};
	if (schemaByteLength(current) <= maxBytes && current.additionalProperties !== undefined) {
		return current;
	}
	if (schemaByteLength(current) > maxBytes) delete current.additionalProperties;
	if (schemaByteLength(current) <= maxBytes) return current;

	const rankedKeys = Object.keys(properties).sort(
		(a, b) => schemaByteLength(properties[b]) - schemaByteLength(properties[a]) || a.localeCompare(b),
	);

	for (const key of rankedKeys) {
		const prop = properties[key];
		properties[key] = isRecord(prop) && typeof prop.type === "string" ? { type: prop.type } : {};
		if (schemaByteLength(current) <= maxBytes) return current;
	}

	for (const key of rankedKeys) {
		if (Object.keys(properties[key] as Record<string, unknown>).length === 0) continue;
		properties[key] = {};
		if (schemaByteLength(current) <= maxBytes) return current;
	}

	return current;
}

function ensureTopLevelShape(
	candidate: Record<string, unknown>,
	originalProperties: Record<string, unknown>,
	originalRequired: unknown[] | undefined,
): Record<string, unknown> {
	const candidateProps = isRecord(candidate.properties) ? candidate.properties : {};
	const properties: Record<string, unknown> = {};
	for (const key of Object.keys(originalProperties)) {
		properties[key] = key in candidateProps ? candidateProps[key] : {};
	}
	return {
		...candidate,
		type: "object",
		properties,
		...(originalRequired !== undefined ? { required: originalRequired } : {}),
	};
}

/**
 * Project a JSON Schema into input mode (`io: "input"`): properties that declare an explicit
 * `"default"` are optional from the caller's perspective and are removed from `required` so tools
 * converted from Zod/TypeBox output schemas do not contradict their own defaults.
 */
export function projectInputJsonSchema(schema: Record<string, unknown>): Record<string, unknown> {
	const properties = isRecord(schema.properties) ? schema.properties : undefined;
	let nextProperties: Record<string, unknown> | undefined;
	if (properties) {
		nextProperties = {};
		for (const [key, prop] of Object.entries(properties)) {
			nextProperties[key] = isRecord(prop) ? projectInputJsonSchema(prop) : prop;
		}
	}

	let nextRequired = Array.isArray(schema.required) ? schema.required : undefined;
	if (nextRequired && properties) {
		nextRequired = nextRequired.filter((key) => {
			if (typeof key !== "string") return false;
			const prop = properties[key];
			return !(isRecord(prop) && "default" in prop);
		});
	}

	const nextItems = isRecord(schema.items) ? projectInputJsonSchema(schema.items) : schema.items;

	const result: Record<string, unknown> = {
		...schema,
		...(nextProperties ? { properties: nextProperties } : {}),
		...(nextItems !== undefined ? { items: nextItems } : {}),
	};
	if (nextRequired !== undefined) {
		if (nextRequired.length > 0) result.required = nextRequired;
		else delete result.required;
	}
	return result;
}

/**
 * Compacts a JSON Schema above `maxBytes` through up to 4 progressive passes while preserving
 * top-level `type: "object"`, top-level `properties` keys, and top-level `required`.
 */
export function compactMcpInputSchema(
	schema: Record<string, unknown>,
	maxBytes: number = DEFAULT_MAX_MCP_INPUT_SCHEMA_BYTES,
): Record<string, unknown> {
	const normalized: Record<string, unknown> = {
		...schema,
		type: schema.type ?? "object",
		...(schema.properties === undefined ? { properties: {} } : {}),
	};
	if (!Number.isFinite(maxBytes) || maxBytes <= 0 || schemaByteLength(normalized) <= maxBytes) {
		return normalized;
	}

	const originalProps = isRecord(normalized.properties) ? normalized.properties : {};
	const originalRequired = Array.isArray(normalized.required) ? normalized.required : undefined;

	// Pass 1: stripDescriptions
	let current = ensureTopLevelShape(
		stripDescriptionsNode(normalized, true) as Record<string, unknown>,
		originalProps,
		originalRequired,
	);
	if (schemaByteLength(current) <= maxBytes) return current;

	// Pass 2: dropDefinitions
	current = ensureTopLevelShape(
		dropDefinitionsNode(current, current, true) as Record<string, unknown>,
		originalProps,
		originalRequired,
	);
	if (schemaByteLength(current) <= maxBytes) return current;

	// Pass 3: collapseDeepObjects
	current = ensureTopLevelShape(
		collapseDeepNode(current, 0) as Record<string, unknown>,
		originalProps,
		originalRequired,
	);
	if (schemaByteLength(current) <= maxBytes) return current;

	// Pass 4: pruneCompositions (+ property stubbing fallback)
	current = ensureTopLevelShape(
		pruneCompositionsNode(current, true) as Record<string, unknown>,
		originalProps,
		originalRequired,
	);
	if (schemaByteLength(current) <= maxBytes) return current;

	return stubLargeProperties(current, maxBytes);
}

/**
 * A root `anyOf`/`oneOf`/`allOf` merged into one object schema, for providers that reject combinators at the root of a
 * tool's input schema: branch properties are unioned, `required` keeps what every branch needs (all of them for
 * `allOf`), and the alternatives are named in the description so the constraint is not lost.
 */
export function flattenRootCombinators(schema: Record<string, unknown>): Record<string, unknown> {
	const keys = COMPOSITION_KEYS.filter((key) => Array.isArray(schema[key]));
	if (keys.length === 0) return schema;
	const strings = (value: unknown): string[] =>
		Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
	const properties: Record<string, unknown> = { ...(isRecord(schema.properties) ? schema.properties : {}) };
	const required = new Set(strings(schema.required));
	const notes: string[] = [];
	const rest: Record<string, unknown> = { ...schema };
	for (const key of keys) {
		delete rest[key];
		const branches = (schema[key] as unknown[]).filter(isRecord);
		const sets = branches.map((branch) => strings(branch.required));
		for (const branch of branches) {
			if (!isRecord(branch.properties)) continue;
			for (const [name, sub] of Object.entries(branch.properties)) properties[name] ??= sub;
		}
		const kept =
			key === "allOf" ? sets.flat() : (sets[0] ?? []).filter((name) => sets.every((set) => set.includes(name)));
		for (const name of kept) required.add(name);
		if (key !== "allOf" && sets.length > 0)
			notes.push(
				`Accepts ${key === "oneOf" ? "exactly one" : "at least one"} of these field sets: ${sets.map((set) => `{${set.join(", ")}}`).join(" | ")}.`,
			);
	}
	const description = [typeof schema.description === "string" ? schema.description : "", ...notes].filter(Boolean);
	return {
		...rest,
		type: "object",
		properties,
		...(required.size > 0 ? { required: [...required] } : {}),
		...(description.length > 0 ? { description: description.join(" ") } : {}),
	};
}

/**
 * The tool's input schema as a size-bounded object schema. Tool parameters must be objects, MCP servers
 * may omit `type`, and some providers reject object schemas without `properties`. Schemas exceeding
 * `maxBytes` (default 5000) are progressively compacted. `flattenRoot` merges root combinators first.
 */
export function normalizeMcpInputSchema(
	schema: Record<string, unknown>,
	options: { maxBytes?: number; flattenRoot?: boolean } = {},
): Record<string, unknown> {
	const projected = projectInputJsonSchema(options.flattenRoot ? flattenRootCombinators(schema) : schema);
	const normalized: Record<string, unknown> = {
		...projected,
		type: projected.type ?? "object",
		...(projected.properties === undefined ? { properties: {} } : {}),
	};
	return compactMcpInputSchema(normalized, options.maxBytes ?? DEFAULT_MAX_MCP_INPUT_SCHEMA_BYTES);
}
