// What the first request of a headless run says that picks the verification sentence (docs/specs/0002-headless-lean.md, item 13).
import { describe, expect, it } from "vitest";
import { fixesPastDate } from "../../../src/extensions/headless-lean/request-traits.ts";

const NOW = new Date(2026, 11, 23);

describe("fixesPastDate", () => {
	it.each([
		"the best tool as of August 2025",
		"the owners as of 1 March 2025",
		"as of March 1st, 2025, who could approve",
		"as of Mar. 3, 2025, who could approve",
		"the limits as of 2025-03-01",
		"the limits as of 2026/03/15",
		"the prices as of the end of 2024",
		"the prices as of the end of the second quarter of 2025",
		"the best model available as of August 2025",
		"the table as at Q3 2025",
		"the list as\nof mid-2025",
		"the staff as of the 1st of June, 2025",
		"the rules as of November 2026", // over since December
		"as of 2027 there is a new tax; use the rates as of August 2025", // the second date is the past one
		"os preços em vigor em agosto de 2025",
		"os preços em vigor em fev. de 2025",
		"as regras em vigor em 1º de março de 2025",
		"a lista de donos como estava em março de 2025",
		"os preços vigentes em dez. de 2024",
		"los precios vigentes en agosto de 2025",
		"los precios en vigor en el 1 de agosto de 2025",
		"la lista como era en 2024",
	])("sees the past date in %j", (request) => {
		expect(fixesPastDate(request, NOW)).toBe(true);
	});

	it.each([
		"the owners as of 2027",
		"the owners as of 2026", // the year is not over
		"the owners as of December 2026", // nor is the month
		"the owners as of 2026-12-01",
		"as of now, use the 2024 schema",
		"as of now. Copyright 2024, rename the module",
		"it works as of version 2024.1",
		"it works as of 2024.1",
		"the owners as of setup 2025",
		"the output as of output 2025",
		"valid as of the 2024 schema",
		"Add a note: deprecated as of March 2025",
		"this field is required as of 2025",
		"Copyright 2024, fix the header",
	])("sees none in %j", (request) => {
		expect(fixesPastDate(request, NOW)).toBe(false);
	});

	it.each([
		["many dates without a year", `${"as of the 1 of ".repeat(20_000)}now`],
		["a long run of spaces before", `${" ".repeat(200_000)}as of now`],
		["a long run of spaces inside", `as of the${" ".repeat(200_000)}`],
		["a long run of spaces after the first word", `as${" ".repeat(200_000)}`],
		["a long run of digits", `as of ${"2025".repeat(50_000)}`],
	])("takes time in proportion to the length of the request: %s", (_, request) => {
		const started = performance.now();
		expect(fixesPastDate(request, NOW)).toBe(false);
		expect(performance.now() - started).toBeLessThan(500);
	});
});
