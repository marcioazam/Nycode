// Mutation tests targeting src/core/permissions/guard/bash/commands.ts: round-2 discriminating cases.
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { describe, expect, it } from "vitest";
import {
	catastrophicRmTarget,
	commandFindings,
	secretReadFinding,
	stripRedirects,
} from "../../../../../../src/core/permissions/guard/bash/commands.ts";
import type { Finding } from "../../../../../../src/core/permissions/guard/lex/tokens.ts";

const CWD = "/tmp/mut-cwd-nonexistent";

const findings = (name: string, args: string[], cwd = CWD): Finding[] =>
	commandFindings(name, args, [name, ...args].join(" "), cwd);
const secretDeny = (name: string, args: string[]): boolean =>
	findings(name, args).some((f) => f[0] === "deny" && f[2] === "secret.bash-read");

describe("tilde anchor escapes", () => {
	it("does not treat sibling paths of a user home as catastrophic", () => {
		expect(catastrophicRmTarget("~root/../x")).toBe(false);
		expect(catastrophicRmTarget("~daemon/../x")).toBe(false);
		expect(catastrophicRmTarget("~root/x")).toBe(false);
		expect(catastrophicRmTarget("~root/x/..")).toBe(true);
	});

	it("does not treat siblings of the own home as catastrophic", () => {
		expect(catastrophicRmTarget("~/../x")).toBe(false);
		expect(catastrophicRmTarget("~+/../x")).toBe(false);
		expect(catastrophicRmTarget("~/x")).toBe(false);
	});

	it("treats the home of an unknown user with only dot components as catastrophic", () => {
		expect(catastrophicRmTarget("~no-such-user-mut/.")).toBe(true);
		expect(catastrophicRmTarget("~no-such-user-mut/./x")).toBe(false);
	});

	it("does not strip a trailing star without a slash before it", () => {
		expect(catastrophicRmTarget("/home/x*")).toBe(false);
		expect(catastrophicRmTarget("/home/*")).toBe(true);
		expect(catastrophicRmTarget("/usr/x*")).toBe(false);
	});
});

describe("pattern parser discriminating cases", () => {
	it("does not treat unknown short options as script or value options", () => {
		expect(secretDeny("grep", ["-x", ".env", "foo"])).toBe(false);
		expect(secretDeny("grep", ["-x", "foo", ".env"])).toBe(true);
	});

	it("marks the script with a glued short -e", () => {
		expect(secretDeny("grep", ["-ex", ".env"])).toBe(true);
		expect(secretDeny("grep", ["-e", "x", ".env"])).toBe(true);
		expect(secretDeny("ag", ["-ex", ".env"])).toBe(true);
	});

	it("consumes the separated value of a long script option", () => {
		expect(secretDeny("grep", ["--regexp", ".env", "foo"])).toBe(false);
		expect(secretDeny("grep", ["--regexp", "x", ".env"])).toBe(true);
		expect(secretDeny("rg", ["--regexp", ".env", "foo"])).toBe(false);
	});

	it("marks the script with a glued long option per command", () => {
		expect(secretDeny("rg", ["--regexp=x", ".env"])).toBe(true);
		expect(secretDeny("ag", ["--regexp=x", ".env"])).toBe(true);
		expect(secretDeny("sed", ["--expression=x", ".env"])).toBe(true);
	});

	it("consumes option-like values of script file options", () => {
		expect(secretDeny("grep", ["--file", "-e", ".env"])).toBe(true);
		expect(secretDeny("grep", ["-f", "-e", ".env"])).toBe(true);
	});

	it("reads positional operands after a script file", () => {
		expect(secretDeny("grep", ["-f", "x", ".env"])).toBe(true);
		expect(secretDeny("sed", ["-f", "x", ".env"])).toBe(true);
	});

	it("reads extra file options even without a script", () => {
		expect(secretDeny("rg", ["--ignore-file", ".env", "x"])).toBe(true);
		expect(secretDeny("grep", ["--exclude-from", ".env", "x"])).toBe(true);
	});

	it("skips only the first subcommand word of yq", () => {
		expect(secretDeny("yq", ["eval", "eval", ".env"])).toBe(true);
		expect(secretDeny("yq", ["--", "eval", ".env"])).toBe(true);
		expect(secretDeny("yq", ["eval-all", ".env"])).toBe(false);
		expect(secretDeny("yq", ["ea", ".env"])).toBe(false);
	});

	it("treats a bare dash as a positional in pattern commands", () => {
		expect(secretDeny("grep", ["-", ".env"])).toBe(true);
	});

	it("consumes both arguments of jq two-arg file options", () => {
		for (const opt of ["--slurpfile", "--rawfile", "--argfile"]) {
			expect(secretDeny("jq", [opt, "v", "x", ".env"]), opt).toBe(false);
			expect(secretDeny("jq", [opt, "v", ".env", "x"]), opt).toBe(true);
		}
	});

	it("consumes both arguments of jq two-arg value options", () => {
		for (const opt of ["--arg", "--argjson"]) {
			expect(secretDeny("jq", [opt, "v", "x", ".env"]), opt).toBe(false);
			expect(secretDeny("jq", ["x", opt, "v", ".env", "y"]), opt).toBe(false);
		}
	});

	it("does not treat unknown letters as file options for awk and jq", () => {
		expect(secretDeny("awk", ["-r", ".env", "x"])).toBe(false);
		expect(secretDeny("jq", ["-r", ".env", "x"])).toBe(false);
	});

	it("reads rg script files with a glued short -f", () => {
		expect(secretDeny("rg", ["-fx", ".env"])).toBe(true);
		expect(secretDeny("rg", ["-f", "x", ".env"])).toBe(true);
	});

	it("marks glued short scripts for rg and sed", () => {
		expect(secretDeny("rg", ["-ex", ".env"])).toBe(true);
		expect(secretDeny("sed", ["-ex", ".env"])).toBe(true);
	});

	it("does not invent script or file letters for empty spec shorts", () => {
		expect(secretDeny("awk", ["-rx", ".env"])).toBe(false);
		expect(secretDeny("jq", ["-rx", ".env"])).toBe(false);
		expect(secretDeny("ag", ["-r", ".env", "x"])).toBe(false);
	});

	it("reads sed script files through long options", () => {
		expect(secretDeny("sed", ["--file=.env", "x"])).toBe(true);
		expect(secretDeny("sed", ["--file", ".env", "x"])).toBe(true);
	});

	it("consumes a glued two-arg value only once", () => {
		expect(secretDeny("jq", ["x", "--arg=v", "y", ".env"])).toBe(true);
		expect(secretDeny("jq", ["x", "--arg", "v", "y", ".env"])).toBe(true);
		expect(secretDeny("jq", ["x", "--slurpfile=v", ".env"])).toBe(true);
	});

	it("keeps operands after unknown long options", () => {
		expect(secretDeny("jq", ["x", "--unknown", ".env"])).toBe(true);
		expect(secretDeny("grep", ["x", "--unknown", ".env"])).toBe(true);
	});
});

describe("direct read discriminating cases", () => {
	it("treats everything after -- as positional", () => {
		expect(secretDeny("sort", ["--", "-o", ".env", "x"])).toBe(true);
		expect(secretDeny("sort", ["--", ".env"])).toBe(true);
	});

	it("treats a bare dash as the first positional of uniq", () => {
		expect(secretDeny("uniq", ["-", ".env"])).toBe(false);
		expect(secretDeny("uniq", ["x", "-"])).toBe(false);
	});

	it("consumes option-like values of --files0-from", () => {
		expect(secretDeny("sort", ["--files0-from", "-o", ".env", "x"])).toBe(true);
		expect(secretDeny("sort", ["--files0-from", ".env", "x"])).toBe(true);
	});

	it("limits --exclude-from to diff", () => {
		expect(secretDeny("cat", ["--exclude-from=.env"])).toBe(false);
		expect(secretDeny("diff", ["--exclude-from", "-U", ".env", "a", "b"])).toBe(true);
	});
});

describe("copy read discriminating cases", () => {
	it("treats everything after -- as positional", () => {
		expect(secretDeny("cp", ["--", "-t", ".env", "x"])).toBe(true);
		expect(secretDeny("cp", ["--", ".env", "x"])).toBe(true);
	});

	it("does not give scp the cp target-directory parsing", () => {
		expect(secretDeny("scp", ["-t", ".env", "host:/x"])).toBe(true);
	});

	it("does not consume values for unknown options", () => {
		expect(secretDeny("cp", ["-r", ".env", "x"])).toBe(true);
		expect(secretDeny("scp", ["-r", ".env", "x"])).toBe(true);
	});
});

describe("shell script discriminating cases", () => {
	it("skips plus flags but treats a bare dash as the script", () => {
		expect(secretDeny("bash", ["+x", ".env"])).toBe(true);
		expect(secretDeny("bash", ["-", ".env"])).toBe(false);
	});

	it("pops the digit fd of fd redirections before the script file", () => {
		for (const op of [">", ">>", ">|", "<", "<>", ">&", "<&"]) {
			expect(secretDeny("bash", ["2", op, "x", ".env"]), op).toBe(true);
		}
		expect(secretDeny("bash", ["2", ">>", ".env"])).toBe(false);
	});
});

describe("decision operand extraction", () => {
	it("counts only non-dash args as the first positional of init", () => {
		const initDeny = (args: string[]): boolean => findings("init", args).some((f) => f[0] === "deny");
		expect(initDeny(["-x", "0"])).toBe(true);
		expect(initDeny(["-x", "6"])).toBe(true);
		expect(initDeny(["-x", "5"])).toBe(false);
	});

	it("denies dd writing to a device only through of=", () => {
		const ddDeny = (args: string[]): boolean => findings("dd", args).some((f) => f[0] === "deny");
		expect(ddDeny(["if=/dev/sda"])).toBe(false);
		expect(ddDeny(["if=x", "of=/dev/sda"])).toBe(true);
	});

	it("ignores an empty raw secret path even inside a denied cwd", () => {
		expect(secretReadFinding("", "/tmp/x/.env")).toBeUndefined();
		expect(secretReadFinding("-", "/tmp/x/.env")).toBeUndefined();
	});

	it("denies globs expanding into real secret files", () => {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mut-glob-"));
		try {
			fs.writeFileSync(path.join(dir, ".env"), "x");
			expect(secretReadFinding(path.join(dir, ".e*"), CWD)?.[0]).toBe("deny");
			expect(secretReadFinding(path.join(dir, ".e*.example"), CWD)).toBeUndefined();
		} finally {
			fs.rmSync(dir, { recursive: true });
		}
	});

	it("pops digit fds in stripRedirects for every fd operator", () => {
		for (const op of [">", ">>", ">|", "<", "<>", ">&", "<&"]) {
			expect(stripRedirects(["2", op, "t"]), op).toEqual([]);
		}
		for (const op of ["&>", "&>>", "<<", "<<-", "<<<"]) {
			expect(stripRedirects(["2", op, "t"]), op).toEqual(["2"]);
		}
	});

	it("ignores a bare dash even inside a denied cwd", () => {
		const home = process.env.HOME ?? "/";
		expect(secretReadFinding("-", `${home}/.ssh`)).toBeUndefined();
	});

	it("does not deny globs matching only non-secret files", () => {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mut-glob2-"));
		try {
			fs.writeFileSync(path.join(dir, "xyz"), "x");
			expect(secretReadFinding(path.join(dir, "x*"), CWD)).toBeUndefined();
			expect(secretReadFinding(path.join(dir, "x?z"), CWD)).toBeUndefined();
		} finally {
			fs.rmSync(dir, { recursive: true });
		}
	});
});

describe("round 3 surviving mutant discriminators", () => {
	it("expands exact tilde-plus against a denied cwd", () => {
		expect(secretReadFinding("~+", "/tmp/x/.env")?.[0]).toBe("deny");
		expect(secretReadFinding("~+", "/tmp/x/.env/")?.[0]).toBe("deny");
	});

	it("expands exact home forms instead of joining them under the cwd", () => {
		const home = process.env.HOME;
		if (home === undefined) throw new Error("vitest home is not configured");
		const sshCwd = `${home}/.ssh`;
		expect(secretReadFinding("$HOME", sshCwd)).toBeUndefined();
		expect(secretReadFinding("$" + "{HOME}", sshCwd)).toBeUndefined();
	});

	it("keeps the secret rule id on direct and expanded env globs", () => {
		expect(secretReadFinding(".env*", CWD)?.[2]).toBe("secret.bash-read");
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mut-glob-id-"));
		try {
			fs.writeFileSync(path.join(dir, ".env"), "x");
			expect(secretReadFinding(path.join(dir, ".e*"), CWD)?.[2]).toBe("secret.bash-read");
		} finally {
			fs.rmSync(dir, { recursive: true });
		}
	});

	it("does not treat an unknown short option as a pattern script", () => {
		expect(secretDeny("grep", [".env", "-x"])).toBe(false);
	});

	it("does not let diff exclude-from parsing leak into uniq", () => {
		expect(secretDeny("uniq", ["--exclude-from", "v", ".env"])).toBe(false);
	});

	it("does not parse long options containing t as cp target directories", () => {
		expect(secretDeny("cp", ["--xt", "/tmp", ".env"])).toBe(false);
	});

	it("keeps rsync file-option parsing inside rsync", () => {
		expect(secretDeny("cp", ["--files-from", ".env"])).toBe(false);
	});

	it("reads a separated rsync file-option value even when it is the only operand", () => {
		expect(secretDeny("rsync", ["--files-from", ".env"])).toBe(true);
	});

	it("stops shell operand reading before a here-string", () => {
		expect(secretDeny("bash", [".env", "<<<", "x"])).toBe(false);
	});

	it("returns the option-like operand immediately after shell double dash", () => {
		expect(secretDeny("bash", ["--", "-x", ".env"])).toBe(false);
	});

	it("uses the process cwd for tilde-plus when the passed cwd is relative", () => {
		const target = `~+/${"../".repeat(30)}`;
		expect(findings("rm", ["-r", target], "relative-cwd").some((f) => f[0] === "deny")).toBe(true);
	});
});
