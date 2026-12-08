// Mutation tests for src/core/permissions/guard/bash/self-kill.ts.
import { describe, expect, it } from "vitest";
import {
	checkSelfKill,
	fullMatchPattern,
	matchesSelf,
} from "../../../../../../src/core/permissions/guard/bash/self-kill.ts";

const denied = (cmd: string) => checkSelfKill(cmd, cmd).some((f) => f[0] === "deny");

describe("fullMatchPattern", () => {
	it("no -f or --full means no full-match pattern", () => {
		expect(fullMatchPattern(["chrome"])).toBeUndefined();
		expect(fullMatchPattern(["-x", "chrome"])).toBeUndefined();
		expect(fullMatchPattern([])).toBeUndefined();
	});
	it("-f gives the last non-flag argument", () => {
		expect(fullMatchPattern(["-f", "chrome"])).toBe("chrome");
	});
	it("--full gives the pattern", () => {
		expect(fullMatchPattern(["--full", "chrome"])).toBe("chrome");
	});
	it("a clustered -f counts", () => {
		expect(fullMatchPattern(["-lf", "chrome"])).toBe("chrome");
	});
	it("the last positional wins", () => {
		expect(fullMatchPattern(["-f", "one", "two"])).toBe("two");
	});
	it("-f without a positional gives no pattern", () => {
		expect(fullMatchPattern(["-f"])).toBeUndefined();
		expect(fullMatchPattern(["-f", "-x"])).toBeUndefined();
	});
	it("value options consume the next argument", () => {
		const opts = [
			"-u",
			"-U",
			"-g",
			"-G",
			"-P",
			"-s",
			"-t",
			"-d",
			"--signal",
			"--euid",
			"--uid",
			"--pgroup",
			"--group",
			"--parent",
			"--session",
			"--terminal",
			"--delimiter",
			"--ns",
			"--nslist",
		];
		for (const opt of opts) {
			expect(fullMatchPattern(["-f", opt, "chrome", "realpat"]), opt).toBe("realpat");
			expect(fullMatchPattern(["-f", opt, "chrome"]), `${opt} last`).toBeUndefined();
		}
	});
	it("a value option as the last argument consumes nothing", () => {
		expect(fullMatchPattern(["-f", "pat", "-u"])).toBe("pat");
	});
});

describe("matchesSelf", () => {
	it("plain text matches as a regex", () => {
		expect(matchesSelf("chrome", "pgrep -f chrome")).toBe(true);
		expect(matchesSelf("firefox", "pgrep -f chrome")).toBe(false);
	});
	it("regex metacharacters are regex, not literal text", () => {
		expect(matchesSelf("chr.me", "x chrome y")).toBe(true);
		expect(matchesSelf("chrom+", "x chrome y")).toBe(true);
		expect(matchesSelf("^pgrep", "pgrep -f x")).toBe(true);
		expect(matchesSelf("^pgrep", "x pgrep")).toBe(false);
	});
	it("the bracket trick does not match its own line", () => {
		expect(matchesSelf("[c]hrome", "pgrep -f '[c]hrome'")).toBe(false);
	});
	it("an invalid regex is literal text", () => {
		expect(matchesSelf("(unclosed", "x (unclosed y")).toBe(true);
		expect(matchesSelf("(unclosed", "x unclosed y")).toBe(false);
	});
	it("a repeat count above the Python maximum is literal text", () => {
		expect(matchesSelf("a{4294967296}", "x a{4294967296} y")).toBe(true);
		expect(matchesSelf("a{4294967296}", "x aaa y")).toBe(false);
	});
	it("a repeat at the maximum stays a regex", () => {
		expect(matchesSelf("a{2}", "xaay")).toBe(true);
	});
	it("a repeat range with a huge upper bound is literal", () => {
		expect(matchesSelf("a{1,4294967296}", "x a{1,4294967296} y")).toBe(true);
	});
	it("a catastrophic pattern answers matches", () => {
		const cmd = `pgrep -f x ; echo ${"a".repeat(40)}!`;
		expect(matchesSelf("(a+)+$", cmd)).toBe(true);
	});
});

describe("checkSelfKill", () => {
	it("pgrep -f piped to xargs kill is denied when it matches", () => {
		expect(denied("pgrep -f chrome | xargs kill")).toBe(true);
	});
	it("pgrep -f piped to xargs with flags before kill is denied", () => {
		expect(denied("pgrep -f chrome | xargs -r kill")).toBe(true);
	});
	it("kill of a command substitution is denied", () => {
		expect(denied("kill $(pgrep -f chrome)")).toBe(true);
	});
	it("kill of backticks is denied", () => {
		expect(denied("kill `pgrep -f chrome`")).toBe(true);
	});
	it("the bracket trick is free", () => {
		expect(denied("pgrep -f '[c]hrome' | xargs kill")).toBe(false);
	});
	it("a pattern that does not match the line is free", () => {
		expect(denied("pgrep -f '^zzz' | xargs kill")).toBe(false);
	});
	it("pgrep without -f is not a self-kill", () => {
		expect(denied("pgrep chrome | xargs kill")).toBe(false);
	});
	it("pgrep -f without a kill after the pipe is free", () => {
		expect(denied("pgrep -f chrome | xargs echo")).toBe(false);
		expect(denied("pgrep -f chrome")).toBe(false);
	});
	it("xargs kill of a different pipeline is free", () => {
		expect(denied("echo x | xargs kill")).toBe(false);
	});
	it("a patternless pgrep -f is free", () => {
		expect(denied("pgrep -f | xargs kill")).toBe(false);
	});
	it("the pipe into xargs kill needs the kill word", () => {
		expect(denied("pgrep -f chrome | xargs killed")).toBe(false);
	});
});

describe("fullMatchPattern ordering edge", () => {
	it("a positional before the flag still is the pattern", () => {
		expect(fullMatchPattern(["pat", "-f"])).toBe("pat");
	});
});

describe("checkSelfKill lexer fallback", () => {
	it("a trailing escape before the pipe still yields a verdict through the fallback split", () => {
		expect(denied("pgrep -f chrome\\| xargs kill")).toBe(true);
	});
	it("kill -9 of a substitution is denied", () => {
		expect(denied("kill -9 $(pgrep -f chrome)")).toBe(true);
	});
});

describe("checkSelfKill substitution edges", () => {
	it("a space after the substitution opener still denies", () => {
		expect(denied("kill $( pgrep -f chrome)")).toBe(true);
	});
	it("a repeat count at the Python maximum stays a regex", () => {
		expect(matchesSelf("a{4294967295}", "x a{4294967295} y")).toBe(false);
	});
});

describe("checkSelfKill word splitting", () => {
	it("a pattern with regex chars and punctuation is judged whole", () => {
		expect(denied("pgrep -f [c]x< | xargs kill")).toBe(false);
	});
});

describe("checkSelfKill substitution anchoring", () => {
	it("text between the opener and pgrep is not a kill of pgrep", () => {
		expect(denied("kill $(x pgrep -f chrome)")).toBe(false);
	});
});

describe("checkSelfKill unicode word boundaries", () => {
	it("a unicode letter before kill defeats the substitution match", () => {
		expect(denied("ékill $(pgrep -f chrome)")).toBe(false);
	});
});
