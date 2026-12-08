// Mutation tests for src/core/permissions/guard/bash/inline-code.ts.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { inlineCode, inlineCodeFindings } from "../../../../../../src/core/permissions/guard/bash/inline-code.ts";
import type { Finding } from "../../../../../../src/core/permissions/guard/lex/tokens.ts";

let tempDir: string;
let fakeHome: string;
let proj: string;
const savedHome = process.env.HOME;
const savedCdpath = process.env.CDPATH;

beforeEach(() => {
	tempDir = mkdtempSync(path.join(tmpdir(), "nycode-mut-a4-"));
	fakeHome = path.join(tempDir, "home");
	proj = path.join(tempDir, "proj");
	mkdirSync(fakeHome, { recursive: true });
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

describe("inlineCode extraction", () => {
	it("python -c takes the next argument", () => {
		expect(inlineCode("python", ["-c", "print(1)"])).toBe("print(1)");
		expect(inlineCode("python3", ["-c", "print(1)"])).toBe("print(1)");
	});
	it("node code flags", () => {
		expect(inlineCode("node", ["-e", "x"])).toBe("x");
		expect(inlineCode("node", ["--eval", "x"])).toBe("x");
		expect(inlineCode("node", ["-p", "x"])).toBe("x");
		expect(inlineCode("node", ["--print", "x"])).toBe("x");
	});
	it("ruby and perl -e", () => {
		expect(inlineCode("ruby", ["-e", "x"])).toBe("x");
		expect(inlineCode("perl", ["-e", "x"])).toBe("x");
		expect(inlineCode("perl", ["-E", "x"])).toBe("x");
	});
	it("--eval= carries the code inline", () => {
		expect(inlineCode("node", ["--eval=x"])).toBe("x");
	});
	it("an unknown interpreter has no inline code", () => {
		expect(inlineCode("bash", ["-c", "x"])).toBeUndefined();
		expect(inlineCode("sh", ["-c", "x"])).toBeUndefined();
	});
	it("a script path means no inline code", () => {
		expect(inlineCode("python", ["script.py"])).toBeUndefined();
		expect(inlineCode("python", ["-u", "script.py"])).toBeUndefined();
	});
	it("-- ends the flags", () => {
		expect(inlineCode("python", ["--", "-c"])).toBeUndefined();
	});
	it("no code flag means undefined", () => {
		expect(inlineCode("python", [])).toBeUndefined();
		expect(inlineCode("python", ["-u"])).toBeUndefined();
	});
	it("python value flags consume their value", () => {
		expect(inlineCode("python", ["-W", "error", "-c", "x"])).toBe("x");
		expect(inlineCode("python", ["-X", "dev", "-c", "x"])).toBe("x");
	});
	it("node value flags consume their value", () => {
		for (const opt of ["-r", "--require", "--import", "--loader", "--experimental-loader", "-C", "--conditions"]) {
			expect(inlineCode("node", [opt, "mod", "-e", "x"]), opt).toBe("x");
		}
	});
	it("ruby and perl value flags consume their value", () => {
		expect(inlineCode("ruby", ["-I", "lib", "-e", "x"])).toBe("x");
		expect(inlineCode("ruby", ["-r", "lib", "-e", "x"])).toBe("x");
		expect(inlineCode("perl", ["-I", "lib", "-e", "x"])).toBe("x");
		expect(inlineCode("perl", ["-M", "mod", "-e", "x"])).toBe("x");
		expect(inlineCode("perl", ["-m", "mod", "-e", "x"])).toBe("x");
	});
	it("an attached value of a value flag is skipped", () => {
		expect(inlineCode("python", ["-Werror", "-c", "x"])).toBe("x");
		expect(inlineCode("ruby", ["-Ilib", "-e", "x"])).toBe("x");
	});
	it("an unknown long flag does not consume the next word", () => {
		expect(inlineCode("node", "--inspect=x".split(" ").concat(["-e", "y"]))).toBe("y");
	});
	it("code attached to the short flag is the tail", () => {
		expect(inlineCode("python", ["-cprint(1)"])).toBe("print(1)");
	});
	it("a cluster ending in the code flag takes the next argument", () => {
		expect(inlineCode("perl", ["-pe", "x"])).toBe("x");
	});
	it("a cluster whose tail is only code flags takes the next argument", () => {
		expect(inlineCode("perl", ["-eE", "x"])).toBe("x");
	});
});

describe("inlineCodeFindings", () => {
	const noShell = () => [] as Finding[];
	const findings = (name: string, args: string[], judge: (t: string) => Finding[] = noShell) =>
		inlineCodeFindings(name, args, proj, judge);
	const levels = (name: string, args: string[], judge?: (t: string) => Finding[]) =>
		findings(name, args, judge).map((f) => f[0]);

	it("a secret literal in the code is denied", () => {
		expect(levels("python", ["-c", "open('.env')"])).toContain("deny");
	});
	it("double-quoted literals count too", () => {
		expect(levels("python", ["-c", 'open(".env")'])).toContain("deny");
	});
	it("backtick literals count too", () => {
		expect(levels("node", ["-e", "x=`.env`"])).toContain("deny");
	});
	it("a free literal is fine", () => {
		expect(findings("python", ["-c", "open('readme.md')"])).toEqual([]);
	});
	it("literals with blanks or glob characters are prose, not paths", () => {
		expect(findings("python", ["-c", "open('.env local')"])).toEqual([]);
		expect(findings("python", ["-c", "open('*')"])).toEqual([]);
		expect(findings("python", ["-c", "open('.env?')"])).toEqual([]);
	});
	it("no inline code means no findings", () => {
		expect(findings("python", ["script.py"])).toEqual([]);
	});
	it("shell-executing code judges each literal as shell text", () => {
		const judge = (t: string) => (t === "rm x" ? ([["deny", "d"]] as Finding[]) : []);
		expect(levels("python", ["-c", "import os; os.system('rm x')"], judge)).toContain("deny");
	});
	it("without shell execution the shell judge is not consulted", () => {
		const judge = () => [["deny", "d"]] as Finding[];
		expect(findings("python", ["-c", "print('hi')"], judge)).toEqual([]);
	});
	it("with several literals the joined text is judged too", () => {
		const judge = (t: string) => (t === "rm -rf x" ? ([["deny", "d"]] as Finding[]) : []);
		expect(levels("python", ["-c", "os.system('rm' + '-rf x')"], judge)).toContain("deny");
	});
	it("a single literal is not doubled into a joined text", () => {
		const seen: string[] = [];
		const judge = (t: string): Finding[] => {
			seen.push(t);
			return [];
		};
		findings("python", ["-c", "os.system('rm x')"], judge);
		expect(seen).toEqual(["rm x"]);
	});
	it.each([
		["python", "import shutil; shutil.rmtree('x')"],
		["python", "import os; os.remove('x')"],
		["python", "os.unlink('x')"],
		["node", "require('fs').rmSync('x')"],
		["node", "unlinkSync('x')"],
		["ruby", "File.delete('x')"],
		["perl", "unlink('x')"],
	])("%s deleting files in inline code asks", (name, code) => {
		expect(levels(name, ["-e", code]).concat(levels(name, ["-c", code]))).toContain("ask");
	});
	it("harmless one-liners stay free", () => {
		expect(findings("python", ["-c", "print(1+1)"])).toEqual([]);
	});
});

describe("inlineCode flag termination", () => {
	it("a script path before the code flag means no inline code", () => {
		expect(inlineCode("python", ["script.py", "-c", "x"])).toBeUndefined();
		expect(inlineCode("python", ["--", "-c", "x"])).toBeUndefined();
	});
	it("an attached = on a short flag is part of the code tail", () => {
		expect(inlineCode("node", ["-e=x"])).toBe("=x");
	});
});

describe("inlineCode long-option edges", () => {
	it("a long flag one char past a code flag is not the code flag", () => {
		expect(inlineCode("node", ["--evalx"])).toBeUndefined();
	});
	it("an empty literal is not a path", () => {
		expect(inlineCodeFindings("python", ["-c", "x=''"], proj, () => [])).toEqual([]);
	});
});

describe("inlineCode cluster tail precision", () => {
	it("a tail of a lone dash is attached code, not a cluster", () => {
		expect(inlineCode("node", ["-e-", "NEXT"])).toBe("-");
	});
});
