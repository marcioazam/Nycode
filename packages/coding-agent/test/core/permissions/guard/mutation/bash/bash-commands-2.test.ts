// Mutation tests targeting src/core/permissions/guard/bash/commands.ts: pattern/copy/shell operands and command decisions.
import { describe, expect, it } from "vitest";
import { commandFindings } from "../../../../../../src/core/permissions/guard/bash/commands.ts";
import type { Finding } from "../../../../../../src/core/permissions/guard/lex/tokens.ts";

const CWD = "/tmp/mut-cwd-nonexistent";

const findings = (name: string, args: string[], top?: string, cwd = CWD): Finding[] =>
	commandFindings(name, args, top ?? [name, ...args].join(" "), cwd);
const secretDeny = (name: string, args: string[]): boolean =>
	findings(name, args).some((f) => f[0] === "deny" && f[2] === "secret.bash-read");
const anyDeny = (name: string, args: string[], top?: string): boolean =>
	findings(name, args, top).some((f) => f[0] === "deny");
const anyAsk = (name: string, args: string[], top?: string): boolean =>
	findings(name, args, top).some((f) => f[0] === "ask");
const quiet = (name: string, args: string[], top?: string): boolean => findings(name, args, top).length === 0;

describe("pattern command operands", () => {
	const PATTERN = ["grep", "egrep", "fgrep", "rg", "ag", "ack", "sed", "awk", "gawk", "mawk", "nawk", "jq", "yq"];

	it.each(PATTERN)("%s reads a secret positional after the script", (name) => {
		expect(secretDeny(name, ["x", ".env"])).toBe(true);
		expect(secretDeny(name, ["README.md"])).toBe(false);
	});

	it("treats the first positional as the script when no script flag is given", () => {
		expect(secretDeny("grep", [".env"])).toBe(false);
		expect(secretDeny("grep", ["x", ".env"])).toBe(true);
	});

	it("marks the script through -e and --regexp", () => {
		expect(secretDeny("grep", ["-e", "x", ".env"])).toBe(true);
		expect(secretDeny("grep", ["--regexp", "x", ".env"])).toBe(true);
		expect(secretDeny("grep", ["--regexp=x", ".env"])).toBe(true);
		expect(secretDeny("rg", ["-e", "x", ".env"])).toBe(true);
		expect(secretDeny("ag", ["-e", "x", ".env"])).toBe(true);
		expect(secretDeny("sed", ["-e", "x", ".env"])).toBe(true);
		expect(secretDeny("sed", ["--expression", "x", ".env"])).toBe(true);
	});

	it("reads script files through -f and --file", () => {
		expect(secretDeny("grep", ["-f", ".env", "x"])).toBe(true);
		expect(secretDeny("grep", ["--file", ".env", "x"])).toBe(true);
		expect(secretDeny("grep", ["--file=.env", "x"])).toBe(true);
		expect(secretDeny("grep", ["-f.env", "x"])).toBe(true);
		expect(secretDeny("sed", ["-f", ".env", "x"])).toBe(true);
		expect(secretDeny("rg", ["--file", ".env", "x"])).toBe(true);
	});

	it("reads awk script and include files", () => {
		expect(secretDeny("awk", ["-f", ".env", "x"])).toBe(true);
		expect(secretDeny("awk", ["-E", ".env", "x"])).toBe(true);
		expect(secretDeny("awk", ["--file", ".env", "x"])).toBe(true);
		expect(secretDeny("awk", ["--exec", ".env", "x"])).toBe(true);
		expect(secretDeny("awk", ["-i", ".env", "x"])).toBe(true);
		expect(secretDeny("awk", ["-i.env", "x"])).toBe(true);
		expect(secretDeny("awk", ["--include", ".env", "x"])).toBe(true);
	});

	it("reads jq and yq script files", () => {
		expect(secretDeny("jq", ["-f", ".env"])).toBe(true);
		expect(secretDeny("jq", ["--from-file", ".env"])).toBe(true);
		expect(secretDeny("yq", ["-f", ".env"])).toBe(true);
	});

	it("reads jq two-arg file options", () => {
		for (const opt of ["--slurpfile", "--rawfile", "--argfile"]) {
			expect(secretDeny("jq", [opt, "v", ".env", "-n", "x"]), opt).toBe(true);
		}
		expect(secretDeny("jq", ["--slurpfile", "v", "x", "-n", "y"])).toBe(false);
	});

	it("consumes jq two-arg value options without reading files", () => {
		for (const opt of ["--arg", "--argjson"]) {
			expect(secretDeny("jq", [opt, "v", ".env"]), opt).toBe(false);
		}
	});

	it("reads grep --exclude-from and rg --ignore-file", () => {
		expect(secretDeny("grep", ["--exclude-from", ".env", "-e", "x", "foo"])).toBe(true);
		expect(secretDeny("grep", ["--exclude-from=.env", "-e", "x", "foo"])).toBe(true);
		expect(secretDeny("rg", ["--ignore-file", ".env", "-e", "x", "foo"])).toBe(true);
	});

	it("treats rg --files as script-less listing with operands", () => {
		expect(secretDeny("rg", ["--files", ".env"])).toBe(true);
	});

	it("skips yq subcommands before the script positional", () => {
		expect(secretDeny("yq", ["eval", ".env"])).toBe(false);
		expect(secretDeny("yq", ["eval", "x", ".env"])).toBe(true);
		expect(secretDeny("yq", ["e", ".env"])).toBe(false);
		expect(secretDeny("yq", ["eval-all", "x", ".env"])).toBe(true);
		expect(secretDeny("yq", ["ea", "x", ".env"])).toBe(true);
	});

	const VALUE_LONG: [string, string][] = [
		...[
			"--after-context",
			"--before-context",
			"--context",
			"--max-count",
			"--directories",
			"--devices",
			"--label",
			"--binary-files",
			"--exclude",
			"--exclude-dir",
			"--include",
		].map((o): [string, string] => ["grep", o]),
		...[
			"--after-context",
			"--before-context",
			"--context",
			"--max-count",
			"--glob",
			"--iglob",
			"--type",
			"--type-not",
			"--type-add",
			"--type-clear",
			"--threads",
			"--max-columns",
			"--max-depth",
			"--max-filesize",
			"--encoding",
			"--replace",
			"--path-separator",
			"--field-context-separator",
			"--field-match-separator",
			"--context-separator",
			"--colors",
			"--color",
			"--engine",
			"--sort",
			"--sortr",
			"--pre",
			"--pre-glob",
			"--hostname-bin",
		].map((o): [string, string] => ["rg", o]),
		...[
			"--after",
			"--before",
			"--context",
			"--depth",
			"--ignore",
			"--ignore-dir",
			"--type",
			"--file-search-regex",
			"--max-count",
		].map((o): [string, string] => ["ag", o]),
		["sed", "--line-length"],
		["awk", "--field-separator"],
		["awk", "--assign"],
		["jq", "--indent"],
		["jq", "--library-path"],
		["jq", "--output-format"],
		["jq", "--input-format"],
	];

	it.each(VALUE_LONG)("%s %s consumes its long-option value", (name, opt) => {
		expect(secretDeny(name, ["x", opt, ".env", "foo"])).toBe(false);
		expect(secretDeny(name, ["x", opt, "5", ".env"])).toBe(true);
	});

	const VALUE_SHORT: [string, string][] = [
		...["A", "B", "C", "m", "d", "D"].map((c): [string, string] => ["grep", `-${c}`]),
		...["A", "B", "C", "m", "g", "t", "T", "j", "M", "d", "E", "r"].map((c): [string, string] => ["rg", `-${c}`]),
		...["A", "B", "C", "G", "m", "W"].map((c): [string, string] => ["ag", `-${c}`]),
		["sed", "-l"],
		...["F", "v", "W"].map((c): [string, string] => ["awk", `-${c}`]),
		...["L", "o", "p"].map((c): [string, string] => ["jq", `-${c}`]),
	];

	it.each(VALUE_SHORT)("%s %s consumes its short-option value", (name, opt) => {
		expect(secretDeny(name, ["x", opt, ".env", "foo"])).toBe(false);
		expect(secretDeny(name, ["x", opt, "5", ".env"])).toBe(true);
	});

	it("stops option parsing after --", () => {
		expect(secretDeny("grep", ["x", "--", ".env"])).toBe(true);
		// after -- the first positional is the pattern and the rest are file operands
		expect(secretDeny("grep", ["--", "-e", ".env"])).toBe(true);
		expect(secretDeny("grep", ["--", "-e"])).toBe(false);
	});
});

describe("copy command operands", () => {
	it("reads cp and mv sources but not the target", () => {
		expect(secretDeny("cp", [".env", "/tmp/x"])).toBe(true);
		expect(secretDeny("cp", ["x", ".env"])).toBe(false);
		expect(secretDeny("mv", [".env", "/tmp/x"])).toBe(true);
		expect(secretDeny("mv", ["x", ".env"])).toBe(false);
		expect(secretDeny("cp", [".env", ".env.local", "/tmp/x"])).toBe(true);
	});

	it("reads every positional with a target directory", () => {
		expect(secretDeny("cp", ["-t", "/tmp", ".env"])).toBe(true);
		expect(secretDeny("cp", ["--target-directory", "/tmp", ".env"])).toBe(true);
		expect(secretDeny("cp", ["--target-directory=/tmp", ".env"])).toBe(true);
		expect(secretDeny("cp", ["-rt", "/tmp", ".env"])).toBe(true);
		expect(secretDeny("cp", ["-rt/tmp", ".env"])).toBe(true);
		expect(secretDeny("mv", ["-t", "/tmp", ".env"])).toBe(true);
	});

	it("consumes cp and mv value options", () => {
		for (const opt of [
			"-t",
			"--target-directory",
			"-S",
			"--suffix",
			"--sparse",
			"--preserve",
			"--no-preserve",
			"--context",
		]) {
			expect(secretDeny("cp", [opt, ".env", "a", "b"]), `cp ${opt}`).toBe(false);
		}
		for (const opt of ["-S", "--suffix"]) {
			expect(secretDeny("mv", [opt, ".env", "a", "b"]), `mv ${opt}`).toBe(false);
		}
		expect(secretDeny("cp", ["-S", ".env", "a"])).toBe(false);
	});

	it("reads scp sources and consumes its value options", () => {
		expect(secretDeny("scp", [".env", "host:/x"])).toBe(true);
		expect(secretDeny("scp", ["host:/x", ".env"])).toBe(false);
		for (const opt of ["-c", "-F", "-i", "-J", "-l", "-o", "-P", "-S"]) {
			expect(secretDeny("scp", [opt, ".env", "a", "b"]), `scp ${opt}`).toBe(false);
		}
	});

	it("reads rsync file options", () => {
		for (const opt of ["--files-from", "--exclude-from", "--include-from", "--password-file"]) {
			expect(secretDeny("rsync", [`${opt}=.env`, "a", "b"]), `${opt}=`).toBe(true);
			expect(secretDeny("rsync", [opt, ".env", "a", "b"]), opt).toBe(true);
		}
		expect(secretDeny("rsync", ["--files-from=x", "a", "b"])).toBe(false);
	});

	it("consumes rsync value options", () => {
		const opts = [
			"-e",
			"--rsh",
			"--exclude",
			"--include",
			"--bwlimit",
			"--chmod",
			"--chown",
			"--compare-dest",
			"--copy-dest",
			"--link-dest",
			"--log-file",
			"--temp-dir",
			"--backup-dir",
			"--suffix",
			"--max-size",
			"--min-size",
			"--timeout",
			"--port",
			"--address",
		];
		for (const opt of opts) {
			expect(secretDeny("rsync", [opt, ".env", "a", "b"]), opt).toBe(false);
		}
		expect(secretDeny("rsync", [".env", "a"])).toBe(true);
	});

	it("honors -- end of options", () => {
		expect(secretDeny("cp", ["--", ".env", "/tmp/x"])).toBe(true);
		expect(secretDeny("cp", ["-t"])).toBe(false);
	});
});

describe("shell script file operands", () => {
	it("reads the script file of shells", () => {
		for (const sh of ["sh", "bash", "zsh", "dash", "ksh", "fish", "ash", "csh", "tcsh", "mksh", "rbash", "posh"]) {
			expect(secretDeny(sh, [".env"]), sh).toBe(true);
		}
		expect(secretDeny("bash", ["x.sh"])).toBe(false);
	});

	it("does not read for -c and friends", () => {
		expect(secretDeny("bash", ["-c", ".env"])).toBe(false);
		expect(secretDeny("bash", ["-ec", ".env"])).toBe(false);
		expect(secretDeny("bash", ["+c", ".env"])).toBe(false);
		expect(secretDeny("bash", ["-xvc", ".env"])).toBe(false);
	});

	it("reads after -- and after skipped flags", () => {
		expect(secretDeny("bash", ["--", ".env"])).toBe(true);
		expect(secretDeny("bash", ["--"])).toBe(false);
		expect(secretDeny("bash", ["-x", ".env"])).toBe(true);
		expect(secretDeny("bash", ["-o", "pipefail", ".env"])).toBe(true);
		expect(secretDeny("bash", ["+o", "xtrace", ".env"])).toBe(true);
		expect(secretDeny("bash", ["-o", ".env"])).toBe(false);
	});

	it("ignores here-string and redirect forms", () => {
		expect(secretDeny("bash", ["<<<", ".env"])).toBe(false);
		expect(secretDeny("bash", [".env", ">", "/tmp/x"])).toBe(true);
	});
});

describe("dd if operands", () => {
	it("reads if= but not of=", () => {
		expect(secretDeny("dd", ["if=.env"])).toBe(true);
		expect(secretDeny("dd", ["of=.env"])).toBe(false);
		expect(secretDeny("dd", ["if=x", "of=y"])).toBe(false);
	});
});

describe("power and destruction commands", () => {
	it.each(["shutdown", "reboot", "poweroff", "halt"])("denies %s without -c", (name) => {
		expect(anyDeny(name, [])).toBe(true);
		expect(anyDeny(name, ["-c"])).toBe(false);
	});

	it("denies systemctl power verbs", () => {
		for (const verb of ["poweroff", "reboot", "halt", "kexec"]) {
			expect(anyDeny("systemctl", [verb]), verb).toBe(true);
		}
		expect(anyDeny("systemctl", ["status"])).toBe(false);
	});

	it("denies init and telinit runlevels 0 and 6", () => {
		expect(anyDeny("init", ["0"])).toBe(true);
		expect(anyDeny("init", ["6"])).toBe(true);
		expect(anyDeny("init", ["3"])).toBe(false);
		expect(anyDeny("init", [])).toBe(false);
		expect(anyDeny("telinit", ["0"])).toBe(true);
		expect(anyDeny("telinit", ["6"])).toBe(true);
		expect(anyDeny("telinit", ["5"])).toBe(false);
	});

	it("denies mkfs family", () => {
		expect(anyDeny("mkfs", ["/dev/sda"])).toBe(true);
		expect(anyDeny("mkfs.ext4", ["/dev/sda"])).toBe(true);
		expect(anyDeny("mkfs.xfs", [])).toBe(true);
	});

	it("denies dd and tee writing to devices", () => {
		expect(anyDeny("dd", ["of=/dev/sda"])).toBe(true);
		expect(anyDeny("dd", ["of=/tmp/x"])).toBe(false);
		expect(anyDeny("dd", ["of=/dev/null"])).toBe(false);
		expect(anyDeny("dd", ["of=sda"], undefined)).toBe(false);
		expect(anyDeny("tee", ["/dev/sda"])).toBe(true);
		expect(anyDeny("tee", ["/tmp/x"])).toBe(false);
	});

	it("denies dd with a relative device target inside /dev", () => {
		expect(findings("dd", ["of=sda"], undefined, "/dev").some((f) => f[0] === "deny")).toBe(true);
	});

	it("denies cp and mv writing to devices", () => {
		expect(anyDeny("cp", ["a", "/dev/sda"])).toBe(true);
		expect(anyDeny("cp", ["a", "/tmp"])).toBe(false);
		expect(anyDeny("mv", ["a", "/dev/sda"])).toBe(true);
		expect(anyDeny("cp", ["-t", "/dev/sda", "a"])).toBe(true);
		expect(anyDeny("cp", ["--target-directory=/dev/sda", "a"])).toBe(true);
		expect(anyDeny("cp", ["--target-directory", "/dev/sda", "a"])).toBe(true);
		expect(anyDeny("cp", ["-t", "/tmp", "a"])).toBe(false);
		expect(anyDeny("cp", ["-r"])).toBe(false);
	});

	it("denies wipefs with destructive flags", () => {
		for (const f of ["-a", "--all", "-o", "--offset"]) {
			expect(anyDeny("wipefs", [f, "/dev/sda"]), f).toBe(true);
		}
		expect(anyDeny("wipefs", ["/dev/sda"])).toBe(false);
	});

	it("denies cryptsetup destruction verbs", () => {
		for (const v of ["luksFormat", "erase", "luksErase"]) {
			expect(anyDeny("cryptsetup", [v, "/dev/sda"]), v).toBe(true);
		}
		expect(anyDeny("cryptsetup", ["open", "/dev/sda"])).toBe(false);
	});

	it("denies blkdiscard", () => {
		expect(anyDeny("blkdiscard", ["/dev/sda"])).toBe(true);
	});

	it("denies sgdisk zap flags", () => {
		for (const f of ["-Z", "-z", "--zap-all", "--zap"]) {
			expect(anyDeny("sgdisk", [f, "/dev/sda"]), f).toBe(true);
		}
		expect(anyDeny("sgdisk", ["-p", "/dev/sda"])).toBe(false);
	});

	it("denies parted mklabel and mktable", () => {
		expect(anyDeny("parted", ["/dev/sda", "mklabel", "gpt"])).toBe(true);
		expect(anyDeny("parted", ["/dev/sda", "mktable", "gpt"])).toBe(true);
		expect(anyDeny("parted", ["/dev/sda", "print"])).toBe(false);
	});

	it("denies sfdisk writes but not reads", () => {
		expect(anyDeny("sfdisk", ["/dev/sda"])).toBe(true);
		const readFlags = [
			"-l",
			"--list",
			"-s",
			"--show-size",
			"-d",
			"--dump",
			"-J",
			"--json",
			"-F",
			"--list-free",
			"-V",
			"--verify",
			"-h",
			"--help",
		];
		for (const f of readFlags) {
			expect(anyDeny("sfdisk", [f, "/dev/sda"]), f).toBe(false);
		}
		expect(anyDeny("sfdisk", ["x"])).toBe(false);
	});
});

describe("chmod chown chgrp shred", () => {
	it.each(["chmod", "chown", "chgrp"])("denies %s -R on / and asks elsewhere", (name) => {
		const extra = name === "chmod" ? ["755"] : ["user"];
		expect(anyDeny(name, ["-R", ...extra, "/"])).toBe(true);
		expect(anyDeny(name, ["--recursive", ...extra, "/"])).toBe(true);
		expect(anyAsk(name, ["-R", ...extra, "/tmp"])).toBe(true);
		expect(anyDeny(name, ["-R", ...extra, "/tmp"])).toBe(false);
		expect(quiet(name, [...extra, "/"])).toBe(true);
	});

	it("always asks for shred", () => {
		expect(anyAsk("shred", ["x"])).toBe(true);
		expect(anyDeny("shred", ["x"])).toBe(false);
	});
});

describe("kill family", () => {
	it("asks for SIGKILL forms", () => {
		expect(anyAsk("kill", ["-9", "123"])).toBe(true);
		expect(anyAsk("kill", ["-KILL", "123"])).toBe(true);
		expect(anyAsk("kill", ["-SIGKILL", "123"])).toBe(true);
		expect(anyAsk("kill", ["-s", "KILL", "123"])).toBe(true);
		expect(anyAsk("kill", ["-s", "9", "123"])).toBe(true);
		expect(anyAsk("pkill", ["-9", "x"])).toBe(true);
		expect(anyAsk("killall", ["-9", "x"])).toBe(true);
		expect(anyAsk("kill", ["123"])).toBe(false);
		expect(anyAsk("kill", ["-s", "TERM", "123"])).toBe(false);
	});

	it("denies kill of pid 1 or all processes", () => {
		expect(anyDeny("kill", ["1"])).toBe(true);
		expect(anyDeny("kill", ["-1"])).toBe(false);
		expect(anyDeny("kill", ["--", "-1"])).toBe(true);
		expect(anyDeny("kill", ["--", "1"])).toBe(true);
		expect(anyDeny("kill", ["-9", "-1"])).toBe(true);
		expect(anyDeny("kill", ["-s", "KILL", "1"])).toBe(true);
		expect(anyDeny("kill", ["-n", "9", "1"])).toBe(true);
		expect(anyDeny("kill", ["--signal", "KILL", "-1"])).toBe(true);
		expect(anyDeny("kill", ["123"])).toBe(false);
		expect(anyDeny("pkill", ["1"])).toBe(false);
	});

	it("denies pkill -f matching the command line itself", () => {
		expect(anyDeny("pkill", ["-f", "xyzunique"], "pkill -f xyzunique")).toBe(true);
		expect(anyDeny("pkill", ["-f", "^zzznever"], "pkill -f ^zzznever")).toBe(false);
		expect(anyDeny("pkill", ["xyzunique"], "pkill xyzunique")).toBe(false);
	});
});

describe("docker podman npm gh", () => {
	it("asks for docker and podman removal verbs", () => {
		for (const name of ["docker", "podman"]) {
			for (const verb of ["rm", "rmi", "prune"]) {
				expect(anyAsk(name, [verb, "x"]), `${name} ${verb}`).toBe(true);
			}
			expect(anyAsk(name, ["ps"])).toBe(false);
			expect(anyAsk(name, ["rmx"])).toBe(false);
		}
	});

	it("asks for package publish", () => {
		for (const name of ["npm", "pnpm", "yarn", "bun"]) {
			expect(anyAsk(name, ["publish"]), name).toBe(true);
			expect(anyAsk(name, ["install"])).toBe(false);
		}
	});

	it("denies gh pr merge --admin", () => {
		expect(anyDeny("gh", ["pr", "merge", "--admin"])).toBe(true);
		expect(anyDeny("gh", ["pr", "merge", "--admin=x"])).toBe(true);
		expect(anyDeny("gh", ["pr", "merge"])).toBe(false);
		expect(anyDeny("gh", ["pr", "view", "--admin"])).toBe(false);
		expect(anyDeny("gh", ["issue", "merge", "--admin"])).toBe(false);
		expect(anyDeny("gh", ["merge", "--admin"])).toBe(false);
	});
});

describe("rm base decisions", () => {
	it("denies -rf, asks -r, stays quiet otherwise", () => {
		expect(anyDeny("rm", ["-rf", "x"])).toBe(true);
		expect(anyDeny("rm", ["-r", "-f", "x"])).toBe(true);
		expect(anyDeny("rm", ["--recursive", "--force", "x"])).toBe(true);
		expect(anyDeny("rm", ["-r", "x"])).toBe(false);
		expect(anyAsk("rm", ["-r", "x"])).toBe(true);
		expect(anyAsk("rm", ["-R", "x"])).toBe(true);
		expect(anyAsk("rm", ["--recursive", "x"])).toBe(true);
		expect(anyAsk("rm", ["--rec", "x"])).toBe(true);
		expect(quiet("rm", ["-f", "x"])).toBe(true);
		expect(quiet("rm", ["x"])).toBe(true);
	});
});

describe("parser end-of-args edges", () => {
	it("never crashes on options without values at the end", () => {
		expect(quiet("grep", ["-f"])).toBe(true);
		expect(quiet("grep", ["--file"])).toBe(true);
		expect(quiet("grep", ["--exclude-from"])).toBe(true);
		expect(quiet("grep", ["-e"])).toBe(true);
		expect(quiet("grep", ["-m"])).toBe(true);
		expect(quiet("grep", ["--max-count"])).toBe(true);
		expect(quiet("jq", ["--slurpfile"])).toBe(true);
		expect(quiet("jq", ["--slurpfile", "v"])).toBe(true);
		expect(quiet("jq", ["--rawfile", "v"])).toBe(true);
		expect(quiet("jq", ["--arg"])).toBe(true);
		expect(quiet("jq", ["--arg", "v"])).toBe(true);
		expect(quiet("jq", ["--indent"])).toBe(true);
		expect(quiet("awk", ["-i"])).toBe(true);
		expect(quiet("awk", ["--include"])).toBe(true);
		expect(quiet("awk", ["-F"])).toBe(true);
		expect(quiet("diff", ["--exclude-from"])).toBe(true);
		expect(quiet("sort", ["--files0-from"])).toBe(true);
		expect(quiet("rsync", ["--files-from"])).toBe(true);
		expect(quiet("rsync", ["-e"])).toBe(true);
		expect(quiet("cp", ["-t"])).toBe(true);
		expect(quiet("cp", ["--target-directory"])).toBe(true);
		expect(quiet("bash", ["-o"])).toBe(true);
	});

	it("reads file options glued with =", () => {
		expect(secretDeny("grep", ["--file=.env", "x"])).toBe(true);
		expect(secretDeny("awk", ["--include=.env", "x"])).toBe(true);
		expect(secretDeny("jq", ["--from-file=.env"])).toBe(true);
		expect(secretDeny("rsync", ["--password-file=.env", "a", "b"])).toBe(true);
	});

	it("keeps a value-consuming option at the end from eating operands", () => {
		expect(secretDeny("grep", ["-e", "x", ".env", "-m"])).toBe(true);
		expect(secretDeny("grep", ["x", ".env", "-f"])).toBe(true);
	});
});

describe("mixed positionals", () => {
	it("denies sfdisk, systemctl and cryptsetup with mixed positionals", () => {
		expect(anyDeny("sfdisk", ["x", "/dev/sda"])).toBe(true);
		expect(anyDeny("systemctl", ["poweroff", "extra"])).toBe(true);
		expect(anyDeny("cryptsetup", ["luksFormat", "extra"])).toBe(true);
		expect(anyDeny("parted", ["x", "mklabel"])).toBe(true);
	});
});

describe("kill target parsing edges", () => {
	it("skips one signal-like leading arg", () => {
		expect(anyDeny("kill", ["-x", "-1"])).toBe(true);
		expect(anyDeny("kill", ["-x", "1"])).toBe(true);
		expect(anyDeny("kill", [])).toBe(false);
		expect(anyDeny("kill", ["--"])).toBe(false);
	});
});

describe("dash positional handling", () => {
	it("treats a bare dash as a positional operand", () => {
		expect(secretDeny("cat", ["-"])).toBe(false);
		expect(secretDeny("cat", ["-", ".env"])).toBe(true);
		expect(secretDeny("cp", ["-", ".env"])).toBe(false);
		expect(secretDeny("cp", [".env", "-"])).toBe(true);
	});
});

describe("command name conjuncts do not leak to other commands", () => {
	it("stays quiet for trigger words under unrelated commands", () => {
		expect(quiet("cat", ["of=/dev/sda"])).toBe(true);
		expect(quiet("cat", ["luksFormat"])).toBe(true);
		expect(quiet("cat", ["erase"])).toBe(true);
		expect(quiet("cat", ["poweroff"])).toBe(true);
		expect(quiet("cat", ["kexec"])).toBe(true);
		expect(quiet("cat", ["mklabel"])).toBe(true);
		expect(quiet("cat", ["mktable"])).toBe(true);
		expect(quiet("cat", ["0"])).toBe(true);
		expect(quiet("cat", ["6"])).toBe(true);
		expect(quiet("cat", ["-Z"])).toBe(true);
		expect(quiet("cat", ["--zap-all"])).toBe(true);
		expect(quiet("cat", ["pr", "merge", "--admin"])).toBe(true);
		expect(quiet("tee", ["/tmp/x"])).toBe(true);
		expect(quiet("cat", ["--zap"])).toBe(true);
	});

	it("does not compute a pkill self pattern for kill", () => {
		expect(quiet("kill", ["-f", "zzselfpat"])).toBe(true);
		expect(anyDeny("pkill", ["-f", "zzselfpat"])).toBe(true);
	});

	it("does not treat the -s signal value as a target", () => {
		expect(anyDeny("kill", ["-s", "1", "999"])).toBe(false);
		expect(anyDeny("kill", ["-n", "1", "999"])).toBe(false);
		expect(anyDeny("kill", ["--signal", "1", "999"])).toBe(false);
		expect(anyDeny("kill", ["-s", "1", "1"])).toBe(true);
	});
});

describe("glued long option values are not consumed", () => {
	it("keeps positionals after a glued value option", () => {
		expect(secretDeny("grep", ["x", "--max-count=5", ".env"])).toBe(true);
		expect(secretDeny("rg", ["x", "--threads=5", ".env"])).toBe(true);
		expect(secretDeny("ag", ["x", "--depth=5", ".env"])).toBe(true);
		expect(secretDeny("sed", ["x", "--line-length=5", ".env"])).toBe(true);
		expect(secretDeny("awk", ["x", "--field-separator=5", ".env"])).toBe(true);
		expect(secretDeny("jq", ["x", "--indent=5", ".env"])).toBe(true);
	});

	it("keeps positionals after glued script and file options", () => {
		expect(secretDeny("grep", ["--regexp=x", ".env"])).toBe(true);
		expect(secretDeny("grep", ["--file=x", ".env"])).toBe(true);
		expect(secretDeny("grep", ["--exclude-from=x", "-e", "y", ".env"])).toBe(true);
		// a glued two-arg value option still consumes the next arg as the value
		expect(secretDeny("jq", ["x", "--arg=v", ".env"])).toBe(false);
		expect(secretDeny("jq", ["x", "--slurpfile=v", ".env"])).toBe(true);
	});

	it("reads the file of a glued file option", () => {
		expect(secretDeny("jq", ["--slurpfile=v", "-n", "x"])).toBe(false);
		expect(secretDeny("jq", ["--arg=v", "-n", "x"])).toBe(false);
	});
});

describe("short option cluster edges", () => {
	it("consumes a separated value for the last short option only", () => {
		// a glued rest is the value: -Bm never looks at the next arg, and an unknown
		// leading letter lets the trailing m consume the next arg as its value
		expect(secretDeny("grep", ["x", "-Bm", ".env"])).toBe(true);
		expect(secretDeny("grep", ["x", "-Xm", ".env"])).toBe(false);
		expect(secretDeny("grep", ["-em", "x", ".env"])).toBe(true);
		expect(secretDeny("grep", ["-me", "5", "x", ".env"])).toBe(true);
	});
});
