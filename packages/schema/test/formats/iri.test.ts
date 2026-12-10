// The iri and iri-reference formats: RFC 3987 rules the URL parser does not enforce, and what they keep accepting.

import { describe, expect, it } from "vitest";
import { IsIri } from "../../src/formats/uri/iri.ts";
import { IsIriReference } from "../../src/formats/uri/iri-reference.ts";

describe("iri", () => {
	it("rejects a bracket after the authority, even alone", () => {
		expect(IsIri("http://example.com/a]")).toBe(false);
	});

	it("accepts an @ outside the authority", () => {
		expect(IsIri("http://u@example.com/@p")).toBe(true);
		expect(IsIri("mailto:a@b@c")).toBe(true);
	});
});

describe("iri-reference", () => {
	it("rejects a bracket in the path", () => {
		expect(IsIriReference("/[a]")).toBe(false);
	});

	it("accepts a colon in the query or the fragment of a reference without a scheme", () => {
		expect(IsIriReference("?a:b")).toBe(true);
		expect(IsIriReference("#a:b")).toBe(true);
	});
});
