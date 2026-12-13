import type { CodemodeJsonSchema, CodemodeTool } from "./runtime/sandbox-api.ts";
import { IDENTIFIER, toCodemodeIdentifier } from "./runtime/tool-identifier.ts";

export { toCodemodeIdentifier };

const INDENT = "  ";
/** Largest rendered input type, in characters, before it becomes `unknown`. */
const DEFAULT_INPUT_SCHEMA_MAX_CHARS = 16_000;
/** Local `$ref` expansions per rendered schema, so shared definitions cannot blow up the output. */
const MAX_REF_EXPANSIONS = 32;
/** Nesting past which a type renders as `unknown`: real schemas stay far below it, and a hostile one cannot overflow the stack. */
const MAX_SCHEMA_DEPTH = 64;
/** JSON Schema keywords with a number or string value shown as `@keyword value` property tags. */
const TAG_KEYWORDS = [
	"minimum",
	"exclusiveMinimum",
	"maximum",
	"exclusiveMaximum",
	"multipleOf",
	"minLength",
	"maxLength",
	"pattern",
	"format",
	"minItems",
	"maxItems",
];
/** Tag keywords whose values all hold at once, so only the largest (lower) or smallest (upper) matters. */
const LOWER_BOUNDS = new Set(["minimum", "exclusiveMinimum", "minLength", "minItems"]);
const UPPER_BOUNDS = new Set(["maximum", "exclusiveMaximum", "maxLength", "maxItems"]);
/** Longest property tag; longer ones (large defaults, long patterns) are left out. */
const MAX_TAG_CHARS = 80;
/** Characters that end a `//` comment. */
const LINE_TERMINATORS = /[\r\n\u2028\u2029]/g;
/** Keywords that give a schema a type of its own, which applies together with its `anyOf`, `oneOf` or `allOf`. */
const OWN_TYPE_KEYWORDS = ["type", "properties", "additionalProperties", "items", "prefixItems"];

export interface RenderDeclarationsOptions {
	tools?: readonly CodemodeTool[];
	globals?: readonly CodemodeTool[];
}

/**
 * Render TypeScript declarations for the script-visible API. Tools become members of
 * `declare const tools`, globals become `declare function` statements, and `ns.member` globals
 * members of `declare const ns`. Descriptions become doc comments; schemas become types.
 */
export function renderDeclarations(options: RenderDeclarationsOptions): string {
	const sections: string[] = [];
	const tools = options.tools ?? [];
	if (tools.length > 0) {
		const members = tools.map(
			(tool) => `${docComment(tool.description, INDENT)}${INDENT}${renderToolSignature(tool)}`,
		);
		sections.push(`declare const tools: {\n${members.join("\n")}\n};`);
	}
	const namespaces = new Map<string, string[]>();
	for (const global of options.globals ?? []) {
		const dot = global.name.indexOf(".");
		if (dot === -1) {
			sections.push(renderGlobal(`declare function ${global.name}`, global, ""));
			continue;
		}
		const namespace = global.name.slice(0, dot);
		const members = namespaces.get(namespace) ?? [];
		if (members.length === 0) namespaces.set(namespace, members);
		members.push(renderGlobal(global.name.slice(dot + 1), global, INDENT));
	}
	for (const [namespace, members] of namespaces) {
		sections.push(`declare const ${namespace}: {\n${members.join("\n")}\n};`);
	}
	return sections.join("\n\n");
}

/**
 * One tool as a member of the `tools` object: `name(args: T): Promise<R>;` with the
 * name as the identifier scripts use. Input types longer than `inputMaxChars` render as `unknown`.
 */
export function renderToolSignature(
	tool: Pick<CodemodeTool, "name" | "inputSchema" | "outputSchema">,
	options: { inputMaxChars?: number } = {},
): string {
	const input =
		tool.inputSchema === undefined
			? "unknown"
			: schemaToType(tool.inputSchema, { maxChars: options.inputMaxChars ?? DEFAULT_INPUT_SCHEMA_MAX_CHARS });
	return `${toCodemodeIdentifier(tool.name)}(args: ${input}): Promise<${renderToolOutputType(tool.outputSchema)}>;`;
}

/**
 * A tool's sample: the description followed by the tool's declaration. Used for tool
 * listings and `ALL_TOOLS` entries.
 */
export function renderToolSample(
	tool: Pick<CodemodeTool, "name" | "description" | "inputSchema" | "outputSchema">,
	options: { inputMaxChars?: number } = {},
): string {
	const declaration = `declare const tools: { ${renderToolSignature(tool, options)} };`;
	return `${tool.description?.trim() ?? ""}\n\ncodemode tool declaration:\n\`\`\`ts\n${declaration}\n\`\`\``;
}

/** The type a tool call resolves to: the output schema's type, and `unknown` without a schema. */
export function renderToolOutputType(schema: CodemodeJsonSchema | undefined): string {
	return schema === undefined ? "unknown" : schemaToType(schema);
}

function renderGlobal(head: string, global: CodemodeTool, indent: string): string {
	if (global.signature !== undefined) {
		return `${docComment(global.description, indent)}${indent}${head}${global.signature};`;
	}
	const input = global.inputSchema === undefined ? "unknown" : schemaToType(global.inputSchema);
	const output = global.outputSchema === undefined ? "unknown" : schemaToType(global.outputSchema);
	return `${docComment(global.description, indent)}${indent}${head}(args: ${input}): Promise<${output}>;`;
}

function docComment(description: string | undefined, indent: string): string {
	const text = description?.trim();
	if (!text) return "";
	const lines = text.replaceAll("*/", "*\\/").split(/\r?\n/);
	if (lines.length === 1) return `${indent}/** ${lines[0]} */\n`;
	return `${indent}/**\n${lines.map((line) => `${indent} *${line ? ` ${line}` : ""}`).join("\n")}\n${indent} */\n`;
}

function propertyKey(name: string): string {
	return IDENTIFIER.test(name) ? name : JSON.stringify(name);
}

function union(types: string[]): string {
	const unique = [...new Set(types)];
	if (unique.includes("unknown")) return "unknown";
	return unique.length === 0 ? "never" : unique.join(" | ");
}

/** `A & B`, with each union in parentheses. `unknown` parts add nothing and drop out, and so do repeated parts. */
function intersection(types: string[]): string {
	const known = [...new Set(types)].filter((type) => type !== "unknown");
	if (known.length === 0) return "unknown";
	return known.map((type) => (type.includes(" | ") ? `(${type})` : type)).join(" & ");
}

/**
 * Convert a JSON Schema to a TypeScript type expression: objects on one line (`{ a: string; b?: number; }`) with properties sorted by name,
 * or one property per line with `//` comments when a property has a description or constraints the
 * type cannot express (`// @integer @minimum 1 @default 20`); `Array<T>` for arrays, and `[A, B, ...Array<T>]` for
 * `prefixItems` followed by `items`. A schema with a type of its own next to an `anyOf`, `oneOf` or `allOf` renders as
 * its own type intersected with the combinator's (`Own & (A | B)`). Local references (`#/$defs/...`,
 * `#/definitions/...`) resolve against `schema`; recursive and remote references
 * render as `unknown`. A result longer than `maxChars` is rendered again without the constraint tags,
 * and renders as `unknown` if it is still too long.
 */
export function schemaToType(schema: CodemodeJsonSchema, options: { maxChars?: number } = {}): string {
	const render = (tags: boolean) =>
		toType(schema, { root: schema, resolving: new Set(), expansions: 0, depth: 0, tags });
	const type = render(true);
	if (options.maxChars === undefined || type.length <= options.maxChars) return type;
	const untagged = render(false);
	return untagged.length <= options.maxChars ? untagged : "unknown";
}

/** A JSON object. Schemas come from tools and MCP servers, so every node is checked before it is read. */
function isJsonObject(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

interface SchemaContext {
	root: CodemodeJsonSchema;
	/** References being expanded on the current path, to stop at recursive types. */
	resolving: Set<string>;
	expansions: number;
	/** Schemas being rendered on the current path. */
	depth: number;
	/** Whether property comments include constraint tags. */
	tags: boolean;
}

/**
 * The subschema a local `$ref` (`#`, `#/$defs/Item`) names in `root`, or undefined for remote references and
 * references that name nothing. Pointer segments are URI-decoded and JSON Pointer unescaped (`~1` is `/`, `~0` is `~`),
 * and name own properties only: `#/__proto__` does not reach `Object.prototype`. An empty segment names the key `""`.
 */
export function resolveSchemaRef(ref: string, root: unknown): CodemodeJsonSchema | undefined {
	if (ref !== "#" && !ref.startsWith("#/")) return undefined;
	let current: unknown = root;
	// RFC 6901: an empty segment is the key "". `#` alone is the root, and `#/` is its key "".
	for (const segment of ref === "#" ? [] : ref.slice(2).split("/")) {
		let decoded: string;
		try {
			decoded = decodeURIComponent(segment);
		} catch {
			// Schemas come from tools and MCP servers: a malformed escape names nothing instead of failing the caller.
			return undefined;
		}
		const key = decoded.replaceAll("~1", "/").replaceAll("~0", "~");
		if (!isJsonObject(current) || !Object.hasOwn(current, key)) return undefined;
		// nosemgrep: javascript.lang.security.audit.prototype-pollution.prototype-pollution-loop.prototype-pollution-loop -- read-only lookup: Object.hasOwn above rejects inherited keys and nothing is written
		current = current[key];
	}
	return typeof current === "boolean" || isJsonObject(current) ? current : undefined;
}

function toType(schema: unknown, context: SchemaContext): string {
	if (context.depth >= MAX_SCHEMA_DEPTH) return "unknown";
	context.depth++;
	try {
		return typeOf(schema, context);
	} finally {
		context.depth--;
	}
}

function typeOf(schema: unknown, context: SchemaContext): string {
	if (schema === true) return "unknown";
	if (schema === false) return "never";
	if (!isJsonObject(schema)) return "unknown";
	if (typeof schema.$ref === "string") {
		const ref = schema.$ref;
		if (context.resolving.has(ref) || context.expansions >= MAX_REF_EXPANSIONS) return "unknown";
		const target = resolveSchemaRef(ref, context.root);
		if (target === undefined) return "unknown";
		context.expansions++;
		context.resolving.add(ref);
		try {
			return toType(target, context);
		} finally {
			context.resolving.delete(ref);
		}
	}

	if ("const" in schema) return JSON.stringify(schema.const) ?? "unknown";
	if (Array.isArray(schema.enum)) return union(schema.enum.map((value) => JSON.stringify(value) ?? "unknown"));

	const variants = Array.isArray(schema.anyOf) ? schema.anyOf : Array.isArray(schema.oneOf) ? schema.oneOf : undefined;
	const combined = variants
		? union(variants.map((variant) => toType(variant, context)))
		: Array.isArray(schema.allOf)
			? intersection(schema.allOf.map((part) => toType(part, context)))
			: undefined;
	if (combined !== undefined) {
		// The schema's own keywords apply too: `{ type: "string", anyOf: [{ format: "email" }, { format: "uri" }] }` is a
		// string, and the properties next to an `allOf` of `if`/`then` conditions stay.
		const own = OWN_TYPE_KEYWORDS.some((keyword) => schema[keyword] !== undefined)
			? typeOf({ ...schema, anyOf: undefined, oneOf: undefined, allOf: undefined }, context)
			: "unknown";
		if (own === "unknown") return combined;
		return combined === "unknown" ? own : intersection([own, combined]);
	}

	const type = schema.type;
	if (Array.isArray(type)) return union(type.map((entry) => toType({ ...schema, type: entry }, context)));
	switch (type) {
		case "string":
			return "string";
		case "number":
		case "integer":
			return "number";
		case "boolean":
			return "boolean";
		case "null":
			return "null";
		case "array":
			return arrayType(schema, context);
		case "object":
			return objectType(schema, context);
		case undefined:
			// By value, like the combinator branch above: a key that holds `undefined` says nothing about the type.
			if (schema.properties !== undefined || schema.additionalProperties !== undefined) {
				return objectType(schema, context);
			}
			if (schema.items !== undefined || schema.prefixItems !== undefined) return arrayType(schema, context);
			return "unknown";
		default:
			return "unknown";
	}
}

function arrayType(schema: Record<string, unknown>, context: SchemaContext): string {
	const { items, prefixItems } = schema;
	// Drafts before 2020-12 put a tuple in `items`; 2020-12 puts it in `prefixItems`, and `items` types the elements after it.
	const tuple = Array.isArray(prefixItems) ? prefixItems : Array.isArray(items) ? items : [];
	if (tuple.length === 0) {
		return items === undefined || Array.isArray(items) ? "unknown[]" : `Array<${toType(items, context)}>`;
	}
	const elements = tuple.map((item) => toType(item, context));
	// The tuple stays closed when the rest has no type of its own: `items` missing, `true`, `false`, unknown or never.
	const rest = Array.isArray(prefixItems) && items !== undefined ? toType(items, context) : "unknown";
	if (rest !== "unknown" && rest !== "never") elements.push(`...Array<${rest}>`);
	return `[${elements.join(", ")}]`;
}

function descriptionOf(property: unknown): string {
	return isJsonObject(property) && typeof property.description === "string" ? property.description.trim() : "";
}

/**
 * Constraints of a property that its TypeScript type cannot express, as JSDoc-style tags:
 * `@integer @minimum 1 @maximum 100 @default 20`. Empty when there are none.
 */
function constraintTags(property: unknown): string {
	if (!isJsonObject(property)) return "";
	// Optional fields such as Pydantic's `int | None` keep their constraints in the non-null branch.
	// The branch's constraints apply together with the property's, so both are read.
	const variants = Array.isArray(property.anyOf) ? property.anyOf : property.oneOf;
	const nonNull: unknown[] = Array.isArray(variants)
		? variants.filter((variant) => !(isJsonObject(variant) && variant.type === "null"))
		: [];
	const branch = nonNull.length === 1 ? nonNull[0] : undefined;
	const branches = isJsonObject(branch) ? [property, branch] : [property];
	// Draft-04 and OpenAPI 3.0 make `minimum`/`maximum` exclusive with a boolean `exclusiveMinimum`/`exclusiveMaximum`.
	const schemas = branches.map(
		(schema): Record<string, unknown> => ({
			...schema,
			...(schema.exclusiveMinimum === true ? { minimum: undefined, exclusiveMinimum: schema.minimum } : {}),
			...(schema.exclusiveMaximum === true ? { maximum: undefined, exclusiveMaximum: schema.maximum } : {}),
		}),
	);

	const tags: string[] = [];
	const isInteger = (type: unknown) => type === "integer" || (Array.isArray(type) && type.includes("integer"));
	if (schemas.some((schema) => isInteger(schema.type))) tags.push("@integer");
	for (const keyword of TAG_KEYWORDS) {
		const values = schemas.map((schema) => schema[keyword]);
		if (LOWER_BOUNDS.has(keyword) || UPPER_BOUNDS.has(keyword)) {
			const numbers = values.filter((value) => typeof value === "number");
			if (numbers.length === 0) continue;
			tags.push(`@${keyword} ${LOWER_BOUNDS.has(keyword) ? Math.max(...numbers) : Math.min(...numbers)}`);
			continue;
		}
		for (const value of new Set(values)) {
			if (typeof value === "number" || typeof value === "string") tags.push(`@${keyword} ${value}`);
		}
	}
	if (schemas.some((schema) => schema.uniqueItems === true)) tags.push("@uniqueItems");
	// Annotations, unlike constraints, come from the property itself.
	if (property.default !== undefined && property.default !== null) {
		tags.push(`@default ${JSON.stringify(property.default)}`);
	}
	if (property.deprecated === true) tags.push("@deprecated");
	return tags
		.filter((tag) => tag.length <= MAX_TAG_CHARS)
		.map((tag) => tag.replace(LINE_TERMINATORS, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`))
		.join(" ");
}

function objectType(schema: Record<string, unknown>, context: SchemaContext): string {
	const properties = isJsonObject(schema.properties) ? schema.properties : {};
	const required = new Set(Array.isArray(schema.required) ? schema.required : []);
	// One member per property, sorted by name, each with its comment lines; then the index signature, if any.
	const members = Object.keys(properties)
		.sort()
		.map((name) => {
			const property = properties[name];
			const description = descriptionOf(property)
				.split(LINE_TERMINATORS)
				.map((line) => line.trim())
				.filter(Boolean);
			const tags = context.tags ? constraintTags(property) : "";
			return {
				comment: tags ? [...description, tags] : description,
				text: `${propertyKey(name)}${required.has(name) ? "" : "?"}: ${toType(property, context)};`,
			};
		});
	const additional = schema.additionalProperties;
	if (additional !== undefined && additional !== false) {
		const type = additional === true ? "unknown" : toType(additional, context);
		members.push({ comment: [], text: `[key: string]: ${type};` });
	} else if (additional === undefined && members.length === 0) {
		members.push({ comment: [], text: "[key: string]: unknown;" });
	}
	if (members.length === 0) return "{}";
	if (!members.some(({ comment }) => comment.length > 0)) return `{ ${members.map(({ text }) => text).join(" ")} }`;

	const lines = ["{"];
	for (const { comment, text } of members) {
		for (const line of comment) lines.push(`${INDENT}// ${line}`);
		lines.push(`${INDENT}${text.replaceAll("\n", `\n${INDENT}`)}`);
	}
	lines.push("}");
	return lines.join("\n");
}
