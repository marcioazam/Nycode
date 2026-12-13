// One schema object reused in two schema resources: a relative $ref inside it resolves against the base URI of the
// place it sits in (JSON Schema 2020-12 Core §7.1 and §8.2.1), not the place the compiler met it first.

import { describe, expect, it } from "vitest";
import { compile } from "../../src/index.ts";

type Draft = "2020-12" | "7";

// Each resource declares its own `item`, so a shared `{ $ref: "item" }` names a string in `a` and a number in `b`.
function twoResources(draft: Draft, shared: object) {
	const resource = (folder: string, item: "string" | "number") => ({
		$id: `https://example.com/${folder}/schema.json`,
		[draft === "7" ? "definitions" : "$defs"]: { item: { $id: "item", type: item } },
		properties: { p: shared },
	});
	return { properties: { a: resource("a", "string"), b: resource("b", "number") } };
}

const values = [{ a: { p: "s" }, b: { p: 1 } }, { a: { p: 1 } }, { b: { p: "s" } }, { b: { p: 1 } }];

describe("a schema object shared by two resources", () => {
	for (const draft of ["2020-12", "7"] as const) {
		it(`resolves a relative $ref against each resource (draft ${draft})`, () => {
			const validator = compile(twoResources(draft, { $ref: "item" }), { draft });
			expect(validator.check({ a: { p: "s" }, b: { p: 1 } })).toBe(true);
			expect(validator.check({ a: { p: 1 } })).toBe(false);
			expect(validator.check({ b: { p: "s" } })).toBe(false);
		});

		it(`gives the answer of two equal copies (draft ${draft})`, () => {
			const shared = compile(twoResources(draft, { $ref: "item" }), { draft });
			const copies = compile(JSON.parse(JSON.stringify(twoResources(draft, { $ref: "item" }))), { draft });
			for (const value of values) expect(shared.check(value)).toBe(copies.check(value));
		});
	}

	it("explains an error against the resource it sits in", () => {
		const validator = compile(twoResources("2020-12", { $ref: "item" }));
		expect(validator.errors({ b: { p: "s" } })).toEqual([
			{ path: "/b/p", keyword: "type", message: "expected number, got string" },
		]);
		expect(validator.errors({ a: { p: 1 } })).toEqual([
			{ path: "/a/p", keyword: "type", message: "expected string, got integer" },
		]);
	});

	it("coerces against the resource it sits in", () => {
		const validator = compile(twoResources("2020-12", { $ref: "item" }), { coerce: true });
		expect(validator.parse({ a: { p: 1 }, b: { p: "2" } })).toEqual({
			ok: true,
			value: { a: { p: "1" }, b: { p: 2 } },
		});
	});

	it("keeps one answer for a shared object that holds no reference", () => {
		const validator = compile(twoResources("2020-12", { type: "string" }));
		expect(validator.check({ a: { p: "s" }, b: { p: "t" } })).toBe(true);
		expect(validator.check({ b: { p: 1 } })).toBe(false);
	});
});
