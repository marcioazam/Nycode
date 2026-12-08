// Mutation tests for src/core/permissions/guard/bash/protected-writes.ts.
import { mkdirSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { protectedWriteFindings } from "../../../../../../src/core/permissions/guard/bash/protected-writes.ts";

let tempDir: string;
let fakeHome: string;
let proj: string;
const savedHome = process.env.HOME;
const savedCdpath = process.env.CDPATH;

beforeEach(() => {
	tempDir = mkdtempSync(path.join(tmpdir(), "nycode-mut-a5-"));
	fakeHome = path.join(tempDir, "home");
	proj = path.join(tempDir, "proj");
	mkdirSync(path.join(fakeHome, ".ssh"), { recursive: true });
	mkdirSync(path.join(proj, ".git"), { recursive: true });
	mkdirSync(proj, { recursive: true });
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

/** `argv` is the full token vector (redirections included), `args` the words after the command name. */
const scan = (name: string, argv: string[], args?: string[]) =>
	protectedWriteFindings(name, argv, args ?? argv.slice(1), proj);
const levels = (name: string, argv: string[], args?: string[]) => scan(name, argv, args).map((f) => f[0]);

describe("write redirections", () => {
	it.each([">", ">>", ">|", "&>", "&>>", "<>"])("a redirect %s into git metadata is denied", (op) => {
		expect(levels("echo", ["echo", "x", op, ".git/config"])).toContain("deny");
	});
	it("other git metadata asks", () => {
		expect(levels("echo", ["echo", "x", ">", ".git/index"])).toContain("ask");
	});
	it("a redirect into the credential folder is denied", () => {
		expect(levels("echo", ["echo", "x", ">", `${fakeHome}/.ssh/config`])).toContain("deny");
	});
	it("a redirect into a free file is free", () => {
		expect(scan("echo", ["echo", "x", ">", "out.txt"])).toEqual([]);
	});
	it("a redirect without a target writes nothing", () => {
		expect(scan("echo", ["echo", "x", ">"])).toEqual([]);
	});
	it("the agent control file is denied", () => {
		expect(levels("echo", ["echo", "x", ">", `${fakeHome}/.nycode/agent/settings.json`])).toContain("deny");
	});
	it("STANDING.md of a memory directory is denied", () => {
		mkdirSync(path.join(proj, "memory"), { recursive: true });
		expect(levels("echo", ["echo", "x", ">", "memory/STANDING.md"])).toContain("deny");
	});
	it("a STANDING.md outside a memory directory is free", () => {
		expect(scan("echo", ["echo", "x", ">", "docs/STANDING.md"])).toEqual([]);
	});
	it("a quoted-punctuation target marker is stripped", () => {
		expect(levels("echo", ["echo", "x", ">", "\u0000.git/config"])).toContain("deny");
	});
});

describe("every-operand commands", () => {
	it.each(["rm", "unlink", "tee", "touch", "truncate", "shred"])("%s of the credential folder is denied", (cmd) => {
		expect(levels(cmd, [cmd, `${fakeHome}/.ssh/config`])).toContain("deny");
	});
	it("rm of a free file is free", () => {
		expect(scan("rm", ["rm", "junk.txt"])).toEqual([]);
	});
	it("flags are not operands", () => {
		expect(scan("rm", ["rm", "-rf", "junk.txt"])).toEqual([]);
	});
	it("a symlink into the credential folder is denied through the real path", () => {
		symlinkSync(fakeHome, path.join(proj, "homelink"));
		expect(levels("rm", ["rm", "homelink/.ssh/config"])).toContain("deny");
	});
});

describe("chmod is mode-only", () => {
	it("chmod of a credential file is free", () => {
		expect(scan("chmod", ["chmod", "600", `${fakeHome}/.ssh/config`])).toEqual([]);
	});
	it("chmod of git metadata is still denied", () => {
		expect(levels("chmod", ["chmod", "600", ".git/config"])).toContain("deny");
	});
	it("chmod of STANDING.md is still denied", () => {
		mkdirSync(path.join(proj, "memory"), { recursive: true });
		expect(levels("chmod", ["chmod", "600", "memory/STANDING.md"])).toContain("deny");
	});
});

describe("last-operand commands", () => {
	it.each(["cp", "mv", "install", "ln"])("%s into the credential folder is denied", (cmd) => {
		expect(levels(cmd, [cmd, "src.txt", `${fakeHome}/.ssh/config`])).toContain("deny");
	});
	it("the source operand is not a write target", () => {
		expect(scan("cp", ["cp", `${fakeHome}/.ssh/config`, "out.txt"])).toEqual([]);
	});
	it("cp -t scans the target directory", () => {
		expect(levels("cp", ["cp", "-t", `${fakeHome}/.ssh`, "src.txt"])).toContain("deny");
	});
	it("cp --target-directory= scans the target directory", () => {
		expect(levels("cp", ["cp", `--target-directory=${fakeHome}/.ssh`, "src.txt"])).toContain("deny");
	});
	it("a free destination is free", () => {
		expect(scan("cp", ["cp", "a.txt", "b.txt"])).toEqual([]);
	});
});

describe("path handling", () => {
	it("a tilde target expands to the home", () => {
		expect(levels("rm", ["rm", "~/.ssh/config"])).toContain("deny");
	});
	it("a relative target resolves against the cwd", () => {
		expect(levels("rm", ["rm", ".git/config"])).toContain("deny");
	});
	it("an unknown command scans only redirections", () => {
		expect(scan("frobnicator", ["frobnicator", `${fakeHome}/.ssh/config`])).toEqual([]);
	});
	it("empty and NUL targets are skipped", () => {
		expect(scan("rm", ["rm", ""])).toEqual([]);
		expect(scan("rm", ["rm", "a\0b"])).toEqual([]);
	});
});

describe("last-operand precision", () => {
	it("only the final operand of cp is the destination", () => {
		expect(scan("cp", ["cp", "x", `${fakeHome}/.ssh/config`, "out.txt"])).toEqual([]);
	});
});

describe("operand stripping precision", () => {
	it("an input-redirect target is not an rm operand", () => {
		expect(scan("rm", ["rm", "x", "<", ".git/config"])).toEqual([]);
	});
	it("an operand ending in a dash is still an operand", () => {
		expect(scan("rm", ["rm", ".git/x-"])).not.toEqual([]);
	});
	it("the mode-only set is empty for non-chmod commands", () => {
		const sshCwd = `${fakeHome}/.ssh`;
		expect(
			protectedWriteFindings("rm", ["rm", "Stryker was here"], ["Stryker was here"], sshCwd).map((f) => f[0]),
		).toContain("deny");
	});
	it("an empty target in a protected cwd is still skipped", () => {
		const sshCwd = `${fakeHome}/.ssh`;
		expect(protectedWriteFindings("rm", ["rm", ""], [""], sshCwd)).toEqual([]);
	});
});

describe("flag filtering precision", () => {
	it("a dash-prefixed word is never an operand even in a protected cwd", () => {
		const sshCwd = `${fakeHome}/.ssh`;
		expect(protectedWriteFindings("rm", ["rm", "-rf"], ["-rf"], sshCwd)).toEqual([]);
	});
});

describe("copies into a project secrets file", () => {
	it("asks for a copy whose destination is a secrets file", () => {
		expect(levels("cp", ["cp", "a.txt", ".env"])).toEqual(["ask"]);
		expect(levels("scp", ["scp", "host:a", "conf/.env.local"])).toEqual(["ask"]);
	});
	it("leaves a source operand before a target directory alone", () => {
		expect(levels("cp", ["cp", "-t", "config", "a.txt", ".env"])).toEqual([]);
	});
	it("leaves remote and example destinations alone", () => {
		expect(levels("scp", ["scp", "a.txt", "host:.env"])).toEqual([]);
		expect(levels("rsync", ["rsync", "a.txt", ".env.example"])).toEqual([]);
		expect(levels("tee", ["tee", ".env"])).toEqual([]);
	});
});
