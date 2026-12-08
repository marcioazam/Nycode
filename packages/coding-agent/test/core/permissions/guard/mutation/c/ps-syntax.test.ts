// Mutation tests targeting src/core/permissions/guard/ps/syntax.ts: exact tokens, names and parameter parsing.
import { describe, expect, it } from "vitest";
import {
	cmdletName,
	isAssignOp,
	isCallOperator,
	isParamPrefix,
	isSwitchEnabled,
	parseParam,
	scanBalanced,
	splitPsSegments,
	stripQuotes,
	tokenizePs,
	words,
} from "../../../../../../src/core/permissions/guard/ps/syntax.ts";

type Simple = [string, string, string?, boolean?];
const simple = (cmd: string): { tokens: Simple[]; inners: string[] } => {
	const { tokens, inners } = tokenizePs(cmd);
	return {
		tokens: tokens.map((t) => (t.kind === "sep" ? ["sep", t.value] : ["word", t.value, t.raw, t.quoted])),
		inners,
	};
};
const word = (value: string, raw = value, quoted = false): Simple[] => [["word", value, raw, quoted]];
const sep = (value: string): Simple => ["sep", value];

describe("tokenizePs words and separators", () => {
	it("splits plain words on whitespace", () => {
		expect(simple("Get-Content file.txt").tokens).toEqual([...word("Get-Content"), ...word("file.txt")]);
		expect(simple("a  b\tc").tokens).toEqual([...word("a"), ...word("b"), ...word("c")]);
		expect(simple("").tokens).toEqual([]);
	});

	it("reads the separators", () => {
		expect(simple("a;b|c&&d||e").tokens).toEqual([
			...word("a"),
			sep(";"),
			...word("b"),
			sep("|"),
			...word("c"),
			sep("&&"),
			...word("d"),
			sep("||"),
			...word("e"),
		]);
	});

	it("treats a newline as a statement separator", () => {
		expect(simple("a\nb").tokens).toEqual([...word("a"), sep(";"), ...word("b")]);
		expect(simple("a\r\nb").tokens).toEqual([...word("a"), sep(";"), ...word("b")]);
	});

	it("drops line continuations", () => {
		expect(simple("a`\nb").tokens).toEqual([...word("ab")]);
		expect(simple("a`\r\nb").tokens).toEqual([...word("ab")]);
	});

	it("drops comments", () => {
		expect(simple("a <# block #> b").tokens).toEqual([...word("a"), ...word("b")]);
		expect(simple("a <# unclosed").tokens).toEqual([...word("a")]);
		expect(simple("a # rest").tokens).toEqual([...word("a")]);
		expect(simple("# full\nb").tokens).toEqual([sep(";"), ...word("b")]);
		expect(simple("a#notcomment").tokens).toEqual([...word("a#notcomment")]);
	});
});

describe("tokenizePs quotes", () => {
	it("reads single quotes with doubled-quote escapes", () => {
		expect(simple("'it''s'").tokens).toEqual([["word", "it's", "'it''s'", true]]);
		expect(simple("'plain'").tokens).toEqual([["word", "plain", "'plain'", true]]);
		expect(simple("x'part'").tokens.length).toBe(1);
	});

	it("reads double quotes with backtick escapes", () => {
		expect(simple('"a`nb"').tokens).toEqual([["word", "a\nb", '"a`nb"', true]]);
		expect(simple('"a`tb`0x"').tokens).toEqual([["word", "a\tb\0x", '"a`tb`0x"', true]]);
		expect(simple('"a`xb"').tokens).toEqual([["word", "axb", '"a`xb"', true]]);
		expect(simple('"q""q"').tokens).toEqual([["word", 'q"q', '"q""q"', true]]);
	});

	it("keeps a backtick escape outside quotes", () => {
		expect(simple("a` b").tokens).toEqual([["word", "a b", "a` b", false]]);
		expect(simple("a`$b").tokens).toEqual([["word", "a$b", "a`$b", false]]);
	});

	it("collects subexpressions of expandable strings", () => {
		const out = simple('"a$(x)b"');
		expect(out.tokens).toEqual([["word", "a$(x)b", '"a$(x)b"', true]]);
		expect(out.inners).toEqual(["x"]);
	});

	it("collects bare subexpression groups", () => {
		const out = simple("$(x)");
		expect(out.inners).toEqual(["x"]);
		expect(simple("$(a(b)c)").inners).toEqual(["a(b)c"]);
	});

	it("does not collect subexpressions of single-quoted strings", () => {
		expect(simple("'a$(x)b'").inners).toEqual([]);
	});
});

describe("tokenizePs groups, here-strings and assignments", () => {
	it("keeps balanced groups inside one word", () => {
		const out = simple('Remove-Item("/")');
		expect(out.tokens).toEqual([...word("Remove-Item"), ...word('("/")')]);
		expect(out.inners).toEqual(['"/"']);
	});

	it("keeps script blocks", () => {
		const out = simple("& { x }");
		expect(out.inners).toEqual([" x "]);
	});

	it("reads here-strings", () => {
		const out = simple("@'\nbody\n'@");
		expect(out.tokens).toEqual([["word", "body", "@'\nbody\n'@", true]]);
		const dq = simple('@"\nbody $x\n"@');
		expect(dq.tokens).toEqual([["word", "body $x", '@"\nbody $x\n"@', true]]);
		expect(simple("@'not-here").tokens).not.toEqual([]);
	});

	it("collects subexpressions of expandable here-strings", () => {
		expect(simple('@"\n$(x)\n"@').inners).toEqual(["x"]);
		expect(simple("@'\n$(x)\n'@").inners).toEqual([]);
	});

	it("splits attached assignments into three words", () => {
		expect(simple("$x=Get-Content y").tokens).toEqual([
			...word("$x"),
			...word("="),
			...word("Get-Content"),
			...word("y"),
		]);
		// biome-ignore lint/suspicious/noTemplateCurlyInString: literal PowerShell variable syntax in test input
		expect(simple("${x y}+=z").tokens.slice(0, 2)).toEqual([...word("${x y}"), ...word("+=")]);
	});

	it("reads call operators as bare words", () => {
		expect(simple("&'Remove-Item' x").tokens).toEqual([
			...word("&"),
			["word", "Remove-Item", "'Remove-Item'", true],
			...word("x"),
		]);
	});
});

describe("splitPsSegments", () => {
	it("splits at separators and marks piped segments", () => {
		const { tokens } = tokenizePs("a b | c ; d && e");
		const segments = splitPsSegments(tokens).map(([ws, piped]) => [ws.map((w) => w.value).join(" "), piped]);
		expect(segments).toEqual([
			["a b", false],
			["c", true],
			["d", false],
			["e", false],
		]);
	});

	it("skips empty segments", () => {
		const { tokens } = tokenizePs(";;a;;");
		expect(splitPsSegments(tokens).length).toBe(1);
		expect(splitPsSegments([])).toEqual([]);
	});
});

describe("cmdletName", () => {
	it("strips module prefixes, directories and .exe", () => {
		expect(cmdletName("Get-Content")).toBe("get-content");
		expect(cmdletName("Microsoft.PowerShell.Management\\Remove-Item")).toBe("remove-item");
		expect(cmdletName("curl.exe")).toBe("curl");
		expect(cmdletName("C:\\tools\\Curl.EXE")).toBe("curl");
		expect(cmdletName("/usr/bin/curl")).toBe("curl");
		expect(cmdletName("CURL.EXE")).toBe("curl");
		expect(cmdletName("noext")).toBe("noext");
	});
});

describe("parseParam and helpers", () => {
	it("parses names and attached values", () => {
		expect(parseParam({ kind: "word", value: "-Recurse", raw: "-Recurse", quoted: false, quote: "" })).toEqual({
			name: "-recurse",
			attached: undefined,
		});
		expect(parseParam({ kind: "word", value: "-Path:/x", raw: "-Path:/x", quoted: false, quote: "" })).toEqual({
			name: "-path",
			attached: "/x",
		});
	});

	it("rejects non-parameters", () => {
		expect(parseParam({ kind: "word", value: "-", raw: "-", quoted: false, quote: "" })).toBeUndefined();
		expect(parseParam({ kind: "word", value: "x", raw: "x", quoted: false, quote: "" })).toBeUndefined();
		expect(parseParam({ kind: "word", value: "-x", raw: "'-x'", quoted: true, quote: "'" })).toBeUndefined();
	});

	it("matches parameter prefixes with a minimum length", () => {
		expect(isParamPrefix("-rec", "-recurse", 2)).toBe(true);
		expect(isParamPrefix("-r", "-recurse", 3)).toBe(false);
		expect(isParamPrefix("-recursex", "-recurse", 2)).toBe(false);
		expect(isParamPrefix("-recurse", "-recurse", 2)).toBe(true);
	});

	it("reads switch values", () => {
		expect(isSwitchEnabled(undefined)).toBe(true);
		expect(isSwitchEnabled("$false")).toBe(false);
		expect(isSwitchEnabled("false")).toBe(false);
		expect(isSwitchEnabled("0")).toBe(false);
		expect(isSwitchEnabled("$true")).toBe(true);
		expect(isSwitchEnabled("1")).toBe(true);
		expect(isSwitchEnabled(" False ")).toBe(false);
	});

	it("reads assignment and call operators only unquoted", () => {
		const bare = (value: string, quoted = false) => ({
			kind: "word" as const,
			value,
			raw: value,
			quoted,
			quote: "" as const,
		});
		expect(isAssignOp(bare("="))).toBe(true);
		expect(isAssignOp(bare("+="))).toBe(true);
		expect(isAssignOp(bare("-="))).toBe(false);
		expect(isAssignOp(bare("=", true))).toBe(false);
		expect(isCallOperator(bare("&"))).toBe(true);
		expect(isCallOperator(bare("."))).toBe(true);
		expect(isCallOperator(bare("&", true))).toBe(false);
		expect(isCallOperator(bare("x"))).toBe(false);
	});
});

describe("scanBalanced, stripQuotes and words", () => {
	it("scans balanced groups honoring quotes", () => {
		expect(scanBalanced("(a(b)c)d", 0, "(", ")")).toEqual([7, "a(b)c"]);
		expect(scanBalanced("(')')x", 0, "(", ")")).toEqual([5, "')'"]);
		expect(scanBalanced("('a''b')x", 0, "(", ")")).toEqual([8, "'a''b'"]);
		expect(scanBalanced('("`")x', 0, "(", ")")).toEqual([6, '"`")x']);
		expect(scanBalanced("(unclosed", 0, "(", ")")).toEqual([9, "unclosed"]);
	});

	it("strips quotes and parens", () => {
		expect(stripQuotes("'x'")).toBe("x");
		expect(stripQuotes('"x"')).toBe("x");
		expect(stripQuotes("(x)")).toBe("x");
		expect(stripQuotes("((x))")).toBe("x");
		expect(stripQuotes("('x')")).toBe("x");
		expect(stripQuotes("x")).toBe("x");
		expect(stripQuotes("'x")).toBe("'x");
		expect(stripQuotes("''")).toBe("");
		expect(stripQuotes("(")).toBe("(");
	});

	it("builds word sets", () => {
		expect(words("a b c")).toEqual(new Set(["a", "b", "c"]));
		expect(words("")).toEqual(new Set([""]));
	});
});

describe("tokenizePs deep behavior", () => {
	it("escapes quotes and dollars inside double quotes", () => {
		expect(simple('"a`"b"').tokens).toEqual([["word", 'a"b', '"a`"b"', true]]);
		expect(simple('"`$x"').tokens).toEqual([["word", "$x", '"`$x"', true]]);
		expect(simple("a`").tokens).toEqual([["word", "a`", "a`", false]]);
	});

	it("reads unterminated strings to the end", () => {
		expect(simple("'unclosed").tokens).toEqual([["word", "unclosed", "'unclosed", true]]);
		expect(simple('"unclosed').tokens).toEqual([["word", "unclosed", '"unclosed', true]]);
	});

	it("collects every subexpression but not escaped ones", () => {
		expect(simple('"$(a)$(b)"').inners).toEqual(["a", "b"]);
		expect(simple('"`$(x)"').inners).toEqual([]);
	});

	it("splits assignments only at statement start", () => {
		expect(simple("$x=").tokens).toEqual([...word("$x"), ...word("=")]);
		expect(simple("$x+=y").tokens).toEqual([...word("$x"), ...word("+="), ...word("y")]);
		// biome-ignore lint/suspicious/noTemplateCurlyInString: literal PowerShell variable syntax in test input
		expect(simple("${a b}=c").tokens).toEqual([...word("${a b}"), ...word("="), ...word("c")]);
		expect(simple("a;$x=1").tokens).toEqual([...word("a"), sep(";"), ...word("$x"), ...word("="), ...word("1")]);
		expect(simple("x $y=1").tokens).toEqual([...word("x"), ...word("$y=1")]);
	});

	it("reads the dot call operator before a quote", () => {
		expect(simple(".'x'").tokens).toEqual([...word("."), ["word", "x", "'x'", true]]);
		expect(simple(". x").tokens).toEqual([...word("."), ...word("x")]);
		expect(simple("& x").tokens).toEqual([...word("&"), ...word("x")]);
		expect(simple("a&b").tokens).toEqual([...word("a&b")]);
	});

	it("keeps mixed-quote words unquoted", () => {
		expect(simple("x'y'").tokens).toEqual([["word", "xy", "x'y'", false]]);
		expect(simple("'a' 'b'").tokens).toEqual([
			["word", "a", "'a'", true],
			["word", "b", "'b'", true],
		]);
	});

	it("splits a command name from an attached group", () => {
		expect(simple("x(a)").tokens).toEqual([...word("x"), ...word("(a)")]);
		expect(simple("(a)").tokens).toEqual([...word("(a)")]);
		expect(simple("{x}").tokens).toEqual([...word("{x}")]);
		expect(simple("$(x)y").tokens).toEqual([...word("$(x)y")]);
		expect(simple("$ (x)").tokens).toEqual([...word("$"), ...word("(x)")]);
	});

	it("reads empty strings and doubled quotes", () => {
		expect(simple('""').tokens).toEqual([["word", "", '""', true]]);
		expect(simple("''").tokens).toEqual([["word", "", "''", true]]);
		expect(simple('"a""b"').tokens).toEqual([["word", 'a"b', '"a""b"', true]]);
	});

	it("continues after a here-string", () => {
		expect(simple("@'\nab\n'@ rest").tokens).toEqual([
			["word", "ab", "@'\nab\n'@", true],
			["word", "rest", "rest", false],
		]);
	});
});

describe("tokenizePs here-string and comment edges", () => {
	it("needs the closing quote at a line start", () => {
		expect(simple("@'\nab'@").tokens).toEqual([["word", "ab'@", "@'\nab'@", true]]);
		expect(simple("@'\nab").tokens).toEqual([["word", "ab", "@'\nab", true]]);
		expect(simple('"a`"').tokens).not.toEqual([]);
	});

	it("needs a newline right after the opener", () => {
		expect(simple("@'x\nab\n'@").tokens).toEqual([["word", "@x\nab\n@", "@'x\nab\n'@", false]]);
		expect(simple("x@'\nab\n'@").tokens).toEqual([["word", "x@\nab\n@", "x@'\nab\n'@", false]]);
	});

	it("strips the carriage return of a crlf body end", () => {
		expect(simple("@'\r\nab\r\n'@").tokens).toEqual([["word", "ab", "@'\r\nab\r\n'@", true]]);
	});

	it("reads backticks outside quotes as escapes", () => {
		expect(simple("`a").tokens).toEqual([["word", "a", "`a", false]]);
		expect(simple("$x`n=1").tokens).toEqual([["word", "$xn=1", "$x`n=1", false]]);
		expect(simple("`\nx").tokens).toEqual([...word("x")]);
	});

	it("drops closed and unclosed block comments", () => {
		expect(simple("<#x#>a").tokens).toEqual([...word("a")]);
		expect(simple("a<#x#>").tokens).toEqual([...word("a")]);
		expect(simple("a <#x#> b").tokens).toEqual([...word("a"), ...word("b")]);
	});
});

describe("scanBalanced edge cases", () => {
	it("reads empty and nested groups", () => {
		expect(scanBalanced("()", 0, "(", ")")).toEqual([2, ""]);
		expect(scanBalanced("{a{b}c}", 0, "{", "}")).toEqual([7, "a{b}c"]);
		expect(scanBalanced("((", 0, "(", ")")).toEqual([2, "("]);
		expect(scanBalanced("(()", 0, "(", ")")).toEqual([3, "()"]);
	});

	it("honors backtick escapes outside quotes", () => {
		expect(scanBalanced("(a`)b)c", 0, "(", ")")).toEqual([6, "a`)b"]);
		expect(scanBalanced("(a`b)c", 0, "(", ")")).toEqual([5, "a`b"]);
	});

	it("lets an unterminated quote swallow the close", () => {
		expect(scanBalanced("(a'b)c", 0, "(", ")")).toEqual([6, "a'b)c"]);
	});
});

describe("tokenizePs attached-group flush rules", () => {
	it("flushes only a generic command name at statement start", () => {
		expect(simple("my-cmd(x)").tokens).toEqual([...word("my-cmd"), ...word("(x)")]);
		expect(simple("x.y(a)").tokens).toEqual([...word("x.y"), ...word("(a)")]);
		expect(simple("x\\y(z)").tokens).toEqual([...word("x\\y"), ...word("(z)")]);
	});

	it("keeps the group attached otherwise", () => {
		expect(simple("$x(a)").tokens).toEqual([...word("$x(a)")]);
		expect(simple("a b(x)").tokens).toEqual([...word("a"), ...word("b(x)")]);
		expect(simple("2x(x)").tokens).toEqual([...word("2x(x)")]);
		expect(simple("'x'(a)").tokens).toEqual([["word", "x(a)", "'x'(a)", false]]);
	});
});

describe("here-string bodies and subexpression escapes", () => {
	it("reads empty and newline-only bodies", () => {
		expect(simple("@'\n\n'@").tokens).toEqual([["word", "", "@'\n\n'@", true]]);
		expect(simple("@'\n\n\n'@").tokens).toEqual([["word", "\n", "@'\n\n\n'@", true]]);
	});

	it("skips backtick-escaped subexpressions in expandable here-strings", () => {
		expect(simple('@"\n`$(x)\n"@').inners).toEqual([]);
		expect(simple('@"\n$(x)`$(y)\n"@').inners).toEqual(["x"]);
	});
});

describe("token exactness at mutation boundaries", () => {
	it("does not start a block comment at a bare less-than", () => {
		expect(simple("<x").tokens).toEqual([...word("<x")]);
		expect(simple("a <x b").tokens).toEqual([...word("a"), ...word("<x"), ...word("b")]);
	});

	it("keeps the empty quote marker exact on bare words", () => {
		expect(tokenizePs("x").tokens[0]).toMatchObject({ kind: "word", quoted: false, quote: "" });
		expect(tokenizePs("$x=1").tokens[0]).toMatchObject({ kind: "word", value: "$x", quote: "" });
		expect(tokenizePs("'x'").tokens[0]).toMatchObject({ quoted: true, quote: "'" });
	});

	it("strips only matching quote pairs", () => {
		expect(stripQuotes("'x\"")).toBe("'x\"");
		expect(stripQuotes("\"x'")).toBe("\"x'");
		expect(stripQuotes("'")).toBe("'");
		expect(stripQuotes('""x""')).toBe('"x"');
	});

	it("trims around and inside parentheses exactly", () => {
		expect(stripQuotes("  ('x')  ")).toBe("x");
		expect(stripQuotes("( x )")).toBe("x");
		expect(stripQuotes("()")).toBe("");
		expect(stripQuotes("(())")).toBe("");
		expect(stripQuotes("(x")).toBe("(x");
	});

	it("does not invent a here-string away from the at sign", () => {
		expect(simple("x'\nab\n'@").tokens).not.toEqual([["word", "ab", "x'\nab\n'@", true]]);
		expect(simple("@x\nab\nx@").tokens).not.toEqual([["word", "ab", "@x\nab\nx@", true]]);
	});

	it("collects adjacent and nested subexpressions of an expandable here-string", () => {
		expect(simple('@"\n$(x)$(y)\n"@').inners).toEqual(["x", "y"]);
		expect(simple('@"\n$(a(b)c)\n"@').inners).toEqual(["a(b)c"]);
		expect(simple('"$(a(b)c)"').inners).toEqual(["a(b)c"]);
	});

	it("distinguishes continuations from escaped carriage returns", () => {
		expect(simple("a`\rx").tokens).toEqual([["word", "a\rx", "a`\rx", false]]);
		expect(simple("a`x\nb").tokens).toEqual([["word", "ax", "a`x", false], sep(";"), ...word("b")]);
	});

	it("keeps a trailing backtick inside an unterminated double quote", () => {
		expect(simple('"a`').tokens).toEqual([["word", "a`", '"a`', true]]);
	});

	it("reads only dollar-paren as a subexpression inside double quotes", () => {
		expect(simple('"a(x)"').inners).toEqual([]);
		expect(simple('"$x"').inners).toEqual([]);
		expect(simple('"$(x)"').inners).toEqual(["x"]);
	});
});
