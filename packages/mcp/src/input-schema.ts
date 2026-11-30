/** An MCP tool's input schema in the shape LLM tool APIs accept. */

export const MAX_MCP_TOOL_NAME_LENGTH = 128;

export function isValidMcpToolNameLength(name: string): boolean {
	return name.length > 0 && name.length <= MAX_MCP_TOOL_NAME_LENGTH;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

interface FlattenedObject {
	properties: Record<string, unknown>;
	required: string[];
	descriptions: string[];
	hasObjectBranch: boolean;
}

function flattenBranch(branch: Record<string, unknown>, depth: number): FlattenedObject {
	if (depth > 8) {
		return { properties: {}, required: [], descriptions: [], hasObjectBranch: false };
	}
	const properties: Record<string, unknown> = {};
	const required = new Set<string>();
	const descriptions: string[] = [];
	let hasObjectBranch = false;

	if (typeof branch.description === "string" && branch.description.trim()) {
		descriptions.push(branch.description.trim());
	}

	if (isPlainObject(branch.properties)) {
		hasObjectBranch = true;
		for (const [k, v] of Object.entries(branch.properties)) {
			properties[k] = v;
		}
	}
	if (Array.isArray(branch.required)) {
		for (const item of branch.required) {
			if (typeof item === "string" && item.length > 0) required.add(item);
		}
	}
	if (branch.type === "object") hasObjectBranch = true;

	if (Array.isArray(branch.allOf)) {
		for (const sub of branch.allOf) {
			if (!isPlainObject(sub)) continue;
			const flat = flattenBranch(sub, depth + 1);
			if (flat.hasObjectBranch) hasObjectBranch = true;
			Object.assign(properties, flat.properties);
			for (const req of flat.required) required.add(req);
			descriptions.push(...flat.descriptions);
		}
	}

	for (const combinator of ["anyOf", "oneOf"] as const) {
		const list = branch[combinator];
		if (!Array.isArray(list)) continue;
		const branchRequiredSets: Set<string>[] = [];
		for (const sub of list) {
			if (!isPlainObject(sub)) continue;
			const flat = flattenBranch(sub, depth + 1);
			if (flat.hasObjectBranch) {
				hasObjectBranch = true;
				for (const [k, v] of Object.entries(flat.properties)) {
					if (!(k in properties)) properties[k] = v;
				}
				branchRequiredSets.push(new Set(flat.required));
			}
			descriptions.push(...flat.descriptions);
		}
		if (branchRequiredSets.length > 0) {
			// Only fields required by EVERY object branch remain required after flattening.
			const first = branchRequiredSets[0]!;
			for (const key of first) {
				if (branchRequiredSets.every((set) => set.has(key))) {
					required.add(key);
				}
			}
		}
	}

	return {
		properties,
		required: [...required],
		descriptions,
		hasObjectBranch,
	};
}

/**
 * Normalize an MCP tool's input schema into an object schema accepted by strict LLM APIs:
 * - Flattens root `anyOf` / `oneOf` / `allOf` combinators by merging object `properties`
 *   and intersecting (`anyOf`/`oneOf`) or unioning (`allOf`) `required` keys.
 * - Ensures `type: "object"` and `properties: {}`.
 * - Falls back cleanly to a parameterless `{ type: "object", properties: {} }` if the root
 *   schema is non-object or irreconcilable.
 */
export function normalizeMcpInputSchema(schema: Record<string, unknown>): Record<string, unknown> {
	const hasRootCombinator = Array.isArray(schema.anyOf) || Array.isArray(schema.oneOf) || Array.isArray(schema.allOf);
	const isExplicitNonObject = typeof schema.type === "string" && schema.type !== "object";

	if (isExplicitNonObject && !hasRootCombinator) {
		return {
			type: "object",
			properties: {},
			...(typeof schema.description === "string" ? { description: schema.description } : {}),
		};
	}

	if (!hasRootCombinator) {
		const properties = isPlainObject(schema.properties) ? schema.properties : {};
		return {
			...schema,
			type: "object",
			properties,
		};
	}

	const flat = flattenBranch(schema, 0);
	const {
		anyOf: _anyOf,
		oneOf: _oneOf,
		allOf: _allOf,
		properties: _props,
		required: _req,
		type: _type,
		...rest
	} = schema;

	if (!flat.hasObjectBranch && Object.keys(flat.properties).length === 0) {
		return {
			type: "object",
			properties: {},
			...(typeof schema.description === "string" ? { description: schema.description } : {}),
		};
	}

	const validRequired = flat.required.filter((key) => key in flat.properties);
	const uniqueDescs = [...new Set(flat.descriptions)];
	const description =
		typeof schema.description === "string" && schema.description.trim()
			? schema.description
			: uniqueDescs.length > 0
				? uniqueDescs.join(" | ")
				: undefined;

	return {
		...rest,
		type: "object",
		properties: flat.properties,
		...(validRequired.length > 0 ? { required: validRequired } : {}),
		...(description !== undefined ? { description } : {}),
	};
}
