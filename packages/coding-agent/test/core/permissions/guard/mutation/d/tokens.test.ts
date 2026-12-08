// Mutation tests targeting src/core/permissions/guard/lex/tokens.ts: continuations, tokenize, flags, longOpt, strip.
import { describe, expect, it } from "vitest";
import {
	joinContinuations,
	longOpt,
	shortFlags,
	stripSpaceTab,
	tokenize,
} from "../../../../../../src/core/permissions/guard/lex/tokens.ts";

describe("joinContinuations", () => {
	it("joins a backslash-newline outside quotes", () => {
		expect(joinContinuations("echo a\\\nb")).toBe("echo ab");
		expect(joinContinuations("a\\\n")).toBe("a");
		expect(joinContinuations("a\\\nb\\\nc")).toBe("abc");
	});

	it("keeps a backslash-newline inside single quotes", () => {
		expect(joinContinuations("echo 'a\\\nb'")).toBe("echo 'a\\\nb'");
	});

	it("removes a backslash-newline inside double quotes", () => {
		expect(joinContinuations('echo "a\\\nb"')).toBe('echo "ab"');
	});

	it("keeps a backslash before other characters", () => {
		expect(joinContinuations("a\\tb")).toBe("a\\tb");
		expect(joinContinuations("a\\\\b")).toBe("a\\\\b");
	});

	it("keeps a trailing backslash", () => {
		expect(joinContinuations("a\\")).toBe("a\\");
	});

	it("a closed single quote re-enables joining", () => {
		expect(joinContinuations("'x\\\ny'z\\\nw")).toBe("'x\\\ny'zw");
	});

	it("a double quote closed re-enables joining", () => {
		expect(joinContinuations('"x"\\\ny')).toBe('"x"y');
	});

	it("a single quote inside double quotes is literal", () => {
		expect(joinContinuations('"\'\\\nx"')).toBe('"\'x"');
	});
});

describe("tokenize", () => {
	it("splits plain words", () => {
		expect(tokenize("ls -l /tmp")).toEqual(["ls", "-l", "/tmp"]);
		expect(tokenize("echo hi")).toEqual(["echo", "hi"]);
	});

	it("turns newlines into separators", () => {
		expect(tokenize("ls\npwd")).toEqual(["ls", ";", "pwd"]);
		expect(tokenize("ls\n\npwd")).toEqual(["ls", ";", ";", "pwd"]);
	});

	it("keeps newlines inside quotes as word text", () => {
		expect(tokenize("echo 'a\nb'")).toEqual(["echo", "a\nb"]);
		expect(tokenize('echo "a\nb"')).toEqual(["echo", "a\nb"]);
	});

	it("splits punctuation runs into tokens", () => {
		expect(tokenize("a;b")).toEqual(["a", ";", "b"]);
		expect(tokenize("a&&b")).toEqual(["a", "&&", "b"]);
		expect(tokenize("a|b")).toEqual(["a", "|", "b"]);
	});

	it("cuts glued parentheses off operators", () => {
		expect(tokenize("(ls);pwd")).toEqual(["(", "ls", ")", ";", "pwd"]);
		expect(tokenize(")&&")).toEqual([")", "&&"]);
		expect(tokenize(";)")).toEqual([";", ")"]);
	});

	it("a lone punctuation token stays whole", () => {
		expect(tokenize("||")).toEqual(["||"]);
		expect(tokenize("a || b")).toEqual(["a", "||", "b"]);
	});

	it("keeps glued punctuation without parentheses unsplit", () => {
		expect(tokenize(";&")).toEqual([";&"]);
	});

	it("expands braces before splitting", () => {
		expect(tokenize("echo {a,b}")).toEqual(["echo", "a", "b"]);
	});

	it("falls back to a rough cut on unbalanced quotes", () => {
		expect(tokenize("echo 'unclosed;here")).toEqual(["echo", "'unclosed", ";", "here"]);
		expect(tokenize("echo 'unclosed\nnext|x")).toEqual(["echo", "'unclosed", ";", "next", "|", "x"]);
	});

	it("handles quoted words", () => {
		expect(tokenize("echo 'a b' c")).toEqual(["echo", "a b", "c"]);
		expect(tokenize('echo "a b" c')).toEqual(["echo", "a b", "c"]);
	});

	it("handles escaped characters", () => {
		expect(tokenize("echo a\\ b")).toEqual(["echo", "a b"]);
	});
});

describe("shortFlags", () => {
	it("keeps long flags whole", () => {
		expect([...shortFlags(["--verbose"])]).toEqual(["--verbose"]);
		expect([...shortFlags(["--output=/x"])]).toEqual(["--output=/x"]);
	});

	it("splits bundled short flags", () => {
		expect([...shortFlags(["-abc"])]).toEqual(["-a", "-b", "-c"]);
		expect([...shortFlags(["-rf"])]).toEqual(["-r", "-f"]);
	});

	it("ignores non-flags and a lone dash", () => {
		expect([...shortFlags(["file", "-", "x"])]).toEqual([]);
		expect(shortFlags([]).size).toBe(0);
	});
});

describe("longOpt", () => {
	it("matches an exact long option", () => {
		expect(longOpt(new Set(["--recursive"]), "--recursive")).toBe(true);
	});

	it("matches a unique abbreviation of three or more characters", () => {
		expect(longOpt(new Set(["--rec"]), "--recursive")).toBe(true);
		expect(longOpt(new Set(["--r"]), "--recursive")).toBe(true);
		expect(longOpt(new Set(["--"]), "--recursive")).toBe(false);
	});

	it("matches before the = of a value", () => {
		expect(longOpt(new Set(["--out=/x"]), "--output")).toBe(true);
		expect(longOpt(new Set(["--output=/x"]), "--output")).toBe(true);
	});

	it("rejects short flags and non-prefixes", () => {
		expect(longOpt(new Set(["-r"]), "--recursive")).toBe(false);
		expect(longOpt(new Set(["--other"]), "--recursive")).toBe(false);
		expect(longOpt(new Set(), "--recursive")).toBe(false);
	});
});

describe("stripSpaceTab", () => {
	it("strips spaces and tabs from both ends", () => {
		expect(stripSpaceTab("  hi  ")).toBe("hi");
		expect(stripSpaceTab("\t\thi\t")).toBe("hi");
		expect(stripSpaceTab(" \t hi \t ")).toBe("hi");
	});

	it("keeps inner whitespace and other characters", () => {
		expect(stripSpaceTab("a b")).toBe("a b");
		expect(stripSpaceTab("  a\nb  ")).toBe("a\nb");
		expect(stripSpaceTab("\nhi\n")).toBe("\nhi\n");
	});

	it("handles empty and all-whitespace input", () => {
		expect(stripSpaceTab("")).toBe("");
		expect(stripSpaceTab("   ")).toBe("");
		expect(stripSpaceTab("\t\t")).toBe("");
	});
});

describe("joinContinuations mutation targeting", () => {
	it("a single quote after a closed double quote starts single quoting", () => {
		expect(joinContinuations("\"a\" 'x\\\ny'")).toBe("\"a\" 'x\\\ny'");
	});

	it("a double quote inside single quotes does not close them", () => {
		expect(joinContinuations("'a\"b' \\\nend")).toBe("'a\"b' end");
	});

	it("a backslash-newline inside single quotes is kept even after a double-quoted stretch", () => {
		expect(joinContinuations("\"q\"'a\\\nb'")).toBe("\"q\"'a\\\nb'");
	});

	it("an escaped backslash before a newline is not a continuation", () => {
		expect(joinContinuations("a\\\\\nb")).toBe("a\\\\\nb");
	});

	it("a closed quote lets a later quoted stretch keep its backslash-newline", () => {
		expect(joinContinuations("'a' 'x\\\ny'")).toBe("'a' 'x\\\ny'");
		expect(joinContinuations("\"a\" 'x\\\ny'")).toBe("\"a\" 'x\\\ny'");
		expect(joinContinuations("\"q\"'a\\\nb' 'x\\\ny'")).toBe("\"q\"'a\\\nb' 'x\\\ny'");
	});

	it("an escaped quote does not open quoting", () => {
		expect(joinContinuations("\\'x\\\ny")).toBe("\\'xy");
	});

	it("stripSpaceTab boundaries", () => {
		expect(stripSpaceTab("x")).toBe("x");
		expect(stripSpaceTab(" x")).toBe("x");
		expect(stripSpaceTab("x ")).toBe("x");
		expect(stripSpaceTab(" ")).toBe("");
		expect(stripSpaceTab("\tx\t")).toBe("x");
	});
});

describe("tokenize quote closing across newlines", () => {
	it("a newline after a closed double quote separates commands", () => {
		expect(tokenize('echo "ab"\nls')).toEqual(["echo", "ab", ";", "ls"]);
	});

	it("a backslash inside double quotes copies the next character verbatim", () => {
		expect(tokenize('echo "a\\nb"')).toEqual(["echo", "a\\nb"]);
	});
});

describe("tokenize escaped quotes and longOpt", () => {
	it("an escaped double quote does not close the quoting", () => {
		expect(tokenize('echo "a\\"\nb" ls')).toEqual(["echo", 'a"\nb', "ls"]);
	});

	it("a long option abbreviated by a unique prefix matches", () => {
		expect(longOpt(new Set(["--rec"]), "--recursive")).toBe(true);
		expect(longOpt(new Set(["-r", "--rec"]), "--recursive")).toBe(true);
	});
});

describe("tokenize backslash-quote boundary", () => {
	it("an escaped quote inside double quotes does not close them before the real closing quote", () => {
		expect(tokenize('"\\""\n')).toEqual(['"', ";"]);
	});
	it("a backslash inside single quotes escapes nothing, so the newline after them still separates", () => {
		expect(tokenize("echo 'a\\'\nrm x")).toEqual(["echo", "a\\", ";", "rm", "x"]);
	});
});
