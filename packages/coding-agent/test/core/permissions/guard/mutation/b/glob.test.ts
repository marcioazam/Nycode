// Mutation tests for packages/coding-agent/src/core/permissions/guard/modes/glob.ts.
import { mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { globPaths } from "../../../../../../src/core/permissions/guard/modes/glob.ts";

const root = join(tmpdir(), `guard-glob-mutation-${process.pid}`);

beforeEach(() => {
	rmSync(root, { recursive: true, force: true });
	mkdirSync(join(root, "sub"), { recursive: true });
	writeFileSync(join(root, "a.txt"), "x");
	writeFileSync(join(root, "b.txt"), "x");
	writeFileSync(join(root, "c.md"), "x");
	writeFileSync(join(root, ".hidden"), "x");
	writeFileSync(join(root, "sub", "d.txt"), "x");
	writeFileSync(join(root, "sub", ".hidden.txt"), "x");
	symlinkSync(join(root, "missing-target"), join(root, "broken-link"));
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

const base = (p: string) => join(root, p);

describe("globPaths", () => {
	it("returns an existing non-magic path and drops a missing one", () => {
		expect(globPaths(base("a.txt"))).toEqual([base("a.txt")]);
		expect(globPaths(base("missing.txt"))).toEqual([]);
	});

	it("includes a broken symlink for a non-magic path", () => {
		expect(globPaths(base("broken-link"))).toEqual([base("broken-link")]);
	});

	it("matches a star across one component", () => {
		expect(globPaths(base("*.txt")).sort()).toEqual([base("a.txt"), base("b.txt")]);
	});

	it("skips hidden names unless the pattern starts with a dot", () => {
		expect(globPaths(base("*")).sort()).toEqual([
			base("a.txt"),
			base("b.txt"),
			base("broken-link"),
			base("c.md"),
			base("sub"),
		]);
		expect(globPaths(base(".*"))).toEqual([base(".hidden")]);
	});

	it("matches a question mark for exactly one character", () => {
		expect(globPaths(base("?.txt")).sort()).toEqual([base("a.txt"), base("b.txt")]);
		expect(globPaths(base("??.txt"))).toEqual([]);
	});

	it("matches character classes with ranges and negation", () => {
		expect(globPaths(base("[ab].txt")).sort()).toEqual([base("a.txt"), base("b.txt")]);
		expect(globPaths(base("[a-c].md"))).toEqual([base("c.md")]);
		expect(globPaths(base("[!a].txt"))).toEqual([base("b.txt")]);
		expect(globPaths(base("[!a-c].md"))).toEqual([]);
	});

	it("treats an unclosed bracket as a literal character", () => {
		writeFileSync(join(root, "l[.txt"), "x");
		expect(globPaths(base("l[.txt"))).toEqual([base("l[.txt")]);
		mkdirSync(join(root, "x["), { recursive: true });
		writeFileSync(join(root, "x[", "y"), "x");
		expect(globPaths(base("x[/y"))).toEqual([base("x[/y")]);
	});

	it("walks several components, joining base and match", () => {
		expect(globPaths(base("sub/*.txt"))).toEqual([base("sub/d.txt")]);
		expect(globPaths(base("*/d.txt"))).toEqual([base("sub/d.txt")]);
	});

	it("skips hidden names in later components too", () => {
		expect(globPaths(base("sub/*"))).toEqual([base("sub/d.txt")]);
		expect(globPaths(base("sub/.*"))).toEqual([base("sub/.hidden.txt")]);
	});

	it("handles absolute patterns with magic in the first component", () => {
		const parent = join(root, "..");
		const found = globPaths(`${parent}/*`);
		expect(found.length).toBeGreaterThan(0);
	});

	it("returns nothing when a middle component does not exist", () => {
		expect(globPaths(base("missing/*.txt"))).toEqual([]);
	});

	it("returns nothing when a middle component is a file or unreadable", () => {
		expect(globPaths(base("a.txt/*"))).toEqual([]);
		expect(globPaths(base("a.txt/*/x"))).toEqual([]);
	});

	it("matches a star at the end of the pattern and across empty results", () => {
		expect(globPaths(base("sub/*.txt/more"))).toEqual([]);
		expect(globPaths(base("*.txt/x"))).toEqual([]);
	});
});

describe("globPaths component matching edges", () => {
	it("backtracks across stars", () => {
		writeFileSync(join(root, "axbxc.txt"), "x");
		expect(globPaths(base("a*x*c.txt"))).toEqual([base("axbxc.txt")]);
		expect(globPaths(base("a*z*c.txt"))).toEqual([]);
	});

	it("matches trailing stars against the empty tail", () => {
		writeFileSync(join(root, "abc"), "x");
		expect(globPaths(base("abc*"))).toEqual([base("abc")]);
		expect(globPaths(base("abcd*"))).toEqual([]);
	});

	it("matches a class whose range is inverted as a literal pair", () => {
		writeFileSync(join(root, "z-.txt"), "x");
		// inverted range z-a never matches in Python fnmatch: the range is dropped
		expect(globPaths(base("[z-a]b.txt"))).toEqual([]);
	});

	it("treats a leading close bracket as a literal member", () => {
		writeFileSync(join(root, "].txt"), "x");
		expect(globPaths(base("[]].txt"))).toEqual([base("].txt")]);
	});
});

describe("globPaths bracket parsing edges", () => {
	beforeEach(() => {
		for (const n of ["!", "]", "-"]) writeFileSync(join(root, n), "x");
	});

	it("treats a leading close bracket as a literal member and negates classes", () => {
		expect(globPaths(base("[!]"))).toEqual([]);
		expect(globPaths(base("[]]"))).toEqual([base("]")]);
		writeFileSync(join(root, "q"), "x");
		expect(globPaths(base("[!]]")).sort()).toEqual([base("!"), base("-"), base("q")].sort());
		expect(globPaths(base("[!a]")).sort()).toEqual([base("!"), base("-"), base("]"), base("q")].sort());
	});

	it("parses ranges and trailing dashes", () => {
		writeFileSync(join(root, "a"), "x");
		expect(globPaths(base("[a-]")).sort()).toEqual([base("-"), base("a")].sort());
		expect(globPaths(base("[-a]")).sort()).toEqual([base("-"), base("a")].sort());
		expect(globPaths(base("[a-b]"))).toEqual([base("a"), base("b.txt")].filter((x) => x === base("a")));
	});

	it("does not parse a range without a dash and keeps a degenerate range", () => {
		writeFileSync(join(root, "z"), "x");
		writeFileSync(join(root, "b"), "x");
		expect(globPaths(base("[azb]")).sort()).toEqual([base("b"), base("z")].sort());
		writeFileSync(join(root, "a"), "x");
		expect(globPaths(base("[a-a]"))).toEqual([base("a")]);
	});

	it("treats brackets after a literal character as literals", () => {
		writeFileSync(join(root, "y"), "x");
		expect(globPaths(base("x]y]"))).toEqual([]);
		writeFileSync(join(root, "x]y]"), "x");
		expect(globPaths(base("x]y]"))).toEqual([base("x]y]")]);
	});

	it("drops inverted ranges so they match nothing", () => {
		expect(globPaths(base("[z-a]"))).toEqual([]);
		expect(globPaths(base("[!z-a]")).length).toBeGreaterThan(0);
	});

	it("matches a range boundary exactly", () => {
		writeFileSync(join(root, "m"), "x");
		writeFileSync(join(root, "a0z"), "x");
		expect(globPaths(base("a[a-z]z"))).toEqual([]);
		writeFileSync(join(root, "a"), "x");
		writeFileSync(join(root, "c"), "x");
		expect(globPaths(base("[a-c]")).sort()).toEqual([base("a"), base("c")].sort());
		expect(globPaths(base("[b-c]"))).toEqual([base("c")]);
	});
});

describe("globPaths relative patterns", () => {
	// The vitest worker cwd is the package root in the repo and in the Stryker scratch copy alike.
	it("resolves non-absolute patterns against the process cwd", () => {
		expect(globPaths("vitest.config.ts")).toEqual(["vitest.config.ts"]);
		expect(globPaths("vitest.config.?s")).toEqual(["vitest.config.ts"]);
		expect(globPaths("definitely-missing-*.ts")).toEqual([]);
	});

	it("walks relative multi-component patterns", () => {
		const found = globPaths("test/core/permissions/guard/mutation/b/glob.test.ts");
		expect(found).toEqual(["test/core/permissions/guard/mutation/b/glob.test.ts"]);
	});
});

describe("globPaths literal close brackets and class edges", () => {
	it("treats a close bracket outside a class as a literal character", () => {
		writeFileSync(join(root, "a9]"), "x");
		expect(globPaths(base("a*]"))).toEqual([base("a9]")]);
		expect(globPaths(base("a*z"))).toEqual([]);
	});

	it("matches a single-character class exactly at the end of the pattern", () => {
		writeFileSync(join(root, "w"), "x");
		expect(globPaths(base("[w]"))).toEqual([base("w")]);
		expect(globPaths(base("[!w]"))).toEqual([]);
	});

	it("treats a dash before the closing bracket as a literal member", () => {
		writeFileSync(join(root, "y"), "x");
		writeFileSync(join(root, "-"), "x");
		expect(globPaths(base("[y-]")).sort()).toEqual([base("-"), base("y")].sort());
	});

	it("does not treat a trailing dash as a range even at the exact body end", () => {
		writeFileSync(join(root, "y"), "x");
		expect(globPaths(base("[y-]"))).toContain(base("y"));
		expect(globPaths(base("[y-]"))).not.toEqual([]);
	});
});

describe("globPaths path component artifacts", () => {
	it("keeps a dot component in a non-magic middle component", () => {
		expect(globPaths(`${root}/sub/./d.txt`)).toEqual([`${root}/sub/./d.txt`]);
	});

	it("treats a trailing slash after a file as the file itself", () => {
		expect(globPaths(`${root}/a.txt/`)).toEqual([base("a.txt")]);
		expect(globPaths(`${root}/missing.txt/`)).toEqual([]);
	});

	it("matches a degenerate range after a literal member", () => {
		writeFileSync(join(root, "z"), "x");
		expect(globPaths(base("[az-z]"))).toContain(base("z"));
		writeFileSync(join(root, "a"), "x");
		expect(globPaths(base("[az-z]")).sort()).toEqual([base("a"), base("z")].sort());
	});
});
