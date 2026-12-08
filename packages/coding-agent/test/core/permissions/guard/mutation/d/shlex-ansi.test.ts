// Mutation tests targeting src/core/permissions/guard/shlex.ts and ansi-c.ts: POSIX words and ANSI-C quoting.
import { describe, expect, it } from "vitest";
import { expandAnsiCQuotes, readAnsiCQuoted } from "../../../../../../src/core/permissions/guard/ansi-c.ts";
import { QUOTED_PUNCT, ShlexError, shlexSplit } from "../../../../../../src/core/permissions/guard/shlex.ts";

describe("shlexSplit basic words", () => {
	it("splits on whitespace", () => {
		expect(shlexSplit("a b c", true)).toEqual(["a", "b", "c"]);
		expect(shlexSplit("  a\tb  ", true)).toEqual(["a", "b"]);
		expect(shlexSplit("a\rb\nc", true)).toEqual(["a", "b", "c"]);
		expect(shlexSplit("", true)).toEqual([]);
		expect(shlexSplit("   ", true)).toEqual([]);
	});

	it("single quotes keep spaces and are literal", () => {
		expect(shlexSplit("a 'b c' d", true)).toEqual(["a", "b c", "d"]);
		expect(shlexSplit("'a\\b'", true)).toEqual(["a\\b"]);
	});

	it("double quotes keep spaces and process backslash before quote or backslash", () => {
		expect(shlexSplit('a "b c" d', true)).toEqual(["a", "b c", "d"]);
		expect(shlexSplit('"a\\"b"', true)).toEqual(['a"b']);
		expect(shlexSplit('"a\\\\b"', true)).toEqual(["a\\b"]);
	});

	it("a backslash inside double quotes before another character is kept", () => {
		expect(shlexSplit('"a\\nb"', true)).toEqual(["a\\nb"]);
		expect(shlexSplit('"a\\xb"', true)).toEqual(["a\\xb"]);
	});

	it("an unquoted backslash escapes the next character", () => {
		expect(shlexSplit("a\\ b", true)).toEqual(["a b"]);
		expect(shlexSplit("a\\\\b", true)).toEqual(["a\\b"]);
		expect(shlexSplit("\\;", true)).toEqual([`${QUOTED_PUNCT};`]);
	});

	it("adjacent quoted and unquoted parts join in one word", () => {
		expect(shlexSplit("a'b'c", true)).toEqual(["abc"]);
		expect(shlexSplit('x"y"z', true)).toEqual(["xyz"]);
	});

	it("an empty quoted word is a token", () => {
		expect(shlexSplit("a '' b", true)).toEqual(["a", "", "b"]);
		expect(shlexSplit('a "" b', true)).toEqual(["a", "", "b"]);
	});

	it("unclosed quotes and trailing escapes raise ShlexError", () => {
		expect(() => shlexSplit("'abc", true)).toThrow(ShlexError);
		expect(() => shlexSplit('"abc', true)).toThrow(ShlexError);
		expect(() => shlexSplit("abc\\", true)).toThrow(ShlexError);
	});
});

describe("shlexSplit punctuation", () => {
	it("punctuation runs become tokens of their own", () => {
		expect(shlexSplit("a;b", true)).toEqual(["a", ";", "b"]);
		expect(shlexSplit("a&&b", true)).toEqual(["a", "&&", "b"]);
		expect(shlexSplit("a|b", true)).toEqual(["a", "|", "b"]);
		expect(shlexSplit("a();b", true)).toEqual(["a", "();", "b"]);
		expect(shlexSplit("a||b", true)).toEqual(["a", "||", "b"]);
	});

	it("without punctuation mode parens stay inside words", () => {
		expect(shlexSplit("a;b", false)).toEqual(["a;b"]);
		expect(shlexSplit("a(b)", false)).toEqual(["a(b)"]);
	});

	it("punctuation after a word starts a new token", () => {
		expect(shlexSplit("ab;cd", true)).toEqual(["ab", ";", "cd"]);
	});

	it("whitespace after a punctuation run ends it", () => {
		expect(shlexSplit("; a", true)).toEqual([";", "a"]);
		expect(shlexSplit(";;a", true)).toEqual([";;", "a"]);
	});

	it("quoted punctuation is marked literal", () => {
		expect(shlexSplit("';'", true)).toEqual([`${QUOTED_PUNCT};`]);
		expect(shlexSplit('"|"', true)).toEqual([`${QUOTED_PUNCT}|`]);
		expect(shlexSplit("'&&'", true)).toEqual([`${QUOTED_PUNCT}&&`]);
	});

	it("a word mixing letters and punctuation is not marked", () => {
		expect(shlexSplit("'a;'", true)).toEqual(["a;"]);
		expect(shlexSplit("a';'", true)).toEqual(["a;"]);
	});

	it("unquoted punctuation is not marked", () => {
		expect(shlexSplit(";", true)).toEqual([";"]);
	});
});

describe("shlexSplit dollar quoting", () => {
	it("$'...' decodes ANSI-C quoting", () => {
		expect(shlexSplit("$'a\\nb'", true)).toEqual(["a\nb"]);
		expect(shlexSplit("x$'\\x41'y", true)).toEqual(["xAy"]);
	});

	it("$'...' unclosed raises ShlexError", () => {
		expect(() => shlexSplit("$'abc", true)).toThrow(ShlexError);
	});

	it('$"..." drops the dollar and reads a double-quoted word', () => {
		expect(shlexSplit('$"abc"', true)).toEqual(["abc"]);
		expect(shlexSplit('x$"a b"y', true)).toEqual(["xa by"]);
	});

	it("a $ before other characters is a plain character", () => {
		expect(shlexSplit("$x", true)).toEqual(["$x"]);
		expect(shlexSplit("a$", true)).toEqual(["a$"]);
	});

	it("a $' word is literal for punctuation marking", () => {
		expect(shlexSplit("$'\\x3b'", true)).toEqual([`${QUOTED_PUNCT};`]);
	});
});

describe("readAnsiCQuoted", () => {
	it("reads simple text up to the closing quote", () => {
		expect(readAnsiCQuoted("abc'", 0)).toEqual({ value: "abc", end: 4 });
	});

	it("decodes simple escapes", () => {
		expect(readAnsiCQuoted("\\n'", 0)?.value).toBe("\n");
		expect(readAnsiCQuoted("\\t'", 0)?.value).toBe("\t");
		expect(readAnsiCQuoted("\\r'", 0)?.value).toBe("\r");
		expect(readAnsiCQuoted("\\a'", 0)?.value).toBe("");
		expect(readAnsiCQuoted("\\e'", 0)?.value).toBe("");
		expect(readAnsiCQuoted("\\E'", 0)?.value).toBe("");
		expect(readAnsiCQuoted("\\\\'", 0)?.value).toBe("\\");
		expect(readAnsiCQuoted("\\''", 0)?.value).toBe("'");
		expect(readAnsiCQuoted("\\\"'", 0)?.value).toBe('"');
		expect(readAnsiCQuoted("\\?'", 0)?.value).toBe("?");
		expect(readAnsiCQuoted("\\b'", 0)?.value).toBe("\b");
		expect(readAnsiCQuoted("\\f'", 0)?.value).toBe("\f");
		expect(readAnsiCQuoted("\\v'", 0)?.value).toBe("\v");
	});

	it("decodes hex bytes", () => {
		expect(readAnsiCQuoted("\\x41'", 0)?.value).toBe("A");
		expect(readAnsiCQuoted("\\x41x'", 0)?.value).toBe("Ax");
		expect(readAnsiCQuoted("\\x4'", 0)?.value).toBe("");
	});

	it("a hex escape without digits is literal", () => {
		expect(readAnsiCQuoted("\\xz'", 0)?.value).toBe("\\xz");
		expect(readAnsiCQuoted("\\xzg'", 0)?.value).toBe("\\xzg");
	});

	it("decodes unicode escapes", () => {
		expect(readAnsiCQuoted("\\u0041'", 0)?.value).toBe("A");
		expect(readAnsiCQuoted("\\U00000041'", 0)?.value).toBe("A");
		expect(readAnsiCQuoted("\\u00e9'", 0)?.value).toBe("é");
	});

	it("an invalid unicode escape stays literal", () => {
		expect(readAnsiCQuoted("\\uzzzz'", 0)?.value).toBe("\\uzzzz");
		expect(readAnsiCQuoted("\\U00110000'", 0)?.value).toBe("\\U00110000");
	});

	it("decodes control-character escapes", () => {
		expect(readAnsiCQuoted("\\ca'", 0)?.value).toBe("");
		expect(readAnsiCQuoted("\\c['", 0)?.value).toBe("");
	});

	it("decodes octal escapes", () => {
		expect(readAnsiCQuoted("\\101'", 0)?.value).toBe("A");
		expect(readAnsiCQuoted("\\0'", 0)?.value).toBe("");
		expect(readAnsiCQuoted("\\1010'", 0)?.value).toBe("A0");
	});

	it("an unknown escape keeps the backslash", () => {
		expect(readAnsiCQuoted("\\q'", 0)?.value).toBe("\\q");
		expect(readAnsiCQuoted("\\8'", 0)?.value).toBe("\\8");
		expect(readAnsiCQuoted("\\9'", 0)?.value).toBe("\\9");
	});

	it("an unclosed quote returns undefined", () => {
		expect(readAnsiCQuoted("abc", 0)).toBeUndefined();
		expect(readAnsiCQuoted("abc\\", 0)).toBeUndefined();
	});

	it("a NUL escape cuts the word", () => {
		expect(readAnsiCQuoted("ab\\x00cd'", 0)?.value).toBe("ab");
		expect(readAnsiCQuoted("ab\\x00cd\\x41'", 0)?.value).toBe("ab");
		expect(readAnsiCQuoted("\\000ab'", 0)?.value).toBe("");
	});

	it("text after the NUL is dropped but scanning continues", () => {
		const r = readAnsiCQuoted("a\\x00bc'", 0);
		expect(r?.value).toBe("a");
		expect(r?.end).toBe(8);
	});
});

describe("expandAnsiCQuotes", () => {
	it("rewrites $'...' into single quotes", () => {
		expect(expandAnsiCQuotes("echo $'abc'")).toBe("echo 'abc'");
		expect(expandAnsiCQuotes("rm $'-rf' /")).toBe("rm '-rf' /");
	});

	it("decodes escapes inside $'...'", () => {
		expect(expandAnsiCQuotes("echo $'\\x41'")).toBe("echo 'A'");
		expect(expandAnsiCQuotes("echo $'a\\nb'")).toBe("echo 'a\nb'");
	});

	it("escapes single quotes of the decoded value", () => {
		expect(expandAnsiCQuotes("echo $'a\\'b'")).toBe("echo 'a'\\''b'");
	});

	it('rewrites $"..." into plain double quotes', () => {
		expect(expandAnsiCQuotes('echo $"abc"')).toBe('echo "abc"');
	});

	it("leaves $' inside single quotes alone", () => {
		expect(expandAnsiCQuotes("echo '$'a'")).toBe("echo '$'a'");
	});

	it("leaves $' inside double quotes alone", () => {
		expect(expandAnsiCQuotes("echo \"$'a'\"")).toBe("echo \"$'a'\"");
	});

	it("leaves an escaped $' alone", () => {
		expect(expandAnsiCQuotes("echo \\$'a'")).toBe("echo \\$'a'");
	});

	it("leaves an unclosed $' for the tokenizer", () => {
		expect(expandAnsiCQuotes("echo $'abc")).toBe("echo $'abc");
	});

	it("returns input without dollar quotes unchanged", () => {
		expect(expandAnsiCQuotes("echo hi")).toBe("echo hi");
		expect(expandAnsiCQuotes("echo $x")).toBe("echo $x");
	});

	it("a closed quote re-enables rewriting", () => {
		expect(expandAnsiCQuotes("'a' $'x'")).toBe("'a' 'x'");
	});
});

describe("ansi-c mutation targeting", () => {
	it("\\u consumes at most 4 digits and \\U at most 8", () => {
		expect(readAnsiCQuoted("\\u000141'", 0)?.value).toBe("\u000141");
		expect(readAnsiCQuoted("\\U00000041x'", 0)?.value).toBe("Ax");
		expect(readAnsiCQuoted("\\u0041f'", 0)?.value).toBe("Af");
	});

	it("the boundary code point U+10FFFF decodes", () => {
		expect(readAnsiCQuoted("\\U0010ffff'", 0)?.value).toBe("\u{10ffff}");
		expect(readAnsiCQuoted("\\U0010ffffx'", 0)?.value).toBe("\u{10ffff}x");
	});

	it("\\c at the end of input is unclosed", () => {
		expect(readAnsiCQuoted("ab\\c", 0)).toBeUndefined();
	});

	it("a \\c control escape consumes exactly one character", () => {
		expect(readAnsiCQuoted("\\caX'", 0)?.value).toBe("X");
	});

	it("a hex escape consumes at most two digits", () => {
		expect(readAnsiCQuoted("\\x414'", 0)?.value).toBe("A4");
	});
});

describe("expandAnsiCQuotes mutation targeting", () => {
	it("a quote closed right before $' re-enables rewriting", () => {
		expect(expandAnsiCQuotes("'a'$'x'")).toBe("'a''x'");
		expect(expandAnsiCQuotes("\"a\"$'x'")).toBe("\"a\"'x'");
	});

	it("a quote closed with a gap before $' re-enables rewriting", () => {
		expect(expandAnsiCQuotes("'ab'  $'x'")).toBe("'ab'  'x'");
	});

	it("a double quote closed right before $' re-enables rewriting", () => {
		expect(expandAnsiCQuotes("\"ab\"$'x'")).toBe("\"ab\"'x'");
	});

	it("text after a rewritten $' keeps scanning", () => {
		expect(expandAnsiCQuotes("$'a' $'b'")).toBe("'a' 'b'");
	});

	it('a $" word after a closed quote is rewritten', () => {
		expect(expandAnsiCQuotes("x'y'$\"a\"")).toBe("x'y'\"a\"");
	});

	it("an escaped quote does not open quoting", () => {
		expect(expandAnsiCQuotes("\\' $'x'")).toBe("\\' 'x'");
	});
});

describe("expandAnsiCQuotes bare dollars", () => {
	it("a bare $x is kept when a dollar quote is present", () => {
		expect(expandAnsiCQuotes("echo $'a' $x")).toBe("echo 'a' $x");
		expect(expandAnsiCQuotes('echo $"a" $y')).toBe('echo "a" $y');
	});

	it("a $ at the end is kept", () => {
		expect(expandAnsiCQuotes("echo $'a' x$")).toBe("echo 'a' x$");
	});

	it("a double quote inside double quotes after $' rewriting", () => {
		expect(expandAnsiCQuotes("\"a'b\" $'x'")).toBe("\"a'b\" 'x'");
	});
});
