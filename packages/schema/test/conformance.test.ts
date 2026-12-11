// The official JSON-Schema-Test-Suite (unified layout), drafts 2020-12 and 7: every applicable test, optional and
// format tests included.
// A test listed in KNOWN_FAILURES must fail and name a test of the suite; when one starts passing, remove it from the
// list.

import { describe, expect, it } from "vitest";
import { formats } from "../src/formats/index.ts";
import { compile } from "../src/index.ts";
import { suiteFiles, suiteSchemas } from "./suite.ts";

const KNOWN_FAILURES = new Set([
	// Vocabularies switched off by a custom meta-schema are not supported.
	"draft2020-12/vocabulary > schema that uses custom metaschema with no validation vocabulary > no validation: invalid number, but it still validates",
	"draft2020-12/optional/format-assertion > schema that uses custom metaschema with format-assertion: false > format-assertion: false: invalid string",
	"draft2020-12/optional/format-assertion > schema that uses custom metaschema with format-assertion: true > format-assertion: true: invalid string",
	// A $ref to a document of another draft is evaluated with the compile's draft.
	"draft2020-12/optional/cross-draft > refs to historic drafts are processed as historic drafts (7) > missing bar is valid",
	"draft2020-12/optional/cross-draft > refs to historic drafts are processed as historic drafts (2019) > first item not a string is valid",
	"draft7/optional/cross-draft > refs to future drafts are processed as future drafts (2019) > missing bar is invalid",
	"draft7/optional/cross-draft > refs to future drafts are processed as future drafts (2020) > first item not a string is invalid",
	// Numbers are IEEE doubles: the runner loads the suite with JSON.parse, which rounds a bound or a value beyond 2^53
	// (or with more than 17 significant digits) before the validator sees it. Arbitrary precision is not supported.
	"draft2020-12/optional/bignum > maximum integer comparison > just above the maximum is invalid",
	"draft2020-12/optional/bignum > float comparison with high precision > below the exclusive maximum is valid",
	"draft2020-12/optional/bignum > minimum integer comparison > just below the minimum is invalid",
	"draft2020-12/optional/bignum > float comparison with high precision on negative numbers > above the exclusive minimum is valid",
	"draft2020-12/optional/bignum > enum comparison with high precision > a slightly smaller decimal is invalid",
	"draft2020-12/optional/bignum > enum comparison with high precision > a slightly larger decimal is invalid",
	"draft2020-12/optional/bignum > const comparison with high precision > a slightly smaller decimal is invalid",
	"draft2020-12/optional/bignum > const comparison with high precision > a slightly larger decimal is invalid",
	"draft2020-12/optional/bignum > uniqueItems comparison with high precision > distinct high-precision decimals are unique",
	"draft2020-12/optional/bignum > uniqueItems comparison with high precision > arrays containing distinct decimals are unique",
	"draft2020-12/optional/bignum > uniqueItems comparison with high precision > objects containing distinct decimals are unique",
	"draft7/optional/bignum > maximum integer comparison > just above the maximum is invalid",
	"draft7/optional/bignum > float comparison with high precision > below the exclusive maximum is valid",
	"draft7/optional/bignum > minimum integer comparison > just below the minimum is invalid",
	"draft7/optional/bignum > float comparison with high precision on negative numbers > above the exclusive minimum is valid",
	"draft7/optional/bignum > enum comparison with high precision > a slightly smaller decimal is invalid",
	"draft7/optional/bignum > enum comparison with high precision > a slightly larger decimal is invalid",
	"draft7/optional/bignum > const comparison with high precision > a slightly smaller decimal is invalid",
	"draft7/optional/bignum > const comparison with high precision > a slightly larger decimal is invalid",
	"draft7/optional/bignum > uniqueItems comparison with high precision > distinct high-precision decimals are unique",
	"draft7/optional/bignum > uniqueItems comparison with high precision > arrays containing distinct decimals are unique",
	"draft7/optional/bignum > uniqueItems comparison with high precision > objects containing distinct decimals are unique",
	// contentMediaType and contentEncoding are annotations.
	"draft7/optional/content > validation of string-encoded content based on media type > an invalid JSON document",
	"draft7/optional/content > validation of binary string-encoding > an invalid base64 string (% is not a valid character)",
	"draft7/optional/content > validation of binary-encoded media type documents > a validly-encoded invalid JSON document",
	"draft7/optional/content > validation of binary-encoded media type documents > an invalid base64 string that is valid JSON",
]);

/** The name of every test, filled while the suites below are collected, before any test runs. */
const names = new Set<string>();

for (const file of suiteFiles()) {
	describe(file.name, () => {
		for (const group of file.groups) {
			// Only cases tagged `format-assertion` assert formats; everywhere else `format` is an annotation, as draft
			// 2020-12 specifies. External schemas are scoped to their case, so each case gets a fresh set.
			const options = {
				draft: file.draft,
				schemas: { ...suiteSchemas(), ...group.externalSchemas },
				...(group.assertFormat ? { formats } : {}),
			};
			describe(group.description, () => {
				for (const test of group.tests) {
					const name = `${file.name} > ${group.description} > ${test.description}`;
					names.add(name);
					(KNOWN_FAILURES.has(name) ? it.fails : it)(test.description, () => {
						const validator = compile(group.schema, options);
						expect(validator.check(test.data)).toBe(test.valid);
					});
					it(`${test.description} (errors agree with check)`, () => {
						const validator = compile(group.schema, options);
						const errors = validator.errors(test.data);
						expect(errors.length === 0).toBe(validator.check(test.data));
					});
				}
			});
		}
	});
}

it("every known failure names a test of the suite", () => {
	expect([...KNOWN_FAILURES].filter((name) => !names.has(name))).toEqual([]);
});
