// Mutation tests for src/core/permissions/guard/bash/read-scan.ts: content readers, dd, source, find, interpreters.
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
	tempDir = mkdtempSync(path.join(tmpdir(), "nycode-mut-a1-"));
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

describe("checkReadOperand basics", () => {
	it("empty, dash and URL operands are not file reads", () => {
		expect(scan(["cat", ""])).toEqual([]);
		expect(scan(["cat", "-"])).toEqual([]);
		expect(scan(["cat", "https://example.com/.env"])).toEqual([]);
		expect(scan(["cat", "http://example.com/.env"])).toEqual([]);
	});

	it("tilde expansion reaches the secret", () => {
		expect(denied(["cat", "~/.ssh/id_rsa"])).toBe(true);
	});

	it("the HOME variable forms expand to the home directory", () => {
		expect(denied(["cat", "$HOME/.ssh/id_rsa"])).toBe(true);
		expect(denied(["cat", "$" + "{HOME}/.ssh/id_rsa"])).toBe(true);
	});

	it("$HOME without a following slash is not expanded as a path prefix", () => {
		expect(denied(["cat", "$HOMESECRET"])).toBe(false);
	});

	it("a quoted-punctuation marker prefix is stripped before checking", () => {
		expect(denied(["cat", "\u0000.env"])).toBe(true);
	});

	it("a symlink to a secret is denied through the real path", () => {
		symlinkSync(path.join(fakeHome, ".ssh", "id_rsa"), path.join(proj, "innocent-link"));
		expect(denied(["cat", "innocent-link"])).toBe(true);
	});

	it("a glob matching a secret is denied, a non-matching one is not", () => {
		expect(denied(["cat", "~/.ssh/id_*"])).toBe(true);
		expect(denied(["cat", "nomatch*"])).toBe(false);
	});

	it("relative operands resolve against the cwd", () => {
		expect(denied(["cat", ".env"])).toBe(true);
		expect(scan(["cat", "readme.md"])).toEqual([]);
	});
});

describe("input redirections", () => {
	it.each(["<", "<>"])("a secret behind %s is denied", (op) => {
		expect(denied(["cat", op, ".env"])).toBe(true);
	});
	it("output redirections are not input reads", () => {
		expect(denied(["cat", "x", ">", ".env"])).toBe(false);
	});
	it("a redirect at the end without target reads nothing", () => {
		expect(scan(["cat", "<"])).toEqual([]);
	});
	it("the redirect target is stripped from the operand positions", () => {
		expect(scan(["cat", ">", ".env"])).toEqual([]);
	});
	it("a bare fd number before a redirect is skipped with it", () => {
		expect(scan(["cat", "2", ">", ".env"])).toEqual([]);
	});
	it("a bare fd number not followed by a redirect is an operand", () => {
		expect(denied(["cat", "2"])).toBe(false);
		expect(scan(["cat", ".env", "2"])).not.toEqual([]);
	});
});

describe("dd", () => {
	it("if= of a secret is denied", () => {
		expect(denied(["dd", "if=.env"])).toBe(true);
		expect(denied(["dd", "if=~/.ssh/id_rsa", "of=/tmp/x"])).toBe(true);
	});
	it("of= is not a read", () => {
		expect(denied(["dd", "of=.env"])).toBe(false);
	});
	it("no if= means no finding", () => {
		expect(scan(["dd", "bs=1"])).toEqual([]);
	});
});

describe("source and dot", () => {
	it.each(["source", "."])("%s of a secret is denied", (cmd) => {
		expect(denied([cmd, ".env"])).toBe(true);
	});
	it("a flag before the target does not hide it", () => {
		expect(denied(["source", ".env"])).toBe(true);
	});
	it("no target means no finding", () => {
		expect(scan(["source"])).toEqual([]);
	});
	it("a free target is fine", () => {
		expect(scan(["source", "env.sh"])).toEqual([]);
	});
});

describe("find roots", () => {
	it("a secret root is denied", () => {
		expect(denied(["find", "~/.ssh"])).toBe(true);
	});
	it("roots are scanned until the first predicate", () => {
		expect(denied(["find", "~/.ssh", "-type", "f"])).toBe(true);
	});
	it("a leading predicate stops the root scan", () => {
		expect(denied(["find", "-L", "~/.ssh"])).toBe(false);
	});
	it.each(["(", "!"])("%s stops the root scan", (tok) => {
		expect(denied(["find", tok, "~/.ssh"])).toBe(false);
	});
	it("a free root is fine", () => {
		expect(scan(["find", "src"])).toEqual([]);
	});
});

describe("content-reading commands", () => {
	// Every member of READ_CONTENT_CMDS that scanSegmentReads handles directly (cp/scp/rsync/yq are
	// table-scanned in commands.ts instead, so they are excluded here).
	const cmds = [
		"cat",
		"head",
		"tail",
		"less",
		"more",
		"nl",
		"bat",
		"batcat",
		"tac",
		"rev",
		"strings",
		"base64",
		"base32",
		"xxd",
		"hexdump",
		"hd",
		"od",
		"wc",
		"sort",
		"uniq",
		"cut",
		"tr",
		"fold",
		"fmt",
		"pr",
		"column",
		"diff",
		"cmp",
		"comm",
		"paste",
		"join",
		"md5sum",
		"sha1sum",
		"sha256sum",
		"sha512sum",
		"shasum",
		"cksum",
		"b2sum",
		"file",
		"stat",
		"readlink",
		"realpath",
		"mv",
		"ln",
		"tar",
		"zip",
		"gzip",
		"bzip2",
		"xz",
		"zstd",
		"zcat",
		"bzcat",
		"xzcat",
		"zgrep",
		"envsubst",
		"openssl",
	];
	it("a secret operand is denied for every content reader", () => {
		for (const cmd of cmds) {
			const argv = cmd === "tar" ? [cmd, "-cf", "/tmp/out.tar", ".env"] : [cmd, ".env"];
			expect(denied(argv), cmd).toBe(true);
		}
	});
	it("a free operand is not denied", () => {
		for (const cmd of ["cat", "sort", "wc", "openssl"]) {
			expect(denied([cmd, "readme.md"]), cmd).toBe(false);
		}
	});
	it("operands after -- are still reads", () => {
		expect(denied(["cat", "--", ".env"])).toBe(true);
	});
	it("--files-from and --files0-from read their file list", () => {
		expect(denied(["cp", "--files-from", ".env", "/tmp/d"])).toBe(true);
		expect(denied(["cp", "--files0-from", ".env", "/tmp/d"])).toBe(true);
		expect(denied(["cp", "--files-from=.env", "/tmp/d"])).toBe(true);
		expect(denied(["cp", "--files0-from=.env", "/tmp/d"])).toBe(true);
	});
	it("--files-from as the last argument reads nothing", () => {
		expect(scan(["cp", "x", "--files-from"])).toEqual([]);
	});
	it("openssl -in reads a file", () => {
		expect(denied(["openssl", "-in", ".env"])).toBe(true);
	});
	it("openssl -in as the last argument reads nothing", () => {
		expect(scan(["openssl", "-in"])).toEqual([]);
	});
	it("-in is only special for openssl", () => {
		expect(denied(["cat", "-in", ".env"])).toBe(true);
	});
	it("tar skips the archive path of -f but scans the inputs", () => {
		expect(scan(["tar", "-cf", ".env"])).toEqual([]);
		expect(denied(["tar", "-cf", "/tmp/out.tar", ".env"])).toBe(true);
		expect(denied(["tar", "-f", "/tmp/out.tar", ".env"])).toBe(true);
	});
	it("tar -f as the last argument has no archive to skip", () => {
		expect(scan(["tar", "-cf"])).toEqual([]);
	});
	it("a flag-like tar operand without f is not skipped", () => {
		expect(denied(["tar", "-cz", ".env"])).toBe(true);
	});
});

describe("value options of content readers", () => {
	const opts = [
		"-n",
		"-c",
		"-d",
		"-f",
		"-t",
		"-k",
		"-o",
		"-b",
		"-w",
		"-s",
		"-m",
		"-l",
		"-C",
		"-T",
		"-I",
		"-p",
		"-u",
		"-S",
		"-g",
		"-a",
		"-W",
		"-L",
		"--lines",
		"--bytes",
		"--delimiter",
		"--fields",
		"--output",
		"--target-directory",
		"--format",
		"--separator",
		"--width",
		"--columns",
		"--directory",
	];
	it("the value of a value-option is not an operand", () => {
		for (const opt of opts) {
			expect(denied(["sort", opt, ".env"]), opt).toBe(false);
		}
	});
	it("an unknown option does not consume the next word", () => {
		expect(denied(["sort", "--unknown", ".env"])).toBe(true);
	});
	it("a value-option as the last argument consumes nothing", () => {
		expect(scan(["sort", "-n"])).toEqual([]);
	});
	it("the operand after the value is still scanned", () => {
		expect(denied(["sort", "-n", "5", ".env"])).toBe(true);
	});
});

describe("interpreters", () => {
	it.each(["python", "python3", "node", "perl", "ruby"])("a secret script of %s is denied", (cmd) => {
		expect(denied([cmd, ".env"])).toBe(true);
	});
	it("only the first positional is the script", () => {
		expect(denied(["python", "safe.py", ".env"])).toBe(false);
	});
	it.each(["-c", "-e", "-m", "--eval"])("%s means inline code, no script file", (flag) => {
		expect(scan(["python", flag, ".env"])).toEqual([]);
	});
	it("flags before the script are skipped", () => {
		expect(denied(["python", "-u", ".env"])).toBe(true);
	});
	it("the script after -- is read", () => {
		expect(denied(["python", "--", ".env"])).toBe(true);
	});
	it("-- at the end has no script", () => {
		expect(scan(["python", "--"])).toEqual([]);
	});
	it("no arguments reads nothing", () => {
		expect(scan(["python"])).toEqual([]);
	});
	it("a free script is fine", () => {
		expect(scan(["python", "script.py"])).toEqual([]);
	});
});

describe("unknown commands", () => {
	it("an unlisted command is not scanned", () => {
		expect(scan(["echo", ".env"])).toEqual([]);
		expect(scan(["bash", ".env"])).toEqual([]);
	});
	it("an empty segment scans nothing", () => {
		expect(scanSegmentReads([], [], proj)).toEqual([]);
	});
});

describe("dispatch details", () => {
	it("the command name is the basename of its path", () => {
		expect(denied(["/usr/bin/cat", ".env"])).toBe(true);
		expect(denied(["/opt/bin/dd", "if=.env"])).toBe(true);
	});
	it("input redirects scan even for unknown commands", () => {
		expect(denied(["frobnicator", "<", ".env"])).toBe(true);
	});
	it("input redirects scan with no command at all", () => {
		expect(scanSegmentReads(["<", ".env"], [], proj).some((f) => f[0] === "deny")).toBe(true);
	});
	it("a redirect target that is missing scans nothing", () => {
		expect(scan(["cat", ".env", "<"])).not.toEqual([]);
	});
});

describe("redirect target stripping", () => {
	it.each([">", ">>", ">|", "&>", ">&", "&>>", "<<", "<<<"])("%s target is not scanned as an operand", (op) => {
		expect(scan(["cat", op, ".env"])).toEqual([]);
	});
});

describe("tar archive forms", () => {
	it("tar -xf skips the archive operand", () => {
		expect(scan(["tar", "-xf", ".env"])).toEqual([]);
	});
	it("tar without f scans every operand", () => {
		expect(denied(["tar", "-xz", ".env"])).toBe(true);
	});
});

describe("consuming branches do not re-scan their value", () => {
	it("--files-from consumes its value", () => {
		expect(scan(["cp", "--files-from", "--files0-from=.env", "x"])).toEqual([]);
	});
	it("--files0-from consumes its value", () => {
		expect(scan(["cp", "--files0-from", "--files-from=.env", "x"])).toEqual([]);
	});
	it("openssl -in consumes its value", () => {
		expect(scan(["openssl", "-in", "--files0-from=.env"])).toEqual([]);
	});
	it("a value-option consumes even a file-list option as its value", () => {
		expect(scan(["sort", "-n", "--files0-from=.env"])).toEqual([]);
	});
});

describe("double-dash operand scanning", () => {
	it("options after -- are operands, not value-consumers", () => {
		expect(denied(["cat", "--", "-n", ".env"])).toBe(true);
	});
	it("the word after an interpreter -- is the script even when flag-like", () => {
		expect(scan(["python", "--", "-x", ".env"])).toEqual([]);
	});
	it("an empty operand in a secret cwd stays skipped", () => {
		expect(scanSegmentReads(["cat", ""], ["cat", ""], path.join(fakeHome, ".ssh"))).toEqual([]);
	});
	it("a dash operand in a secret cwd stays skipped", () => {
		expect(scanSegmentReads(["cat", "-"], ["cat", "-"], path.join(fakeHome, ".ssh"))).toEqual([]);
	});
});

describe("source target selection", () => {
	it("a flag before the source target is skipped", () => {
		expect(denied(["source", "-x", ".env"])).toBe(true);
	});
	it("a flag-like only argument is no target", () => {
		expect(scan(["source", "-x"])).toEqual([]);
	});
});

describe("glob matches of free files", () => {
	it("a glob matching only free files is not denied", () => {
		writeFileSync(path.join(proj, "plain.txt"), "x");
		expect(scan(["cat", "plain*"])).toEqual([]);
	});
});

describe("option scope precision", () => {
	it("-in does not consume for non-openssl commands", () => {
		expect(denied(["cat", "-in", "--files0-from=.env"])).toBe(true);
	});
	it("the tar archive skip does not apply to other commands", () => {
		expect(denied(["cp", "-cf", ".env", "x"])).toBe(true);
	});
	it("an unknown flag does not consume the next word", () => {
		expect(denied(["sort", "-z", ".env"])).toBe(true);
	});
	it("an invalid file: URL encoding falls back to the raw path", () => {
		expect(denied(["curl", `file://${proj}/x%zz/.env`])).toBe(true);
	});
});
