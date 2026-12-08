// Mutation tests for packages/coding-agent/src/core/permissions/guard/rules/git.ts.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { checkGit } from "../../../../../src/core/permissions/guard/rules/git.ts";

// Recreate the fixture in every test: Stryker can reuse a worker whose module-level setup has already been cleaned up.
const root = join(tmpdir(), `guard-git-mutation-${process.pid}`);
const mainRepo = join(root, "main-repo");
const masterRepo = join(root, "master-repo");
const featureRepo = join(root, "feature-repo");
const bomRepo = join(root, "bom-repo");
const detachedRepo = join(root, "detached-repo");
const nestedInMain = join(mainRepo, "nested", "pkg");
const actualGitDir = join(root, "actual-gitdir");
const gitfileRepo = join(root, "gitfile-repo");
const invalidGitfileRepo = join(root, "invalid-gitfile-repo");
const slicedGitfileRepo = join(root, "sliced-gitfile-repo");
const badUtf8Repo = join(root, "bad-utf8-repo");
const bareMainRepo = join(root, "bare-main.git");
const bareFeatureRepo = join(root, "bare-feature.git");
const splitUtf8Repo = join(root, "split-utf8-repo");
const spaceGitfileRepo = join(root, "space-gitfile-repo");
const missingGitfileRepo = join(root, "missing-gitfile-repo");
const outside = join(root, "outside");

function makeRepo(name: string, branch: string): void {
	const dir = join(root, name);
	mkdirSync(join(dir, ".git"), { recursive: true });
	writeFileSync(join(dir, ".git", "HEAD"), `ref: refs/heads/${branch}\n`);
}

beforeEach(() => {
	rmSync(root, { recursive: true, force: true });
	makeRepo("main-repo", "main");
	makeRepo("master-repo", "master");
	makeRepo("feature-repo", "feat/mutation");
	mkdirSync(join(bomRepo, ".git"), { recursive: true });
	writeFileSync(join(bomRepo, ".git", "HEAD"), "\uFEFFref: refs/heads/main\n");
	mkdirSync(join(detachedRepo, ".git"), { recursive: true });
	writeFileSync(join(detachedRepo, ".git", "HEAD"), "0123456789abcdef\n");
	mkdirSync(nestedInMain, { recursive: true });
	mkdirSync(actualGitDir, { recursive: true });
	writeFileSync(join(actualGitDir, "HEAD"), "ref: refs/heads/main\n");
	mkdirSync(gitfileRepo, { recursive: true });
	writeFileSync(join(gitfileRepo, ".git"), `gitdir: ${actualGitDir}\n`);
	mkdirSync(invalidGitfileRepo, { recursive: true });
	writeFileSync(join(invalidGitfileRepo, ".git"), "not a gitdir\n");
	mkdirSync(slicedGitfileRepo, { recursive: true });
	writeFileSync(join(slicedGitfileRepo, ".git"), `xxxxxxx${actualGitDir}\n`);
	mkdirSync(join(badUtf8Repo, ".git"), { recursive: true });
	writeFileSync(
		join(badUtf8Repo, ".git", "HEAD"),
		Buffer.concat([Buffer.from("ref: refs/heads/main\n"), Buffer.from([0xff])]),
	);
	// A two-byte UTF-8 character starts at the last byte of the first 8192-byte chunk: only a streaming decoder
	// keeps the valid first line instead of throwing on the truncated character.
	const split = Buffer.alloc(8200, 0x78);
	Buffer.from("ref: refs/heads/main\n").copy(split, 0);
	split[8191] = 0xc3;
	split[8192] = 0xa9;
	mkdirSync(join(splitUtf8Repo, ".git"), { recursive: true });
	writeFileSync(join(splitUtf8Repo, ".git", "HEAD"), split);
	mkdirSync(spaceGitfileRepo, { recursive: true });
	writeFileSync(join(spaceGitfileRepo, ".git"), `gitdir:   ${actualGitDir}  \n`);
	mkdirSync(missingGitfileRepo, { recursive: true });
	writeFileSync(join(missingGitfileRepo, ".git"), `gitdir: ${join(root, "missing-gitdir")}\n`);
	mkdirSync(bareMainRepo, { recursive: true });
	writeFileSync(join(bareMainRepo, "HEAD"), "ref: refs/heads/main\n");
	mkdirSync(bareFeatureRepo, { recursive: true });
	writeFileSync(join(bareFeatureRepo, "HEAD"), "ref: refs/heads/feat/mutation\n");
	mkdirSync(outside, { recursive: true });
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

type Level = "allow" | "ask" | "deny";

function level(args: readonly string[], cwd = featureRepo): Level {
	const found = checkGit([...args], cwd);
	if (found.some(([kind]) => kind === "deny")) return "deny";
	if (found.some(([kind]) => kind === "ask")) return "ask";
	return "allow";
}

describe("git branch discovery for implicit force pushes", () => {
	// Object rows keep the test names stable: the fixture paths carry the process pid, and a name that changes
	// between the coverage run and a mutant run cannot be filtered, so the mutant would survive untested.
	it.each([
		{ name: "main worktree", cwd: mainRepo, expected: "deny" },
		{ name: "master worktree", cwd: masterRepo, expected: "deny" },
		{ name: "feature worktree", cwd: featureRepo, expected: "ask" },
		{ name: "nested directory below a main worktree", cwd: nestedInMain, expected: "deny" },
		{ name: "worktree whose .git file points to the real gitdir", cwd: gitfileRepo, expected: "deny" },
		{ name: "worktree whose .git file has padding around the pointer", cwd: spaceGitfileRepo, expected: "deny" },
		{ name: "worktree whose .git file points nowhere", cwd: missingGitfileRepo, expected: "ask" },
		{ name: "detached HEAD", cwd: detachedRepo, expected: "ask" },
		{ name: "a .git file without a gitdir pointer", cwd: invalidGitfileRepo, expected: "ask" },
		{ name: "an invalid .git file whose slice names a gitdir", cwd: slicedGitfileRepo, expected: "ask" },
		{ name: "a HEAD with bad UTF-8 after its first line stays unknown", cwd: badUtf8Repo, expected: "ask" },
		{ name: "a HEAD whose first chunk ends mid-character keeps its branch", cwd: splitUtf8Repo, expected: "deny" },
		{ name: "outside every repository", cwd: outside, expected: "ask" },
		{ name: "a HEAD hidden behind a BOM stays unknown", cwd: bomRepo, expected: "ask" },
	])("$name is $expected", ({ cwd, expected }) => {
		expect(level(["push", "--force"], cwd)).toBe(expected as Level);
	});

	it("discovers the branch through repository overriding options", () => {
		const gitDir = join(mainRepo, ".git");
		expect(level(["--git-dir", gitDir, "push", "--force"], outside)).toBe("deny");
		expect(level([`--git-dir=${gitDir}`, "push", "--force"], outside)).toBe("deny");
		expect(level(["--git-dir", join(featureRepo, ".git"), "push", "--force"], outside)).toBe("ask");
		expect(level(["--git-dir", join("feature-repo", ".git"), "push", "--force"], root)).toBe("ask");
		expect(level(["-C", mainRepo, "push", "--force"], outside)).toBe("deny");
		expect(level([`-C${mainRepo}`, "push", "--force"], outside)).toBe("deny");
		expect(level([`-C${featureRepo}`, "push", "--force"], outside)).toBe("ask");
		expect(level(["-C", root, "-C", "main-repo", "push", "--force"], outside)).toBe("deny");
	});

	it("fails closed only when a repository override hides the branch", () => {
		expect(level(["-C", join(root, "missing"), "push", "--force"], featureRepo)).toBe("deny");
		expect(level(["-C", join(root, "missing"), "push"], featureRepo)).toBe("ask");
		expect(level(["--git-dir=", "push", "--force"], featureRepo)).toBe("deny");
		expect(level(["--git-dir=", "push", "--force"], bareFeatureRepo)).toBe("deny");
		expect(level(["--git-dir=", "push", "--force"], bareMainRepo)).toBe("deny");
		expect(level(["--work-tree", featureRepo, "push", "--force"], featureRepo)).toBe("deny");
		expect(level([`--work-tree=${featureRepo}`, "push", "--force"], featureRepo)).toBe("deny");
		expect(level(["--bare", "push", "--force"], bareFeatureRepo)).toBe("ask");
		expect(level(["--bare", "push", "--force"], bareMainRepo)).toBe("deny");
		expect(level(["--bare", "push", "--force"], outside)).toBe("deny");
		expect(level([`-C${join(root, "missing")}`, "push", "--force"], featureRepo)).toBe("deny");
		// A -C value that does not resolve to a directory empties the cwd instead of keeping the previous one.
		expect(level(["-C", "Stryker was here!", "push", "--force"], featureRepo)).toBe("deny");
		expect(level(["-C", root, "-C", "missing", "push", "--force"], outside)).toBe("deny");
		expect(level(["--git-dir", join(root, "missing.git"), "push", "--force"], featureRepo)).toBe("deny");
		expect(level(["--git-dir"], featureRepo)).toBe("allow");
		expect(level(["push", "--force"], "")).toBe("ask");
		expect(level(["--unknown-global", "push", "--force"], featureRepo)).toBe("ask");
	});
});

describe("git push force, mirror and protected-ref decisions", () => {
	it.each([
		["push origin --delete main", "deny"],
		["push origin -d main", "deny"],
		["push origin --delete master", "deny"],
		["push origin --delete refs/heads/main", "deny"],
		["push origin --delete feat/mutation", "ask"],
		["push origin :main", "deny"],
		["push origin +:main", "deny"],
		["push origin :refs/heads/main", "deny"],
		["push origin :master", "deny"],
		["push origin :feat/mutation", "ask"],
		["push origin +:feat/mutation", "ask"],
		["push origin xmain", "ask"],
	] as const)("%s is %s", (command, expected) => {
		expect(level(command.split(" "), featureRepo)).toBe(expected);
	});

	it.each([
		["push --force origin main", "deny"],
		["push -f origin main", "deny"],
		["push -ff origin master", "deny"],
		["push --force-with-lease origin main", "deny"],
		["push origin +main", "deny"],
		["push origin ++main", "deny"],
		["push origin +refs/heads/main", "deny"],
		["push --force origin feat/mutation", "ask"],
		["push --force origin HEAD:main", "deny"],
		["push --force origin HEAD:feat/mutation", "ask"],
		["push --force origin @:main", "deny"],
		["push --force origin HEAD", "ask"],
	] as const)("%s is %s", (command, expected) => {
		expect(level(command.split(" "), featureRepo)).toBe(expected);
	});

	it("resolves HEAD and @ through the current branch", () => {
		expect(level(["push", "--force", "origin", "HEAD"], mainRepo)).toBe("deny");
		expect(level(["push", "--force", "origin", "@"], mainRepo)).toBe("deny");
		expect(level(["push", "--force", "origin", "HEAD"], featureRepo)).toBe("ask");
		expect(level(["push", "--force", "origin", "@"], featureRepo)).toBe("ask");
		expect(level(["push", "--force", "origin", "x:HEAD"], mainRepo)).toBe("deny");
		expect(level(["push", "--force", "origin", "x:@"], mainRepo)).toBe("deny");
		expect(level(["push", "--force", "origin"], mainRepo)).toBe("deny");
		expect(level(["push", "--force", "x-", "feat/mutation"], mainRepo)).toBe("ask");
		expect(level(["push", "--force", "origin", "HEAD", "feat/mutation"], mainRepo)).toBe("deny");
	});

	it.each([
		["push --mirror", "deny"],
		["push --mirr", "deny"],
		["push --mir", "deny"],
		["push --mi", "ask"],
		["push --force --all", "deny"],
		["push --all", "ask"],
		["push +refs/heads/*:refs/heads/*", "deny"],
		["push refs/heads/*:refs/heads/*", "ask"],
	] as const)("%s is %s", (command, expected) => {
		expect(level(command.split(" "), featureRepo)).toBe(expected);
	});

	it("does not mistake values of push options for refspecs", () => {
		for (const option of ["-o", "--push-option", "--repo", "--receive-pack", "--exec"]) {
			expect(level(["push", "--force", option, "main"], featureRepo), option).toBe("ask");
			expect(level(["push", "--force", option, "main", "origin", "main"], featureRepo), option).toBe("deny");
		}
		expect(level(["push", "-o", "--no-verify"], featureRepo)).toBe("ask");
		expect(level(["-C", join(root, "missing"), "push", "--force", "origin", "feat/mutation"], featureRepo)).toBe(
			"ask",
		);
	});
});

describe("git hook-skipping options", () => {
	it.each([
		["commit --no-verify", "deny"],
		["commit --no-v", "deny"],
		["commit --no-verif", "deny"],
		["commit --no-", "allow"],
		["commit -- --no-verify", "allow"],
		["commit --message --no-verify", "allow"],
		["commit --message=--no-verify", "allow"],
		["commit --message x --no-verify", "deny"],
		["commit -m --no-verify", "allow"],
		["commit -mfoo --no-verify", "deny"],
		["commit -mn", "allow"],
		["commit -n", "deny"],
		["commit -an", "deny"],
		["commit x-n", "allow"],
		["commit xn", "allow"],
		["merge --no-verify", "deny"],
		["merge --no-v", "deny"],
		["merge -n", "allow"],
		["merge --message --no-verify", "allow"],
		["push --no-verify", "deny"],
		["push --no-v", "deny"],
		["push -n", "ask"],
	] as const)("%s is %s", (command, expected) => {
		expect(level(command.split(" "), featureRepo)).toBe(expected);
	});

	it("skips values of every commit value option before judging --no-verify", () => {
		for (const option of ["m", "F", "C", "c", "t"]) {
			expect(level(["commit", `-${option}`, "--no-verify"], featureRepo), option).toBe("allow");
		}
		for (const option of ["--message", "--file", "--reuse-message", "--reedit-message", "--template"]) {
			expect(level(["commit", option, "--no-verify"], featureRepo), option).toBe("allow");
		}
	});

	it("skips values of every merge value option before judging --no-verify", () => {
		for (const option of ["m", "F", "s", "X"]) {
			expect(level(["merge", `-${option}`, "--no-verify"], featureRepo), option).toBe("allow");
		}
		for (const option of ["--message", "--file", "--strategy", "--strategy-option", "--into-name"]) {
			expect(level(["merge", option, "--no-verify"], featureRepo), option).toBe("allow");
		}
	});
});

describe("git global options and aliases", () => {
	it.each([
		["-c alias.x=y status", "ask"],
		["-c Alias.X=y status", "ask"],
		["-calias.x=y status", "ask"],
		["-c user.name=x status", "allow"],
		["-x alias.x=y status", "allow"],
		["-c", "allow"],
	] as const)("%s is %s", (command, expected) => {
		expect(level(command.split(" "), featureRepo)).toBe(expected);
	});

	it("skips the values of every global option before finding the subcommand", () => {
		for (const option of [
			"-c",
			"--git-dir",
			"--work-tree",
			"--namespace",
			"--config-env",
			"--attr-source",
			"--exec-path",
		]) {
			expect(level([option, "value", "push"], featureRepo), option).toBe("ask");
		}
		expect(level(["-C", "value", "push"], featureRepo)).toBe("ask");
	});
});

describe("destructive git subcommands", () => {
	it.each([
		["reset --hard", "ask"],
		["reset", "allow"],
		["reset --soft", "allow"],
		["clean -f", "ask"],
		["clean --force", "ask"],
		["clean -fd", "ask"],
		["clean -d", "allow"],
		["rebase", "ask"],
		["rebase main", "ask"],
		["branch -D old", "ask"],
		["branch -d old", "allow"],
		["branch old", "allow"],
		["checkout --", "ask"],
		["checkout .", "ask"],
		["checkout -- .", "ask"],
		["checkout main", "allow"],
		["status --no-verify", "allow"],
		["status -n", "allow"],
		["status --hard", "allow"],
		["status -D", "allow"],
	] as const)("%s is %s", (command, expected) => {
		expect(level(command.split(" "), featureRepo)).toBe(expected);
	});

	it("keeps the stable rule ids of destructive decisions", () => {
		expect(checkGit(["reset", "--hard"], featureRepo)[0]?.[2]).toBe("git.reset-hard");
		expect(checkGit(["clean", "-f"], featureRepo)[0]?.[2]).toBe("git.clean-force");
		expect(checkGit(["branch", "-D", "old"], featureRepo)[0]?.[2]).toBe("git.branch-force-delete");
		expect(checkGit(["checkout", "--"], featureRepo)[0]?.[2]).toBe("git.checkout-discard");
	});
});

describe("git subcommands that lose work without a trace", () => {
	it.each([
		["stash drop", "ask"],
		["stash clear", "ask"],
		["stash pop", "allow"],
		["stash x- drop", "allow"],
		["restore file.ts", "ask"],
		["restore --staged file.ts", "allow"],
		["restore --worktree file.ts", "ask"],
		["restore --staged --worktree file.ts", "ask"],
		["restore -S file.ts", "allow"],
		["restore -W file.ts", "ask"],
		["restore -SW file.ts", "ask"],
		["switch -f main", "ask"],
		["switch --force main", "ask"],
		["switch --discard-changes main", "ask"],
		["switch --discard main", "ask"],
		["switch main", "allow"],
		["worktree remove --force ../wt", "ask"],
		["worktree remove -f ../wt", "ask"],
		["worktree remove ../wt", "allow"],
		["worktree list", "allow"],
		["reflog delete HEAD@{1}", "ask"],
		["reflog expire --all", "ask"],
		["reflog show", "allow"],
		["foo drop", "allow"],
		["foo delete", "allow"],
		["foo remove --force", "allow"],
		["worktree list --force", "allow"],
	] as const)("%s is %s", (command, expected) => {
		expect(level(command.split(" "), featureRepo)).toBe(expected);
	});

	it("keeps the stable rule ids of lossy decisions", () => {
		expect(checkGit(["stash", "drop"], featureRepo)[0]?.[2]).toBe("git.stash-drop");
		expect(checkGit(["restore", "file.ts"], featureRepo)[0]?.[2]).toBe("git.restore");
		expect(checkGit(["switch", "-f", "main"], featureRepo)[0]?.[2]).toBe("git.switch-discard");
		expect(checkGit(["worktree", "remove", "--force", "../wt"], featureRepo)[0]?.[2]).toBe(
			"git.worktree-remove-force",
		);
		expect(checkGit(["reflog", "delete", "HEAD@{1}"], featureRepo)[0]?.[2]).toBe("git.reflog-delete");
	});
});

describe("git show and cat-file of committed secrets", () => {
	it.each([
		["show HEAD:.env", "deny"],
		["show HEAD:./.env", "deny"],
		["show :.env", "deny"],
		["show HEAD:config/.env.production", "deny"],
		["cat-file -p HEAD:.env", "deny"],
		["cat-file HEAD:.env", "deny"],
		["show HEAD:.env.example", "allow"],
		["show HEAD:src/file.ts", "allow"],
		["show HEAD:", "allow"],
		["show .env", "allow"],
		["show -x:.env", "allow"],
		["diff HEAD:.env", "allow"],
	] as const)("%s is %s", (command, expected) => {
		expect(level(command.split(" "), featureRepo)).toBe(expected);
	});

	it("judges a relative secret against the given cwd, not the process cwd", () => {
		const home = process.env.HOME ?? "";
		expect(level(["show", "HEAD:../.ssh/id_rsa"], join(home, "sub"))).toBe("deny");
		expect(level(["show", "HEAD:../.ssh/id_rsa"], outside)).toBe("allow");
		expect(level(["cat-file", "-p", "HEAD:../.ssh/id_rsa"], join(home, "sub"))).toBe("deny");
	});
});
