// compile() with an identifier two different schemas claim: an error, or, with unresolvedRefs: "reject", references
// to it that resolve to false.

import { describe, expect, it } from "vitest";
import { compile, type Validator } from "../../src/index.ts";

const reject = { unresolvedRefs: "reject" } as const;

// Two different schemas with one URI: JSON Schema 2020-12 Core §9.1.2 says validators SHOULD raise an error.
const twoIds = {
	type: "object",
	properties: { a: { $ref: "https://example.com/x" }, n: { type: "integer" } },
	$defs: {
		x1: { $id: "https://example.com/x", type: "string" },
		x2: { $id: "https://example.com/x", type: "number" },
	},
};
// One anchor name twice in a resource, through $anchor or $dynamicAnchor (§8.2.2).
const twoAnchors = (keyword: "$anchor" | "$dynamicAnchor") => ({
	$id: "https://example.com/root",
	properties: { a: { $ref: "#A" } },
	$defs: { a1: { $anchor: "A", type: "string" }, a2: { [keyword]: "A", type: "number" } },
});
const twoDraft7Ids = {
	$id: "https://example.com/root",
	properties: { a: { $ref: "#foo" } },
	definitions: { f1: { $id: "#foo", type: "string" }, f2: { $id: "#foo", type: "number" } },
};
// Draft 7: an $id with a fragment names that fragment of the document its root's $id names.
const fragmentId = {
	$id: "https://example.com/doc",
	properties: { a: { $ref: "#a" } },
	definitions: { a1: { $id: "https://example.com/doc#a", type: "string" } },
};
const twoFragmentIds = {
	...fragmentId,
	definitions: { ...fragmentId.definitions, a2: { $id: "https://example.com/doc#a", type: "number" } },
};
// The dynamic scope of the items' $dynamicRef starts at the root, where two schemas declare the anchor name.
const twoItemAnchors = (keyword: "$anchor" | "$dynamicAnchor") => ({
	$id: "https://example.com/root",
	$ref: "list",
	$defs: {
		text: { [keyword]: "item", type: "string" },
		number: { [keyword]: "item", type: "number" },
		list: {
			$id: "list",
			type: "array",
			items: { $dynamicRef: "#item" },
			$defs: { item: { $dynamicAnchor: "item" } },
		},
	},
});
// A document of options.schemas that declares one anchor name twice, loaded by the first reference to it.
const ext = "https://example.com/ext";
const extAnchors = { [ext]: { $defs: { a1: { $anchor: "A", type: "string" }, a2: { $anchor: "A", type: "number" } } } };
const extAnchorRef = { properties: { a: { $ref: `${ext}#A` } } };

describe("ambiguous identifiers", () => {
	it("throw when the schema compiles, by default", () => {
		expect(() => compile(twoIds)).toThrow(
			"Ambiguous identifier https://example.com/x: two different schemas claim it",
		);
		for (const keyword of ["$anchor", "$dynamicAnchor"] as const) {
			expect(() => compile(twoAnchors(keyword))).toThrow("Ambiguous identifier https://example.com/root#A");
			expect(() => compile(twoItemAnchors(keyword))).toThrow("Ambiguous identifier https://example.com/root#item");
		}
		expect(() => compile(twoDraft7Ids, { draft: "7" })).toThrow("Ambiguous identifier https://example.com/root#foo");
		expect(() => compile(twoFragmentIds, { draft: "7" })).toThrow("Ambiguous identifier https://example.com/doc#a");
	});

	it("throw when a document of options.schemas claims an identifier twice, by default", () => {
		expect(() => compile(extAnchorRef, { schemas: extAnchors })).toThrow(`Ambiguous identifier ${ext}#A`);
		// The document claims the root's own $id when the reference to it loads it.
		const root = { $id: "https://example.com/root", properties: { a: { $ref: ext } } };
		const claimsRoot = { [ext]: { $defs: { r: { $id: "https://example.com/root", type: "string" } } } };
		expect(() => compile(root, { schemas: claimsRoot })).toThrow(
			"Ambiguous identifier https://example.com/root: two different schemas claim it",
		);
	});

	it("accept one schema met twice, or two equal copies", () => {
		const x = { $id: "https://example.com/x", type: "string" };
		const reused = { properties: { a: { $ref: "https://example.com/x" }, b: x }, $defs: { x } };
		const copies = { properties: { a: { $ref: "https://example.com/x" } }, $defs: { x1: x, x2: structuredClone(x) } };
		for (const schema of [reused, copies]) {
			const validator = compile(schema);
			expect(validator.check({ a: "s", b: "t" })).toBe(true);
			expect(validator.check({ a: 1 })).toBe(false);
		}
	});

	it("accept an $id with a fragment under the $id of its document (draft 7)", () => {
		const validator = compile(fragmentId, { draft: "7" });
		expect(validator.check({ a: "s" })).toBe(true);
		expect(validator.check({ a: 1 })).toBe(false);
	});

	it("reject only values at their references with unresolvedRefs: reject", () => {
		const validator = compile(twoIds, reject);
		expect(validator.check({ n: 1 })).toBe(true);
		expect(validator.check({ n: 1.5 })).toBe(false);
		expect(validator.check({ a: 1 })).toBe(false);
		expect(validator.errors({ a: 1 })).toEqual([
			{ path: "/a", keyword: "$ref", message: "unresolved reference https://example.com/x" },
		]);
		expect(compile(twoIds, { ...reject, coerce: true }).parse({ a: "1" })).toEqual({
			ok: false,
			errors: [{ path: "/a", keyword: "$ref", message: "unresolved reference https://example.com/x" }],
		});
		// Neither claimant wins: a value of either one's type fails at the reference.
		const cases: [Validator, string][] = [
			[compile(twoAnchors("$anchor"), reject), "#A"],
			[compile(twoAnchors("$dynamicAnchor"), reject), "#A"],
			[compile(twoDraft7Ids, { ...reject, draft: "7" }), "#foo"],
			[compile(twoFragmentIds, { ...reject, draft: "7" }), "#a"],
			[compile(extAnchorRef, { ...reject, schemas: extAnchors }), `${ext}#A`],
		];
		for (const [ambiguous, ref] of cases) {
			expect(ambiguous.check({})).toBe(true);
			expect(ambiguous.check({ a: "s" })).toBe(false);
			expect(ambiguous.check({ a: 1 })).toBe(false);
			expect(ambiguous.errors({ a: "s" })).toEqual([
				{ path: "/a", keyword: "$ref", message: `unresolved reference ${ref}` },
			]);
		}
	});

	it("reject the values a $dynamicRef finds at an ambiguous $dynamicAnchor with unresolvedRefs: reject", () => {
		const validator = compile(twoItemAnchors("$dynamicAnchor"), reject);
		expect(validator.check([])).toBe(true);
		expect(validator.errors([])).toEqual([]);
		expect(validator.check([1])).toBe(false);
		expect(validator.check(["s"])).toBe(false);
		// Only the presence of an error is pinned: its text comes from explaining the $dynamicRef (D12 of the audit).
		expect(validator.errors(["s"])).not.toEqual([]);
		expect(compile(twoItemAnchors("$dynamicAnchor"), { ...reject, coerce: true }).parse(["1"]).ok).toBe(false);
		// From the resource of the ambiguous anchor, the $dynamicRef's own target is ambiguous.
		const local = {
			$id: "https://example.com/root",
			type: "array",
			items: { $dynamicRef: "#item" },
			$defs: {
				text: { $dynamicAnchor: "item", type: "string" },
				number: { $dynamicAnchor: "item", type: "number" },
			},
		};
		expect(compile(local, reject).errors([1])).toMatchObject([{ path: "/0", keyword: "$dynamicRef" }]);
	});

	it("pass over an ambiguous $anchor in the dynamic scope with unresolvedRefs: reject", () => {
		// Only a $dynamicAnchor joins the dynamic scope, so the list's own one, which takes any item, applies.
		expect(compile(twoItemAnchors("$anchor"), reject).check(["s", 1])).toBe(true);
	});
});

// A key of options.schemas identifies its document, unless the document has an $id of its own (§9.1.2).
describe("ambiguous identifiers with options.schemas", () => {
	const keyA = "https://example.com/a";
	const keyB = "https://example.com/b";
	const refs = { properties: { x: { $ref: keyA }, z: { $ref: keyB } } };

	it("throw when a document with an $id takes the URI of another document's key", () => {
		const schemas = { [keyA]: { type: "string" }, [keyB]: { $id: keyA, type: "number" } };
		expect(() => compile(refs, { schemas })).toThrow(`Ambiguous identifier ${keyA}: two different schemas claim it`);
	});

	it("throw when the schema's own $id takes the URI of another document's key", () => {
		const root = { $id: keyA, properties: { a: { $ref: keyA } } };
		expect(() => compile(root, { schemas: { [keyA]: { type: "string" } } })).toThrow(`Ambiguous identifier ${keyA}`);
	});

	it("reject only the values at a reference to that URI with unresolvedRefs: reject", () => {
		const root = { $id: keyA, properties: { a: { $ref: keyA } } };
		const validator = compile(root, { ...reject, schemas: { [keyA]: { type: "string" } } });
		expect(validator.check({})).toBe(true);
		expect(validator.check({ a: "s" })).toBe(false);
		expect(validator.errors({ a: "s" })).toEqual([
			{ path: "/a", keyword: "$ref", message: `unresolved reference ${keyA}` },
		]);
	});

	it("accept the same schema as a key and as an $id, an equal copy of it, or a document that names itself otherwise", () => {
		const doc = { $id: keyA, properties: { a: { type: "string" } } };
		for (const schemas of [{ [keyA]: doc }, { [keyA]: structuredClone(doc) }]) {
			const validator = compile(doc, { schemas });
			expect(validator.check({ a: "s" })).toBe(true);
			expect(validator.check({ a: 1 })).toBe(false);
		}
		// The document under keyA names itself keyB, so it claims keyB and leaves keyA free.
		const renamed = compile(refs, {
			schemas: { [keyA]: { $id: keyB, type: "number" }, [keyB]: { $id: keyB, type: "number" } },
		});
		expect(renamed.check({ x: 1, z: 2 })).toBe(true);
		expect(renamed.check({ x: "s" })).toBe(false);
	});
});
