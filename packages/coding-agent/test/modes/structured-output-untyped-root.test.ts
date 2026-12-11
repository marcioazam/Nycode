import { describe, expect, it } from "vitest";
import {
	createStructuredOutputToolDefinition,
	findStructuredOutputToolPayload,
	preflightJsonSchema,
	validateAgainstJsonSchema,
} from "../../src/modes/structured-output.ts";

const WRAPPED_SHAPE = { type: "object", required: ["value"], additionalProperties: false };

describe("--json-schema root schema without a type", () => {
	// A tool's parameters must be a JSON object schema: these roots have no object keyword, so they are wrapped.
	it.each([
		["enum", { enum: ["pass", "fail"] }, "pass", "maybe"],
		["const", { const: 5 }, 5, 6],
		["anyOf", { anyOf: [{ type: "string" }, { type: "number" }] }, 3, [1]],
		["oneOf", { oneOf: [{ type: "string" }, { type: "number" }] }, "x", [1]],
	])("wraps a %s root in { value }", async (_name, schema, good, bad) => {
		preflightJsonSchema(schema);
		const parameters = createStructuredOutputToolDefinition(schema).parameters as unknown as Record<string, unknown>;
		expect(parameters).toMatchObject({ ...WRAPPED_SHAPE, properties: { value: schema } });
		expect(validateAgainstJsonSchema(schema, good)).toEqual({ kind: "ok", value: good });
		expect(validateAgainstJsonSchema(schema, bad).kind).toBe("error");
		const messages = [
			{
				role: "assistant",
				content: [{ type: "toolCall", id: "c1", name: "structured_output", arguments: { value: good } }],
			},
		];
		expect(findStructuredOutputToolPayload(schema, messages)).toEqual({ kind: "ok", value: good });
	});

	it("keeps a root without a type but with object keywords as the tool parameters", () => {
		for (const schema of [
			{ properties: { n: { type: "number" } } },
			{ required: ["n"] },
			{ additionalProperties: false },
			{ patternProperties: { "^x": { type: "string" } } },
		]) {
			expect(createStructuredOutputToolDefinition(schema).parameters).toBe(schema);
		}
	});

	it("keeps typed object roots, including a type list that names object, unwrapped", () => {
		for (const schema of [{ type: "object" }, { type: ["object", "null"] }]) {
			expect(createStructuredOutputToolDefinition(schema).parameters).toBe(schema);
		}
		const array = { type: "array", items: { type: "string" } };
		expect(createStructuredOutputToolDefinition(array).parameters).toMatchObject({ properties: { value: array } });
	});

	// The wrapper holds the definitions, so `#/$defs/X` and `#/definitions/X` still resolve from the wrapped root.
	it.each([
		["$defs", "$defs"],
		["definitions", "definitions"],
	])("resolves a root-relative $ref into %s of a wrapped root", (_name, key) => {
		const schema = { [key]: { Color: { enum: ["red", "green"] } }, $ref: `#/${key}/Color` };
		preflightJsonSchema(schema);
		expect(validateAgainstJsonSchema(schema, "red")).toEqual({ kind: "ok", value: "red" });
		expect(validateAgainstJsonSchema(schema, "blue").kind).toBe("error");
		const parameters = createStructuredOutputToolDefinition(schema).parameters as unknown as Record<string, unknown>;
		expect(parameters).toMatchObject({ [key]: schema[key], properties: { value: { $ref: `#/${key}/Color` } } });
	});
});
