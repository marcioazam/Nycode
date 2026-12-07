// Mutation tests (round 2) for src/core/permissions/guard/bash/rules.ts
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { checkBash } from "../../../../../../src/core/permissions/guard/bash/rules.ts";

let tempDir: string;
let fakeHome: string;
let proj: string;
const savedHome = process.env.HOME;
const savedCdpath = process.env.CDPATH;

beforeEach(() => {
	tempDir = mkdtempSync(path.join(tmpdir(), "nycode-mut-rules2-"));
	fakeHome = path.join(tempDir, "home");
	proj = path.join(tempDir, "proj");
	mkdirSync(path.join(fakeHome, ".ssh"), { recursive: true });
	mkdirSync(path.join(proj, "src"), { recursive: true });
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

const findings = (cmd: string, cwd = proj) => checkBash(cmd, cwd);
const denied = (cmd: string, cwd = proj): boolean => findings(cmd, cwd).some((f) => f[0] === "deny");
const asked = (cmd: string, cwd = proj): boolean => findings(cmd, cwd).some((f) => f[0] === "ask");

describe("find -exec marked terminator", () => {
	it("the escaped terminator ends the exec command, the secret after it is a find operand", () => {
		// Without the quoted-`;` terminator in EXEC_END the secret would join the cat argv (a deny).
		expect(denied("find . -exec cat \\; ~/.ssh/id_rsa")).toBe(false);
	});

	it("an unterminated exec command includes every following word", () => {
		// Without the `+`-after-`{}` terminator rule the scan runs to the end either way;
		// with the terminator missing entirely the secret is still inside the cat argv.
		expect(denied("find . -exec cat {} ~/.ssh/id_rsa")).toBe(true);
	});
});

describe("fd option parsing", () => {
	it("a positional word is never an exec flag", () => {
		// `ux` is the search pattern, not `-x` exec: no findings at all.
		expect(findings("fd ux")).toEqual([]);
		expect(findings("fd -H ux")).toEqual([]);
	});

	it("--base-directory is a search path root", () => {
		expect(denied("fd --base-directory ~/.ssh pattern")).toBe(true);
	});

	it("--search-path with a separate value is a root", () => {
		expect(denied("fd --search-path ~/.ssh -x cat")).toBe(true);
	});

	it("--search-path=value glues the root after the equals sign", () => {
		expect(denied("fd --search-path=~/.ssh -x cat")).toBe(true);
	});

	it("an arbitrary = option is not a search path", () => {
		// `--max-depth` takes a numeric value; treating every `=` option as a search path
		// would misread the value as a root.
		expect(denied("fd --max-depth=~/.ssh -x cat")).toBe(false);
	});

	it("a nested find inside fd -x is not feeding a consumer", () => {
		expect(denied("fd -x find . -name .env")).toBe(false);
	});

	it("a nested find in the candidate expansion is not feeding a consumer either", () => {
		// Positionals make the candidate loop re-check the exec per candidate; the inner find still feeds nothing.
		expect(findings("fd pattern . -x find . -name .env")).toEqual([]);
	});
});

describe("eval substitution ask", () => {
	it("an eval of plain words has no findings", () => {
		expect(findings("eval echo hi")).toEqual([]);
	});

	it("an eval over several words with one substitution asks", () => {
		expect(asked("eval a$(echo x) b")).toBe(true);
	});
});

describe("trap action parsing", () => {
	it("an action ending in a dash still runs as text", () => {
		expect(denied("trap 'cat ~/.ssh/id_rsa; x-' EXIT")).toBe(true);
	});

	it("a -- before the action is skipped", () => {
		expect(denied("trap -- 'cat ~/.ssh/id_rsa' EXIT")).toBe(true);
	});

	it("a dash-only or empty action is not text", () => {
		expect(findings("trap - EXIT")).toEqual([]);
		expect(findings("trap '' EXIT")).toEqual([]);
	});
});

describe("$IFS reanalysis", () => {
	it("denies a secret read exposed once $IFS becomes a space", () => {
		// `cat$IFS~/.ssh/id_rsa` splits into `cat` plus the secret path.
		expect(denied("cat$IFS~/.ssh/id_rsa")).toBe(true);
		expect(asked("cat$IFS~/.ssh/id_rsa")).toBe(true);
	});
});

describe("heredoc bodies inside bash -c", () => {
	it("the re-parse without heredoc markers sees the body commands", () => {
		expect(denied("bash -c 'cat <<EOF\ncat ~/.ssh/id_rsa\nEOF'")).toBe(true);
	});

	it("a heredoc marker glued to the word still exposes the operands", () => {
		expect(denied("bash -c 'cat<<EOF ~/.ssh/id_rsa\nx\nEOF'")).toBe(true);
	});
});

describe("cd home expansion forms", () => {
	it("cd $HOME resolves to the home directory", () => {
		// A bare `id_rsa` in the real home is not a secret path; in an unknown directory it is denied.
		expect(findings("cd $HOME && cat id_rsa")).toEqual([]);
	});

	it("cd ~ resolves to the home directory", () => {
		expect(findings("cd ~ && cat id_rsa")).toEqual([]);
	});

	// biome-ignore lint/suspicious/noTemplateCurlyInString: shell text under test
	it("cd ${HOME} resolves to the home directory", () => {
		// biome-ignore lint/suspicious/noTemplateCurlyInString: shell text under test
		expect(findings("cd ${HOME} && cat id_rsa")).toEqual([]);
	});

	it("cd $HOME/subdir resolves inside home", () => {
		expect(denied("cd $HOME/.ssh && cat id_rsa")).toBe(true);
	});

	// biome-ignore lint/suspicious/noTemplateCurlyInString: shell text under test
	it("cd ${HOME}/subdir resolves inside home", () => {
		// biome-ignore lint/suspicious/noTemplateCurlyInString: shell text under test
		expect(denied("cd ${HOME}/.ssh && cat id_rsa")).toBe(true);
	});

	it("cd ~- without a previous directory is unknown", () => {
		expect(denied("cd ~- && cat .ssh/id_rsa")).toBe(true);
	});

	it("cd ~- after a cd returns to the previous directory", () => {
		expect(findings("cd /tmp && cd ~- && cat .ssh/id_rsa")).toEqual([]);
	});
});

describe("unknown-cwd operand scanning", () => {
	it("a secret-named operand is denied in a lost directory", () => {
		expect(denied("cd $SOMEWHERE && cat .ssh/id_rsa")).toBe(true);
	});

	it("a value after = is scanned in a lost directory", () => {
		expect(denied("cd $SOMEWHERE && cat x=.ssh/id_rsa")).toBe(true);
		expect(denied("cd $SOMEWHERE && cat --x=.ssh/id_rsa")).toBe(true);
	});

	it("a dash word without = is a flag, not an operand", () => {
		expect(denied("cd $SOMEWHERE && cat -.ssh/id_rsa")).toBe(false);
	});
});

describe("pushd and popd stack handling", () => {
	it("pushd with a numeric rotation loses the directory even with more words", () => {
		expect(denied("pushd +1 x && cat .ssh/id_rsa")).toBe(true);
		expect(denied("pushd +1 && cat .ssh/id_rsa")).toBe(true);
	});

	it("pushd without arguments and an empty stack loses the directory", () => {
		expect(denied("cd /tmp && pushd && cat .ssh/id_rsa")).toBe(true);
	});

	it("popd with an empty stack loses the directory", () => {
		expect(denied("popd && cat .ssh/id_rsa")).toBe(true);
	});

	it("popd restores the pushed directory", () => {
		expect(findings("cd /tmp && pushd /var && popd && cat .ssh/id_rsa")).toEqual([]);
	});
});

describe("analysis depth boundary", () => {
	it("nesting up to the analysis depth asks nothing", () => {
		expect(asked("echo $(echo $(echo $(echo hi)))")).toBe(false);
	});

	it("nesting beyond the analysis depth asks", () => {
		expect(asked("echo $(echo $(echo $(echo $(echo hi))))")).toBe(true);
	});
});

describe("piped cd does not move the shell", () => {
	it("a cd in a pipeline does not reach the next segment", () => {
		expect(findings("cd ~/.ssh | cat; cat id_rsa")).toEqual([]);
	});
});

describe("cdpath and home assignment on the line", () => {
	it("a CDPATH assignment makes a bare cd target unknown", () => {
		expect(denied("CDPATH=/x cd subdir && cat .ssh/id_rsa")).toBe(true);
	});

	it("a HOME assignment makes cd ~ unknown", () => {
		expect(denied("HOME=/x cd ~ && cat .ssh/id_rsa")).toBe(true);
	});
});

describe("$IFS unicode word boundary", () => {
	it("a unicode letter after $IFS makes it another variable, no ask", () => {
		expect(findings("echo a$IFS\u00e9x")).toEqual([]);
	});
});

describe("bash -c heredoc reparse is conditional", () => {
	it("a script without heredoc marks is parsed exactly once", () => {
		expect(findings("bash -c 'cat ~/.ssh/id_rsa'").length).toBe(2);
	});
});

describe("eval ssh-agent exemption shape", () => {
	it("a single substitution eval that is not ssh-agent still asks", () => {
		expect(asked('eval "$(cat x)"')).toBe(true);
	});

	it("extra arguments defeat the ssh-agent exemption", () => {
		expect(asked('eval "$(ssh-agent)" extra')).toBe(true);
	});
});

describe("fetch substitution in ordinary commands", () => {
	it("echoing fetched text is not an execution", () => {
		expect(findings("echo $(curl example.com)")).toEqual([]);
	});
});

describe("pkill self match in dropped segments", () => {
	it("denies a self-matching pkill inside a for line", () => {
		expect(denied("for x in a; do pkill -f pkill; done")).toBe(true);
	});

	it("the piece scan adds a finding beyond the segment scan", () => {
		expect(findings("pkill -f pkill").length).toBe(2);
	});

	it("does not fire for an unrelated pattern inside a for line", () => {
		expect(denied("for x in a; do pkill -f '[z]zz'; done")).toBe(false);
	});
});

describe("cd edge resolutions", () => {
	it("cd - with HOME assigned on the line is unknown", () => {
		expect(denied("cd /tmp && HOME=/x cd - && cat .ssh/id_rsa")).toBe(true);
	});

	it("an absolute target with HOME assigned resolves normally", () => {
		expect(findings("HOME=/x cd /tmp && cat .ssh/id_rsa")).toEqual([]);
	});

	it("a target merely ending in ~ is not a home expansion", () => {
		expect(findings("HOME=/x cd x~ && cat .ssh/id_rsa")).toEqual([]);
	});

	it("a target merely ending in ~-/ is not the previous directory", () => {
		expect(findings("cd x~-/ && cat .ssh/id_rsa")).toEqual([]);
	});

	it("cd ~+ resolves to the current directory", () => {
		expect(denied("cd ~/.ssh && cd ~+ && cat id_rsa")).toBe(true);
	});

	it("cd over an unresolvable expansion is unknown", () => {
		expect(denied("cd $VAR && cat .ssh/id_rsa")).toBe(true);
	});
});

describe("pushd and popd stack handling extras", () => {
	it("two popds walk the stack down to the first pushed directory", () => {
		expect(denied("cd ~/.ssh && pushd /tmp && pushd /var && popd && popd && cat id_rsa")).toBe(true);
	});

	it("pushd without arguments swaps with the stack top", () => {
		expect(findings("cd /tmp && pushd /var && pushd && cat .ssh/id_rsa")).toEqual([]);
	});
});

describe("fd candidate expansion", () => {
	it("a pattern joined onto a home search path can hit a secret", () => {
		expect(denied("fd .ssh/id_rsa ~ -x cat")).toBe(true);
	});

	it("the search path value becomes the scanned positional", () => {
		expect(denied("fd --search-path=~/.ssh | xargs cat")).toBe(true);
	});

	it("the implicit root is the cwd", () => {
		expect(denied("fd x", path.join(fakeHome, ".ssh"))).toBe(true);
	});

	it("a dash is a positional, shifting later words into root position", () => {
		expect(denied("fd - ~/.ssh")).toBe(true);
		expect(denied("fd pattern ~/.ssh")).toBe(true);
	});

	it("a pattern joined under a relative search path can escape into a secret", () => {
		// Only the joined candidate reaches the secret: the raw pattern and the search path alone do not.
		expect(denied("fd ../.ssh/id_rsa documents -x cat", fakeHome)).toBe(true);
		expect(denied("fd ../.ssh/id_rsa documents -x cat")).toBe(false);
	});

	it("the search path value is scanned as a positional pattern when feeding", () => {
		// With the whole `--search-path=` token as positional the name scan misses the `.env` component.
		expect(findings("fd --search-path=.env | xargs cat").length).toBe(3);
	});

	it("an absolute root in an unknown cwd is not the unknown-directory deny", () => {
		expect(findings("cd $SOMEWHERE && fd x /nonexistent-xyz -x cat")).toEqual([]);
	});
});

describe("popd with an argument", () => {
	it("an argumented popd loses the directory", () => {
		expect(denied("cd /tmp && pushd /var && popd x && cat .ssh/id_rsa")).toBe(true);
	});
});

describe("substitution bodies re-judged in a lost directory", () => {
	it("a for line with a shifted marker count re-checks every body as lost", () => {
		// The `$(seq 2)` in the dropped for header shifts the count: after a cd the bodies are re-judged blind.
		expect(denied("cd /tmp && for x in $(seq 2); do echo $(cat .ssh/id_rsa); done")).toBe(true);
	});

	it("without any cd the same line is not re-judged", () => {
		expect(findings("for x in $(seq 2); do echo $(cat .ssh/id_rsa); done")).toEqual([]);
	});
});

describe("heredoc inside a substitution", () => {
	it("an unclosed heredoc body is re-parsed without the marks", () => {
		// The unclosed heredoc is never masked, so the stripped re-parse sees the body commands.
		expect(findings("echo $(cat <<EOF\ncat ~/.ssh/id_rsa)").length).toBe(4);
	});
});

describe("fd unknown-directory root scan", () => {
	it("a relative secret-named root in a lost directory adds the fd deny", () => {
		expect(findings("cd $SOMEWHERE && fd x x/.ssh -x cat").length).toBe(2);
	});
});

describe("pipe from download tracking", () => {
	it("a fetch in a previous command does not taint a later unrelated pipe", () => {
		expect(findings("curl example.com | cat; echo hi | sh")).toEqual([]);
	});
});

describe("source of fetched text", () => {
	it("an ordinary source of a file has no findings", () => {
		expect(findings("source x.sh")).toEqual([]);
	});

	it("source with a fetch substitution anywhere in the arguments denies", () => {
		expect(denied("source x.sh $(curl example.com)")).toBe(true);
		expect(denied("source $(curl example.com)")).toBe(true);
	});
});

describe("heredoc marker glued to a secret path", () => {
	it("denies the glued secret read inside bash -c (the stripped re-parse recovers the operand)", () => {
		// Mutating the marker strip to a non-empty replacement breaks the token apart and the deny is lost.
		expect(denied("bash -c 'cat <<EOF~/.ssh/id_rsa'")).toBe(true);
	});

	it("denies the glued secret read inside a substitution", () => {
		expect(denied("echo $(cat <<EOF~/.ssh/id_rsa)")).toBe(true);
	});
});

describe("cd ~+ resolution", () => {
	it("cd ~+ stays in the current directory, so a later relative secret read is still judged there", () => {
		// `cd HOME && cd ~+` must resolve to HOME itself; a bare `~+` misparse loses the directory.
		expect(denied(`cd ${fakeHome} && cd ~+ && cat .ssh/id_rsa`)).toBe(true);
	});
});

describe("pushd rotation stack depth", () => {
	it("the rotation drops the duplicated top, so a second popd loses the directory", () => {
		// Keeping the extra copy would leave a valid directory on the stack and the unknown-cwd deny would be lost.
		expect(denied("cd /tmp && pushd /var && pushd && popd && popd && cat .ssh/id_rsa")).toBe(true);
		expect(denied("cd /tmp && pushd /var && pushd && popd && cat .ssh/id_rsa")).toBe(false);
	});
});

describe("substitution bodies after a cd", () => {
	it("a body that reads a secret where it runs denies", () => {
		expect(denied(`cd ${fakeHome} && echo $(cat .ssh/id_rsa)`)).toBe(true);
	});

	it("a body harmless where it runs is not re-judged in a paranoid unknown directory", () => {
		// Re-judging consumed bodies in the unknown cwd would deny the secret-named operand that is
		// perfectly ordinary in the directory the substitution actually runs in.
		expect(denied("cd /tmp && echo $(cat .ssh/id_rsa)")).toBe(false);
	});
});

describe("cd with CDPATH and a target ending in tilde", () => {
	it("a bare target ending in ~ is an unknown directory, so the secret-named operand denies", () => {
		// Only targets STARTING with ~ are home expansions; `x~` under CDPATH cannot be resolved.
		expect(denied("CDPATH=1 cd x~ && cat .ssh/id_rsa")).toBe(true);
		expect(denied("cd x~ && cat .ssh/id_rsa")).toBe(false);
	});
});

describe("ssh-agent eval exemption", () => {
	it("the exact ssh-agent eval line has no findings", () => {
		// Weakening the exemption emits the substitution ask and re-judges the marker text.
		expect(findings('eval "$(ssh-agent)"')).toEqual([]);
		expect(findings('eval "$(ssh-agent -s)"')).toEqual([]);
		expect(findings("eval `ssh-agent`")).toEqual([]);
	});

	it("any other eval of a substitution still asks", () => {
		expect(asked('eval "$(echo hi)"')).toBe(true);
	});
});

describe("default cwd of checkBash", () => {
	it("an omitted cwd makes `cd ~+/...` resolve from the filesystem root", () => {
		// st.here starts as the empty cwd, so `~+` plus an absolute suffix is that absolute path;
		// a non-empty garbage base would turn it into a relative path anchored at the process cwd.
		expect(checkBash(`cd ~+${fakeHome} && cat .ssh/id_rsa`).some((f) => f[0] === "deny")).toBe(true);
	});
});

describe("fd exec in an unknown directory", () => {
	it("denies a relative root only when it names a secret area", () => {
		expect(denied("cd $SOMEWHERE && fd -H '' src -x cat")).toBe(false);
		expect(denied("cd $SOMEWHERE && fd -H '' .ssh -x cat")).toBe(true);
	});
});
