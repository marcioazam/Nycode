import { describe, expect, it } from "vitest";
import {
	compactMcpInputSchema,
	DEFAULT_MAX_MCP_INPUT_SCHEMA_BYTES,
	flattenRootCombinators,
	normalizeMcpInputSchema,
} from "../src/index.ts";

function byteLength(value: unknown): number {
	return Buffer.byteLength(JSON.stringify(value), "utf8");
}

describe("normalizeMcpInputSchema", () => {
	it("adds type object and empty properties when missing", () => {
		expect(normalizeMcpInputSchema({})).toEqual({ type: "object", properties: {} });
		expect(normalizeMcpInputSchema({ type: "object" })).toEqual({ type: "object", properties: {} });
	});

	it("keeps the schema's own keywords when within the byte cap", () => {
		const schema = {
			type: "object",
			properties: { query: { type: "string" } },
			required: ["query"],
			additionalProperties: false,
		};
		expect(normalizeMcpInputSchema(schema)).toEqual(schema);
		expect(normalizeMcpInputSchema({ properties: { a: {} }, $defs: { x: {} } })).toEqual({
			type: "object",
			properties: { a: {} },
			$defs: { x: {} },
		});
	});
});

describe("compactMcpInputSchema", () => {
	it("Pass 1 (stripDescriptions): strips metadata keywords while preserving properties named like metadata", () => {
		const schema = {
			type: "object",
			title: "SearchTool",
			description: "doc ".repeat(1200),
			properties: {
				description: {
					type: "string",
					description: "field doc ".repeat(200),
					title: "DescriptionField",
					examples: ["one", "two"],
					$comment: "internal note",
					default: "fallback",
				},
				limit: { type: "integer", default: 10, description: "max items" },
			},
			required: ["description"],
		};
		expect(byteLength(schema)).toBeGreaterThan(DEFAULT_MAX_MCP_INPUT_SCHEMA_BYTES);

		const compacted = compactMcpInputSchema(schema);
		expect(byteLength(compacted)).toBeLessThanOrEqual(DEFAULT_MAX_MCP_INPUT_SCHEMA_BYTES);
		expect(compacted).toEqual({
			type: "object",
			properties: {
				description: { type: "string" },
				limit: { type: "integer" },
			},
			required: ["description"],
		});
	});

	it("Pass 2 (dropDefinitions): inlines tiny local $refs and replaces huge or unresolved $refs with {}", () => {
		const hugeDefProperties: Record<string, unknown> = {};
		for (let i = 0; i < 120; i++) {
			hugeDefProperties[`field_${i}`] = { type: "string", pattern: `^[a-z0-9_]{${i + 1},64}$` };
		}
		const schema = {
			type: "object",
			properties: {
				mode: { $ref: "#/$defs/TinyMode" },
				payload: { $ref: "#/$defs/HugePayload" },
				missing: { $ref: "#/$defs/DoesNotExist" },
			},
			required: ["mode", "payload"],
			$defs: {
				TinyMode: { type: "string", enum: ["fast", "full"] },
				HugePayload: { type: "object", properties: hugeDefProperties },
			},
		};
		expect(byteLength(schema)).toBeGreaterThan(DEFAULT_MAX_MCP_INPUT_SCHEMA_BYTES);

		const compacted = compactMcpInputSchema(schema);
		expect(byteLength(compacted)).toBeLessThanOrEqual(DEFAULT_MAX_MCP_INPUT_SCHEMA_BYTES);
		expect(compacted).toEqual({
			type: "object",
			properties: {
				mode: { type: "string", enum: ["fast", "full"] },
				payload: {},
				missing: {},
			},
			required: ["mode", "payload"],
		});
	});

	it("Pass 3 (collapseDeepObjects): collapses nested object properties and array items beyond depth 2", () => {
		const level3Properties: Record<string, unknown> = {};
		for (let i = 0; i < 150; i++) {
			level3Properties[`deep_${i}`] = { type: "string", minLength: i };
		}
		const schema = {
			type: "object",
			properties: {
				filter: {
					type: "object",
					properties: {
						keepShallow: { type: "string" },
						nestedConfig: {
							type: "object",
							properties: level3Properties,
						},
						nestedList: {
							type: "array",
							items: { type: "object", properties: level3Properties },
						},
					},
				},
			},
			required: ["filter"],
		};
		expect(byteLength(schema)).toBeGreaterThan(DEFAULT_MAX_MCP_INPUT_SCHEMA_BYTES);

		const compacted = compactMcpInputSchema(schema);
		expect(byteLength(compacted)).toBeLessThanOrEqual(DEFAULT_MAX_MCP_INPUT_SCHEMA_BYTES);
		expect(compacted).toEqual({
			type: "object",
			properties: {
				filter: {
					type: "object",
					properties: {
						keepShallow: { type: "string" },
						nestedConfig: { type: "object" },
						nestedList: { type: "array", items: {} },
					},
				},
			},
			required: ["filter"],
		});
	});

	it("Pass 4 (pruneCompositions + stubbing): compacts a >100 KB schema below 5 KB while keeping top-level properties and required", () => {
		const properties: Record<string, unknown> = {};
		const required: string[] = [];
		for (let i = 0; i < 60; i++) {
			const name = `param_${String(i).padStart(2, "0")}`;
			if (i < 5) required.push(name);
			properties[name] = {
				type: i % 2 === 0 ? "string" : "object",
				description: "verbose documentation ".repeat(30),
				anyOf: Array.from({ length: 12 }, (_, idx) => ({
					type: "string",
					enum: Array.from({ length: 15 }, (__, e) => `opt_${i}_${idx}_${e}`),
				})),
			};
		}
		const hugeSchema = {
			$schema: "https://json-schema.org/draft/2020-12/schema",
			type: "object",
			properties,
			required,
			allOf: [{ properties: { extra_rule: { type: "string" } } }],
		};
		expect(byteLength(hugeSchema)).toBeGreaterThan(100_000);

		const compacted = normalizeMcpInputSchema(hugeSchema);
		expect(byteLength(compacted)).toBeLessThanOrEqual(DEFAULT_MAX_MCP_INPUT_SCHEMA_BYTES);
		expect(compacted.type).toBe("object");
		expect(Object.keys(compacted.properties as Record<string, unknown>)).toEqual(Object.keys(properties));
		expect(compacted.required).toEqual(required);
		// Deterministic across repeated invocations.
		expect(normalizeMcpInputSchema(hugeSchema)).toEqual(compacted);
		// Infinity disables compaction.
		expect(byteLength(normalizeMcpInputSchema(hugeSchema, { maxBytes: Number.POSITIVE_INFINITY }))).toBeGreaterThan(
			100_000,
		);
	});
});

// Extensions audit, finding 20 (B-11): root combinators merged for providers that reject them (experimental.mcpFlattenRoot).
describe("flattenRootCombinators", () => {
	it("merges oneOf branches, keeps what every branch requires and names the alternatives", () => {
		const schema = {
			description: "Look something up.",
			properties: { limit: { type: "number" } },
			oneOf: [
				{ properties: { id: { type: "string" }, scope: { type: "string" } }, required: ["id", "scope"] },
				{ properties: { name: { type: "string" }, scope: { type: "number" } }, required: ["name", "scope"] },
			],
		};
		expect(flattenRootCombinators(schema)).toEqual({
			description: "Look something up. Accepts exactly one of these field sets: {id, scope} | {name, scope}.",
			type: "object",
			properties: {
				limit: { type: "number" },
				id: { type: "string" },
				scope: { type: "string" },
				name: { type: "string" },
			},
			required: ["scope"],
		});
	});

	it("requires every branch's fields for allOf and words anyOf as at least one", () => {
		expect(
			flattenRootCombinators({
				allOf: [
					{ properties: { a: {} }, required: ["a"] },
					{ properties: { b: {} }, required: ["b"] },
				],
			}),
		).toEqual({ type: "object", properties: { a: {}, b: {} }, required: ["a", "b"] });
		expect(flattenRootCombinators({ anyOf: [{ required: ["x"] }, "junk"] }).description).toBe(
			"Accepts at least one of these field sets: {x}.",
		);
	});

	it("leaves a schema without root combinators alone and runs only when asked", () => {
		const plain = { type: "object", properties: { q: { type: "string" } } };
		expect(flattenRootCombinators(plain)).toBe(plain);
		const rooted = { anyOf: [{ properties: { q: { type: "string" } }, required: ["q"] }] };
		expect(normalizeMcpInputSchema(rooted)).toHaveProperty("anyOf");
		expect(normalizeMcpInputSchema(rooted, { flattenRoot: true })).toEqual({
			type: "object",
			properties: { q: { type: "string" } },
			required: ["q"],
			description: "Accepts at least one of these field sets: {q}.",
		});
	});
});
