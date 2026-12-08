// Mutation tests for packages/coding-agent/src/core/permissions/guard/modes/classify.ts: readonly classification.
import { mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { analyze } from "../../../../../../src/core/permissions/guard/modes/classify.ts";

const root = join(tmpdir(), `guard-classify-mutation-${process.pid}`);
const proj = join(root, "proj");
const home = join(root, "home");
const outside = join(root, "outside");
let savedHome: string | undefined;

beforeEach(() => {
	savedHome = process.env.HOME;
	process.env.HOME = home;
	rmSync(root, { recursive: true, force: true });
	mkdirSync(join(proj, "sub"), { recursive: true });
	writeFileSync(join(proj, "file.txt"), "x");
	writeFileSync(join(proj, "other.txt"), "x");
	writeFileSync(join(proj, "sub", "nested.txt"), "x");
	mkdirSync(home, { recursive: true });
	mkdirSync(outside, { recursive: true });
	writeFileSync(join(outside, "out.txt"), "x");
});

afterEach(() => {
	if (savedHome === undefined) delete process.env.HOME;
	else process.env.HOME = savedHome;
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

const noDeny = () => false;
const roots = [proj];
const kind = (cmd: unknown, readDenied: (p: string) => boolean = noDeny) => analyze(cmd, proj, roots, readDenied);

describe("tokenization failures", () => {
	it.each([
		{ name: "non-string", cmd: 42 },
		{ name: "backtick", cmd: "ls `x`" },
		{ name: "dollar", cmd: "ls $x" },
		{ name: "angle open", cmd: "ls <x" },
		{ name: "angle close", cmd: "ls >x" },
		{ name: "newline", cmd: "ls\nx" },
		{ name: "backslash", cmd: "ls \\x" },
		{ name: "brace", cmd: "ls {x" },
		{ name: "bang", cmd: "ls !x" },
		{ name: "paren", cmd: "ls (x" },
		{ name: "quoted separator", cmd: "grep ';' file.txt" },
		{ name: "quoted pipe", cmd: "grep '|' file.txt" },
		{ name: "unclosed quote", cmd: "ls 'x" },
		{ name: "empty command", cmd: "" },
		{ name: "leading separator", cmd: "; ls" },
		{ name: "double separator", cmd: "ls ; ; cat file.txt" },
		{ name: "a lone separator", cmd: ";" },
		{ name: "a lone conjunction", cmd: "&&" },
		{ name: "bare ampersand token", cmd: "ls &" },
	])("$name is not classified", ({ cmd }) => {
		expect(kind(cmd)).toBeUndefined();
	});

	it("allows a trailing pipe-separated segment chain when all are readonly", () => {
		expect(kind("cat file.txt | grep x | sort")).toBe("readonly");
	});

	it("classifies chains over every separator", () => {
		expect(kind("ls ; cat file.txt")).toBe("readonly");
		expect(kind("ls && cat file.txt")).toBe("readonly");
		expect(kind("ls || cat file.txt")).toBe("readonly");
	});

	it("ignores a single trailing separator of any kind", () => {
		expect(kind("ls ;")).toBe("readonly");
		expect(kind("ls &&")).toBe("readonly");
		expect(kind("ls |")).toBe("readonly");
		expect(kind("ls ||")).toBe("readonly");
	});
});

describe("unknown or unsafe command names", () => {
	it.each([
		{ name: "unknown command", cmd: "frobulate x" },
		{ name: "path-like name", cmd: "/bin/ls" },
		{ name: "assignment-like name", cmd: "x=1 ls" },
		{ name: "python", cmd: "python3 -V" },
	])("$name is not classified", ({ cmd }) => {
		expect(kind(cmd)).toBeUndefined();
	});
});

describe("plain readonly commands", () => {
	it.each([
		{ name: "ls", cmd: "ls" },
		{ name: "ls with flags", cmd: "ls -la" },
		{ name: "ls a system path", cmd: "ls /etc" },
		{ name: "cat a file", cmd: "cat file.txt" },
		{ name: "head", cmd: "head -5 file.txt" },
		{ name: "tail", cmd: "tail file.txt" },
		{ name: "wc", cmd: "wc -l file.txt" },
		{ name: "pwd", cmd: "pwd" },
		{ name: "echo", cmd: "echo hello" },
		{ name: "date", cmd: "date" },
		{ name: "whoami", cmd: "whoami" },
		{ name: "uname", cmd: "uname -a" },
		{ name: "id", cmd: "id" },
		{ name: "stat", cmd: "stat file.txt" },
		{ name: "file", cmd: "file file.txt" },
		{ name: "du", cmd: "du -sh sub" },
		{ name: "df", cmd: "df -h" },
		{ name: "which", cmd: "which ls" },
		{ name: "true", cmd: "true" },
		{ name: "false", cmd: "false" },
		{ name: "basename", cmd: "basename /a/b" },
		{ name: "dirname", cmd: "dirname /a/b" },
		{ name: "realpath", cmd: "realpath file.txt" },
		{ name: "readlink", cmd: "readlink file.txt" },
		{ name: "sort", cmd: "sort file.txt" },
		{ name: "uniq", cmd: "uniq file.txt" },
		{ name: "cut", cmd: "cut -c1 file.txt" },
		{ name: "tr", cmd: "tr a b" },
		{ name: "cmp", cmd: "cmp file.txt other.txt" },
		{ name: "tree", cmd: "tree" },
		{ name: "nl", cmd: "nl file.txt" },
		{ name: "find", cmd: "find . -name x" },
	])("$name is readonly", ({ cmd }) => {
		expect(kind(cmd)).toBe("readonly");
	});
});

describe("banned options of readonly commands", () => {
	it.each([
		{ name: "find -delete", cmd: "find . -delete" },
		{ name: "find -exec", cmd: "find . -exec ls" },
		{ name: "find -execdir", cmd: "find . -execdir ls" },
		{ name: "find -ok", cmd: "find . -ok ls" },
		{ name: "find -okdir", cmd: "find . -okdir ls" },
		{ name: "find -fprintf", cmd: "find . -fprintf f x" },
		{ name: "find -fprint", cmd: "find . -fprint f" },
		{ name: "find -fprint0", cmd: "find . -fprint0 f" },
		{ name: "find -fls", cmd: "find . -fls f" },
		{ name: "find -files0-from", cmd: "find -files0-from f" },
		{ name: "sort -o", cmd: "sort -o out file.txt" },
		{ name: "sort --output", cmd: "sort --output out file.txt" },
		{ name: "sort --output= long", cmd: "sort --output=out file.txt" },
		{ name: "sort --compress-program", cmd: "sort --compress-program x file.txt" },
		{ name: "sort -T", cmd: "sort -T /tmp file.txt" },
		{ name: "sort --files0-from", cmd: "sort --files0-from f" },
		{ name: "wc --files0-from", cmd: "wc --files0-from f" },
		{ name: "wc --files0-from= long", cmd: "wc --files0-from=f" },
		{ name: "du --files0-from", cmd: "du --files0-from f" },
		{ name: "tree -o", cmd: "tree -o out" },
		{ name: "tree -R", cmd: "tree -R" },
		{ name: "date -s", cmd: "date -s now" },
		{ name: "date --set", cmd: "date --set now" },
		{ name: "file -C", cmd: "file -C" },
		{ name: "file -f", cmd: "file -f list" },
		{ name: "file --files-from=", cmd: "file --files-from=list x" },
		{ name: "rg --pre", cmd: "rg --pre x pat file.txt" },
		{ name: "rg --pre= long", cmd: "rg --pre=x pat file.txt" },
		{ name: "rg --pre-glob", cmd: "rg --pre-glob x pat file.txt" },
		{ name: "rg --hostname-bin", cmd: "rg --hostname-bin x pat file.txt" },
		{ name: "rg -z", cmd: "rg -z pat file.txt" },
		{ name: "rg --search-zip", cmd: "rg --search-zip pat file.txt" },
	])("$name is not classified", ({ cmd }) => {
		expect(kind(cmd)).toBeUndefined();
	});

	it.each([
		{ name: "sort long unique prefix of banned", cmd: "sort --out=out file.txt" },
		{ name: "sort long unique prefix of compress", cmd: "sort --comp=x file.txt" },
		{ name: "date long unique prefix of set", cmd: "date --se now" },
		{ name: "file long unique prefix of compile", cmd: "file --comp x" },
		{ name: "wc long prefix of files0", cmd: "wc --files0=f" },
	])("$name is caught as an abbreviation", ({ cmd }) => {
		expect(kind(cmd)).toBeUndefined();
	});

	it("does not treat a short ambiguous prefix as a banned long option", () => {
		// `--` plus one character never reaches the length-3 minimum of the GNU abbreviation rule
		expect(kind("wc --l file.txt")).toBe("readonly");
	});

	it("catches a banned short flag bundled with others", () => {
		expect(kind("sort -no out file.txt")).toBeUndefined();
		expect(kind("tree -Ro")).toBeUndefined();
	});

	it("does not unpack bundles for find", () => {
		expect(kind("find . -name-delete")).toBe("readonly");
	});

	it("lets a benign long option of a GNU command pass", () => {
		expect(kind("sort --reverse file.txt")).toBe("readonly");
		expect(kind("date --iso=ns")).toBe("readonly");
	});
});

describe("content search classification", () => {
	it.each([
		{ name: "grep -r", cmd: "grep -r pat file.txt" },
		{ name: "grep -R", cmd: "grep -R pat file.txt" },
		{ name: "grep bundled -nr", cmd: "grep -nr pat file.txt" },
		{ name: "grep --recursive", cmd: "grep --recursive pat file.txt" },
		{ name: "grep --rec abbreviated", cmd: "grep --rec pat file.txt" },
		{ name: "grep --dereference-recursive", cmd: "grep --dereference-recursive pat file.txt" },
		{ name: "grep --directories", cmd: "grep --directories=x pat file.txt" },
		{ name: "grep the word recurse", cmd: "grep recurse file.txt" },
		{ name: "egrep -r", cmd: "egrep -r pat file.txt" },
		{ name: "fgrep -R", cmd: "fgrep -R pat file.txt" },
	])("$name is not classified", ({ cmd }) => {
		expect(kind(cmd)).toBeUndefined();
	});

	it.each([
		{ name: "grep a file", cmd: "grep pat file.txt" },
		{ name: "grep short non-r flags", cmd: "grep -in pat file.txt" },
		{ name: "grep double dash alone", cmd: "grep --d pat file.txt" },
		{ name: "egrep a file", cmd: "egrep pat file.txt" },
	])("$name is readonly", ({ cmd }) => {
		expect(kind(cmd)).toBe("readonly");
	});
});

describe("rg operand rules", () => {
	it("is readonly with allowed flags and explicit regular files", () => {
		expect(kind("rg pat file.txt")).toBe("readonly");
		expect(kind("rg -n -i -S -F -w -c -l -H -N -s -v -q pat file.txt")).toBe("readonly");
		expect(kind("rg --line-number --ignore-case --fixed-strings pat file.txt")).toBe("readonly");
		expect(kind("rg --word-regexp --count --files-with-matches pat file.txt")).toBe("readonly");
		expect(kind("rg --no-heading --with-filename --no-line-number --invert-match --quiet pat file.txt")).toBe(
			"readonly",
		);
	});

	it.each([
		{ name: "rg without a file operand", cmd: "rg pat" },
		{ name: "rg a missing file", cmd: "rg pat missing.txt" },
		{ name: "rg a symlinked file", cmd: "rg pat link.txt", link: true },
		{ name: "rg a directory", cmd: "rg pat sub" },
		{ name: "rg an unknown flag", cmd: "rg --not-a-flag pat file.txt" },
		{ name: "rg dash operand", cmd: "rg pat -" },
		{ name: "rg a glob operand", cmd: "rg pat *.txt" },
	])("$name is not classified", ({ cmd, link }) => {
		if (link) symlinkSync(join(proj, "file.txt"), join(proj, "link.txt"));
		expect(kind(cmd)).toBeUndefined();
	});
});

describe("diff operand rules", () => {
	it("is readonly for two regular files with allowed flags", () => {
		expect(kind("diff file.txt other.txt")).toBe("readonly");
		expect(kind("diff -u -q -s -i -w -b -B -a -y file.txt other.txt")).toBe("readonly");
		expect(kind("diff --unified --brief --report-identical-files --ignore-case file.txt other.txt")).toBe("readonly");
		expect(kind("diff --ignore-all-space --ignore-space-change --ignore-blank-lines file.txt other.txt")).toBe(
			"readonly",
		);
		expect(kind("diff --text --side-by-side file.txt other.txt")).toBe("readonly");
	});

	it.each([
		{ name: "diff one operand", cmd: "diff file.txt" },
		{ name: "diff three operands", cmd: "diff file.txt other.txt sub/nested.txt" },
		{ name: "diff a missing file", cmd: "diff missing.txt other.txt" },
		{ name: "diff an unknown flag", cmd: "diff --speed-large-files file.txt other.txt" },
	])("$name is not classified", ({ cmd }) => {
		expect(kind(cmd)).toBeUndefined();
	});
});

describe("uniq operand rules", () => {
	it.each([
		{ name: "uniq no operands", cmd: "uniq" },
		{ name: "uniq one file", cmd: "uniq file.txt" },
		{ name: "uniq -c", cmd: "uniq -c file.txt" },
		{ name: "uniq -d -i -u", cmd: "uniq -diu file.txt" },
		{ name: "uniq long flags", cmd: "uniq --count --repeated --ignore-case file.txt" },
		{ name: "uniq --all-repeated", cmd: "uniq --all-repeated file.txt" },
		{ name: "uniq --unique --zero-terminated", cmd: "uniq --unique --zero-terminated file.txt" },
		{ name: "uniq -f with value", cmd: "uniq -f 2 file.txt" },
		{ name: "uniq -f2 attached", cmd: "uniq -f2 file.txt" },
		{ name: "uniq -s value", cmd: "uniq -s 2 file.txt" },
		{ name: "uniq -w value", cmd: "uniq -w 2 file.txt" },
		{ name: "uniq --skip-fields value", cmd: "uniq --skip-fields 2 file.txt" },
		{ name: "uniq --skip-fields= attached", cmd: "uniq --skip-fields=2 file.txt" },
		{ name: "uniq --check-chars value", cmd: "uniq --check-chars 2 file.txt" },
		{ name: "uniq --group value", cmd: "uniq --group file.txt" },
		{ name: "uniq after double dash", cmd: "uniq -- -c" },
		{ name: "uniq dash operand", cmd: "uniq -" },
	])("$name is readonly", ({ cmd }) => {
		expect(kind(cmd)).toBe("readonly");
	});

	it.each([
		{ name: "uniq two operands", cmd: "uniq file.txt other.txt" },
		{ name: "uniq boolean long flag does not consume the next argument", cmd: "uniq --count file.txt other.txt" },
		{ name: "uniq unknown long", cmd: "uniq --not-known file.txt" },
		{ name: "uniq unknown short", cmd: "uniq -x file.txt" },
		{ name: "uniq -f at end without value", cmd: "uniq file.txt -f" },
		{ name: "uniq --skip-fields without value", cmd: "uniq --skip-fields" },
		{ name: "uniq piped with operand", cmd: "cat file.txt | uniq other.txt" },
	])("$name is not classified", ({ cmd }) => {
		expect(kind(cmd)).toBeUndefined();
	});

	it("is readonly piped without operands", () => {
		expect(kind("cat file.txt | uniq")).toBe("readonly");
		expect(kind("cat file.txt | uniq -c")).toBe("readonly");
	});
});

describe("read-blocked arguments", () => {
	const denySsh = (p: string) => p.includes(".ssh");

	it("blocks a plain denied file argument", () => {
		mkdirSync(join(proj, ".ssh"), { recursive: true });
		writeFileSync(join(proj, ".ssh", "id"), "x");
		expect(kind("cat .ssh/id", denySsh)).toBeUndefined();
		expect(kind("cat file.txt", denySsh)).toBe("readonly");
	});

	it("blocks a denied value of a long option", () => {
		mkdirSync(join(proj, ".ssh"), { recursive: true });
		writeFileSync(join(proj, ".ssh", "id"), "x");
		expect(kind("ls --width=.ssh/id", denySsh)).toBeUndefined();
		expect(kind("ls --width=5", denySsh)).toBe("readonly");
	});

	it("ignores a long option without a value", () => {
		expect(kind("ls --color", denySsh)).toBe("readonly");
	});

	it("blocks a denied tail of a bundled short option", () => {
		mkdirSync(join(proj, ".ssh"), { recursive: true });
		writeFileSync(join(proj, ".ssh", "id"), "x");
		// `-X.ssh/id`: every tail from index 2 is checked as a path
		expect(kind(`ls -l.ssh`, denySsh)).toBeUndefined();
	});

	it("keeps a bundle whose tails are dashes or allowed paths readonly", () => {
		// `-n-x`: the tail `-x` is a flag, not a path, so nothing is read-blocked
		expect(kind("cat -n-x", denySsh)).toBe("readonly");
	});

	it("checks the value of an equals sign inside a short bundle", () => {
		mkdirSync(join(proj, ".ssh"), { recursive: true });
		expect(kind("ls -w=.ssh", denySsh)).toBeUndefined();
	});

	it("ignores single-character short flags", () => {
		expect(kind("ls -l", denySsh)).toBe("readonly");
		expect(kind("cat -", denySsh)).toBe("readonly");
	});

	it("blocks any argument in another user's home", () => {
		expect(kind("cat ~root/x")).toBeUndefined();
		expect(kind("cat ~nobody/.ssh/id")).toBeUndefined();
	});

	it("allows the own home when nothing is denied", () => {
		expect(kind("cat ~/x")).toBe("readonly");
		expect(kind("cat ~")).toBe("readonly");
	});

	it("blocks a denied file reached through a glob", () => {
		mkdirSync(join(proj, ".ssh"), { recursive: true });
		writeFileSync(join(proj, ".ssh", "id"), "x");
		expect(kind("cat .s*", denySsh)).toBeUndefined();
		expect(kind("cat .ssh/*", denySsh)).toBeUndefined();
	});

	it("expands a home glob", () => {
		writeFileSync(join(home, "ha.txt"), "x");
		expect(kind("cat ~/h*.txt")).toBe("readonly");
	});

	it("blocks when the glob expansion exceeds the limit", () => {
		mkdirSync(join(proj, "many"), { recursive: true });
		for (let i = 0; i < 205; i++) writeFileSync(join(proj, "many", `f${i}.txt`), "x");
		expect(kind("cat many/*.txt")).toBeUndefined();
	});

	it("stays readonly when the glob matches nothing", () => {
		expect(kind("cat zzz*")).toBe("readonly");
	});
	it("blocks when only the real path of a symlinked argument is denied", () => {
		mkdirSync(join(proj, ".ssh"), { recursive: true });
		writeFileSync(join(proj, ".ssh", "id"), "x");
		symlinkSync(join(proj, ".ssh", "id"), join(proj, "plain.txt"));
		expect(kind("cat plain.txt", denySsh)).toBeUndefined();
	});

	it("expands question mark and bracket globs against the denied list", () => {
		mkdirSync(join(proj, ".ssh"), { recursive: true });
		writeFileSync(join(proj, ".ssh", "id"), "x");
		expect(kind("cat .ssh/i?", denySsh)).toBeUndefined();
		expect(kind("cat .ssh/[i]d", denySsh)).toBeUndefined();
		expect(kind("cat file.tx?", denySsh)).toBe("readonly");
		expect(kind("cat [f]ile.txt", denySsh)).toBe("readonly");
	});

	it("allows a glob at the expansion limit and blocks one above it", () => {
		mkdirSync(join(proj, "many"), { recursive: true });
		for (let i = 0; i < 200; i++) writeFileSync(join(proj, "many", `g${i}.txt`), "x");
		expect(kind("cat many/*.txt")).toBe("readonly");
		writeFileSync(join(proj, "many", "g201.txt"), "x");
		expect(kind("cat many/*.txt")).toBeUndefined();
	});
});

describe("pipes and mixed chains", () => {
	it("fails the chain when one segment is not classified", () => {
		expect(kind("cat file.txt | frobnicate")).toBeUndefined();
		expect(kind("frobnicate | cat file.txt")).toBeUndefined();
	});

	it("handles empty string arguments", () => {
		expect(kind("echo ''")).toBe("readonly");
	});
});

describe("grep recursion boundaries", () => {
	it("treats a lone dash as an operand, not a flag", () => {
		expect(kind("grep - file.txt")).toBe("readonly");
	});

	it("catches recurse inside a longer word but not an exact-length miss", () => {
		expect(kind("grep xrecurse file.txt")).toBeUndefined();
		expect(kind("grep recurs file.txt")).toBe("readonly");
	});

	it("applies the length-4 minimum to long-option abbreviations", () => {
		expect(kind("grep --di=x pat file.txt")).toBeUndefined();
		expect(kind("grep --d=x pat file.txt")).toBe("readonly");
	});

	it("does not read upper-case R in a lone dash or non-flags", () => {
		expect(kind("grep pat file.txt")).toBe("readonly");
	});
});

describe("rg flag ordering", () => {
	it("treats flags after the first operand as operands", () => {
		expect(kind("rg pat -n file.txt")).toBeUndefined();
		expect(kind("rg -n pat file.txt")).toBe("readonly");
	});
});

describe("remaining banned spellings", () => {
	it.each([
		{ name: "sort --temporary-directory space", cmd: "sort --temporary-directory /tmp file.txt" },
		{ name: "sort --temporary-directory=", cmd: "sort --temporary-directory=/tmp file.txt" },
		{ name: "sort --compress-program=", cmd: "sort --compress-program=xz file.txt" },
		{ name: "sort --files0-from=", cmd: "sort --files0-from=f" },
		{ name: "file --compile", cmd: "file --compile" },
		{ name: "file --files-from", cmd: "file --files-from list" },
		{ name: "file -C with value", cmd: "file -C -f list" },
		{ name: "du --files0= abbreviation", cmd: "du --files0=f" },
		{ name: "du --files0-from=", cmd: "du --files0-from=f" },
	])("$name is not classified", ({ cmd }) => {
		expect(kind(cmd)).toBeUndefined();
	});
});

describe("rg banned options reached past the operand check", () => {
	// A banned rg option after the first operand is an operand for the flags check, so it only reaches
	// bannedOption when a file of that very name exists and the operands all resolve as regular files.
	it.each([
		{ name: "-z", file: "-z", cmd: "rg pat file.txt -z" },
		{ name: "--pre", file: "--pre", cmd: "rg pat file.txt --pre" },
		{ name: "--pre-glob", file: "--pre-glob", cmd: "rg pat file.txt --pre-glob" },
		{ name: "--hostname-bin", file: "--hostname-bin", cmd: "rg pat file.txt --hostname-bin" },
		{ name: "--search-zip", file: "--search-zip", cmd: "rg pat file.txt --search-zip" },
		{ name: "--pre=x", file: "--pre=x", cmd: "rg pat file.txt --pre=x" },
		{ name: "--pre-glob=x", file: "--pre-glob=x", cmd: "rg pat file.txt --pre-glob=x" },
		{ name: "--hostname-bin=x", file: "--hostname-bin=x", cmd: "rg pat file.txt --hostname-bin=x" },
	])("$name is still banned", ({ file, cmd }) => {
		writeFileSync(join(proj, file), "x");
		expect(kind(cmd)).toBeUndefined();
	});

	it("is readonly when the same-named operand is not a banned spelling", () => {
		writeFileSync(join(proj, "--partial"), "x");
		expect(kind("rg pat file.txt --partial")).toBe("readonly");
	});
});

describe("readBlocked with an exact-match deny list", () => {
	const secret = () => join(proj, ".ssh", "id");
	const denyExact = (p: string) => p === secret();
	const setup = () => {
		mkdirSync(join(proj, ".ssh"), { recursive: true });
		writeFileSync(join(proj, ".ssh", "id"), "x");
	};

	it("checks the value after the equals sign of a long option, not the whole argument", () => {
		setup();
		expect(kind("ls --width=.ssh/id", denyExact)).toBeUndefined();
		expect(kind("ls --width=5", denyExact)).toBe("readonly");
	});

	it("checks the value after the equals sign inside a short bundle", () => {
		setup();
		expect(kind("ls -w=.ssh/id", denyExact)).toBeUndefined();
		expect(kind("ls -w=5", denyExact)).toBe("readonly");
	});

	it("expands a tilde glob before checking the deny list", () => {
		writeFileSync(join(home, "secret.txt"), "x");
		const denyHome = (p: string) => p === join(home, "secret.txt");
		expect(kind("cat ~/sec*.txt", denyHome)).toBeUndefined();
		expect(kind("cat ~/missing*.txt", denyHome)).toBe("readonly");
	});
});

describe("more classification boundaries", () => {
	it("bans a length-3 long-option abbreviation exactly at the boundary", () => {
		expect(kind("sort --o=out file.txt")).toBeUndefined();
		expect(kind("sort --r file.txt")).toBe("readonly");
	});

	it("never treats a dash operand as a file for content searches", () => {
		writeFileSync(join(proj, "-"), "x");
		expect(kind("rg pat -")).toBeUndefined();
	});

	it("treats grep-family commands without operands as readonly but not diff", () => {
		expect(kind("fgrep pat")).toBe("readonly");
		expect(kind("egrep pat")).toBe("readonly");
		expect(kind("diff file.txt")).toBeUndefined();
	});

	it("treats a dash before the operands as an operand for rg", () => {
		expect(kind("rg - file.txt")).toBe("readonly");
	});

	it("accepts uniq --skip-chars with a value", () => {
		expect(kind("uniq --skip-chars 2 file.txt")).toBe("readonly");
		expect(kind("uniq --skip-chars=2 file.txt")).toBe("readonly");
	});

	it("counts a dash operand of uniq even without a double dash", () => {
		expect(kind("uniq - file.txt")).toBeUndefined();
		expect(kind("uniq -")).toBe("readonly");
	});

	it("treats unknown long options after the double dash as operands", () => {
		expect(kind("uniq -- --bogus")).toBe("readonly");
		expect(kind("uniq --bogus")).toBeUndefined();
	});

	it("does not pipe a semicolon chain for the uniq operand rule", () => {
		expect(kind("cat file.txt ; uniq other.txt")).toBe("readonly");
		expect(kind("cat file.txt | uniq other.txt")).toBeUndefined();
	});
});

describe("exact-deny glob and boundary precision", () => {
	it("expands question mark and bracket globs against an exact deny list", () => {
		mkdirSync(join(proj, ".ssh"), { recursive: true });
		writeFileSync(join(proj, ".ssh", "id"), "x");
		const denyExact = (p: string) => p === join(proj, ".ssh", "id");
		expect(kind("cat .ssh/i?", denyExact)).toBeUndefined();
		expect(kind("cat .ssh/[i]d", denyExact)).toBeUndefined();
		expect(kind("cat .ssh/[x]d", denyExact)).toBe("readonly");
	});

	it("does not treat a double dash alone as a GNU abbreviation of a banned long option", () => {
		expect(kind("sort -- file.txt")).toBe("readonly");
	});

	it("does not unpack bundles inside long options", () => {
		expect(kind("sort --xo file.txt")).toBe("readonly");
		expect(kind("sort --output=x file.txt")).toBeUndefined();
	});

	it("consumes no value for an attached short value flag", () => {
		expect(kind("uniq -f2 file.txt other.txt")).toBeUndefined();
		expect(kind("uniq -f2 file.txt")).toBe("readonly");
	});

	it("does not pipe the first segment of a chain", () => {
		expect(kind("uniq file.txt | cat")).toBe("readonly");
		expect(kind("cat | uniq file.txt")).toBeUndefined();
	});
});

describe("long option without value is not read-checked", () => {
	it("ignores a denied path that only appears as a bare long option", () => {
		const denyExact = (p: string) => p === join(proj, "--color");
		expect(kind("ls --color", denyExact)).toBe("readonly");
		expect(kind("ls --color=x", (p: string) => p === join(proj, "x"))).toBeUndefined();
	});
});

describe("bundle parsing only applies to dash arguments", () => {
	it("never treats a plain operand as a bundle of short flags", () => {
		expect(kind("sort output.log")).toBe("readonly");
		expect(kind("sort file.txt")).toBe("readonly");
	});
});
