// Mutation tests targeting src/core/permissions/guard/lex/braces.ts: brace expansion, quoting and the word budget.
import { describe, expect, it } from "vitest";
import { expandBraces } from "../../../../../../src/core/permissions/guard/lex/braces.ts";

describe("expandBraces comma lists", () => {
	it("expands a simple list into separate words", () => {
		expect(expandBraces("ls {a,b}")).toBe("ls a b");
		expect(expandBraces("{a,b}")).toBe("a b");
		expect(expandBraces("x{a,b}y")).toBe("xay xby");
		expect(expandBraces("{a,b}{c,d}")).toBe("ac ad bc bd");
	});

	it("expands three items and empty items", () => {
		expect(expandBraces("{a,b,c}")).toBe("a b c");
		expect(expandBraces("{,a}")).toBe(" a");
		expect(expandBraces("pre{a,,b}post")).toBe("preapost prepost prebpost");
	});

	it("expands nested lists", () => {
		expect(expandBraces("{a,{b,c}}")).toBe("a b c");
		expect(expandBraces("{{a,b},c}")).toBe("a b c");
	});

	it("keeps a brace group without a comma", () => {
		expect(expandBraces("{a}")).toBe("{a}");
		expect(expandBraces("{abc}")).toBe("{abc}");
		expect(expandBraces("{1..3}")).toBe("{1..3}");
	});

	it("keeps unbalanced and unclosed braces", () => {
		expect(expandBraces("{a,b")).toBe("{a,b");
		expect(expandBraces("a,b}")).toBe("a,b}");
		expect(expandBraces("{a,{b,c}")).toBe("{a,b {a,c");
	});

	it("does not expand parameter expansion", () => {
		const dollar = "$";
		expect(expandBraces(`${dollar}{a,b}`)).toBe(`${dollar}{a,b}`);
		expect(expandBraces(`x${dollar}{a,b}`)).toBe(`x${dollar}{a,b}`);
		expect(expandBraces(`${dollar}{x}{a,b}`)).toBe(`${dollar}{x}a ${dollar}{x}b`);
	});

	it("expands several words in one line", () => {
		expect(expandBraces("echo {a,b} mid {c,d} end")).toBe("echo a b mid c d end");
	});
});

describe("expandBraces quoting", () => {
	it("keeps braces inside single quotes", () => {
		expect(expandBraces("'{a,b}'")).toBe("'{a,b}'");
		expect(expandBraces("x'{a,b}'y")).toBe("x'{a,b}'y");
		expect(expandBraces("echo '{a,b}' {c,d}")).toBe("echo '{a,b}' c d");
	});

	it("keeps braces inside double quotes", () => {
		expect(expandBraces('"{a,b}"')).toBe('"{a,b}"');
		expect(expandBraces('echo "{a,b}"')).toBe('echo "{a,b}"');
	});

	it("keeps escaped braces", () => {
		expect(expandBraces("\\{a,b}")).toBe("\\{a,b}");
		expect(expandBraces("{a\\,b}")).toBe("{a\\,b}");
	});

	it("an escaped backslash leaves the brace plain", () => {
		expect(expandBraces("a\\\\{c,d}")).toBe("a\\\\c a\\\\d");
	});

	it("handles a trailing backslash before end of text", () => {
		expect(expandBraces("x\\")).toBe("x\\");
		expect(expandBraces("{a,b}\\")).toBe("a\\ b\\");
	});

	it("a quote closed re-enables expansion", () => {
		expect(expandBraces("'{a,b}'{c,d}")).toBe("'{a,b}'c '{a,b}'d");
		expect(expandBraces('"{a,b}"{c,d}')).toBe('"{a,b}"c "{a,b}"d');
	});

	it("an unmatched quote keeps the rest quoted", () => {
		expect(expandBraces("'{a,b} {c,d}")).toBe("'{a,b} {c,d}");
	});

	it("a single quote inside double quotes does not start single quoting", () => {
		expect(expandBraces('"\'{a,b}" {c,d}')).toBe('"\'{a,b}" c d');
	});
});

describe("expandBraces word cutting and budget", () => {
	it("cuts words at whitespace and operators", () => {
		expect(expandBraces("{a,b};{c,d}")).toBe("a b;c d");
		expect(expandBraces("{a,b}|{c,d}")).toBe("a b|c d");
		expect(expandBraces("{a,b}\t{c,d}")).toBe("a b\tc d");
		expect(expandBraces("{a,b}\n{c,d}")).toBe("a b\nc d");
		expect(expandBraces("{a,b}({c,d}")).toBe("a b(c d");
		expect(expandBraces("{a,b}<{c,d}")).toBe("a b<c d");
	});

	it("returns text without braces unchanged", () => {
		expect(expandBraces("ls -la /tmp")).toBe("ls -la /tmp");
		expect(expandBraces("")).toBe("");
	});

	it("stops expanding past the word budget", () => {
		const wide = `{${Array.from({ length: 17 }, (_, i) => `i${i}`).join(",")}}`;
		const input = `${wide}{${Array.from({ length: 17 }, (_, i) => `j${i}`).join(",")}}`.repeat(1);
		const nested = Array.from({ length: 13 }, () => wide).join("");
		const out = expandBraces(nested);
		// 17^13 words exceed the budget: the text comes back as written.
		expect(out).toBe(nested);
		expect(expandBraces(input).split(" ").length).toBeGreaterThan(1);
	});

	it("a word under the budget still expands", () => {
		const wide = `{${Array.from({ length: 8 }, (_, i) => `i${i}`).join(",")}}`;
		const nested = wide.repeat(3); // 8^3 = 512 words
		const out = expandBraces(nested);
		expect(out).not.toBe(nested);
		expect(out.split(" ").length).toBe(512);
	});
});
