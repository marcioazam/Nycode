// Mutation tests for src/core/permissions/guard/bash/read-scan.ts: pattern-first commands (grep/sed/awk/jq).
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { scanSegmentReads } from "../../../../../../src/core/permissions/guard/bash/read-scan.ts";

let tempDir: string;
let fakeHome: string;
let proj: string;
const savedHome = process.env.HOME;
const savedCdpath = process.env.CDPATH;

beforeEach(() => {
	tempDir = mkdtempSync(path.join(tmpdir(), "nycode-mut-a3-"));
	fakeHome = path.join(tempDir, "home");
	proj = path.join(tempDir, "proj");
	mkdirSync(path.join(fakeHome, ".ssh"), { recursive: true });
	writeFileSync(path.join(fakeHome, ".ssh", "id_rsa"), "key");
	mkdirSync(proj, { recursive: true });
	writeFileSync(path.join(proj, ".env"), "SECRET=1");
	process.env.HOME = fakeHome;
	delete process.env.CDPATH;
});

afterEach(() => {
	rmSync(tempDir, { recursive: true, force: true });
	if (savedHome === undefined) delete process.env.HOME;
	else process.env.HOME = savedHome;
	if (savedCdpath === undefined) delete process.env.CDPATH;
	else process.env.CDPATH = savedCdpath;
});

const scan = (argv: string[]) => scanSegmentReads(argv, argv, proj);
const denied = (argv: string[]) => scan(argv).some((f) => f[0] === "deny");

describe("pattern-first positional logic", () => {
	it.each([
		"grep",
		"egrep",
		"fgrep",
		"rg",
		"ag",
		"ack",
		"sed",
		"gsed",
		"awk",
		"gawk",
		"mawk",
		"nawk",
		"jq",
		"yq",
	])("%s scanning a secret file is denied", (cmd) => {
		expect(denied([cmd, "pattern", ".env"])).toBe(true);
	});
	it("the first positional is the pattern, not a file", () => {
		expect(denied(["grep", ".env", "readme.md"])).toBe(false);
	});
	it("with -e every positional is a file", () => {
		expect(denied(["grep", "-e", "x", ".env"])).toBe(true);
		expect(denied(["grep", "--regexp", "x", ".env"])).toBe(true);
		expect(denied(["grep", "--regexp=x", ".env"])).toBe(true);
	});
	it("sed --expression marks the pattern too", () => {
		expect(denied(["sed", "--expression", "s/a/b/", ".env"])).toBe(true);
	});
	it("-e as the last argument consumes nothing", () => {
		expect(scan(["grep", "-e"])).toEqual([]);
	});
	it("positionals after -- are files", () => {
		expect(denied(["grep", "-e", "x", "--", ".env"])).toBe(true);
	});
	it("without a pattern flag the first positional after -- is still the pattern", () => {
		expect(denied(["grep", "--", ".env", "readme.md"])).toBe(false);
		expect(denied(["grep", "--", "x", ".env"])).toBe(true);
	});
	it("a free file operand is fine", () => {
		expect(scan(["grep", "x", "readme.md"])).toEqual([]);
	});
});

describe("pattern files (-f)", () => {
	it("grep -f reads the pattern file", () => {
		expect(denied(["grep", "-f", ".env", "readme.md"])).toBe(true);
		expect(denied(["grep", "--file", ".env", "readme.md"])).toBe(true);
		expect(denied(["grep", "--file=.env", "readme.md"])).toBe(true);
	});
	it("grep -f as the last argument reads nothing", () => {
		expect(scan(["grep", "-f"])).toEqual([]);
	});
	it("sed -f reads the script file", () => {
		expect(denied(["sed", "-f", ".env"])).toBe(true);
	});
	it("-f makes the pattern present, so positionals are files", () => {
		expect(denied(["grep", "-f", "patterns.txt", ".env"])).toBe(true);
	});
});

describe("grep value options", () => {
	const opts = [
		"-m",
		"-A",
		"-B",
		"-C",
		"-g",
		"-t",
		"-T",
		"-d",
		"-D",
		"-M",
		"--max-count",
		"--max-depth",
		"--after-context",
		"--before-context",
		"--context",
		"--glob",
		"--iglob",
		"--type",
		"--type-not",
		"--color",
		"--exclude",
		"--include",
		"--exclude-dir",
		"--encoding",
		"--threads",
		"-j",
	];
	it("the value of a grep value-option is not a file", () => {
		for (const opt of opts) {
			expect(denied(["grep", "-e", "x", opt, ".env", "readme.md"]), opt).toBe(false);
		}
	});
	it("an unknown option does not consume the next word", () => {
		expect(denied(["grep", "-e", "x", "--unknown", ".env"])).toBe(true);
	});
	it("a value option with = consumes no extra word", () => {
		expect(denied(["grep", "-e", "x", "--glob=*.md", ".env"])).toBe(true);
	});
});

describe("awk options", () => {
	it.each(["-F", "-v"])("%s consumes its value", (opt) => {
		expect(denied(["awk", opt, ".env", "{print}", "readme.md"])).toBe(false);
	});
	it("the awk program is the first positional", () => {
		expect(denied(["awk", "{print}", ".env"])).toBe(true);
	});
	it("an awk program in .env position is not a file", () => {
		expect(denied(["awk", ".env", "readme.md"])).toBe(false);
	});
});

describe("jq file options", () => {
	it.each(["--rawfile", "--slurpfile"])("jq %s reads its file argument", (opt) => {
		expect(denied(["jq", opt, "var", ".env", "."])).toBe(true);
	});
	it("jq --rawfile consumes both values", () => {
		expect(denied(["jq", "--rawfile", "var", "free.txt", ".env"])).toBe(false);
	});
	it("jq --rawfile at the end without enough arguments scans nothing extra", () => {
		expect(scan(["jq", "--rawfile", "var"])).toEqual([]);
	});
	it("--rawfile is not special for grep", () => {
		expect(denied(["grep", "-e", "x", "--rawfile", "var", ".env"])).toBe(true);
	});
	it.each(["--arg", "--argjson"])("jq %s values are data, not files", (opt) => {
		expect(denied(["jq", opt, "var", ".env", "."])).toBe(false);
	});
	it("jq filter is the first positional", () => {
		expect(denied(["jq", ".", ".env"])).toBe(true);
		expect(denied(["jq", ".env", "readme.md"])).toBe(false);
	});
});

describe("positional edge cases", () => {
	it("a bare dash is a positional before any --", () => {
		expect(denied(["grep", "-", ".env"])).toBe(true);
	});
	it("the pattern of -e is consumed even with several patterns", () => {
		expect(denied(["grep", "-e", ".env", "-e", "y", "readme.md"])).toBe(false);
	});
});

describe("consumption of flag-like values", () => {
	it("grep -e consumes even a flag-like pattern", () => {
		expect(denied(["grep", "-e", "-l", ".env"])).toBe(true);
	});
	it("awk -F consumes even a flag-like value", () => {
		expect(denied(["awk", "-F", "-v", "prog", ".env"])).toBe(true);
	});
	it("grep --from-file reads the pattern file", () => {
		expect(denied(["grep", "--from-file", ".env", "readme.md"])).toBe(true);
	});
	it("grep --expression is a pattern source", () => {
		expect(denied(["grep", "--expression", "x", ".env"])).toBe(true);
	});
});

describe("glob realpath", () => {
	it("a glob match that links to a secret is denied", () => {
		symlinkSync(path.join(fakeHome, ".ssh", "id_rsa"), path.join(proj, "lsecret"));
		expect(denied(["cat", "ls*"])).toBe(true);
	});
});

describe("double-dash in pattern-first commands", () => {
	it("a flag-like word after -- is a positional", () => {
		expect(denied(["grep", "--", "-z", ".env"])).toBe(true);
	});
	it("a flag-like word after -- with -e is scanned as a file", () => {
		expect(scan(["grep", "-e", "p", "--", "-z"])).toEqual([]);
	});
});

describe("pattern-file consumption", () => {
	it("grep -f consumes even a flag-like value", () => {
		expect(denied(["grep", "-f", "-e", ".env"])).toBe(true);
	});
	it("grep value options consume even a flag-like value", () => {
		expect(denied(["grep", "-e", "p", "--glob", "-z", ".env"])).toBe(true);
	});
});

describe("jq positional precision", () => {
	it("the jq filter after file options is not a file", () => {
		expect(scan(["jq", "--slurpfile", "v", "free.txt", ".env", "x"])).toEqual([]);
		expect(scan(["jq", "--rawfile", "v", "free.txt", ".env", "x"])).toEqual([]);
	});
	it("an attached pattern file does not consume the next word", () => {
		expect(denied(["grep", "--file=x", ".env"])).toBe(true);
	});
});

describe("jq key precision", () => {
	it("an unknown jq flag does not skip two words", () => {
		expect(denied(["jq", "-z", "f", ".env"])).toBe(true);
	});
});

describe("awk value consumption precision", () => {
	it("the consumed -F value is not the program positional", () => {
		expect(scan(["awk", "-F", ",", ".env"])).toEqual([]);
	});
	it("the consumed -v value is not the program positional", () => {
		expect(scan(["awk", "-v", ",", ".env"])).toEqual([]);
	});
	it("grep --expression=x marks the pattern as given", () => {
		expect(denied(["grep", "--expression=x", ".env"])).toBe(true);
	});
});

describe("awk consumption of attached and unknown flags", () => {
	it("an attached -F value does not consume the next word", () => {
		expect(denied(["awk", "-F=,", "prog", ".env"])).toBe(true);
	});
	it("an unknown awk flag does not consume the next word", () => {
		expect(denied(["awk", "-z", "x", ".env"])).toBe(true);
	});
});

describe("awk-only value options", () => {
	it("sed does not consume -v values", () => {
		expect(denied(["sed", "-v", "x", ".env"])).toBe(true);
	});
	it("grep does not consume -F values", () => {
		expect(denied(["grep", "-e", "p", "-F", "x", ".env"])).toBe(true);
	});
});
