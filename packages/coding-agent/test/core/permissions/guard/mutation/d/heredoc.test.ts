// Mutation tests targeting src/core/permissions/guard/lex/heredoc.ts: masking, matchParen, LineIndex, fork bombs.
import { describe, expect, it } from "vitest";
import {
	commentStart,
	forkBomb,
	LineIndex,
	maskHeredocs,
	maskText,
	matchParen,
} from "../../../../../../src/core/permissions/guard/lex/heredoc.ts";

describe("commentStart", () => {
	it("is true at the start and after word-start characters", () => {
		expect(commentStart("#x", 0)).toBe(true);
		expect(commentStart("a #x", 2)).toBe(true);
		expect(commentStart("a\t#x", 2)).toBe(true);
		expect(commentStart("a\n#x", 2)).toBe(true);
		expect(commentStart("a;#x", 2)).toBe(true);
		expect(commentStart("a&#x", 2)).toBe(true);
		expect(commentStart("a|#x", 2)).toBe(true);
		expect(commentStart("a(#x", 2)).toBe(true);
	});

	it("is false inside a word", () => {
		expect(commentStart("a#x", 1)).toBe(false);
		expect(commentStart("ab#x", 2)).toBe(false);
		expect(commentStart("a=#x", 2)).toBe(false);
	});
});

describe("LineIndex", () => {
	it("maps positions to lines", () => {
		const idx = new LineIndex("ab\ncd\nef");
		expect(idx.lineOf(0)).toBe(0);
		expect(idx.lineOf(1)).toBe(0);
		expect(idx.lineOf(2)).toBe(0);
		expect(idx.lineOf(3)).toBe(1);
		expect(idx.lineOf(5)).toBe(1);
		expect(idx.lineOf(6)).toBe(2);
		expect(idx.lineOf(8)).toBe(2);
	});

	it("finds a terminator line by exact stripped text", () => {
		const idx = new LineIndex("cat <<EOF\nbody\nEOF\nnext");
		expect(idx.terminator("EOF", 1)).toBe(2);
		expect(idx.terminator("EOF", 3)).toBeUndefined();
		expect(idx.terminator("missing", 1)).toBeUndefined();
	});

	it("a terminator with surrounding spaces still matches", () => {
		const idx = new LineIndex("cat <<EOF\nbody\n  EOF  \n");
		expect(idx.terminator("EOF", 1)).toBe(2);
	});

	it("finds the first terminator at or after firstLine", () => {
		const idx = new LineIndex("EOF\nx\nEOF\ny\nEOF");
		expect(idx.terminator("EOF", 0)).toBe(0);
		expect(idx.terminator("EOF", 1)).toBe(2);
		expect(idx.terminator("EOF", 3)).toBe(4);
	});

	it("handles trailing newline and empty lines", () => {
		const idx = new LineIndex("a\n\nb\n");
		expect(idx.lineOf(0)).toBe(0);
		expect(idx.lineOf(2)).toBe(1);
		expect(idx.lineOf(3)).toBe(2);
	});
});

describe("matchParen", () => {
	it("finds the closing parenthesis", () => {
		expect(matchParen("(a)", 1, [])).toBe(2);
		expect(matchParen("(a(b)c)", 1, [])).toBe(6);
		expect(matchParen("((x))", 1, [])).toBe(4);
	});

	it("returns -1 when unbalanced", () => {
		expect(matchParen("(a", 1, [])).toBe(-1);
		expect(matchParen("((", 1, [])).toBe(-1);
	});

	it("ignores parentheses inside quotes", () => {
		expect(matchParen("(a')'b)", 1, [])).toBe(6);
		expect(matchParen('(a")"b)', 1, [])).toBe(6);
	});

	it("ignores an escaped parenthesis", () => {
		expect(matchParen("(a\\)b)", 1, [])).toBe(5);
	});

	it("a closed quote re-enables counting", () => {
		expect(matchParen("(')')", 1, [])).toBe(4);
	});

	it("a << without a valid tag is not a heredoc and scanning continues", () => {
		expect(matchParen("(<<;x)", 1, [])).toBe(5);
		expect(matchParen("(<<\n)", 1, [])).toBe(4);
	});

	it("a triple < is a herestring, not a heredoc, even for the inner pairs", () => {
		const cmd = "(x <<<EOF\n)\nEOF\ny)";
		expect(matchParen(cmd, 1, [])).toBe(10);
	});

	it("an unterminated double quote swallows the rest, parens included", () => {
		expect(matchParen('(a")x)', 1, [])).toBe(-1);
		expect(matchParen('(a")x")', 1, [])).toBe(6);
		expect(matchParen(String.raw`(a"\")x)`, 1, [])).toBe(-1);
	});
});

describe("maskHeredocs", () => {
	it("blanks the body of a quoted heredoc, keeping newlines and length", () => {
		const cmd = "cat <<'EOF'\nhello world\nEOF";
		const out = maskHeredocs(cmd);
		expect(out.length).toBe(cmd.length);
		expect(out).toBe("cat <<'EOF'\n           \nEOF");
	});

	it("blanks an unquoted heredoc body", () => {
		const cmd = "cat <<EOF\nhello\nEOF";
		expect(maskHeredocs(cmd)).toBe("cat <<EOF\n     \nEOF");
	});

	it("keeps $(...) and backticks of an unquoted heredoc", () => {
		const cmd = "cat <<EOF\nab$(id)cd\nEOF";
		const out = maskHeredocs(cmd);
		expect(out.length).toBe(cmd.length);
		expect(out).toBe("cat <<EOF\n  $(id)  \nEOF");
	});

	it("keeps backticks of an unquoted heredoc", () => {
		const cmd = "cat <<EOF\nab`id`cd\nEOF";
		expect(maskHeredocs(cmd)).toBe("cat <<EOF\n  `id`  \nEOF");
	});

	it("blanks everything of a quoted heredoc even with $()", () => {
		const cmd = "cat <<'EOF'\nab$(id)cd\nEOF";
		expect(maskHeredocs(cmd)).toBe("cat <<'EOF'\n         \nEOF");
	});

	it("keeps the body when a shell word is on the head line", () => {
		const cmd = "bash <<EOF\nrm x\nEOF";
		expect(maskHeredocs(cmd)).toBe(cmd);
	});

	it("keeps the body when piped to a shell", () => {
		const cmd = "cat <<EOF | sh\nrm x\nEOF";
		expect(maskHeredocs(cmd)).toBe(cmd);
	});

	it("masks when the pipe target is not a shell", () => {
		const cmd = "cat <<EOF | cat\nrm x\nEOF";
		expect(maskHeredocs(cmd)).toBe("cat <<EOF | cat\n    \nEOF");
	});

	it("returns input without << unchanged", () => {
		expect(maskHeredocs("echo hi")).toBe("echo hi");
		expect(maskHeredocs("a < b")).toBe("a < b");
	});

	it("ignores << inside single quotes", () => {
		expect(maskHeredocs("echo '<<EOF'\nx\nEOF")).toBe("echo '<<EOF'\nx\nEOF");
	});

	it("ignores << after a comment start", () => {
		expect(maskHeredocs("echo # <<EOF\nx\nEOF")).toBe("echo # <<EOF\nx\nEOF");
	});

	it("handles <<EOF without terminator as no masking", () => {
		const cmd = "cat <<EOF\nhello";
		expect(maskHeredocs(cmd)).toBe(cmd);
	});

	it("masks two heredocs in one command", () => {
		const cmd = "cat <<A\nx\nA\ncat <<B\ny\nB";
		expect(maskHeredocs(cmd)).toBe("cat <<A\n \nA\ncat <<B\n \nB");
	});

	it("handles <<- with indented terminator", () => {
		const cmd = "cat <<-EOF\nhi\n\tEOF";
		expect(maskHeredocs(cmd)).toBe("cat <<-EOF\n  \n\tEOF");
	});

	it("a triple <<< is not a heredoc start at the first <", () => {
		expect(maskHeredocs("cat <<<x")).toBe("cat <<<x");
	});
});

describe("maskText", () => {
	it("blanks quoted text with x characters", () => {
		expect(maskText("echo 'abc'")).toBe("echo 'xxx'");
		expect(maskText('echo "abc"')).toBe('echo "xxx"');
	});

	it("keeps unquoted text", () => {
		expect(maskText("echo abc")).toBe("echo abc");
	});

	it("a backslash-escaped quote inside single quotes closes them anyway", () => {
		expect(maskText("echo 'a\\'b'")).toBe("echo 'xx'b'");
	});

	it("blanks a heredoc body and quoted text together", () => {
		const out = maskText("cat <<'EOF'\nsecret\nEOF\necho 'q'");
		expect(out).toBe("cat <<'xxx'\n      \nEOF\necho 'x'");
	});
});

describe("forkBomb", () => {
	it("detects the classic colon bomb", () => {
		expect(forkBomb(":(){ :|:& };:")).toBe(true);
	});

	it("detects f(){ f&f& }", () => {
		expect(forkBomb("f(){ f&f& }")).toBe(true);
		expect(forkBomb("f(){ true; f|f& }")).toBe(true);
	});

	it("detects the function keyword form", () => {
		expect(forkBomb("function f { f|f& }")).toBe(true);
		expect(forkBomb("function f() { f& f& }")).toBe(true);
	});

	it("ignores a function that calls itself once", () => {
		expect(forkBomb("f(){ f; }")).toBe(false);
		expect(forkBomb("f(){ f&true; }")).toBe(false);
	});

	it("ignores recursion without a background ampersand", () => {
		expect(forkBomb("f(){ f|f; }")).toBe(false);
		expect(forkBomb("f(){ f&&f; }")).toBe(false);
	});

	it("trailing text after the body does not hide the bomb", () => {
		expect(forkBomb(`f(){ f|f& }${" ".repeat(60)}`)).toBe(true);
	});

	it("a non-recursive function keyword body is not a bomb", () => {
		expect(forkBomb("function f { echo hi; }")).toBe(false);
		expect(forkBomb("function g { g; }")).toBe(false);
	});

	it("ignores ordinary functions", () => {
		expect(forkBomb("f(){ echo hi; }")).toBe(false);
		expect(forkBomb("echo hello")).toBe(false);
		expect(forkBomb("")).toBe(false);
	});

	it("a double ampersand is not a background job", () => {
		expect(forkBomb("f(){ f&f&&f; }")).toBe(true);
		expect(forkBomb("f(){ f f && true; }")).toBe(false);
	});
});

describe("maskHeredocs substitution details", () => {
	it("keeps a nested $() of an unquoted heredoc", () => {
		const cmd = "cat <<EOF\na$(echo $(x))b\nEOF";
		const out = maskHeredocs(cmd);
		expect(out.length).toBe(cmd.length);
		expect(out).toBe("cat <<EOF\n $(echo $(x)) \nEOF");
	});

	it("a backslash escape in the body does not start a substitution", () => {
		const cmd = "cat <<EOF\na\\$(x)\nEOF";
		const out = maskHeredocs(cmd);
		expect(out.length).toBe(cmd.length);
		expect(out).toBe("cat <<EOF\n      \nEOF");
	});

	it("an unclosed backtick in the body keeps nothing", () => {
		const cmd = "cat <<EOF\na`id\nEOF";
		const out = maskHeredocs(cmd);
		expect(out.length).toBe(cmd.length);
		expect(out).toBe("cat <<EOF\n    \nEOF");
	});

	it("an escaped backtick inside backticks does not close them", () => {
		const cmd = "cat <<EOF\n`a\\`b`\nEOF";
		expect(maskHeredocs(cmd)).toBe("cat <<EOF\n`a\\`b`\nEOF");
	});

	it("a truly unclosed $( in the body keeps nothing and terminates", () => {
		const cmd = "cat <<EOF\na$(x\nEOF";
		expect(maskHeredocs(cmd)).toBe("cat <<EOF\n    \nEOF");
	});

	it("a parenthesized word without $ is not a substitution", () => {
		const cmd = "cat <<EOF\nz(y)w\nEOF";
		expect(maskHeredocs(cmd)).toBe("cat <<EOF\n     \nEOF");
	});

	it("a $ not followed by ( is masked", () => {
		const cmd = "cat <<EOF\na$x b\nEOF";
		expect(maskHeredocs(cmd)).toBe("cat <<EOF\n     \nEOF");
	});
});

describe("maskHeredocs scanning details", () => {
	it("ignores a heredoc head inside double quotes", () => {
		const cmd = 'echo "<<EOF"\nx\nEOF';
		expect(maskHeredocs(cmd)).toBe(cmd);
	});

	it("ignores an escaped scan position", () => {
		const cmd = "a\\<<EOF\nx\nEOF";
		expect(maskHeredocs(cmd)).toBe(cmd);
	});

	it("a heredoc after a closed quote is found", () => {
		const cmd = "echo 'q' && cat <<EOF\nx\nEOF";
		expect(maskHeredocs(cmd)).toBe("echo 'q' && cat <<EOF\n \nEOF");
	});

	it("<< at the very start of the command is a heredoc", () => {
		const cmd = "<<EOF cat\nx\nEOF";
		expect(maskHeredocs(cmd)).toBe("<<EOF cat\n \nEOF");
	});

	it("a second < right after the first is not a head", () => {
		expect(maskHeredocs("<<<EOF\nx\nEOF")).toBe("<<<EOF\nx\nEOF");
	});

	it("an unterminated heredoc head does not mask", () => {
		const cmd = "cat <<EOF\nx\ny";
		expect(maskHeredocs(cmd)).toBe(cmd);
	});

	it("a heredoc terminator at the very end without newline works", () => {
		const cmd = "cat <<EOF\nabc\nEOF";
		const out = maskHeredocs(cmd);
		expect(out).toBe("cat <<EOF\n   \nEOF");
	});
});

describe("matchParen heredoc interaction", () => {
	it("a ) inside a heredoc body does not close the paren", () => {
		const cmd = "(cat <<EOF\n)foo\nEOF\nbar)";
		expect(matchParen(cmd, 1, [])).toBe(cmd.length - 1);
	});

	it("an unterminated heredoc jump does not hide a paren after the terminator", () => {
		const cmd = "(cat <<EOF\nbody\nEOF\nx)";
		expect(matchParen(cmd, 1, [])).toBe(cmd.length - 1);
	});

	it("a heredoc inside quotes does not jump", () => {
		const cmd = "(a '<<EOF' )";
		expect(matchParen(cmd, 1, [])).toBe(cmd.length - 1);
	});

	it("a heredoc with a quoted terminator tag is still a heredoc", () => {
		const cmd = "(cat <<'EOF'\n)x\nEOF\nz)";
		expect(matchParen(cmd, 1, [])).toBe(cmd.length - 1);
	});

	it("an unterminated heredoc inside parens skips only the head", () => {
		const cmd = "(cat <<EOF\nxx)";
		expect(matchParen(cmd, 1, [])).toBe(cmd.length - 1);
	});
});

describe("substKeep body scanning through maskHeredocs", () => {
	it("double quotes in the body do not keep a $() inside them", () => {
		const cmd = 'cat <<EOF\na"$(x)"b\nEOF';
		const out = maskHeredocs(cmd);
		expect(out.length).toBe(cmd.length);
		expect(out).toBe("cat <<EOF\n  $(x)  \nEOF");
	});

	it("a closed double quote re-enables substitution keeping", () => {
		const cmd = 'cat <<EOF\na"x"$(y)\nEOF';
		const out = maskHeredocs(cmd);
		expect(out.length).toBe(cmd.length);
		expect(out).toBe("cat <<EOF\n    $(y)\nEOF");
	});

	it("a $() closing beyond the body end keeps nothing", () => {
		const cmd = "cat <<EOF\na$(x\nEOF\nzz)";
		const out = maskHeredocs(cmd);
		expect(out.length).toBe(cmd.length);
		expect(out).toBe("cat <<EOF\n    \nEOF\nzz)");
	});

	it("a backtick closing beyond the body end keeps nothing", () => {
		const cmd = "cat <<EOF\na`x\nEOF\nzz`";
		const out = maskHeredocs(cmd);
		expect(out).toBe("cat <<EOF\n   \nEOF\nzz`");
	});

	it("a substitution in the second body line is kept", () => {
		const cmd = "cat <<EOF\nab\n$(x)\nEOF";
		const out = maskHeredocs(cmd);
		expect(out).toBe("cat <<EOF\n  \n$(x)\nEOF");
	});
});

describe("maskHeredocs comment and quote scanning", () => {
	it("a heredoc head after a comment on an earlier line is found", () => {
		const cmd = "echo # cmt\ncat <<EOF\nx\nEOF";
		expect(maskHeredocs(cmd)).toBe("echo # cmt\ncat <<EOF\n \nEOF");
	});

	it("a heredoc head inside a comment is ignored", () => {
		const cmd = "echo # <<EOF\nx\nEOF";
		expect(maskHeredocs(cmd)).toBe(cmd);
	});

	it("an unterminated comment line runs to the end", () => {
		const cmd = "echo # <<EOF no newline";
		expect(maskHeredocs(cmd)).toBe(cmd);
	});

	it("an escaped # does not start a comment", () => {
		const cmd = "echo \\# <<EOF\nx\nEOF";
		expect(maskHeredocs(cmd)).toBe("echo \\# <<EOF\n \nEOF");
	});

	it("an escaped quote does not open quoting", () => {
		const cmd = "echo \\' <<EOF\nx\nEOF";
		expect(maskHeredocs(cmd)).toBe("echo \\' <<EOF\n \nEOF");
	});

	it("a quote char inside a masked body does not swallow later heredocs", () => {
		const cmd = "cat <<EOF\n'\nEOF\ncat <<E2\ny\nE2";
		expect(maskHeredocs(cmd)).toBe("cat <<EOF\n \nEOF\ncat <<E2\n \nE2");
	});

	it("text after the terminator line keeps scanning", () => {
		const cmd = "cat <<EOF\nx\nEOF\ncat <<E2\ny\nE2";
		expect(maskHeredocs(cmd)).toBe("cat <<EOF\n \nEOF\ncat <<E2\n \nE2");
	});

	it("a shell word on a previous line does not make the head line a shell", () => {
		const cmd = "echo sh\ncat <<EOF\nrm x\nEOF";
		expect(maskHeredocs(cmd)).toBe("echo sh\ncat <<EOF\n    \nEOF");
	});

	it("eval at the start of the head line keeps the body", () => {
		const cmd = "eval <<EOF\nrm x\nEOF";
		expect(maskHeredocs(cmd)).toBe(cmd);
	});

	it("a non-shell word at the start of the head line does not keep the body", () => {
		const cmd = "echoeval <<EOF\nrm x\nEOF";
		expect(maskHeredocs(cmd)).toBe("echoeval <<EOF\n    \nEOF");
	});
});

describe("maskHeredocs quote state mutation witnesses", () => {
	it("a << inside single quotes after one character is still quoted", () => {
		// Kills 183:8 (close-on-any-char mutants): an early close would expose the << inside the quotes.
		const cmd = "echo 'a<<EOF'\nx\nEOF";
		expect(maskHeredocs(cmd)).toBe(cmd);
	});

	it("a heredoc after a closed double quote is found", () => {
		// Kills 186:29 and the never-close mutants of 187 (CE false, 187:14 ""): without the close the scan stays quoted.
		const cmd = 'echo "q" && cat <<EOF\nx\nEOF';
		expect(maskHeredocs(cmd)).toBe('echo "q" && cat <<EOF\n \nEOF');
	});

	it("a << inside double quotes after one character is still quoted", () => {
		// Kills 187:8 CE true and c !== '"': an early close would expose the << inside the quotes.
		const cmd = 'echo "a<<EOF"\nx\nEOF';
		expect(maskHeredocs(cmd)).toBe(cmd);
	});
});

describe("forkBomb mutation targeting", () => {
	it("recursive calls after the closing brace are not inside the function", () => {
		expect(forkBomb("f(){ }; f|f&")).toBe(false);
		expect(forkBomb("f(){ true; }; f|f&")).toBe(false);
	});

	it("nested brace groups do not hide the recursive calls", () => {
		expect(forkBomb("f(){ { f|f&; }; }")).toBe(true);
	});

	it("output redirection ampersands are not background jobs", () => {
		expect(forkBomb("f(){ f|f&>x; }")).toBe(false);
		expect(forkBomb("f(){ f|f>&2; }")).toBe(false);
	});

	it("recursive calls past the inspection window are not seen", () => {
		const filler = "echo ".repeat(50);
		expect(forkBomb(`f(){ ${filler}; f|f& }`)).toBe(false);
	});

	it("a space between the name and () still names the function", () => {
		expect(forkBomb("f (){ f|f& }")).toBe(true);
		expect(forkBomb("ff  (){ ff|ff& }")).toBe(true);
	});

	it("whitespace before an anonymous (){ is not a named bomb", () => {
		expect(forkBomb(" (){ a|a& }")).toBe(false);
		expect(forkBomb("\t(){ a|a& }")).toBe(false);
		// A trailing name-like suffix after the body is outside the function definition.
		expect(forkBomb(" (){ f|f& }f;")).toBe(false);
	});
});

describe("maskText escapes inside double quotes", () => {
	it("masks an escaped quote and its backslash, keeping the length", () => {
		expect(maskText('echo "a\\"b" c')).toBe('echo "xxxx" c');
		expect(maskText('echo "a\\\\" c')).toBe('echo "xxx" c');
	});
	it("a trailing backslash in an open quote adds no character", () => {
		expect(maskText('echo "a\\')).toBe('echo "xx');
	});
});

describe("heredoc substitutions need a parenthesis after the dollar", () => {
	it("blanks a `$` word followed by a closing parenthesis", () => {
		expect(maskHeredocs("cat <<EOF\n$a)b\nEOF")).toBe("cat <<EOF\n    \nEOF");
	});
});
