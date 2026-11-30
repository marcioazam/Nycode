/**
 * Flattens root-level JSON Schema combinators (`anyOf`, `oneOf`, `allOf`) into a single root
 * `type: "object"` schema while preserving variant constraints in `description`, for external
 * providers/CLIs that reject root combinators in tool parameter schemas.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function extractBranchSummary(branch: Record<string, unknown>): string {
	const props = isRecord(branch.properties) ? Object.keys(branch.properties) : [];
	const req = Array.isArray(branch.required)
		? branch.required.filter((item): item is string => typeof item === "string")
		: [];
	if (req.length > 0) {
		return `{ required: ${req.join(", ")}${props.length > req.length ? `; optional: ${props.filter((p) => !req.includes(p)).join(", ")}` : ""} }`;
	}
	if (props.length > 0) {
		return `{ ${props.join(", ")} }`;
	}
	if (typeof branch.type === "string") return branch.type;
	return "object";
}

function mergeBranchSchemas(
	branches: readonly unknown[],
	combinator: "anyOf" | "oneOf" | "allOf",
	baseProperties: Record<string, unknown>,
	baseRequired: readonly string[],
): {
	readonly properties: Record<string, unknown>;
	readonly required: readonly string[];
	readonly constraintNote: string;
} {
	const properties: Record<string, unknown> = { ...baseProperties };
	const objectBranches = branches.filter(isRecord);
	const summaries: string[] = [];

	for (const branch of objectBranches) {
		summaries.push(extractBranchSummary(branch));
		if (isRecord(branch.properties)) {
			for (const [key, propSchema] of Object.entries(branch.properties)) {
				if (!Object.hasOwn(properties, key)) {
					properties[key] = propSchema;
				}
			}
		}
	}

	const required = new Set<string>(baseRequired);
	if (combinator === "allOf") {
		for (const branch of objectBranches) {
			if (Array.isArray(branch.required)) {
				for (const req of branch.required) {
					if (typeof req === "string") required.add(req);
				}
			}
		}
	} else if (objectBranches.length > 0) {
		// For anyOf / oneOf, only keys required by EVERY variant remain unconditionally required at root.
		const branchReqSets = objectBranches.map(
			(branch) =>
				new Set(
					Array.isArray(branch.required)
						? branch.required.filter((item): item is string => typeof item === "string")
						: [],
				),
		);
		const firstSet = branchReqSets[0];
		if (firstSet) {
			for (const candidate of firstSet) {
				if (branchReqSets.every((set) => set.has(candidate))) {
					required.add(candidate);
				}
			}
		}
	}

	const constraintNote =
		combinator === "allOf"
			? `All of the following shapes apply: ${summaries.join(" AND ")}.`
			: `Satisfy ${combinator === "oneOf" ? "exactly one" : "at least one"} variant (${combinator}): ${summaries.join(" | ")}.`;

	return {
		properties,
		required: [...required],
		constraintNote,
	};
}

/**
 * Return a new JSON Schema object with any root `anyOf`, `oneOf`, or `allOf` flattened into
 * `type: "object"` + merged `properties`, appending the original combinator rules to `description`.
 * Does not mutate the input schema.
 */
export function flattenRootCombinators(schema: Record<string, unknown>): Record<string, unknown> {
	const combinators = (["allOf", "anyOf", "oneOf"] as const).filter((key) => Array.isArray(schema[key]));
	if (combinators.length === 0) {
		return { ...schema };
	}

	let properties: Record<string, unknown> = isRecord(schema.properties) ? { ...schema.properties } : {};
	let required: string[] = Array.isArray(schema.required)
		? schema.required.filter((item): item is string => typeof item === "string")
		: [];
	const notes: string[] = [];

	for (const combinator of combinators) {
		const branches = schema[combinator] as unknown[];
		const merged = mergeBranchSchemas(branches, combinator, properties, required);
		properties = merged.properties;
		required = [...merged.required];
		notes.push(merged.constraintNote);
	}

	const result: Record<string, unknown> = {};
	for (const [key, value] of Object.entries(schema)) {
		if (key === "anyOf" || key === "oneOf" || key === "allOf") continue;
		result[key] = value;
	}

	result.type = "object";
	result.properties = properties;
	if (required.length > 0) {
		result.required = required;
	} else {
		delete result.required;
	}

	const baseDescription = typeof schema.description === "string" ? schema.description.trim() : "";
	result.description = baseDescription ? `${baseDescription}\n\n${notes.join(" ")}` : notes.join(" ");
	return result;
}
