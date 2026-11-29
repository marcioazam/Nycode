/** An MCP tool's input schema in the shape LLM tool APIs accept. */

function isPlainObject(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Project a JSON Schema into input mode (`io: "input"`): properties that declare an explicit
 * `"default"` are optional from the caller's perspective and are removed from `required` so tools
 * converted from Zod/TypeBox output schemas do not contradict their own defaults.
 */
export function projectInputJsonSchema(schema: Record<string, unknown>): Record<string, unknown> {
	const properties = isPlainObject(schema.properties) ? schema.properties : undefined;
	let nextProperties: Record<string, unknown> | undefined;
	if (properties) {
		nextProperties = {};
		for (const [key, prop] of Object.entries(properties)) {
			nextProperties[key] = isPlainObject(prop) ? projectInputJsonSchema(prop) : prop;
		}
	}

	let nextRequired = Array.isArray(schema.required) ? schema.required : undefined;
	if (nextRequired && properties) {
		nextRequired = nextRequired.filter((key) => {
			if (typeof key !== "string") return false;
			const prop = properties[key];
			return !(isPlainObject(prop) && "default" in prop);
		});
	}

	const nextItems = isPlainObject(schema.items) ? projectInputJsonSchema(schema.items) : schema.items;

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
 * The tool's input schema as an object schema. Tool parameters must be objects, MCP servers may omit
 * `type`, and some providers reject object schemas without `properties`. Other keywords are kept.
 */
export function normalizeMcpInputSchema(schema: Record<string, unknown>): Record<string, unknown> {
	const projected = projectInputJsonSchema(schema);
	return {
		...projected,
		type: projected.type ?? "object",
		...(projected.properties === undefined ? { properties: {} } : {}),
	};
}
