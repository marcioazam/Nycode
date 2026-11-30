/**
 * Structured output support for subagents:
 * 1. Static JSON Schema unsatisfiability linter (runs before invoking any model).
 * 2. Strict JSON payload extraction & schema validation.
 * 3. Bounded tool-less repair loop (at most 2 repair attempts).
 */

export type StructuredOutputResult =
	| { readonly kind: "valid"; readonly value: unknown; readonly repairAttempts: number }
	| { readonly kind: "schema_unsatisfiable"; readonly diagnostics: readonly string[] }
	| { readonly kind: "validation_failed"; readonly errors: readonly string[]; readonly repairAttempts: number };

export const MAX_STRUCTURED_REPAIR_ATTEMPTS = 2;
const DEFAULT_MAX_SCHEMA_DEPTH = 16;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Static linter rejecting provably unsatisfiable or pathologically deep JSON Schemas
 * before spending model tokens.
 */
export function lintJsonSchemaUnsatisfiability(
	schema: unknown,
	maxDepth: number = DEFAULT_MAX_SCHEMA_DEPTH,
): readonly string[] {
	const diagnostics: string[] = [];

	const walk = (node: unknown, pointer: string, depth: number): void => {
		if (depth > maxDepth) {
			diagnostics.push(`${pointer}: schema nesting depth exceeds limit (${maxDepth})`);
			return;
		}
		if (node === false) {
			diagnostics.push(`${pointer}: boolean schema \`false\` is unsatisfiable`);
			return;
		}
		if (node === true) return;
		if (!isPlainRecord(node)) {
			diagnostics.push(`${pointer}: schema must be an object or boolean`);
			return;
		}

		// Contradictory numeric bounds
		const min = typeof node.minimum === "number" ? node.minimum : undefined;
		const max = typeof node.maximum === "number" ? node.maximum : undefined;
		const exMin = typeof node.exclusiveMinimum === "number" ? node.exclusiveMinimum : undefined;
		const exMax = typeof node.exclusiveMaximum === "number" ? node.exclusiveMaximum : undefined;
		if (min !== undefined && max !== undefined && min > max) {
			diagnostics.push(`${pointer}: minimum (${min}) > maximum (${max})`);
		}
		if (exMin !== undefined && exMax !== undefined && exMin >= exMax) {
			diagnostics.push(`${pointer}: exclusiveMinimum (${exMin}) >= exclusiveMaximum (${exMax})`);
		}
		if (min !== undefined && exMax !== undefined && min >= exMax) {
			diagnostics.push(`${pointer}: minimum (${min}) >= exclusiveMaximum (${exMax})`);
		}
		if (exMin !== undefined && max !== undefined && exMin >= max) {
			diagnostics.push(`${pointer}: exclusiveMinimum (${exMin}) >= maximum (${max})`);
		}

		// Contradictory length / count bounds
		const checkRange = (lowKey: string, highKey: string): void => {
			const low = typeof node[lowKey] === "number" ? (node[lowKey] as number) : undefined;
			const high = typeof node[highKey] === "number" ? (node[highKey] as number) : undefined;
			if (low !== undefined && low < 0) {
				diagnostics.push(`${pointer}: ${lowKey} (${low}) cannot be negative`);
			}
			if (high !== undefined && high < 0) {
				diagnostics.push(`${pointer}: ${highKey} (${high}) cannot be negative`);
			}
			if (low !== undefined && high !== undefined && low > high) {
				diagnostics.push(`${pointer}: ${lowKey} (${low}) > ${highKey} (${high})`);
			}
		};
		checkRange("minLength", "maxLength");
		checkRange("minItems", "maxItems");
		checkRange("minProperties", "maxProperties");

		// Empty enum
		if (Array.isArray(node.enum) && node.enum.length === 0) {
			diagnostics.push(`${pointer}: empty enum array is unsatisfiable`);
		}

		// Required properties missing from properties when additionalProperties: false
		const properties = isPlainRecord(node.properties) ? node.properties : undefined;
		if (Array.isArray(node.required)) {
			const requiredNames = node.required.filter((item): item is string => typeof item === "string");
			if (node.additionalProperties === false) {
				const propKeys = new Set(properties ? Object.keys(properties) : []);
				for (const req of requiredNames) {
					if (!propKeys.has(req)) {
						diagnostics.push(
							`${pointer}: required property "${req}" is missing from properties while additionalProperties is false`,
						);
					}
				}
			}
			if (typeof node.maxProperties === "number" && requiredNames.length > node.maxProperties) {
				diagnostics.push(
					`${pointer}: required count (${requiredNames.length}) exceeds maxProperties (${node.maxProperties})`,
				);
			}
		}

		// Recurse into subschemas
		if (properties) {
			for (const [key, sub] of Object.entries(properties)) {
				walk(sub, `${pointer}.properties.${key}`, depth + 1);
			}
		}
		if (node.items !== undefined) {
			if (Array.isArray(node.items)) {
				for (const [idx, sub] of node.items.entries()) {
					walk(sub, `${pointer}.items[${idx}]`, depth + 1);
				}
			} else {
				walk(node.items, `${pointer}.items`, depth + 1);
			}
		}
		if (isPlainRecord(node.additionalProperties)) {
			walk(node.additionalProperties, `${pointer}.additionalProperties`, depth + 1);
		}
		for (const combinator of ["allOf", "anyOf", "oneOf"] as const) {
			const branches = node[combinator];
			if (Array.isArray(branches)) {
				if (branches.length === 0) {
					diagnostics.push(`${pointer}.${combinator}: empty combinator array`);
				}
				for (const [idx, sub] of branches.entries()) {
					walk(sub, `${pointer}.${combinator}[${idx}]`, depth + 1);
				}
			}
		}
	};

	walk(schema, "$", 0);
	return diagnostics;
}

function matchesJsonType(value: unknown, expected: string): boolean {
	switch (expected) {
		case "null":
			return value === null;
		case "boolean":
			return typeof value === "boolean";
		case "number":
			return typeof value === "number" && Number.isFinite(value);
		case "integer":
			return typeof value === "number" && Number.isInteger(value);
		case "string":
			return typeof value === "string";
		case "array":
			return Array.isArray(value);
		case "object":
			return isPlainRecord(value);
		default:
			return true;
	}
}

function jsonDeepEqual(a: unknown, b: unknown): boolean {
	if (a === b) return true;
	if (typeof a !== typeof b || a === null || b === null) return false;
	if (Array.isArray(a) && Array.isArray(b)) {
		return a.length === b.length && a.every((item, i) => jsonDeepEqual(item, b[i]));
	}
	if (isPlainRecord(a) && isPlainRecord(b)) {
		const aKeys = Object.keys(a);
		const bKeys = Object.keys(b);
		return (
			aKeys.length === bKeys.length && aKeys.every((key) => Object.hasOwn(b, key) && jsonDeepEqual(a[key], b[key]))
		);
	}
	return false;
}

/** Validate a parsed JSON value against a JSON Schema document. Returns validation error strings. */
export function validateAgainstJsonSchema(value: unknown, schema: unknown, pointer = "$"): readonly string[] {
	if (schema === true) return [];
	if (schema === false) return [`${pointer}: schema rejects all values`];
	if (!isPlainRecord(schema)) return [`${pointer}: invalid schema`];

	const errors: string[] = [];

	if (schema.type !== undefined) {
		const allowed = Array.isArray(schema.type)
			? schema.type.filter((t): t is string => typeof t === "string")
			: typeof schema.type === "string"
				? [schema.type]
				: [];
		if (allowed.length > 0 && !allowed.some((t) => matchesJsonType(value, t))) {
			errors.push(`${pointer}: expected type ${allowed.join(" | ")}`);
			return errors;
		}
	}

	if (schema.const !== undefined && !jsonDeepEqual(value, schema.const)) {
		errors.push(`${pointer}: value must equal ${JSON.stringify(schema.const)}`);
	}

	if (Array.isArray(schema.enum) && !schema.enum.some((candidate) => jsonDeepEqual(value, candidate))) {
		errors.push(`${pointer}: value must be one of ${JSON.stringify(schema.enum)}`);
	}

	if (typeof value === "string") {
		if (typeof schema.minLength === "number" && value.length < schema.minLength) {
			errors.push(`${pointer}: string length ${value.length} < minLength ${schema.minLength}`);
		}
		if (typeof schema.maxLength === "number" && value.length > schema.maxLength) {
			errors.push(`${pointer}: string length ${value.length} > maxLength ${schema.maxLength}`);
		}
		if (typeof schema.pattern === "string") {
			if (schema.pattern.length > 256 || /\([^()]*[+*][^()]*\)[+*{]/.test(schema.pattern)) {
				errors.push(`${pointer}: unsafe or overly long regex pattern`);
			} else {
				try {
					// nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp -- JSON Schema pattern comes from the caller's own subagent schema definition and is bounded in length/nested-quantifier complexity above
					if (!new RegExp(schema.pattern).test(value)) {
						errors.push(`${pointer}: string does not match pattern ${schema.pattern}`);
					}
				} catch {
					errors.push(`${pointer}: invalid regex pattern ${schema.pattern}`);
				}
			}
		}
	}

	if (typeof value === "number") {
		if (typeof schema.minimum === "number" && value < schema.minimum) {
			errors.push(`${pointer}: ${value} < minimum ${schema.minimum}`);
		}
		if (typeof schema.maximum === "number" && value > schema.maximum) {
			errors.push(`${pointer}: ${value} > maximum ${schema.maximum}`);
		}
		if (typeof schema.exclusiveMinimum === "number" && value <= schema.exclusiveMinimum) {
			errors.push(`${pointer}: ${value} <= exclusiveMinimum ${schema.exclusiveMinimum}`);
		}
		if (typeof schema.exclusiveMaximum === "number" && value >= schema.exclusiveMaximum) {
			errors.push(`${pointer}: ${value} >= exclusiveMaximum ${schema.exclusiveMaximum}`);
		}
	}

	if (Array.isArray(value)) {
		if (typeof schema.minItems === "number" && value.length < schema.minItems) {
			errors.push(`${pointer}: array length ${value.length} < minItems ${schema.minItems}`);
		}
		if (typeof schema.maxItems === "number" && value.length > schema.maxItems) {
			errors.push(`${pointer}: array length ${value.length} > maxItems ${schema.maxItems}`);
		}
		if (schema.items !== undefined && !Array.isArray(schema.items)) {
			value.forEach((item, idx) => {
				errors.push(...validateAgainstJsonSchema(item, schema.items, `${pointer}[${idx}]`));
			});
		}
	}

	if (isPlainRecord(value)) {
		const keys = Object.keys(value);
		if (typeof schema.minProperties === "number" && keys.length < schema.minProperties) {
			errors.push(`${pointer}: object has ${keys.length} properties < minProperties ${schema.minProperties}`);
		}
		if (typeof schema.maxProperties === "number" && keys.length > schema.maxProperties) {
			errors.push(`${pointer}: object has ${keys.length} properties > maxProperties ${schema.maxProperties}`);
		}
		if (Array.isArray(schema.required)) {
			for (const req of schema.required) {
				if (typeof req === "string" && !Object.hasOwn(value, req)) {
					errors.push(`${pointer}: missing required property "${req}"`);
				}
			}
		}
		const props = isPlainRecord(schema.properties) ? schema.properties : undefined;
		for (const key of keys) {
			if (props && Object.hasOwn(props, key)) {
				errors.push(...validateAgainstJsonSchema(value[key], props[key], `${pointer}.${key}`));
			} else if (schema.additionalProperties === false) {
				errors.push(`${pointer}.${key}: additional property is not allowed`);
			} else if (isPlainRecord(schema.additionalProperties)) {
				errors.push(...validateAgainstJsonSchema(value[key], schema.additionalProperties, `${pointer}.${key}`));
			}
		}
	}

	if (Array.isArray(schema.allOf)) {
		for (const sub of schema.allOf) {
			errors.push(...validateAgainstJsonSchema(value, sub, pointer));
		}
	}
	if (Array.isArray(schema.anyOf)) {
		const passed = schema.anyOf.some((sub) => validateAgainstJsonSchema(value, sub, pointer).length === 0);
		if (!passed) errors.push(`${pointer}: value did not satisfy anyOf`);
	}
	if (Array.isArray(schema.oneOf)) {
		const matches = schema.oneOf.filter((sub) => validateAgainstJsonSchema(value, sub, pointer).length === 0).length;
		if (matches !== 1) errors.push(`${pointer}: value must satisfy exactly one branch of oneOf (matched ${matches})`);
	}

	return errors;
}

/** Extract JSON from raw text or a fenced ```json code block. */
export function extractJsonPayload(
	raw: string,
): { readonly kind: "ok"; readonly value: unknown } | { readonly kind: "parse_error"; readonly error: string } {
	const trimmed = raw.trim();
	if (!trimmed) {
		return { kind: "parse_error", error: "Output is empty; expected valid JSON." };
	}
	try {
		return { kind: "ok", value: JSON.parse(trimmed) };
	} catch {
		// Fall through to fenced block extraction.
	}
	const fenced = /```(?:json)?\s*\n([\s\S]*?)```/i.exec(trimmed);
	if (fenced?.[1]) {
		try {
			return { kind: "ok", value: JSON.parse(fenced[1].trim()) };
		} catch (error) {
			return {
				kind: "parse_error",
				error: `Invalid JSON inside fenced block: ${error instanceof Error ? error.message : String(error)}`,
			};
		}
	}
	return { kind: "parse_error", error: "Output is not valid JSON and contains no valid ```json block." };
}

/** Build the tool-less repair prompt sent to the model when structured output fails validation. */
export function buildStructuredRepairPrompt(
	schema: unknown,
	previousOutput: string,
	errors: readonly string[],
): string {
	return [
		"Your previous response did not conform to the required JSON Schema.",
		"Validation errors:",
		...errors.map((err) => `- ${err}`),
		"",
		"Required JSON Schema:",
		JSON.stringify(schema, null, 2),
		"",
		"Previous response:",
		previousOutput.slice(0, 4000),
		"",
		"Respond with ONLY a valid JSON value matching the schema. No markdown fences, no commentary, no tool calls.",
	].join("\n");
}

export interface ResolveStructuredOutputOptions {
	readonly schema: unknown;
	readonly initialOutput: string;
	readonly maxRepairAttempts?: number;
	/** Tool-less repair callback (`--no-tools`). Invoked at most `maxRepairAttempts` times (capped at 2). */
	readonly requestRepair?: (repairPrompt: string, attempt: number) => Promise<string>;
}

/**
 * Lint schema, validate initial output, and run up to 2 bounded tool-less repair turns if needed.
 */
export async function resolveStructuredOutput(
	options: ResolveStructuredOutputOptions,
): Promise<StructuredOutputResult> {
	const diagnostics = lintJsonSchemaUnsatisfiability(options.schema);
	if (diagnostics.length > 0) {
		return { kind: "schema_unsatisfiable", diagnostics };
	}

	const maxRepairs = Math.max(
		0,
		Math.min(MAX_STRUCTURED_REPAIR_ATTEMPTS, options.maxRepairAttempts ?? MAX_STRUCTURED_REPAIR_ATTEMPTS),
	);
	let currentText = options.initialOutput;
	let lastErrors: readonly string[] = [];

	for (let attempt = 0; attempt <= maxRepairs; attempt++) {
		const extracted = extractJsonPayload(currentText);
		if (extracted.kind === "ok") {
			const errors = validateAgainstJsonSchema(extracted.value, options.schema);
			if (errors.length === 0) {
				return { kind: "valid", value: extracted.value, repairAttempts: attempt };
			}
			lastErrors = errors;
		} else {
			lastErrors = [extracted.error];
		}

		if (attempt === maxRepairs || !options.requestRepair) {
			return { kind: "validation_failed", errors: lastErrors, repairAttempts: attempt };
		}

		const repairPrompt = buildStructuredRepairPrompt(options.schema, currentText, lastErrors);
		currentText = await options.requestRepair(repairPrompt, attempt + 1);
	}

	return { kind: "validation_failed", errors: lastErrors, repairAttempts: maxRepairs };
}
