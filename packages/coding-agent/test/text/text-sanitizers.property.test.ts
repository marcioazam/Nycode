import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { stripAnsi } from "../../src/text/ansi.ts";
import { isSafePromptPath, sanitizeBinaryOutput, stripInvisibleChars } from "../../src/text/sanitize-invisible.ts";

// L12-04: the single regex stripAnsi ran over the whole text before it split at the last ST, copied as the reference.
const OLD_ST = "(?:\\u0007|\\u001B\\u005C|\\u009C)";
const OLD_CSI_START = "(?:(?:\\u001B\\[|\\u009B)[<=>]|[\\u001B\\u009B][[\\]()#;?]*)(?:\\d{1,4}(?:[;:]\\d{0,4})*)?";
const OLD_CSI_FINAL = "[\\dA-PR-TZcf-nq-uy=><~]";
const oldAnsiRegex = new RegExp(`(?:\\u001B\\][\\s\\S]*?${OLD_ST})|${OLD_CSI_START}${OLD_CSI_FINAL}`, "g");
const ansiUnit = fc.constantFrom(
	"\u001B",
	"\u001B]",
	"\u001B[",
	"\u001B\\",
	"\u009B",
	"\u0007",
	"\u009C",
	"\\",
	"]",
	"[",
	"<",
	"=",
	";",
	"1",
	"m",
	"a",
);

describe("text sanitizer properties", () => {
	it("sanitizeBinaryOutput is idempotent and leaves no removable control character", () => {
		fc.assert(
			fc.property(fc.string({ unit: "binary" }), (text) => {
				const once = sanitizeBinaryOutput(text);
				expect(sanitizeBinaryOutput(once)).toBe(once);
				expect(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F\uFFF9-\uFFFB]/.test(once)).toBe(false);
			}),
		);
	});

	it("a path accepted by isSafePromptPath survives stripping unchanged and holds no control character", () => {
		fc.assert(
			fc.property(fc.string({ unit: "binary" }), (path) => {
				if (!isSafePromptPath(path)) return;
				expect(stripInvisibleChars(path)).toBe(path);
				expect(/[<>\x00-\x1F\x7F-\x9F\u2028\u2029]/.test(path)).toBe(false);
			}),
		);
	});

	// Not idempotent by design: "\x1b[\x1b[31m31m" strips to a new escape, so only the bounds are asserted.
	it("stripAnsi never grows its input", () => {
		fc.assert(
			fc.property(fc.string({ unit: "binary" }), (text) => {
				expect(stripAnsi(text).length).toBeLessThanOrEqual(text.length);
			}),
		);
	});

	it("stripAnsi strips exactly what the single whole-text regex stripped", () => {
		fc.assert(
			fc.property(fc.string({ unit: ansiUnit, maxLength: 40 }), (text) => {
				expect(stripAnsi(text)).toBe(text.replace(oldAnsiRegex, ""));
			}),
			{ numRuns: 2000 },
		);
	});
});
