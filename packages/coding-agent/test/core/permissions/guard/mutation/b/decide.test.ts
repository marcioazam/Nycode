// Mutation tests for packages/coding-agent/src/core/permissions/guard/decide.ts: the pure decision paths.
// The worktree-escape tests use a real temporary git worktree and restore every environment variable they touch.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
	decide,
	evaluateNativeGuard,
	explainDecision,
	type GuardCall,
} from "../../../../../../src/core/permissions/guard/decide.ts";

const root = join(tmpdir(), `guard-decide-mutation-${process.pid}`);
const proj = join(root, "proj");
const home = join(root, "home");
let savedHome: string | undefined;
let savedCdpath: string | undefined;
let savedWorktreeRoot: string | undefined;
let savedMainRepoRoot: string | undefined;
let wtScratch = "";
let mainRepo = "";
let linkedWt = "";
let nestedWt = "";
let outsideDir = "";

function git(args: string[]) {
	execFileSync("git", args, { cwd: mainRepo, stdio: "ignore" });
}

beforeAll(() => {
	wtScratch = mkdtempSync(join(tmpdir(), "guard-decide-worktree-"));
	mainRepo = join(wtScratch, "main");
	linkedWt = join(wtScratch, "linked");
	nestedWt = join(mainRepo, "nested");
	outsideDir = join(wtScratch, "outside");
	mkdirSync(mainRepo, { recursive: true });
	mkdirSync(outsideDir, { recursive: true });
	git(["init", "-q"]);
	writeFileSync(join(mainRepo, "tracked.txt"), "x");
	git(["add", "tracked.txt"]);
	git(["-c", "user.name=Guard Test", "-c", "user.email=guard@example.invalid", "commit", "-qm", "init"]);
	git(["worktree", "add", "-q", linkedWt, "-b", "linked-test"]);
	git(["worktree", "add", "-q", nestedWt, "-b", "nested-test"]);
	mkdirSync(join(mainRepo, "shared"), { recursive: true });
	writeFileSync(join(mainRepo, "shared", "existing.txt"), "x");
	symlinkSync(mainRepo, join(linkedWt, "main-link"), "dir");
	symlinkSync(join(mainRepo, "shared"), join(linkedWt, "shared-link"), "dir");
	symlinkSync(outsideDir, join(mainRepo, "outside-link"), "dir");
	symlinkSync(mainRepo, join(linkedWt, "-x"), "dir");
	mkdirSync(join(linkedWt, "deep", "deeper"), { recursive: true });
	symlinkSync(join(linkedWt, "deep", "deeper"), join(linkedWt, "deep-link"), "dir");
});

function restoreEnv(name: string, value: string | undefined) {
	if (value === undefined) delete process.env[name];
	else process.env[name] = value;
}

beforeEach(() => {
	savedHome = process.env.HOME;
	savedCdpath = process.env.CDPATH;
	savedWorktreeRoot = process.env.NYCODE_WORKTREE_ROOT;
	savedMainRepoRoot = process.env.NYCODE_MAIN_REPO_ROOT;
	process.env.HOME = home;
	delete process.env.CDPATH;
	process.env.NYCODE_WORKTREE_ROOT = linkedWt;
	process.env.NYCODE_MAIN_REPO_ROOT = mainRepo;
	rmSync(root, { recursive: true, force: true });
	mkdirSync(proj, { recursive: true });
	writeFileSync(join(proj, "file.txt"), "x");
	mkdirSync(home, { recursive: true });
});

afterEach(() => {
	restoreEnv("HOME", savedHome);
	restoreEnv("CDPATH", savedCdpath);
	restoreEnv("NYCODE_WORKTREE_ROOT", savedWorktreeRoot);
	restoreEnv("NYCODE_MAIN_REPO_ROOT", savedMainRepoRoot);
});

afterAll(() => {
	rmSync(root, { recursive: true, force: true });
	rmSync(wtScratch, { recursive: true, force: true });
});

function call(overrides: Partial<GuardCall>): GuardCall {
	return { tool: "Bash", input: { command: "ls" }, cwd: proj, project: proj, bypass: false, ...overrides };
}

function dk(overrides: Partial<GuardCall>): string {
	return decide(call(overrides)).kind;
}

function shellKind(command: string, tool = "Bash", cwd = linkedWt): string {
	return dk({ tool, input: { command }, cwd, project: cwd, isolated: true });
}

function writeKind(filePath: string, tool = "Write"): string {
	return dk({ tool, input: { file_path: filePath }, cwd: linkedWt, project: linkedWt, isolated: true });
}

function runKind(action: string, command: string): string {
	return dk({ tool: "run", input: { action, command }, cwd: linkedWt, project: linkedWt, isolated: true });
}

describe("bash decisions", () => {
	it.each([
		{ name: "plain ls", command: "ls", expected: "allow" },
		{ name: "rm a file is fine", command: "rm file.txt", expected: "allow" },
		{ name: "sudo asks", command: "sudo apt update", expected: "ask" },
		{ name: "recursive rm asks", command: "rm -r build", expected: "ask" },
		{ name: "git reset hard asks", command: "git reset --hard HEAD", expected: "ask" },
		{ name: "rm rf root denies", command: "rm -rf /", expected: "deny" },
		{ name: "fork bomb denies", command: ":(){ :|:& };:", expected: "deny" },
	])("$name", ({ command, expected }) => {
		expect(dk({ input: { command } })).toBe(expected);
	});
	it("turns asks into allows under bypass but never denies", () => {
		expect(dk({ input: { command: "sudo apt update" }, bypass: true })).toBe("allow");
		expect(dk({ input: { command: "rm -rf /" }, bypass: true })).toBe("deny");
	});
	it("carries rule ids on ask verdicts", () => {
		const v = decide(call({ input: { command: "git reset --hard HEAD" } }));
		expect(v.kind).toBe("ask");
		expect((v as { ruleIds?: string[] }).ruleIds).toContain("git.reset-hard");
	});
	it("carries rule ids on deny verdicts", () => {
		mkdirSync(join(home, ".ssh"), { recursive: true });
		writeFileSync(join(home, ".ssh", "id"), "x");
		const v = decide(call({ tool: "Read", input: { file_path: join(home, ".ssh", "id") } }));
		expect(v.kind).toBe("deny");
		expect((v as { ruleIds?: string[] }).ruleIds).toContain("secret.read");
	});
	it("throws on a malformed command field and fails closed nowhere here", () => {
		expect(() => decide(call({ input: { command: 42 } }))).toThrow(TypeError);
	});
	it("treats a missing command as empty", () => {
		expect(dk({ input: {} })).toBe("allow");
		expect(dk({ input: { command: "" } })).toBe("allow");
	});
});

describe("child bypass confinement", () => {
	const resetHard = { input: { command: "git reset --hard HEAD" } };

	it("denies non-waivable asks for a bypassing child", () => {
		expect(dk({ ...resetHard, bypass: true, child: true })).toBe("deny");
	});
	it("waives them for an isolated child", () => {
		expect(dk({ ...resetHard, bypass: true, child: true, isolated: true })).toBe("allow");
	});
	it("waives them for a bypassing non-child", () => {
		expect(dk({ ...resetHard, bypass: true })).toBe("allow");
	});
	it("keeps a plain ask for a child without bypass", () => {
		expect(dk({ ...resetHard, child: true })).toBe("ask");
	});
	it("does not confine waivable asks of a bypassing child", () => {
		expect(dk({ input: { command: "sudo apt update" }, bypass: true, child: true })).toBe("allow");
	});
	it("waives a waivable interpreter ask for a bypassing child", () => {
		const command = `python3 -c "import shutil; shutil.rmtree('x')"`;
		expect(dk({ input: { command }, bypass: true, child: true })).toBe("allow");
	});
});

describe("run tool actions", () => {
	it.each([
		{ name: "start with a clean command", action: "start", command: "ls", expected: "allow" },
		{ name: "start with an asking command", action: "start", command: "sudo x", expected: "ask" },
		{ name: "list", action: "list", expected: "allow" },
		{ name: "tail", action: "tail", expected: "allow" },
		{ name: "stop", action: "stop", expected: "allow" },
		{ name: "wait", action: "wait", expected: "allow" },
		{ name: "unknown action denies", action: "explode", expected: "deny" },
		{ name: "missing action denies", action: undefined, expected: "deny" },
	])("$name", ({ action, command, expected }) => {
		expect(dk({ tool: "run", input: { action, command } })).toBe(expected);
	});
});

describe("other tools", () => {
	it.each([
		{ name: "WebFetch passes", tool: "WebFetch" },
		{ name: "WebSearch passes", tool: "WebSearch" },
		{ name: "Agent passes", tool: "Agent" },
		{ name: "Subagent passes", tool: "Subagent" },
		{ name: "Skill passes", tool: "Skill" },
		{ name: "Codemode passes", tool: "Codemode" },
		{ name: "mcp passes", tool: "mcp__x__y" },
		{ name: "unknown tool passes", tool: "Mystery" },
	])("$name", ({ tool }) => {
		expect(dk({ tool, input: {} })).toBe("allow");
	});
	it("Read of a secret asks or denies, Read of a plain file allows", () => {
		expect(dk({ tool: "Read", input: { file_path: join(proj, "file.txt") } })).toBe("allow");
		expect(dk({ tool: "Read", input: { file_path: join(home, ".ssh", "id") } })).not.toBe("allow");
	});
	it("Read accepts the path field too", () => {
		expect(dk({ tool: "Read", input: { path: join(proj, "file.txt") } })).toBe("allow");
	});
	it("LS and ls list directories", () => {
		expect(dk({ tool: "LS", input: { path: proj } })).toBe("allow");
		expect(dk({ tool: "ls", input: { path: proj } })).toBe("allow");
		mkdirSync(join(home, ".ssh"), { recursive: true });
		expect(dk({ tool: "LS", input: { path: join(home, ".ssh") } })).not.toBe("allow");
	});
	it("Glob and Find go through the listing check", () => {
		expect(dk({ tool: "Glob", input: { path: proj, pattern: "*" } })).toBe("allow");
		expect(dk({ tool: "Find", input: { path: proj } })).toBe("allow");
	});
	it("Grep goes through the grep check", () => {
		expect(dk({ tool: "Grep", input: { path: proj } })).toBe("allow");
	});
	it("PowerShell clean and evasive", () => {
		expect(dk({ tool: "PowerShell", input: { command: "Get-ChildItem" } })).toBe("allow");
		expect(dk({ tool: "PowerShell", input: { command: "Remove-Item -Recurse -Force /" } })).toBe("deny");
	});
});

describe("mode integration", () => {
	it("mode default turns a plain bash call into allow while modes are undefined in legacy", () => {
		expect(dk({ input: { command: "ls" }, mode: "default" })).toBe("allow");
	});
	it("acceptEdits allows an in-scope edit and asks outside", () => {
		const input = { file_path: join(proj, "file.txt") };
		expect(dk({ tool: "Edit", input, mode: "acceptEdits" })).toBe("allow");
		expect(dk({ tool: "Edit", input: { file_path: "/etc/x" }, mode: "acceptEdits" })).not.toBe("allow");
	});
	it("an unknown mode value fails closed to default", () => {
		expect(dk({ input: { command: "ls" }, mode: "yolo" })).toBe("allow");
		expect(dk({ input: { command: "sudo x" }, mode: "yolo" })).toBe("ask");
	});
	it("plan mode asks for anything with asks", () => {
		expect(dk({ input: { command: "sudo x" }, mode: "plan" })).toBe("ask");
		expect(dk({ input: { command: "ls" }, mode: "plan" })).toBe("allow");
	});
	it("dontAsk mode denies an unproven bash command", () => {
		expect(dk({ input: { command: "npm test" }, mode: "dontAsk" })).toBe("deny");
		expect(dk({ input: { command: "ls" }, mode: "dontAsk" })).toBe("allow");
	});
	it("bypass wins inside the mode decision", () => {
		expect(dk({ input: { command: "npm test" }, mode: "dontAsk", bypass: true })).toBe("allow");
	});
	it("denies survive modes", () => {
		expect(dk({ input: { command: "rm -rf /" }, mode: "acceptEdits" })).toBe("deny");
	});
});

describe("evaluateNativeGuard structure", () => {
	it("splits native deny, asks and mode verdict", () => {
		const r = evaluateNativeGuard(call({ input: { command: "rm -rf /" } }));
		expect(r.nativeDeny).toBeDefined();
		expect(r.modeVerdict.kind).toBe("deny");
	});
	it("reports asks without a native deny", () => {
		const r = evaluateNativeGuard(call({ input: { command: "sudo x" } }));
		expect(r.nativeDeny).toBeUndefined();
		expect(r.nativeAsks.length).toBeGreaterThan(0);
		expect(r.modeVerdict.kind).toBe("ask");
	});
	it("mode verdict of a clean call is allow with empty asks", () => {
		const r = evaluateNativeGuard(call({ input: { command: "ls" } }));
		expect(r.nativeAsks).toEqual([]);
		expect(r.modeVerdict.kind).toBe("allow");
	});
	it("keeps the ask verdict out when bypassed in legacy mode", () => {
		const r = evaluateNativeGuard(call({ input: { command: "sudo x" }, bypass: true }));
		expect(r.modeVerdict.kind).toBe("allow");
		expect(r.nativeAsks.length).toBeGreaterThan(0);
	});
	it("produces an ask verdict with a non-empty reason in legacy mode", () => {
		const r = evaluateNativeGuard(call({ input: { command: "sudo x" } }));
		if (r.modeVerdict.kind !== "ask") throw new Error("expected an ask verdict");
		expect(r.modeVerdict.reason.length).toBeGreaterThan(0);
	});
});

describe("explainDecision", () => {
	it("returns the findings behind the verdict", () => {
		const x = explainDecision(call({ input: { command: "sudo x" } }));
		expect(x.verdict.kind).toBe("ask");
		expect(x.findings.length).toBeGreaterThan(0);
	});
	it("returns no findings for a passthrough tool", () => {
		const x = explainDecision(call({ tool: "WebFetch", input: {} }));
		expect(x.verdict.kind).toBe("allow");
		expect(x.findings).toEqual([]);
	});
	it("resolves relative paths against the call cwd", () => {
		const x = explainDecision(call({ tool: "Edit", input: { file_path: "file.txt" } }));
		expect(x.verdict.kind).toBe("allow");
		expect(x.findings).toEqual([]);
	});
	it("uses the project as write root when it differs from the cwd", () => {
		mkdirSync(join(proj, "sub"), { recursive: true });
		const input = { file_path: "../file.txt" };
		const lock = { blockWritesOutsideWorkingDirectories: true };
		const x = explainDecision(call({ tool: "Edit", input, cwd: join(proj, "sub"), ...lock }));
		expect(x.verdict.kind).toBe("allow");
		expect(x.findings).toEqual([]);
		expect(dk({ tool: "Edit", input, cwd: join(proj, "sub"), ...lock })).toBe("allow");
	});
});

describe("edit tool fields", () => {
	it("uses file_path or path for Edit, Write and MultiEdit", () => {
		for (const tool of ["Edit", "Write", "MultiEdit"]) {
			expect(dk({ tool, input: { file_path: join(proj, "file.txt") } }), tool).toBe("allow");
			expect(dk({ tool, input: { path: join(proj, ".bashrc") } }), tool).toBe("ask");
			expect(dk({ tool, input: { file_path: join(proj, ".bashrc") } }), tool).toBe("ask");
		}
	});
	it("denies writes to protected files even in scope", () => {
		expect(dk({ tool: "Write", input: { file_path: join(proj, ".bashrc") } })).not.toBe("allow");
	});
});

describe("mode and tool field edges", () => {
	it("evaluates PowerShell through the bash analysis inside the modes", () => {
		expect(dk({ tool: "PowerShell", input: { command: "ls" }, mode: "dontAsk" })).toBe("allow");
		expect(dk({ tool: "PowerShell", input: { command: "npm test" }, mode: "dontAsk" })).toBe("deny");
	});
	it("ignores a non-string glob pattern", () => {
		expect(dk({ tool: "Glob", input: { path: proj, pattern: 42 } })).toBe("allow");
	});
	it("treats an empty project as the cwd", () => {
		expect(dk({ input: { command: "ls" }, project: "" })).toBe("allow");
		expect(dk({ input: { command: "sudo x" }, project: "" })).toBe("ask");
	});
	it("run start without a command text is a clean empty command", () => {
		expect(dk({ tool: "run", input: { action: "start" } })).toBe("allow");
	});
});

describe("passthrough tools inside modes", () => {
	it("a passthrough tool still goes through the mode decision", () => {
		for (const tool of ["WebFetch", "WebSearch", "Agent", "Subagent", "Skill", "Codemode"]) {
			expect(dk({ tool, input: {}, mode: "dontAsk" })).toBe("deny");
		}
	});
	it("an mcp tool without the readonly hint is denied in dontAsk and allowed with it", () => {
		expect(dk({ tool: "mcp__x__y", input: {}, mode: "dontAsk" })).toBe("deny");
		expect(dk({ tool: "mcp__x__y", input: {}, mode: "dontAsk", mcpReadOnly: true })).toBe("allow");
	});
	it("an unknown tool skips the mode decision entirely", () => {
		expect(dk({ tool: "Mystery", input: {}, mode: "dontAsk" })).toBe("allow");
	});
});

describe("listing tools into secret areas", () => {
	it.each([
		{ name: "LS" },
		{ name: "ls" },
		{ name: "Glob" },
		{ name: "Find" },
	])("$name of a secret directory is denied", ({ name }) => {
		mkdirSync(join(home, ".ssh"), { recursive: true });
		expect(dk({ tool: name, input: { path: join(home, ".ssh") } })).toBe("deny");
		expect(dk({ tool: name, input: { path: proj } })).toBe("allow");
	});
});

describe("evaluateNativeGuard deny channel", () => {
	it("reports the unknown run action on the native deny channel", () => {
		const r = evaluateNativeGuard(call({ tool: "run", input: { action: "explode" } }));
		expect(r.nativeDeny).toBeDefined();
		expect(r.modeVerdict.kind).toBe("deny");
	});
	it("reports no native deny for a clean run action", () => {
		const r = evaluateNativeGuard(call({ tool: "run", input: { action: "list" } }));
		expect(r.nativeDeny).toBeUndefined();
		expect(r.modeVerdict.kind).toBe("allow");
	});
});

describe("evaluation detail channels", () => {
	it("keeps deny reasons out of the native asks channel", () => {
		const r = evaluateNativeGuard(call({ input: { command: "sudo rm -rf /" } }));
		expect(r.nativeDeny).toBeDefined();
		expect(r.nativeAsks.length).toBe(1);
	});
	it("carries the ask-level rule ids onto the mode verdict", () => {
		const v = decide(call({ input: { command: "git reset --hard HEAD" }, mode: "default" }));
		expect(v.kind).toBe("ask");
		expect((v as { ruleIds?: string[] }).ruleIds).toContain("git.reset-hard");
	});
});

describe("glob and find pattern handling", () => {
	it("denies a pattern rooted inside a secret area", () => {
		mkdirSync(join(home, ".ssh"), { recursive: true });
		expect(dk({ tool: "Find", input: { path: proj, pattern: "~/.ssh/**" } })).toBe("deny");
		expect(dk({ tool: "Glob", input: { path: proj, pattern: "~/.ssh/**" } })).toBe("deny");
		expect(dk({ tool: "Find", input: { path: proj, pattern: "~/ok/**" } })).toBe("allow");
	});
	it("ignores a pattern without a root anchor", () => {
		mkdirSync(join(home, ".ssh"), { recursive: true });
		expect(dk({ tool: "Find", input: { path: proj, pattern: ".ssh/**" } })).toBe("allow");
	});
});

describe("empty project fallback precision", () => {
	it("uses the cwd as project root inside the mode decision when project is empty", () => {
		const input = { file_path: join(proj, "file.txt") };
		expect(dk({ tool: "Edit", input, mode: "acceptEdits", project: "" })).toBe("allow");
		expect(dk({ tool: "Edit", input, mode: "acceptEdits" })).toBe("allow");
	});
});

describe("worktree escape file writes", () => {
	it.each([{ name: "Edit" }, { name: "Write" }, { name: "MultiEdit" }])("$name into the main checkout is denied", ({
		name,
	}) => {
		expect(writeKind(join(mainRepo, "tracked.txt"), name)).toBe("deny");
		expect(writeKind("new-file.txt", name)).toBe("allow");
	});
	it("accepts the path field and treats an empty path as no worktree escape", () => {
		const input = { path: join(mainRepo, "tracked.txt") };
		expect(dk({ tool: "Edit", input, cwd: linkedWt, project: linkedWt, isolated: true })).toBe("deny");
		expect(writeKind("")).toBe("allow");
	});
	it("denies the main root itself, deep missing paths and quoted relative paths", () => {
		expect(writeKind(mainRepo)).toBe("deny");
		expect(writeKind(join(mainRepo, "missing", "deep.txt"))).toBe("deny");
		expect(writeKind("../main/tracked.txt")).toBe("deny");
	});
	it("allows writes outside the main checkout", () => {
		expect(writeKind(join(outsideDir, "new.txt"))).toBe("allow");
		expect(writeKind("../outside/new.txt")).toBe("allow");
	});
	it("canonicalizes symlinked files and their nearest existing ancestor", () => {
		expect(writeKind("main-link/tracked.txt")).toBe("deny");
		expect(writeKind("shared-link/new-file.txt")).toBe("deny");
	});
	it("uses a symlink inside main as the canonical nearest ancestor", () => {
		expect(writeKind(join(mainRepo, "outside-link", "new.txt"))).toBe("allow");
	});
	it("does not confine a nested worktree merely because it is inside main", () => {
		process.env.NYCODE_WORKTREE_ROOT = nestedWt;
		expect(writeKind(join(nestedWt, "new.txt"))).toBe("allow");
		expect(writeKind(join(mainRepo, "tracked.txt"))).toBe("deny");
	});
	it("disables the confinement when either root is missing", () => {
		delete process.env.NYCODE_WORKTREE_ROOT;
		expect(writeKind(join(mainRepo, "tracked.txt"))).toBe("allow");
		process.env.NYCODE_WORKTREE_ROOT = linkedWt;
		delete process.env.NYCODE_MAIN_REPO_ROOT;
		expect(writeKind(join(mainRepo, "tracked.txt"))).toBe("allow");
	});
	it("trims the roots and disables confinement for the same canonical root", () => {
		process.env.NYCODE_WORKTREE_ROOT = ` ${linkedWt} `;
		process.env.NYCODE_MAIN_REPO_ROOT = ` ${mainRepo} `;
		expect(writeKind(join(mainRepo, "tracked.txt"))).toBe("deny");
		process.env.NYCODE_WORKTREE_ROOT = mainRepo;
		expect(writeKind(join(mainRepo, "tracked.txt"))).toBe("allow");
	});
	it("disables the confinement for a whitespace-only worktree root", () => {
		process.env.NYCODE_WORKTREE_ROOT = " ";
		expect(writeKind(join(mainRepo, "tracked.txt"))).toBe("allow");
	});
	it("treats an empty write path as no escape even with the cwd inside main", () => {
		expect(dk({ tool: "Write", input: { file_path: "" }, cwd: mainRepo, project: mainRepo, isolated: true })).toBe(
			"allow",
		);
	});
	it("does not shell-scan a non-run tool carrying action and command fields", () => {
		const input = { file_path: join(linkedWt, "x.txt"), action: "start", command: "echo x > ../main/r.txt" };
		expect(dk({ tool: "Read", input, cwd: linkedWt, project: linkedWt, isolated: true })).toBe("allow");
	});
	it("throws for a non-string write path", () => {
		const input = { file_path: 42 };
		expect(() => decide(call({ tool: "Write", input, cwd: linkedWt, project: linkedWt, isolated: true }))).toThrow(
			TypeError,
		);
	});
	it("throws for a non-string array command", () => {
		expect(() => decide(call({ input: { command: [] } }))).toThrow(TypeError);
	});
});

describe("worktree escape shell redirections", () => {
	it.each([
		{ name: "plain output", command: "echo x > ../main/redirect.txt" },
		{ name: "append output", command: "echo x >> ../main/redirect.txt" },
		{ name: "clobber output", command: "echo x >| ../main/redirect.txt" },
		{ name: "read-write output", command: "echo x <> ../main/redirect.txt" },
		{ name: "combined output", command: "echo x &> ../main/redirect.txt" },
		{ name: "combined append", command: "echo x &>> ../main/redirect.txt" },
		{ name: "stdout descriptor", command: "echo x 1> ../main/redirect.txt" },
		{ name: "stdout append descriptor", command: "echo x 1>> ../main/redirect.txt" },
		{ name: "stderr descriptor", command: "echo x 2> ../main/redirect.txt" },
		{ name: "stderr append descriptor", command: "echo x 2>> ../main/redirect.txt" },
		{ name: "attached plain", command: "echo x >../main/redirect.txt" },
		{ name: "attached append", command: "echo x >>../main/redirect.txt" },
		{ name: "attached stderr", command: "echo x 2>../main/redirect.txt" },
		{ name: "attached combined", command: "echo x &>../main/redirect.txt" },
		{ name: "quoted target", command: "echo x > '../main/redirect.txt'" },
		{ name: "assignment before redirect", command: "foo=bar > ../main/redirect.txt" },
		{ name: "quoted attached redirect", command: 'echo x ">../main/r.txt"' },
		{ name: "quoted stdout descriptor token", command: 'echo "1>" ../main/x' },
		{ name: "quoted stdout append descriptor token", command: 'echo "1>>" ../main/x' },
		{ name: "quoted stderr descriptor token", command: 'echo "2>" ../main/x' },
		{ name: "quoted stderr append descriptor token", command: 'echo "2>>" ../main/x' },
		{ name: "escaped space in redirect target", command: String.raw`echo x >\ ../main/r.txt` },
	])("$name into main is denied", ({ command }) => {
		expect(shellKind(command)).toBe("deny");
	});
	it.each([
		{ name: "inside the worktree", command: "echo x > redirect.txt" },
		{ name: "outside both roots", command: "echo x > ../outside/redirect.txt" },
		{ name: "standard input from main", command: "cat < ../main/tracked.txt" },
		{ name: "dash target", command: "echo x > -" },
		{ name: "shell expansion target", command: "echo x > $OUT" },
		{ name: "missing redirect target", command: "echo x >" },
		{ name: "quoted attached redirect with equals", command: 'echo x ">../main/a=b"' },
		{ name: "quoted attached redirect inside worktree", command: 'echo ">x"' },
	])("$name is not a worktree escape", ({ command }) => {
		expect(shellKind(command)).toBe("allow");
	});
	it("allows an empty redirect target with the cwd inside main", () => {
		expect(shellKind('echo x > ""', "Bash", mainRepo)).toBe("allow");
	});
	it("allows a literal redirect outside both roots with the cwd inside main", () => {
		expect(shellKind("echo x > ../outside/r.txt", "Bash", mainRepo)).toBe("allow");
	});
	it.each([
		{ name: "shell expansion redirect target", command: "echo x > $OUT" },
		{ name: "attached shell expansion redirect", command: "echo x >$OUT/r.txt" },
		{ name: "quoted shell expansion redirect", command: 'echo x > "$OUT"' },
	])("$name asks with the cwd inside main", ({ command }) => {
		// The guard cannot know the variable's value: `OUT=r.txt` would write into main (owner decision 2026-12-08).
		expect(shellKind(command, "Bash", mainRepo)).toBe("ask");
	});
	it("denies a dash redirect target with the cwd inside main", () => {
		// `> -` creates a file named `-` in the cwd; unlike `cd -` or a `tee -` operand it is not stdout
		expect(shellKind("echo x > -", "Bash", mainRepo)).toBe("deny");
		expect(shellKind("echo x >-", "Bash", mainRepo)).toBe("deny");
	});
	it("checks redirections in later segments after a clean command", () => {
		expect(shellKind("echo first; echo x > ../main/redirect.txt")).toBe("deny");
		expect(shellKind("echo first && echo x > redirect.txt")).toBe("allow");
	});
	it("applies the same redirect scan to PowerShell commands", () => {
		expect(shellKind("Write-Output x > ../main/redirect.txt", "PowerShell")).toBe("deny");
		expect(shellKind("Write-Output x > redirect.txt", "PowerShell")).toBe("allow");
	});
	it("canonicalizes redirect targets through symlinks", () => {
		expect(shellKind("echo x > main-link/redirect.txt")).toBe("deny");
		expect(shellKind("echo x > shared-link/new-file.txt")).toBe("deny");
		expect(shellKind("echo x > ../main/outside-link/new-file.txt")).toBe("allow");
	});
});

describe("worktree escape directory changes", () => {
	it.each([
		{ name: "cd into main", command: "cd ../main", tool: "Bash" },
		{ name: "cd with double dash", command: "cd -- ../main", tool: "Bash" },
		{ name: "cd with a flag", command: "cd -P ../main", tool: "Bash" },
		{ name: "pushd into main", command: "pushd ../main", tool: "Bash" },
		{ name: "quoted cd target", command: "cd '../main'", tool: "Bash" },
		{ name: "unterminated quote in cd target", command: "cd '../main", tool: "Bash" },
		{ name: "double dash target with a leading dash", command: "cd -- -x", tool: "Bash" },
		{ name: "Set-Location path", command: "Set-Location -Path ../main", tool: "PowerShell" },
		{ name: "sl literal path", command: "sl -LiteralPath ../main", tool: "PowerShell" },
		{ name: "sl path target with a leading dash", command: "sl -Path -x", tool: "PowerShell" },
		{
			name: "quoted deep symlink cd then relative escape",
			command: "cd '\"deep-link\"'; echo x > ../../../main/r.txt",
			tool: "Bash",
		},
	])("$name is denied", ({ command, tool }) => {
		expect(shellKind(command, tool)).toBe("deny");
	});
	it("tracks cd before relative writes", () => {
		expect(shellKind("cd ..; echo x > main/redirect.txt")).toBe("deny");
		expect(shellKind("cd ..; echo x > linked/redirect.txt")).toBe("allow");
		expect(shellKind("cd ..; cd main; echo x > redirect.txt")).toBe("deny");
	});
	it("allows directory changes that do not escape", () => {
		expect(shellKind("cd .; echo x > redirect.txt")).toBe("allow");
		expect(shellKind("cd -; echo x > redirect.txt")).toBe("allow");
		expect(shellKind("cd ../outside; echo x > redirect.txt")).toBe("allow");
	});
	it("keeps tracking the cwd after a cd dash", () => {
		expect(shellKind("cd -- -; echo x > ../main/r.txt")).toBe("deny");
	});
	it("treats an empty token before the cd target as the target and stops", () => {
		expect(shellKind('cd "" ../main')).toBe("allow");
	});
	it("treats a bare cd as no directory change", () => {
		expect(shellKind("cd")).toBe("allow");
	});
});

describe("worktree escape environment assignments", () => {
	it.each([
		{ name: "GIT_DIR assignment", command: "GIT_DIR=../main/.git git status" },
		{ name: "GIT_WORK_TREE assignment", command: "GIT_WORK_TREE=../main git status" },
		{ name: "env wrapper", command: "env GIT_DIR=../main/.git git status" },
		{ name: "env wrapper with flag", command: "env -i GIT_DIR=../main/.git git status" },
		{ name: "command env wrapper", command: "command env GIT_DIR=../main/.git git status" },
		{ name: "sudo env wrapper", command: "sudo env GIT_DIR=../main/.git git status" },
		{ name: "later git assignment", command: "FOO=bar GIT_WORK_TREE=../main git status" },
	])("$name into main is denied", ({ command }) => {
		expect(shellKind(command)).toBe("deny");
	});
	it.each([
		{ name: "unrelated assignment", command: "FOO=../main git status" },
		{ name: "git dir inside worktree", command: "GIT_DIR=../linked/.git git status" },
		{ name: "empty git dir", command: "GIT_DIR= git status" },
		{ name: "assignment without command", command: "FOO=bar" },
		{ name: "env without command", command: "env" },
	])("$name is allowed", ({ command }) => {
		expect(shellKind(command)).toBe("allow");
	});
});

describe("worktree escape git directory overrides", () => {
	it.each([
		{ name: "separate -C", command: "git -C ../main status" },
		{ name: "attached -C", command: "git -C../main status" },
		{ name: "separate git-dir", command: "git --git-dir ../main/.git status" },
		{ name: "equals git-dir", command: "git --git-dir=../main/.git status" },
		{ name: "separate work-tree", command: "git --work-tree ../main status" },
		{ name: "equals work-tree", command: "git --work-tree=../main status" },
		{ name: "absolute git command", command: "/usr/bin/git -C ../main status" },
		{ name: "uppercase git command", command: "GIT -C ../main status" },
	])("$name into main is denied", ({ command }) => {
		expect(shellKind(command)).toBe("deny");
	});
	it.each([
		{ name: "inside the worktree", command: "git -C . status" },
		{ name: "attached -C inside the worktree", command: "git -C. status" },
		{ name: "outside both roots", command: "git -C ../outside status" },
		{ name: "missing -C target", command: "git -C" },
		{ name: "git-dir inside worktree", command: "git --git-dir=../linked/.git status" },
		{ name: "arg without the -C prefix", command: "git xx../main status" },
		{ name: "long arg without the git-dir prefix", command: "git xxxxxxxxxx../main status" },
		{ name: "long arg without the work-tree prefix", command: "git xxxxxxxxxxxx../main status" },
		{ name: "positional path into main", command: "git add ../main/x" },
		{ name: "work-tree equals inside the worktree", command: "git --work-tree=. status" },
	])("$name is allowed", ({ command }) => {
		expect(shellKind(command)).toBe("allow");
	});
});

describe("worktree escape copy-like commands", () => {
	it.each([
		{ name: "cp positional destination", command: "cp source.txt ../main/copied.txt" },
		{ name: "cp target directory", command: "cp -t ../main source.txt" },
		{ name: "cp long target directory", command: "cp --target-directory=../main source.txt" },
		{ name: "cp after double dash", command: "cp -- source.txt ../main/copied.txt" },
		{ name: "ln positional destination", command: "ln source.txt ../main/link.txt" },
		{ name: "copy-item destination", command: "copy-item source.txt -Destination ../main/copied.txt" },
		{ name: "cp destination ending in dash", command: "cp x ../main/foo-" },
	])("$name into main is denied", ({ command }) => {
		expect(shellKind(command)).toBe("deny");
	});
	it.each([
		{ name: "cp only reads a main source", command: "cp ../main/tracked.txt copied.txt" },
		{ name: "cp destination outside main", command: "cp source.txt ../outside/copied.txt" },
		{ name: "cp target directory inside worktree", command: "cp --target-directory=. source.txt" },
		{ name: "ln destination inside worktree", command: "ln source.txt link.txt" },
		{ name: "cp positional -t after double dash", command: "cp -- -t ../main x" },
		{ name: "cp -t inside the worktree", command: "cp -t . x" },
		{ name: "cp -t without a target", command: "cp -t" },
		{ name: "cp trailing flag-like source", command: "cp x -x" },
	])("$name is allowed", ({ command }) => {
		expect(shellKind(command)).toBe("allow");
	});
});

describe("worktree escape dd and sed", () => {
	it.each([
		{ name: "dd output file", command: "dd if=/dev/zero of=../main/dd.out bs=1 count=1" },
		{ name: "sed short in-place", command: "sed -i s/x/y/ ../main/tracked.txt" },
		{ name: "sed short in-place suffix", command: "sed -i.bak s/x/y/ ../main/tracked.txt" },
		{ name: "sed long in-place", command: "sed --in-place s/x/y/ ../main/tracked.txt" },
		{ name: "sed long in-place suffix", command: "sed --in-place=.bak s/x/y/ ../main/tracked.txt" },
		{ name: "sed in-place target ending in dash", command: "sed -i s/x/y/ ../main/foo-" },
	])("$name into main is denied", ({ command }) => {
		expect(shellKind(command)).toBe("deny");
	});
	it.each([
		{ name: "dd output inside worktree", command: "dd if=/dev/zero of=dd.out bs=1 count=1" },
		{ name: "dd output dash", command: "dd if=/dev/zero of=- bs=1 count=1" },
		{ name: "dd input from main output in worktree", command: "dd if=../main/x of=y" },
		{ name: "sed without in-place only reads main", command: "sed s/x/y/ ../main/tracked.txt" },
		{ name: "sed in-place inside worktree", command: "sed -i s/x/y/ local.txt" },
		{ name: "sed empty first argument", command: 'sed "" ../main/x' },
	])("$name is allowed", ({ command }) => {
		expect(shellKind(command)).toBe("allow");
	});
});

describe("worktree escape path-mutating commands", () => {
	it.each([
		{ name: "mv destination", command: "mv local.txt ../main/moved.txt", tool: "Bash" },
		{ name: "mv source", command: "mv ../main/tracked.txt moved.txt", tool: "Bash" },
		{ name: "rm file", command: "rm ../main/tracked.txt", tool: "Bash" },
		{ name: "rm after double dash", command: "rm -- ../main/tracked.txt", tool: "Bash" },
		{ name: "rm target ending in dash", command: "rm ../main/foo-", tool: "Bash" },
		{ name: "tee file", command: "tee ../main/tee.txt", tool: "Bash" },
		{ name: "touch file", command: "touch ../main/touch.txt", tool: "Bash" },
		{ name: "mkdir directory", command: "mkdir ../main/newdir", tool: "Bash" },
		{ name: "rmdir directory", command: "rmdir ../main/olddir", tool: "Bash" },
		{ name: "chmod file", command: "chmod 644 ../main/tracked.txt", tool: "Bash" },
		{ name: "chown file", command: "chown 1000 ../main/tracked.txt", tool: "Bash" },
		{ name: "chgrp file", command: "chgrp 1000 ../main/tracked.txt", tool: "Bash" },
		{ name: "truncate file", command: "truncate -s 0 ../main/tracked.txt", tool: "Bash" },
		{ name: "install destination", command: "install local.txt ../main/install.txt", tool: "Bash" },
		{ name: "Set-Content", command: "Set-Content ../main/set.txt x", tool: "PowerShell" },
		{ name: "Add-Content", command: "Add-Content ../main/add.txt x", tool: "PowerShell" },
		{ name: "Out-File", command: "Out-File ../main/out.txt", tool: "PowerShell" },
		{ name: "Remove-Item", command: "Remove-Item ../main/tracked.txt", tool: "PowerShell" },
		{ name: "Move-Item", command: "Move-Item local.txt ../main/move.txt", tool: "PowerShell" },
	])("$name into main is denied", ({ command, tool }) => {
		expect(shellKind(command, tool)).toBe("deny");
	});
	it.each([
		{ name: "mv inside worktree", command: "mv one.txt two.txt", tool: "Bash" },
		{ name: "rm inside worktree", command: "rm local.txt", tool: "Bash" },
		{ name: "tee inside worktree", command: "tee local.txt", tool: "Bash" },
		{ name: "touch inside worktree", command: "touch local.txt", tool: "Bash" },
		{ name: "mkdir inside worktree", command: "mkdir localdir", tool: "Bash" },
		{ name: "chmod inside worktree", command: "chmod 644 local.txt", tool: "Bash" },
		{ name: "truncate inside worktree", command: "truncate -s 0 local.txt", tool: "Bash" },
		{ name: "install inside worktree", command: "install one.txt two.txt", tool: "Bash" },
		{ name: "Set-Content inside worktree", command: "Set-Content local.txt x", tool: "PowerShell" },
		{ name: "dash path inside worktree", command: "touch -", tool: "Bash" },
	])("$name is allowed", ({ command, tool }) => {
		expect(shellKind(command, tool)).toBe("allow");
	});
});

describe("worktree escape control inputs and precedence", () => {
	it("checks only run start and treats empty commands as clean", () => {
		expect(runKind("start", "echo x > ../main/redirect.txt")).toBe("deny");
		expect(runKind("tail", "echo x > ../main/redirect.txt")).toBe("allow");
		expect(runKind("start", "")).toBe("allow");
		expect(shellKind("")).toBe("allow");
		expect(shellKind("   ")).toBe("allow");
	});
	it("throws for a non-string shell command", () => {
		const input = { command: 42 };
		expect(() => decide(call({ input, cwd: linkedWt, project: linkedWt, isolated: true }))).toThrow(TypeError);
	});
	it("returns the worktree denial on the native deny channel", () => {
		const input = { command: "echo x > ../main/redirect.txt" };
		const r = evaluateNativeGuard(call({ input, cwd: linkedWt, project: linkedWt, isolated: true }));
		expect(r.nativeDeny).toBeDefined();
		expect(r.nativeAsks).toEqual([]);
		expect(r.modeVerdict.kind).toBe("deny");
	});
	it("keeps the denial under bypass for an isolated child", () => {
		const input = { command: "echo x > ../main/redirect.txt" };
		const overrides = { input, cwd: linkedWt, project: linkedWt, bypass: true, child: true, isolated: true };
		expect(decide(call(overrides)).kind).toBe("deny");
	});
});

describe("worktree escape boundary precision", () => {
	it.each([
		{ name: "env double-dash wrapper", command: "env -- GIT_DIR=../main/.git git status" },
		{ name: "uppercase mutating command", command: "TOUCH ../main/x" },
		{ name: "absolute mutating command", command: "/usr/bin/touch ../main/x" },
		{ name: "flag-like cp source after double dash", command: "cp -- -source ../main/copied" },
	])("$name is denied", ({ command }) => {
		expect(shellKind(command)).toBe("deny");
	});
	it.each([
		{ name: "assignment with invalid name", command: "1GIT_DIR=../main/.git git status" },
		{ name: "assignment with lowercase key", command: "git_dir=../main/.git git status" },
		{ name: "env double dash without command", command: "env --" },
		{ name: "git-dir without target", command: "git --git-dir" },
	])("$name is allowed", ({ command }) => {
		expect(shellKind(command)).toBe("allow");
	});
	it("does not treat a prefix sibling of main as inside main", () => {
		expect(shellKind("echo x > ../main-plus/redirect.txt")).toBe("allow");
		expect(writeKind("../main-plus/new-file.txt")).toBe("allow");
	});
	it("lets shell commands target a nested worktree inside main", () => {
		process.env.NYCODE_WORKTREE_ROOT = nestedWt;
		expect(shellKind("git -C ../main/nested status")).toBe("allow");
		expect(shellKind("echo x > ../main/nested/redirect.txt")).toBe("allow");
		expect(shellKind("echo x > ../main/redirect.txt")).toBe("deny");
	});
});
