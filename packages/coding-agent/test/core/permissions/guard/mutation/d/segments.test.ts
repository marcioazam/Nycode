// Mutation tests targeting src/core/permissions/guard/lex/segments.ts: segment cutting, structure drops, scopes.
import { describe, expect, it } from "vitest";
import { segments } from "../../../../../../src/core/permissions/guard/lex/segments.ts";

const argvs = (tokens: string[]): string[][] => segments(tokens).map(([argv]) => argv);

describe("segments basic cutting", () => {
	it("cuts at separators", () => {
		expect(argvs(["ls", ";", "pwd"])).toEqual([["ls"], ["pwd"]]);
		expect(argvs(["a", "&&", "b", "||", "c"])).toEqual([["a"], ["b"], ["c"]]);
		expect(argvs(["a", "|", "b"])).toEqual([["a"], ["b"]]);
		expect(argvs(["a", "&", "b"])).toEqual([["a"], ["b"]]);
	});

	it("keeps arguments with their command", () => {
		expect(argvs(["ls", "-l", "/tmp"])).toEqual([["ls", "-l", "/tmp"]]);
	});

	it("an empty input yields no segments", () => {
		expect(segments([])).toEqual([]);
		expect(argvs([";", ";"])).toEqual([]);
	});
});

describe("segments pipeline and background flags", () => {
	it("marks a segment piped from the previous", () => {
		const out = segments(["a", "|", "b"]);
		expect(out[0]?.[1]).toBe(false);
		expect(out[1]?.[1]).toBe(true);
	});

	it("marks detached the members before the pipe (the last is covered by piped)", () => {
		const out = segments(["a", "|", "b"]);
		expect(out[0]?.[2].detached).toBe(true);
		expect(out[1]?.[2].detached).toBe(false);
	});

	it("a middle pipeline member is detached", () => {
		const out = segments(["a", "|", "b", "|", "c"]);
		expect(out[0]?.[2].detached).toBe(true);
		expect(out[1]?.[2].detached).toBe(true);
	});

	it("marks a background job detached", () => {
		const out = segments(["a", "&", "b"]);
		expect(out[0]?.[2].detached).toBe(true);
		expect(out[1]?.[2].detached).toBe(false);
	});

	it("&& does not detach", () => {
		const out = segments(["a", "&&", "b"]);
		expect(out[0]?.[2].detached).toBe(false);
		expect(out[1]?.[2].detached).toBe(false);
	});

	it("|& detaches and pipes", () => {
		const out = segments(["a", "|&", "b"]);
		expect(out[0]?.[2].detached).toBe(true);
		expect(out[1]?.[1]).toBe(true);
	});
});

describe("segments structure drops", () => {
	it("drops leading shell keywords", () => {
		expect(argvs(["if", "x"])).toEqual([["x"]]);
		expect(argvs(["then", "x"])).toEqual([["x"]]);
		expect(argvs(["do", "x"])).toEqual([["x"]]);
		expect(argvs(["!", "x"])).toEqual([["x"]]);
		expect(argvs(["{", "x"])).toEqual([["x"]]);
		expect(argvs(["}", ";", "x"])).toEqual([["x"]]);
	});

	it("drops trailing closers", () => {
		expect(argvs(["x", "}"])).toEqual([["x"]]);
		expect(argvs(["x", ")"])).toEqual([["x"]]);
		expect(argvs(["x", "))"])).toEqual([["x"]]);
	});

	it("a for or select loop start yields no segments of it", () => {
		expect(argvs(["for", "x"])).toEqual([]);
		expect(argvs(["select", "x"])).toEqual([]);
	});

	it("function definitions keep no argv at the head", () => {
		expect(argvs(["function", "f", "x"])).toEqual([["x"]]);
		expect(argvs(["f", "()", "x"])).toEqual([["x"], ["f", "()", "x"]]);
		expect(argvs(["f", "(", ")", "x"])).toEqual([["x"], ["f", "(", ")", "x"]]);
	});

	it("a $( opening is dropped with the following parens", () => {
		expect(argvs(["$", "(", "x"])).toEqual([["x"]]);
	});
});

describe("segments case patterns", () => {
	it("a case pattern segment is empty inside a case", () => {
		const out = segments(["case", "x", "in", "a", ")", "ls", ";;", "esac"]);
		const all = out.map(([argv]) => argv);
		expect(all).toContainEqual(["ls"]);
	});

	it("patterns after ;; are cut at the closing paren", () => {
		const out = segments(["case", "x", "in", "a", ")", "ls", ";;", "b", ")", "pwd", ";;", "esac"]);
		expect(out.map(([argv]) => argv)).toContainEqual(["pwd"]);
	});
});

describe("segments scopes", () => {
	it("records opening subshells", () => {
		const out = segments(["(", "ls"]);
		expect(out[0]?.[2].opens).toBe("(");
	});

	it("records opening brace groups", () => {
		const out = segments(["{", "ls"]);
		expect(out[0]?.[2].opens).toBe("{");
	});

	it("records closes after a segment", () => {
		const out = segments(["(", "ls", ")"]);
		expect(out[0]?.[2].closes).toBeGreaterThan(0);
	});

	it("a multi-paren token opens one group per character", () => {
		const out = segments(["((", "ls"]);
		expect(out[0]?.[2].opens).toBe("((");
	});

	it("an opening paren in command position inserts a cut", () => {
		const out = segments(["(", "(", "ls"]);
		expect(out.length).toBeGreaterThan(0);
		expect(out[out.length - 1]?.[2].opens).toBe("(");
	});

	it("closeDetached when a closed group is backgrounded", () => {
		const out = segments(["{", "ls", ";", "}", "&"]);
		const last = out[out.length - 1];
		expect(last?.[2].closeDetached).toBe(true);
	});

	it("a subshell before an argument inserts a cut", () => {
		const out = segments(["x", "(", "ls", ")"]);
		expect(out.map(([argv]) => argv)).toContainEqual(["ls"]);
	});
});

describe("segments structure details", () => {
	it("case-in with patterns cuts pattern heads off", () => {
		const out = segments(["case", "v", "in", "a", ")", "ls", ";;", "esac"]);
		expect(out.map(([argv]) => argv)).toContainEqual(["ls"]);
	});

	it("case without a closing pattern paren swallows the rest", () => {
		const out = segments(["case", "v", "in", "ls"]);
		expect(out.map(([argv]) => argv)).toEqual([]);
	});

	it("case without a pattern yields no segments", () => {
		expect(segments(["case", "ls"]).map(([argv]) => argv)).toEqual([]);
	});

	it("a pattern segment inside a case is cut at the paren", () => {
		const tokens = ["case", "v", "in", "a", ")", "ls", ";;", "b", ")", "pwd", ";;", "esac", ";", "after"];
		const all = segments(tokens).map(([argv]) => argv);
		expect(all).toContainEqual(["ls"]);
		expect(all).toContainEqual(["pwd"]);
		expect(all).toContainEqual(["after"]);
		expect(all).not.toContainEqual(["b", ")", "pwd"]);
	});

	it("function name() drops the head but keeps the body segment", () => {
		const all = segments(["f", "(", ")", "{", "ls", ";", "}"]).map(([argv]) => argv);
		expect(all).toContainEqual(["ls"]);
	});

	it("a double paren token is not a command", () => {
		expect(argvs(["((", "x"])).toEqual([["x"]]);
		expect(argvs(["))", ";", "x"])).toEqual([["x"]]);
	});

	it("select yields no segments like for", () => {
		expect(segments(["select", "v", "in", "x"]).map(([argv]) => argv)).toEqual([]);
	});

	it("a segment after for kept none but the next cut survives", () => {
		const all = segments(["for", "x", ";", "ls"]).map(([argv]) => argv);
		expect(all).toContainEqual(["ls"]);
	});
});

describe("segments mutation targeting", () => {
	it("drops every leading keyword", () => {
		for (const kw of ["else", "elif", "until", "fi", "done", "esac", "builtin", "coproc", "while"]) {
			expect(argvs([kw, "x"]), kw).toEqual([["x"]]);
		}
	});

	it("case terminators cut pattern segments", () => {
		for (const sep of [";;", ";&", ";;&"]) {
			const out = segments(["case", "v", "in", "a", ")", "ls", sep, "b", ")", "pwd", sep, "esac"]);
			expect(
				out.map(([argv]) => argv),
				sep,
			).toContainEqual(["pwd"]);
		}
	});

	it("double semicolon variants are separators", () => {
		expect(argvs(["a", ";;", "b"])).toEqual([["a"], ["b"]]);
		expect(argvs(["a", ";&", "b"])).toEqual([["a"], ["b"]]);
		expect(argvs(["a", ";;&", "b"])).toEqual([["a"], ["b"]]);
	});

	it("an empty-string token is not dropped as parens", () => {
		const out = segments(["", "x"]);
		expect(out.length).toBeGreaterThan(0);
	});

	it("a lone $ without following parens stays", () => {
		const all = segments(["$", "x"]).map(([argv]) => argv);
		expect(all).toContainEqual(["$", "x"]);
		expect(segments(["$"]).map(([argv]) => argv)).toEqual([["$"]]);
	});

	it("case without in but with paren cuts at the paren", () => {
		const all = segments(["case", "v", "a", ")", "ls"]).map(([argv]) => argv);
		expect(all).toContainEqual(["ls"]);
	});

	it("records the full pipeline and background scopes exactly", () => {
		expect(segments(["a", "|", "b", "&", "c"])).toEqual([
			[["a"], false, { opens: "", closes: 0, detached: true, closeDetached: false }],
			[["b"], true, { opens: "", closes: 0, detached: true, closeDetached: false }],
			[["c"], false, { opens: "", closes: 0, detached: false, closeDetached: false }],
		]);
	});
});

describe("segments refuted-mutant kills", () => {
	it("an empty-string token is kept in the argv, not dropped as parens", () => {
		expect(argvs(["", "x"])).toEqual([["", "x"]]);
	});

	it("a leading close paren is dropped as shell syntax", () => {
		expect(argvs([")", "x"])).toEqual([["x"]]);
	});

	it("a close paren at the head of the token list does not crash", () => {
		expect(() => segments([")", "x"])).not.toThrow();
		expect(() => segments([")"])).not.toThrow();
	});

	it("function name followed by a () token drops the empty parameter list", () => {
		expect(argvs(["function", "f", "()", "x"])).toEqual([["x"]]);
	});

	it("a bare function name without body ends cleanly", () => {
		expect(segments(["function", "f"])).toEqual([]);
		expect(segments(["function", "f", "("])).toEqual([]);
	});

	it("a bare name() token triple stays whole as the argv", () => {
		expect(argvs(["f", "(", ")"])).toEqual([["f", "(", ")"]]);
	});

	it("a brace after the command word is not an opening group", () => {
		const out = segments(["x", "{"]);
		expect(out[0]?.[2].opens).toBe("");
		expect(out[0]?.[0]).toEqual(["x", "{"]);
	});

	it("a keyword after the command word stops the head scope scan", () => {
		const out = segments(["x", "then", "{"]);
		expect(out[0]?.[2].opens).toBe("");
	});
});

describe("segments head scope past dropped keywords", () => {
	it("a brace after a leading keyword still counts as an opened group", () => {
		const out = segments(["then", "{", "x"]);
		expect(out[0]?.[2].opens).toBe("{");
	});
});

describe("segments corpus-refuted kills", () => {
	it("a stray close brace piped away yields no segments and does not crash", () => {
		expect(() => segments(["}", "|"])).not.toThrow();
		expect(segments(["}", "|"])).toEqual([]);
		expect(segments(["}", "&"])).toEqual([]);
	});

	it("a $ followed by a multi-paren token drops both", () => {
		expect(argvs(["$", "((", "ls"])).toEqual([["ls"]]);
		expect(argvs(["$", "((", "ls", ";", "pwd"])).toEqual([["ls"], ["pwd"]]);
	});

	it("a case head without in and without a pattern paren swallows the segment", () => {
		expect(segments(["case", "x", "y"])).toEqual([]);
	});

	it("a case head whose pattern closes with () keeps the body", () => {
		expect(argvs(["case", "(", ")", "ls"])).toEqual([["ls"]]);
	});
});

describe("segments case pattern with empty-paren head", () => {
	it("a function-like pattern head inside a case body is cut at the close paren", () => {
		const tokens = ["case", "v", "in", "a", ")", "ls", ";;", "b", "(", ")", "pwd", ";;", "esac"];
		expect(segments(tokens).map(([argv]) => argv)).toEqual([["ls"], ["pwd"]]);
	});
});

describe("segments case pattern heads per terminator", () => {
	it("the function-like head cut applies after ;& and ;;& too", () => {
		for (const sep of [";;", ";&", ";;&"]) {
			const tokens = ["case", "v", "in", "a", ")", "ls", sep, "b", "(", ")", "pwd", sep, "esac"];
			expect(
				segments(tokens).map(([argv]) => argv),
				sep,
			).toEqual([["ls"], ["pwd"]]);
		}
	});
});

describe("segments case body cutting with semicolon separators", () => {
	it("a function-like head after a plain semicolon inside a case is kept whole", () => {
		const tokens = ["case", "v", "in", "a", ")", "ls", ";", "b", "(", ")", "pwd", ";;", "esac"];
		expect(segments(tokens).map(([argv]) => argv)).toEqual([["ls"], ["pwd"], ["b", "(", ")", "pwd"]]);
	});

	it("a function-like head right after the pattern close is cut as a pattern", () => {
		const tokens = ["case", "v", "in", "a", ")", "b", "(", ")", "pwd", ";;", "esac"];
		expect(segments(tokens).map(([argv]) => argv)).toEqual([["pwd"]]);
	});
});

describe("segments nested case", () => {
	it("a pattern head in the outer case after the inner esac is still cut", () => {
		const tokens = [
			"case",
			"v",
			"in",
			"a",
			")",
			"case",
			"w",
			"in",
			"b",
			")",
			"ls",
			";;",
			"esac",
			"c",
			"(",
			")",
			"pwd",
			";;",
			"esac",
		];
		expect(segments(tokens).map(([argv]) => argv)).toEqual([["ls"], ["pwd"]]);
	});
});

describe("segments multi-mutant key kills", () => {
	it("a case head with a paren before the in keeps the in slicing", () => {
		expect(segments(["case", "x", "(", ")", "in", "y"])).toEqual([]);
	});

	it("inflated case depth does not cut a function-like head outside a case", () => {
		const tokens = ["a", ";;", "x", "(", ")", "b"];
		expect(segments(tokens).map(([argv]) => argv)).toEqual([["a"], ["b"], ["x", "(", ")", "b"]]);
	});

	it("the esac segment itself is never cut as a case pattern", () => {
		const tokens = ["case", "v", "in", "a", ")", "ls", ";;", "esac", "x", "(", ")", "y"];
		expect(segments(tokens).map(([argv]) => argv)).toEqual([["ls"], ["y"], ["x", "(", ")", "y"]]);
	});
});

describe("segments case head slicing kills", () => {
	it("a case pattern head with parens after the in is cut at the close paren", () => {
		expect(argvs(["case", "x", "in", "a", "(", ")", "y"])).toEqual([["y"]]);
	});

	it("a for inside a case body does not arm pattern cutting past a plain semicolon", () => {
		const tokens = ["case", "v", "in", "a", ")", "for", "x", ";", "z", "(", ")", "y", ";;", "esac"];
		expect(segments(tokens).map(([argv]) => argv)).toEqual([["y"], ["z", "(", ")", "y"]]);
	});
	it("a case whose pattern closes on its own line does not treat the next command as a pattern", () => {
		const tokens = ["case", "x", "in", "(", ")", "echo", ";", "rm", "y", "(", ")", "z", ";", "esac"];
		expect(argvs(tokens)).toEqual([["echo"], ["rm", "y", "(", ")", "z"]]);
	});
});
