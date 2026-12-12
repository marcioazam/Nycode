// A `pattern` or `patternProperties` regular expression that does not compile: the default mode throws at compile();
// with `unresolvedRefs: "reject"` only its own place fails (as an unresolved `$ref` does), the rest of the schema
// still validates. `pattern` fails every string, `patternProperties` every object that has a property.

import { describe, expect, it } from "vitest";
import { compile } from "../../src/index.ts";

const reject = { unresolvedRefs: "reject" } as const;

describe("an invalid regular expression", () => {
	it("throws at compile() by default", () => {
		expect(() => compile({ pattern: "(" })).toThrow();
		expect(() => compile({ patternProperties: { "(": {} } })).toThrow();
	});

	describe("in a pattern, with unresolvedRefs: reject", () => {
		const schema = {
			type: "object",
			properties: { bad: { pattern: "(" }, good: { pattern: "^a" }, other: { minLength: 2 } },
		};
		it("fails only the strings at its own place", () => {
			const validator = compile(schema, reject);
			expect(validator.check({ bad: "x" })).toBe(false);
			expect(validator.check({ bad: 5 })).toBe(true);
			expect(validator.check({})).toBe(true);
			expect(validator.check({ good: "abc", other: "ab" })).toBe(true);
		});
		it("leaves the valid keywords of the same schema in force", () => {
			const validator = compile({ pattern: "(", minLength: 3, type: ["string", "number"] }, reject);
			expect(validator.check("abcd")).toBe(false);
			expect(validator.check(7)).toBe(true);
			expect(validator.check({})).toBe(false);
			expect(compile(schema, reject).check({ good: "b" })).toBe(false);
		});
		it("explains the failure", () => {
			const errors = compile(schema, reject).errors({ bad: "x" });
			expect(errors.map((e) => [e.path, e.keyword])).toEqual([["/bad", "pattern"]]);
		});
	});

	describe("in patternProperties, with unresolvedRefs: reject", () => {
		const schema = {
			properties: { good: { minLength: 2 } },
			patternProperties: { "(": { type: "string" }, "^x": { type: "number" } },
		};
		it("fails the objects that have a property and keeps the sibling keywords", () => {
			const validator = compile(schema, reject);
			expect(validator.check({})).toBe(true);
			expect(validator.check({ good: "ab" })).toBe(false);
			expect(validator.check({ y: "s" })).toBe(false);
			expect(validator.check("text")).toBe(true);
			const required = compile({ patternProperties: { "(": {} }, required: ["need"] }, reject);
			expect(required.check({})).toBe(false);
			expect(required.check({ need: 1 })).toBe(false);
		});
		it("holds in every code path: draft 7, unevaluatedProperties, errors() and coerce()", () => {
			expect(compile(schema, { ...reject, draft: "7" }).check({ y: "s" })).toBe(false);
			const unevaluated = compile({ patternProperties: { "(": {} }, unevaluatedProperties: false }, reject);
			expect(unevaluated.check({})).toBe(true);
			expect(unevaluated.check({ y: 1 })).toBe(false);
			const validator = compile(schema, { ...reject, coerce: true });
			expect(validator.errors({ y: "s" }).length).toBeGreaterThan(0);
			expect(validator.parse({ y: "s" }).ok).toBe(false);
		});
	});
});
