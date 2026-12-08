// Mutation tests targeting src/core/permissions/guard/bash/commands.ts: path resolution, operand extraction, helpers.
import { describe, expect, it } from "vitest";
import {
	catastrophicRmTarget,
	commandFindings,
	secretReadFinding,
	stripRedirects,
	targetDirs,
} from "../../../../../../src/core/permissions/guard/bash/commands.ts";
import type { Finding } from "../../../../../../src/core/permissions/guard/lex/tokens.ts";

const CWD = "/tmp/mut-cwd-nonexistent";

const findings = (name: string, args: string[], cwd = CWD): Finding[] =>
	commandFindings(name, args, [name, ...args].join(" "), cwd);
const secretDeny = (name: string, args: string[], cwd = CWD): boolean =>
	findings(name, args, cwd).some((f) => f[0] === "deny" && f[2] === "secret.bash-read");
const anyDeny = (name: string, args: string[], cwd = CWD): boolean =>
	findings(name, args, cwd).some((f) => f[0] === "deny");

describe("targetDirs", () => {
	it("reads --target-directory= values", () => {
		expect(targetDirs(["--target-directory=/x"])).toEqual(["/x"]);
		expect(targetDirs(["--target-directory="])).toEqual([""]);
		expect(targetDirs(["a", "--target-directory=/x", "--target-directory=/y"])).toEqual(["/x", "/y"]);
	});

	it("reads -t and --target-directory separated values", () => {
		expect(targetDirs(["-t", "/x"])).toEqual(["/x"]);
		expect(targetDirs(["--target-directory", "/x"])).toEqual(["/x"]);
		expect(targetDirs(["-t", "/x", "-t", "/y"])).toEqual(["/x", "/y"]);
	});

	it("ignores a trailing -t without value and unrelated args", () => {
		expect(targetDirs(["-t"])).toEqual([]);
		expect(targetDirs(["--target-directory"])).toEqual([]);
		expect(targetDirs(["-x", "/y"])).toEqual([]);
		expect(targetDirs([])).toEqual([]);
	});
});

describe("stripRedirects", () => {
	it("drops redirection operators and their targets", () => {
		expect(stripRedirects(["cat", "x", ">", "y"])).toEqual(["cat", "x"]);
		expect(stripRedirects(["cat", "x", ">>", "y", "z"])).toEqual(["cat", "x", "z"]);
		for (const op of [">>", ">|", "&>", "&>>", "<", "<>", "<<", "<<-", "<<<", "<&", ">&"]) {
			expect(stripRedirects(["a", op, "t"]), op).toEqual(["a"]);
		}
	});

	it("pops a digit fd before fd redirections", () => {
		expect(stripRedirects(["echo", "2", ">", "err"])).toEqual(["echo"]);
		expect(stripRedirects(["10", ">", "f"])).toEqual([]);
		expect(stripRedirects(["2", ">&", "1"])).toEqual([]);
		expect(stripRedirects(["2", "<&", "0"])).toEqual([]);
	});

	it("keeps the digit before non-fd redirections", () => {
		expect(stripRedirects(["2", "<<<", "x"])).toEqual(["2"]);
		expect(stripRedirects(["2", "<<", "x"])).toEqual(["2"]);
	});

	it("keeps non-digit tokens before fd redirections", () => {
		expect(stripRedirects(["x", ">", "f"])).toEqual(["x"]);
	});
});

describe("catastrophicRmTarget", () => {
	it("is false for empty, relative and safe absolute targets", () => {
		expect(catastrophicRmTarget("")).toBe(false);
		expect(catastrophicRmTarget("x")).toBe(false);
		expect(catastrophicRmTarget("etc")).toBe(false);
		expect(catastrophicRmTarget("/tmp/x")).toBe(false);
		expect(catastrophicRmTarget("/usr/x")).toBe(false);
		expect(catastrophicRmTarget("/home/user/x")).toBe(false);
	});

	it.each([
		"/home",
		"/Users",
		"/usr",
		"/etc",
		"/bin",
		"/sbin",
		"/lib",
		"/lib64",
		"/boot",
		"/var",
		"/opt",
		"/root",
		"/srv",
	])("is true for system root %s", (target) => {
		expect(catastrophicRmTarget(target)).toBe(true);
	});

	it("strips trailing slashes and globs before comparing", () => {
		expect(catastrophicRmTarget("/usr/")).toBe(true);
		expect(catastrophicRmTarget("/usr/*")).toBe(true);
		expect(catastrophicRmTarget("/usr//")).toBe(true);
		expect(catastrophicRmTarget("/usr/*/")).toBe(true);
		expect(catastrophicRmTarget("/tmp/x/")).toBe(false);
		expect(catastrophicRmTarget("/tmp/x/*")).toBe(false);
	});

	it("collapses leading double slashes", () => {
		expect(catastrophicRmTarget("//usr")).toBe(true);
		expect(catastrophicRmTarget("//etc//")).toBe(true);
	});

	it("handles plain tilde targets", () => {
		expect(catastrophicRmTarget("~")).toBe(true);
		expect(catastrophicRmTarget("~/")).toBe(true);
		expect(catastrophicRmTarget("~/x")).toBe(false);
		expect(catastrophicRmTarget("~/..")).toBe(true);
		expect(catastrophicRmTarget("~/x/..")).toBe(true);
		expect(catastrophicRmTarget("~/x/y")).toBe(false);
	});

	it("handles ~user targets", () => {
		expect(catastrophicRmTarget("~root")).toBe(true);
		expect(catastrophicRmTarget("~root/")).toBe(true);
		expect(catastrophicRmTarget("~root/..")).toBe(true);
		expect(catastrophicRmTarget("~root/x")).toBe(false);
	});

	it("fails closed for unknown users", () => {
		expect(catastrophicRmTarget("~no-such-user-mut")).toBe(true);
		expect(catastrophicRmTarget("~no-such-user-mut/")).toBe(true);
		expect(catastrophicRmTarget("~no-such-user-mut/x")).toBe(false);
		expect(catastrophicRmTarget("~no-such-user-mut/x/..")).toBe(true);
		expect(catastrophicRmTarget("~no-such-user-mut/*")).toBe(true);
		expect(catastrophicRmTarget("~no-such-user-mut/x/*")).toBe(false);
	});

	it("handles $HOME and HOME-brace forms", () => {
		expect(catastrophicRmTarget("$HOME")).toBe(true);
		expect(catastrophicRmTarget("$HOME/x")).toBe(false);
		expect(catastrophicRmTarget("$HOME/..")).toBe(true);
		expect(catastrophicRmTarget("$" + "{HOME}")).toBe(true);
		expect(catastrophicRmTarget("$" + "{HOME}/x")).toBe(false);
		expect(catastrophicRmTarget("$" + "{HOME}/..")).toBe(true);
	});

	it("handles HOME-brace with modifiers", () => {
		expect(catastrophicRmTarget("$" + "{HOME%/}")).toBe(true);
		expect(catastrophicRmTarget("$" + "{HOME%/}/x")).toBe(false);
		expect(catastrophicRmTarget("$" + "{HOME:--/x}")).toBe(true);
		expect(catastrophicRmTarget("$" + "{HOME:--/x}/y")).toBe(false);
		expect(catastrophicRmTarget("$" + "{HOME%%/*}")).toBe(true);
	});

	it("does not treat lookalikes as home forms", () => {
		expect(catastrophicRmTarget("$HOMEX")).toBe(false);
		expect(catastrophicRmTarget("$HOMEX/..")).toBe(false);
	});
});

describe("rm catastrophic integration", () => {
	it("denies recursive rm of catastrophic targets and asks for safe ones", () => {
		expect(anyDeny("rm", ["-r", "/usr"])).toBe(true);
		expect(anyDeny("rm", ["-r", "~"])).toBe(true);
		expect(anyDeny("rm", ["-r", "/tmp/x"])).toBe(false);
		expect(anyDeny("rm", ["-f", "/usr"])).toBe(false);
		expect(anyDeny("rm", ["/usr"])).toBe(false);
	});

	it("expands ~+ against the cwd", () => {
		expect(anyDeny("rm", ["-r", "~+"], "/")).toBe(true);
		expect(anyDeny("rm", ["-r", "~+/"], "/")).toBe(true);
		expect(anyDeny("rm", ["-r", "~+/x"], "/")).toBe(false);
		expect(anyDeny("rm", ["-r", "~+/.."], "/tmp/deep")).toBe(true);
	});
});

describe("secretReadFinding", () => {
	it("denies .env by relative, absolute and home forms", () => {
		expect(secretReadFinding(".env", CWD)?.[0]).toBe("deny");
		expect(secretReadFinding("/tmp/x/.env", CWD)?.[0]).toBe("deny");
		expect(secretReadFinding("$HOME/.env", CWD)?.[0]).toBe("deny");
		expect(secretReadFinding("$" + "{HOME}/.env", CWD)?.[0]).toBe("deny");
		expect(secretReadFinding("~/.env", CWD)?.[0]).toBe("deny");
		expect(secretReadFinding("~+/.env", CWD)?.[0]).toBe("deny");
	});

	it("resolves home-relative paths only for exact home prefixes", () => {
		expect(secretReadFinding("$HOME/.ssh/id_rsa", CWD)?.[0]).toBe("deny");
		expect(secretReadFinding("$HOMEX/.ssh/id_rsa", CWD)).toBeUndefined();
		expect(secretReadFinding("$" + "{HOME}X/.ssh/id_rsa", CWD)).toBeUndefined();
	});

	it("returns undefined for empty, dash and safe paths", () => {
		expect(secretReadFinding("", CWD)).toBeUndefined();
		expect(secretReadFinding("-", CWD)).toBeUndefined();
		expect(secretReadFinding("README.md", CWD)).toBeUndefined();
		expect(secretReadFinding("~+/README.md", CWD)).toBeUndefined();
	});

	it("denies .env globs but not safe suffixes", () => {
		expect(secretReadFinding(".env*", CWD)?.[0]).toBe("deny");
		expect(secretReadFinding(".env?", CWD)?.[0]).toBe("deny");
		expect(secretReadFinding(".env[ab]", CWD)?.[0]).toBe("deny");
		expect(secretReadFinding(".ENV*", CWD)?.[0]).toBe("deny");
		expect(secretReadFinding(".env*.example", CWD)).toBeUndefined();
		expect(secretReadFinding(".env*.sample", CWD)).toBeUndefined();
		expect(secretReadFinding(".env*.template", CWD)).toBeUndefined();
		expect(secretReadFinding(".env*.dist", CWD)).toBeUndefined();
		expect(secretReadFinding("x*", CWD)).toBeUndefined();
	});
});

describe("direct read operands", () => {
	const DIRECT = [
		"cat",
		"tac",
		"head",
		"tail",
		"less",
		"more",
		"bat",
		"batcat",
		"nl",
		"od",
		"hexdump",
		"hd",
		"xxd",
		"strings",
		"base64",
		"base32",
		"cut",
		"sort",
		"uniq",
		"fold",
		"rev",
		"paste",
		"comm",
		"diff",
		"cmp",
		"wc",
		"zcat",
		"bzcat",
		"xzcat",
		"pr",
		"fmt",
		"expand",
		"unexpand",
		"column",
		"shuf",
		"source",
		".",
	];

	it.each(DIRECT)("%s .env is denied", (name) => {
		expect(secretDeny(name, [".env"])).toBe(true);
	});

	it.each(DIRECT)("%s README.md is not a secret finding", (name) => {
		expect(secretDeny(name, ["README.md"])).toBe(false);
	});

	it("honors -- and glued flag forms", () => {
		expect(secretDeny("cat", ["--", ".env"])).toBe(true);
		expect(secretDeny("cat", ["-A", ".env"])).toBe(true);
		expect(secretDeny("cat", ["-"])).toBe(false);
	});

	it("reads --files0-from operands", () => {
		expect(secretDeny("sort", ["--files0-from=.env"])).toBe(true);
		expect(secretDeny("sort", ["--files0-from", ".env"])).toBe(true);
		expect(secretDeny("sort", ["--files0-from"])).toBe(false);
	});

	it("reads diff --exclude-from operands", () => {
		expect(secretDeny("diff", ["--exclude-from=.env", "a", "b"])).toBe(true);
		expect(secretDeny("diff", ["--exclude-from", ".env", "a", "b"])).toBe(true);
		expect(secretDeny("cat", ["--exclude-from", ".env"])).toBe(true);
	});

	it("keeps only the first positional for uniq, source and dot", () => {
		expect(secretDeny("uniq", [".env", "x"])).toBe(true);
		expect(secretDeny("uniq", ["x", ".env"])).toBe(false);
		expect(secretDeny("source", ["x", ".env"])).toBe(false);
		expect(secretDeny(".", ["x", ".env"])).toBe(false);
		expect(secretDeny("cat", ["x", ".env"])).toBe(true);
	});

	const VALUE_OPTS: [string, string][] = [
		["head", "-n"],
		["head", "-c"],
		["head", "--lines"],
		["head", "--bytes"],
		["tail", "-n"],
		["tail", "-c"],
		["tail", "--lines"],
		["tail", "--bytes"],
		["cut", "-b"],
		["cut", "-c"],
		["cut", "-d"],
		["cut", "-f"],
		["cut", "--bytes"],
		["cut", "--characters"],
		["cut", "--delimiter"],
		["cut", "--fields"],
		["sort", "-o"],
		["sort", "--output"],
		["sort", "-T"],
		["sort", "--temporary-directory"],
		["sort", "-t"],
		["sort", "--field-separator"],
		["sort", "-k"],
		["sort", "--key"],
		["sort", "-S"],
		["uniq", "-f"],
		["uniq", "-s"],
		["uniq", "-w"],
		["uniq", "--skip-fields"],
		["uniq", "--skip-chars"],
		["uniq", "--check-chars"],
		["uniq", "--group"],
		["od", "-A"],
		["od", "-j"],
		["od", "-N"],
		["od", "-S"],
		["od", "-t"],
		["od", "-w"],
		["xxd", "-c"],
		["xxd", "-g"],
		["xxd", "-l"],
		["xxd", "-o"],
		["xxd", "-s"],
		["nl", "-b"],
		["nl", "-d"],
		["nl", "-f"],
		["nl", "-h"],
		["nl", "-i"],
		["nl", "-l"],
		["nl", "-n"],
		["nl", "-s"],
		["nl", "-v"],
		["nl", "-w"],
		["strings", "-n"],
		["strings", "-t"],
		["strings", "-e"],
		["base64", "-w"],
		["base64", "--wrap"],
		["base32", "-w"],
		["base32", "--wrap"],
		["fold", "-w"],
		["fold", "--width"],
		["paste", "-d"],
		["paste", "--delimiters"],
		["diff", "-U"],
		["diff", "-C"],
		["diff", "-L"],
		["diff", "-x"],
		["diff", "-X"],
		["diff", "-S"],
		["diff", "--label"],
		["diff", "--exclude"],
		["bat", "-l"],
		["bat", "--language"],
		["bat", "-r"],
		["bat", "--line-range"],
		["bat", "--theme"],
		["bat", "--style"],
		["batcat", "-l"],
		["batcat", "--language"],
		["batcat", "-r"],
		["batcat", "--line-range"],
		["batcat", "--theme"],
		["batcat", "--style"],
	];

	it.each(VALUE_OPTS)("%s %s consumes its value", (name, opt) => {
		expect(secretDeny(name, [opt, ".env"])).toBe(false);
		expect(secretDeny(name, [opt, "5", ".env"])).toBe(true);
	});
});

describe("mutation round 2 edge cases", () => {
	it("treats / as catastrophic", () => {
		expect(catastrophicRmTarget("/")).toBe(true);
		expect(catastrophicRmTarget("//")).toBe(true);
		expect(catastrophicRmTarget("/*/")).toBe(true);
	});

	it("rejects anchors escaped before entering", () => {
		expect(catastrophicRmTarget("~no-such-user-mut/../x")).toBe(true);
		expect(catastrophicRmTarget("~no-such-user-mut/x/../../y")).toBe(true);
		expect(catastrophicRmTarget("~no-such-user-mut/x/../y")).toBe(false);
		expect(catastrophicRmTarget("$" + "{HOME%/}/../x")).toBe(true);
		expect(catastrophicRmTarget("$HOME/../x")).toBe(false);
	});

	it("ignores paths with null bytes", () => {
		expect(secretReadFinding("a\0b", CWD)).toBeUndefined();
		expect(secretReadFinding(".env\0", CWD)).toBeUndefined();
	});

	it("resolves HOME-brace and ~+ to real secret locations", () => {
		const home = process.env.HOME ?? "/";
		expect(secretReadFinding("$" + "{HOME}/.aws/credentials", CWD)?.[0]).toBe("deny");
		expect(secretReadFinding("$HOME/.aws/credentials", CWD)?.[0]).toBe("deny");
		expect(secretReadFinding("$" + "{HOME}X/.aws/credentials", CWD)).toBeUndefined();
		expect(secretReadFinding("~+/.aws/credentials", home)?.[0]).toBe("deny");
		expect(secretDeny("cat", ["~+/.aws/credentials"])).toBe(false);
	});

	it("resolves exact home forms without trailing parts", () => {
		expect(secretReadFinding("$HOME", CWD)).toBeUndefined();
		expect(secretReadFinding("$" + "{HOME}", CWD)).toBeUndefined();
		expect(secretReadFinding("~+", CWD)).toBeUndefined();
	});
});
