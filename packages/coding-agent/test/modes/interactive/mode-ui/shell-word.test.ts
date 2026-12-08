import { describe, expect, it } from "vitest";
import { quoteIfNeeded } from "../../../../src/modes/interactive/mode-ui/command-text/shell-word.ts";

describe("quoteIfNeeded", () => {
	it("keeps plain words unquoted", () => {
		expect(quoteIfNeeded("abc-DEF_123./:@")).toBe("abc-DEF_123./:@");
	});

	it("quotes an empty value", () => {
		expect(quoteIfNeeded("")).toBe("''");
	});

	it("quotes spaces and escapes single quotes", () => {
		expect(quoteIfNeeded("a b'c")).toBe("'a b'\\''c'");
	});

	it("quotes a leading tilde, which a POSIX shell expands at the start of a word", () => {
		expect(quoteIfNeeded("~")).toBe("'~'");
		expect(quoteIfNeeded("~/x")).toBe("'~/x'");
		expect(quoteIfNeeded("~user/file")).toBe("'~user/file'");
	});

	it("keeps a tilde elsewhere unquoted", () => {
		expect(quoteIfNeeded("a~b")).toBe("a~b");
		expect(quoteIfNeeded("/x/~y")).toBe("/x/~y");
	});
});
