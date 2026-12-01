// Offline checks of the hashline format (audit finding 13) the edit-format eval and NYCODE_EDIT_MODE use.

import { applyLineEdit, formatTagged, lineTag } from "@nycode/coding-agent";
import { describe, expect, it } from "vitest";

describe("hashline-lite", () => {
	const text = "alpha\nbeta  \ngamma";

	it("tags each line, ignoring trailing whitespace", () => {
		expect(lineTag("beta  ")).toBe(lineTag("beta"));
		expect(formatTagged(text).split("\n")[1]).toBe(`2#${lineTag("beta")}|beta  `);
	});

	it("replaces a tagged range, deletes with empty text and refuses stale tags", () => {
		const edit = { startLine: 2, endLine: 3, startTag: lineTag("beta"), endTag: lineTag("gamma") };
		expect(applyLineEdit(text, { ...edit, newText: "B\nC\nD" })).toBe("alpha\nB\nC\nD");
		expect(applyLineEdit(text, { ...edit, newText: "" })).toBe("alpha");
		expect(() => applyLineEdit(text, { ...edit, startTag: "0000", newText: "x" })).toThrow("Line 2 changed");
		expect(() => applyLineEdit(text, { ...edit, endLine: 9, newText: "x" })).toThrow("Invalid range");
	});

	it("measures the input overhead the tags add to a read", () => {
		const file = Array.from({ length: 300 }, (_, i) => `export const v${i} = ${i};`).join("\n");
		const overhead = formatTagged(file).length - file.length;
		// "N#TAG|" is 7-9 characters per line: about 2-3 tokens per line, the cost the eval must beat.
		expect(overhead / 300).toBeGreaterThanOrEqual(7);
		expect(overhead / 300).toBeLessThanOrEqual(9);
	});
});
