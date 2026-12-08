// Mutation tests targeting src/core/permissions/guard/lex/wrappers.ts: wrapper peeling, privilege, fetch tagging.
import { describe, expect, it } from "vitest";
import { PLAIN_SUBST } from "../../../../../../src/core/permissions/guard/lex/substitutions.ts";
import {
	fetches,
	fetchTag,
	isInterpreter,
	readsStdin,
	stripPrefixes,
} from "../../../../../../src/core/permissions/guard/lex/wrappers.ts";

describe("stripPrefixes assignments and wrappers", () => {
	it("drops VAR=value assignments", () => {
		expect(stripPrefixes(["A=1", "B=2", "ls", "-l"])).toEqual([["ls", "-l"], false]);
		expect(stripPrefixes(["ls"])).toEqual([["ls"], false]);
	});

	it("drops env and its option values", () => {
		expect(stripPrefixes(["env", "ls"])).toEqual([["ls"], false]);
		expect(stripPrefixes(["env", "-u", "FOO", "ls"])).toEqual([["ls"], false]);
		expect(stripPrefixes(["env", "--unset", "FOO", "ls"])).toEqual([["ls"], false]);
		expect(stripPrefixes(["env", "-C", "/tmp", "ls"])).toEqual([["ls"], false]);
	});

	it("an unknown env option keeps its value as the command", () => {
		expect(stripPrefixes(["env", "-x", "ls"])[0]).toEqual(["ls"]);
	});

	it("drops nice, nohup, setsid, command, exec, time, stdbuf", () => {
		for (const w of ["nice", "nohup", "setsid", "command"]) {
			expect(stripPrefixes([w, "ls"])[0], w).toEqual(["ls"]);
		}
		expect(stripPrefixes(["nice", "-n", "5", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["exec", "-a", "x", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["time", "-f", "fmt", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["time", "-o", "f", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["stdbuf", "-i", "0", "-o", "0", "-e", "0", "ls"])[0]).toEqual(["ls"]);
	});

	it("timeout drops the duration", () => {
		expect(stripPrefixes(["timeout", "5", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["timeout", "-s", "KILL", "5", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["timeout", "0.5", "ls"])[0]).toEqual(["ls"]);
	});

	it("chrt drops one positional", () => {
		expect(stripPrefixes(["chrt", "5", "ls"])[0]).toEqual(["ls"]);
	});

	it("taskset drops the mask only without -c", () => {
		expect(stripPrefixes(["taskset", "0x1", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["taskset", "-c", "0,1", "ls"])[0]).toEqual(["ls"]);
	});

	it("ionice drops option values", () => {
		expect(stripPrefixes(["ionice", "-c", "2", "-n", "5", "ls"])[0]).toEqual(["ls"]);
	});

	it("busybox and toybox expose the applet as command", () => {
		expect(stripPrefixes(["busybox", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["toybox", "ls"])[0]).toEqual(["ls"]);
	});

	it("nested wrappers peel in order", () => {
		expect(stripPrefixes(["nice", "env", "timeout", "5", "ls"])[0]).toEqual(["ls"]);
	});

	it("a non-wrapper stops peeling", () => {
		expect(stripPrefixes(["ls", "-l"])[0]).toEqual(["ls", "-l"]);
		expect(stripPrefixes(["nice"])[0]).toEqual([]);
	});
});

it("caps env -S expansions and marks the rest as a substitution", () => {
	const argv = ["env", ...Array.from({ length: 40 }, () => ["-S", "env"]).flat(), "-S", "ls"];
	const [out] = stripPrefixes(argv);
	expect(out[0]).toBe(PLAIN_SUBST);
});

it("env -S chaining under the cap resolves to the command", () => {
	const argv = ["env", ...Array.from({ length: 5 }, () => ["-S", "env"]).flat(), "-S", "ls"];
	const [out] = stripPrefixes(argv);
	expect(out).toEqual(["ls"]);
});

it("a timeout non-duration positional is the command", () => {
	expect(stripPrefixes(["timeout", "ls"])[0]).toEqual(["ls"]);
	expect(stripPrefixes(["timeout", "-s", "KILL", "ls"])[0]).toEqual(["ls"]);
});

it("env options with = values do not consume the next word", () => {
	expect(stripPrefixes(["env", "--unset=FOO", "ls"])[0]).toEqual(["ls"]);
	expect(stripPrefixes(["nice", "--adjustment=5", "ls"])[0]).toEqual(["ls"]);
});

it("a bare executable path basename resolves the wrapper", () => {
	expect(stripPrefixes(["/usr/bin/env", "ls"])[0]).toEqual(["ls"]);
	expect(stripPrefixes(["/usr/bin/sudo", "ls"])).toEqual([["ls"], true]);
});

describe("stripPrefixes env -S split-string", () => {
	it("splits the -S value into words", () => {
		expect(stripPrefixes(["env", "-S", "A=1 ls -l"])[0]).toEqual(["ls", "-l"]);
		expect(stripPrefixes(["env", "--split-string", "ls -l"])[0]).toEqual(["ls", "-l"]);
		expect(stripPrefixes(["env", "-SA=1 ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["env", "--split-string=ls -l"])[0]).toEqual(["ls", "-l"]);
	});
});

describe("stripPrefixes privilege wrappers", () => {
	it("sudo marks privilege and peels option values", () => {
		expect(stripPrefixes(["sudo", "ls"])).toEqual([["ls"], true]);
		expect(stripPrefixes(["sudo", "-u", "root", "ls"])).toEqual([["ls"], true]);
		expect(stripPrefixes(["sudo", "--user", "root", "ls"])).toEqual([["ls"], true]);
		expect(stripPrefixes(["sudo", "-n", "ls"])).toEqual([["ls"], true]);
	});

	it("doas and su mark privilege", () => {
		expect(stripPrefixes(["doas", "ls"])[1]).toBe(true);
		expect(stripPrefixes(["su", "-c", "id"])[1]).toBe(true);
	});

	it("su -c becomes sh -c with the command", () => {
		expect(stripPrefixes(["su", "-c", "id"])[0]).toEqual(["sh", "-c", "id"]);
		expect(stripPrefixes(["su", "root", "-c", "id"])[0]).toEqual(["sh", "-c", "id"]);
		expect(stripPrefixes(["su", "--command", "id"])[0]).toEqual(["sh", "-c", "id"]);
		expect(stripPrefixes(["su", "--command=id"])[0]).toEqual(["sh", "-c", "id"]);
	});

	it("sudo does not treat -c as a command", () => {
		expect(stripPrefixes(["sudo", "-c", "id"])[0]).not.toEqual(["sh", "-c", "id"]);
	});

	it("sudo option values are skipped, flags without values are not", () => {
		expect(stripPrefixes(["sudo", "-u", "root", "-n", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["sudo", "-E", "ls"])[0]).toEqual(["ls"]);
	});
});

describe("fetchTag", () => {
	it("curl and wget are fetchers", () => {
		expect(fetchTag(["curl", "http://x"])).toBe(true);
		expect(fetchTag(["wget", "-q", "http://x"])).toBe(true);
		expect(fetchTag(["/usr/bin/curl", "http://x"])).toBe(true);
	});

	it("base64 decode flags count", () => {
		expect(fetchTag(["base64", "-d"])).toBe(true);
		expect(fetchTag(["base64", "-D"])).toBe(true);
		expect(fetchTag(["base64", "--decode"])).toBe(true);
		expect(fetchTag(["base64"])).toBe(false);
		expect(fetchTag(["base64", "-e"])).toBe(false);
	});

	it("xxd -r counts", () => {
		expect(fetchTag(["xxd", "-r"])).toBe(true);
		expect(fetchTag(["xxd", "-p"])).toBe(false);
	});

	it("openssl enc -d counts", () => {
		expect(fetchTag(["openssl", "enc", "-d"])).toBe(true);
		expect(fetchTag(["openssl", "enc", "-e"])).toBe(false);
		expect(fetchTag(["openssl", "dgst", "-d"])).toBe(false);
		expect(fetchTag(["openssl", "-d", "enc"])).toBe(false);
	});

	it("plain commands are not fetchers", () => {
		expect(fetchTag([])).toBe(false);
		expect(fetchTag(["ls"])).toBe(false);
		expect(fetchTag(["cat", "x"])).toBe(false);
	});
});

describe("isInterpreter", () => {
	it("shells count", () => {
		for (const s of ["sh", "bash", "zsh", "dash", "ksh", "fish", "ash", "csh", "tcsh", "mksh", "rbash", "posh"]) {
			expect(isInterpreter(s), s).toBe(true);
		}
	});

	it("language interpreters count", () => {
		expect(isInterpreter("python")).toBe(true);
		expect(isInterpreter("python3")).toBe(true);
		expect(isInterpreter("python3.11")).toBe(true);
		expect(isInterpreter("perl")).toBe(true);
		expect(isInterpreter("ruby")).toBe(true);
		expect(isInterpreter("node")).toBe(true);
	});

	it("plain commands do not count", () => {
		expect(isInterpreter("ls")).toBe(false);
		expect(isInterpreter("pythonic")).toBe(false);
		expect(isInterpreter("nodeenv")).toBe(false);
		expect(isInterpreter("")).toBe(false);
	});
});

describe("readsStdin", () => {
	it("no positional arguments means stdin", () => {
		expect(readsStdin([])).toBe(true);
		expect(readsStdin(["-c", "x"])).toBe(false);
		expect(readsStdin(["-e"])).toBe(true);
	});

	it("a dash positional means stdin", () => {
		expect(readsStdin(["-"])).toBe(true);
		expect(readsStdin(["x", "-"])).toBe(true);
	});

	it("a script file means no stdin", () => {
		expect(readsStdin(["script.py"])).toBe(false);
	});
});

describe("fetches", () => {
	it("a direct curl command fetches", () => {
		expect(fetches("curl http://x")).toBe(true);
		expect(fetches("wget http://x -O -")).toBe(true);
		expect(fetches("ls /tmp")).toBe(false);
	});

	it("curl behind wrappers fetches", () => {
		expect(fetches("sudo curl http://x")).toBe(true);
		expect(fetches("env A=1 curl http://x")).toBe(true);
	});

	it("base64 -d in a segment fetches", () => {
		expect(fetches("echo x | base64 -d")).toBe(true);
		expect(fetches("echo x | base64")).toBe(false);
	});

	it("a curl inside a substitution fetches", () => {
		expect(fetches("echo $(curl http://x)")).toBe(true);
		expect(fetches("sh -c `curl http://x`")).toBe(true);
	});

	it("curl inside a heredoc body does not fetch", () => {
		expect(fetches("cat <<EOF\ncurl http://x\nEOF")).toBe(false);
	});

	it("curl in single quotes does not fetch", () => {
		expect(fetches("echo 'curl http://x'")).toBe(false);
	});

	it("at depth two only the hint regex remains", () => {
		expect(fetches("curl http://x", 2)).toBe(true);
		expect(fetches("echo hi", 2)).toBe(false);
		expect(fetches("x base64 -d y", 2)).toBe(true);
		expect(fetches("xxd -r x", 2)).toBe(true);
		expect(fetches("openssl enc x", 2)).toBe(true);
	});

	it("openssl enc without a decode flag is not a fetch at depth two", () => {
		expect(fetches("openssl rand 8", 2)).toBe(false);
	});
});

describe("stripPrefixes every wrapper flag", () => {
	it("env flags consume their values", () => {
		for (const flag of ["-u", "-C", "--unset", "--chdir"]) {
			const [out] = stripPrefixes(["env", flag, "VAL", "ls"]);
			expect(out[0], `env ${flag}`).not.toBe("VAL");
		}
	});

	it("env value flags leave the command after the value", () => {
		expect(stripPrefixes(["env", "-u", "V", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["env", "--chdir", "/x", "ls"])[0]).toEqual(["ls"]);
	});

	it("nice, time, stdbuf, ionice, chrt, taskset flag values", () => {
		expect(stripPrefixes(["nice", "--adjustment", "5", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["time", "--format", "f", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["time", "--output", "f", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["stdbuf", "--input", "0", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["stdbuf", "--output", "0", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["stdbuf", "--error", "0", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["ionice", "--class", "2", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["ionice", "--classdata", "5", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["ionice", "--pid", "1", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["ionice", "--pgid", "1", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["ionice", "--uid", "1", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["ionice", "-p", "1", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["ionice", "-P", "1", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["chrt", "-T", "1", "5", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["chrt", "-P", "1", "5", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["chrt", "-D", "1", "5", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["chrt", "--sched-runtime", "1", "5", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["chrt", "--sched-period", "1", "5", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["chrt", "--sched-deadline", "1", "5", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["taskset", "--cpu-list", "0", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["timeout", "--signal", "KILL", "5", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["timeout", "--kill-after", "5", "5", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["timeout", "-k", "5", "5", "ls"])[0]).toEqual(["ls"]);
	});

	it("sudo value options consume one value each", () => {
		for (const flag of [
			"-u",
			"-g",
			"-C",
			"-h",
			"-p",
			"-c",
			"-r",
			"-t",
			"-U",
			"-D",
			"-R",
			"-T",
			"--user",
			"--group",
			"--chdir",
			"--host",
			"--prompt",
			"--role",
			"--type",
			"--other-user",
			"--close-from",
			"--chroot",
		]) {
			expect(stripPrefixes(["sudo", flag, "VAL", "ls"])[0], `sudo ${flag}`).toEqual(["ls"]);
		}
	});

	it("su does not skip option values", () => {
		expect(stripPrefixes(["su", "-u", "root"])[0]).not.toEqual(["ls"]);
	});

	it("su without -c keeps peeling flags and stops at the first positional", () => {
		expect(stripPrefixes(["su", "-l", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["su", "root", "ls"])[0]).toEqual(["root", "ls"]);
	});

	it("su -c at the very end without value is not a command", () => {
		expect(stripPrefixes(["su", "-c"])[0]).not.toEqual(["sh", "-c", "id"]);
	});

	it("a flag-looking value of sudo is still consumed as a value", () => {
		expect(stripPrefixes(["sudo", "-u", "-n", "ls"])[0]).toEqual(["ls"]);
	});

	it("positional duration starting with dot is consumed", () => {
		expect(stripPrefixes(["timeout", ".5", "ls"])[0]).toEqual(["ls"]);
	});

	it("taskset with -c does not drop an extra positional as mask", () => {
		expect(stripPrefixes(["taskset", "-c", "0", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["taskset", "-c", "0", "mask", "ls"])[0]).toEqual(["mask", "ls"]);
	});

	it("env -S expansion count exactly at the cap still resolves", () => {
		const argv = ["env", ...Array.from({ length: 31 }, () => ["-S", "env"]).flat(), "-S", "ls"];
		expect(stripPrefixes(argv)[0]).toEqual(["ls"]);
		const over = ["env", ...Array.from({ length: 32 }, () => ["-S", "env"]).flat(), "-S", "ls"];
		expect(stripPrefixes(over)[0][0]).toBe(PLAIN_SUBST);
	});

	it("wrapper value options at the end leave no command", () => {
		expect(stripPrefixes(["env", "-u"])[0]).toEqual([]);
		expect(stripPrefixes(["nice", "-n"])[0]).toEqual([]);
		expect(stripPrefixes(["timeout", "-s"])[0]).toEqual([]);
		expect(stripPrefixes(["ionice", "-c"])[0]).toEqual([]);
		expect(stripPrefixes(["sudo", "-u"])).toEqual([[], true]);
	});

	it("builtin and coproc are wrappers", () => {
		expect(stripPrefixes(["builtin", "ls"])[0]).toEqual(["ls"]);
		expect(stripPrefixes(["coproc", "ls"])[0]).toEqual(["ls"]);
	});

	it("ionice -u consumes its user value", () => {
		expect(stripPrefixes(["ionice", "-u", "1000", "ls"])[0]).toEqual(["ls"]);
	});
});

describe("stripPrefixes trailing env -S and positional boundaries", () => {
	it("env -S without a value expands to nothing", () => {
		expect(stripPrefixes(["env", "-S"])).toEqual([[], false]);
	});

	it("env --split-string=value does not consume the next argument", () => {
		expect(stripPrefixes(["env", "--split-string=ls", "echo", "hi"])).toEqual([["ls", "echo", "hi"], false]);
	});

	it("a numeric-leading command after nice is not a positional", () => {
		expect(stripPrefixes(["nice", "5cmd", "ls"])).toEqual([["5cmd", "ls"], false]);
	});

	it("a non-numeric first argument of timeout is the command", () => {
		expect(stripPrefixes(["timeout", "echo", "hi"])).toEqual([["echo", "hi"], false]);
	});
});

describe("stripPrefixes wrapper-specific value scoping", () => {
	it("builtin -p consumes its value", () => {
		expect(stripPrefixes(["builtin", "-p", "x", "ls"])).toEqual([["ls"], false]);
	});

	it("su command search starts after the su token", () => {
		expect(stripPrefixes(["env", "-c", "su", "-c", "cmd"])).toEqual([["sh", "-c", "cmd"], true]);
	});

	it("su does not consume privilege-style option values", () => {
		expect(stripPrefixes(["su", "-u", "x"])).toEqual([["x"], true]);
	});

	it("taskset without -c still consumes the mask after an unknown flag", () => {
		expect(stripPrefixes(["taskset", "-x", "0x1", "ls"])).toEqual([["ls"], false]);
	});

	it("-S is not split for wrappers other than env", () => {
		expect(stripPrefixes(["nice", "-S", "-S", "ls"])).toEqual([["ls"], false]);
	});

	it("a flag starting with -S and ending with dashes is split by env", () => {
		expect(stripPrefixes(["env", "-S--", "ls"])).toEqual([["--", "ls"], false]);
	});

	it("over the cap the payload keeps only the unexpanded rest", () => {
		const over = ["env", ...Array.from({ length: 33 }, () => ["-S", "env"]).flat(), "-S", "ls"];
		const [real] = stripPrefixes(over);
		expect(real[0]).toBe(PLAIN_SUBST);
		expect(real).toHaveLength(3);
	});
});

describe("fetchTag openssl scoping", () => {
	it("only openssl decodes with enc -d", () => {
		expect(fetchTag(["foo", "enc", "-d"])).toBe(false);
		expect(fetchTag(["openssl", "x", "-d"])).toBe(false);
		expect(fetchTag(["openssl", "enc", "-d"])).toBe(true);
	});
});
