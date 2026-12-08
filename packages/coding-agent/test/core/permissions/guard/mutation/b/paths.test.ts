// Mutation tests for packages/coding-agent/src/core/permissions/guard/modes/paths.ts.
import { chmodSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import {
	isCritical,
	isProtected,
	noProtectedBelow,
	resolve,
	scopedTarget,
	scopeRoots,
} from "../../../../../../src/core/permissions/guard/modes/paths.ts";

const root = join(tmpdir(), `guard-paths-mutation-${process.pid}`);
const proj = join(root, "proj");
const home = join(root, "home");
const outside = join(root, "outside");
let savedHome: string | undefined;

beforeEach(() => {
	savedHome = process.env.HOME;
	process.env.HOME = home;
	rmSync(root, { recursive: true, force: true });
	mkdirSync(join(proj, "sub"), { recursive: true });
	writeFileSync(join(proj, "file.txt"), "x");
	writeFileSync(join(proj, "sub", "nested.txt"), "x");
	mkdirSync(join(proj, ".git"), { recursive: true });
	mkdirSync(join(proj, ".config", "git"), { recursive: true });
	writeFileSync(join(proj, ".bashrc"), "x");
	mkdirSync(join(proj, ".claude", "worktrees"), { recursive: true });
	symlinkSync(join(proj, "file.txt"), join(proj, "link.txt"));
	mkdirSync(home, { recursive: true });
	mkdirSync(outside, { recursive: true });
	writeFileSync(join(outside, "out.txt"), "x");
});

afterEach(() => {
	if (savedHome === undefined) delete process.env.HOME;
	else process.env.HOME = savedHome;
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("resolve", () => {
	it.each([
		{ name: "non-string input", input: 42, expected: undefined },
		{ name: "empty input", input: "", expected: undefined },
		{ name: "null byte", input: "a\0b", expected: undefined },
		{ name: "other user home", input: "~root/x", expected: undefined },
	])("$name is rejected", ({ input, expected }) => {
		expect(resolve(input, proj)).toBe(expected);
	});

	it("resolves a relative path against the cwd with lexical and real forms", () => {
		const r = resolve("file.txt", proj);
		expect(r).toBeDefined();
		expect(r?.[0]).toBe(join(proj, "file.txt"));
		expect(r?.[1]).toBe(join(proj, "file.txt"));
	});

	it("keeps the lexical form of a symlinked argument but resolves the real form", () => {
		const r = resolve("link.txt", proj);
		expect(r?.[0]).toBe(join(proj, "link.txt"));
		expect(r?.[1]).toBe(join(proj, "file.txt"));
	});

	it("expands a bare tilde and a tilde slash to the home directory", () => {
		expect(resolve("~", proj)?.[0]).toBe(home);
		expect(resolve("~/x", proj)?.[0]).toBe(join(home, "x"));
	});

	it("normalizes dot segments in the lexical form", () => {
		expect(resolve("./sub/../file.txt", proj)?.[0]).toBe(join(proj, "file.txt"));
	});
});

describe("scopeRoots", () => {
	it("holds the real cwd and project, deduplicated and without empty entries", () => {
		const roots = scopeRoots(proj, proj, []);
		expect(roots).toEqual([proj]);
	});

	it("skips empty entries and the filesystem root", () => {
		expect(scopeRoots("", proj)).toEqual([proj]);
		expect(scopeRoots("/", proj)).toEqual([proj]);
	});

	it("appends additional directories once", () => {
		const roots = scopeRoots(proj, outside, [outside, home]);
		expect(roots).toEqual([proj, outside, home]);
	});
});

describe("isProtected", () => {
	it.each([
		{ name: "git dir", path: join(proj, ".git", "config"), expected: true },
		{ name: "dir .idea", path: "/x/.idea/y", expected: true },
		{ name: "dir .husky", path: "/x/.husky/y", expected: true },
		{ name: "dir .cargo", path: "/x/.cargo/y", expected: true },
		{ name: "dir .devcontainer", path: "/x/.devcontainer/y", expected: true },
		{ name: "dir .yarn", path: "/x/.yarn/y", expected: true },
		{ name: "dir .mvn", path: "/x/.mvn/y", expected: true },
		{ name: "dir .nycode", path: "/x/.nycode/y", expected: true },
		{ name: "dir .agents", path: "/x/.agents/y", expected: true },
		{ name: "dir .codex", path: "/x/.codex/y", expected: true },
		{ name: "dir .aws", path: "/x/.aws/y", expected: true },
		{ name: "file .gitconfig", path: "/x/.gitconfig", expected: true },
		{ name: "file .gitmodules", path: "/x/.gitmodules", expected: true },
		{ name: "file .bash_profile", path: "/x/.bash_profile", expected: true },
		{ name: "file .bash_login", path: "/x/.bash_login", expected: true },
		{ name: "file .bash_aliases", path: "/x/.bash_aliases", expected: true },
		{ name: "file .bash_logout", path: "/x/.bash_logout", expected: true },
		{ name: "file .zshrc", path: "/x/.zshrc", expected: true },
		{ name: "file .zprofile", path: "/x/.zprofile", expected: true },
		{ name: "file .zshenv", path: "/x/.zshenv", expected: true },
		{ name: "file .zlogin", path: "/x/.zlogin", expected: true },
		{ name: "file .zlogout", path: "/x/.zlogout", expected: true },
		{ name: "file .profile", path: "/x/.profile", expected: true },
		{ name: "file .envrc", path: "/x/.envrc", expected: true },
		{ name: "file .yarnrc", path: "/x/.yarnrc", expected: true },
		{ name: "file .yarnrc.yml", path: "/x/.yarnrc.yml", expected: true },
		{ name: "file .pnp.cjs", path: "/x/.pnp.cjs", expected: true },
		{ name: "file .pnp.loader.mjs", path: "/x/.pnp.loader.mjs", expected: true },
		{ name: "file .pnpmfile.cjs", path: "/x/.pnpmfile.cjs", expected: true },
		{ name: "file bunfig.toml", path: "/x/bunfig.toml", expected: true },
		{ name: "file .bunfig.toml", path: "/x/.bunfig.toml", expected: true },
		{ name: "file .bazelrc", path: "/x/.bazelrc", expected: true },
		{ name: "file .bazelversion", path: "/x/.bazelversion", expected: true },
		{ name: "file .bazeliskrc", path: "/x/.bazeliskrc", expected: true },
		{ name: "file .pre-commit-config.yaml", path: "/x/.pre-commit-config.yaml", expected: true },
		{ name: "file lefthook.yml", path: "/x/lefthook.yml", expected: true },
		{ name: "file lefthook.yaml", path: "/x/lefthook.yaml", expected: true },
		{ name: "file .lefthook.yml", path: "/x/.lefthook.yml", expected: true },
		{ name: "file .lefthook.yaml", path: "/x/.lefthook.yaml", expected: true },
		{ name: "file gradle-wrapper.properties", path: "/x/gradle-wrapper.properties", expected: true },
		{ name: "file maven-wrapper.properties", path: "/x/maven-wrapper.properties", expected: true },
		{ name: "file .devcontainer.json", path: "/x/.devcontainer.json", expected: true },
		{ name: "file .ripgreprc", path: "/x/.ripgreprc", expected: true },
		{ name: "file pyrightconfig.json", path: "/x/pyrightconfig.json", expected: true },
		{ name: "file .claude.json", path: "/x/.claude.json", expected: true },
		{ name: "similar but free file", path: "/x/.npmrcx", expected: false },
		{ name: "similar but free dir", path: "/x/.gitx/y", expected: false },
		{ name: "deep git dir", path: `/x/y/.git/hooks/h`, expected: true },
		{ name: "vscode dir", path: "/x/.vscode/settings.json", expected: true },
		{ name: "claude worktrees escape", path: "/x/.claude/worktrees/wt/f", expected: false },
		{ name: "claude other", path: "/x/.claude/settings.json", expected: true },
		{ name: "dot-config git", path: "/x/.config/git/config", expected: true },
		{ name: "dot-config other", path: "/x/.config/other/f", expected: false },
		{ name: "bashrc file", path: join(proj, ".bashrc"), expected: true },
		{ name: "bashrc not last", path: "/x/.bashrc/y", expected: false },
		{ name: "npmrc file", path: "/x/.npmrc", expected: true },
		{ name: "mcp json", path: "/x/.mcp.json", expected: true },
		{ name: "plain file", path: join(proj, "file.txt"), expected: false },
		{ name: "root only", path: "/", expected: false },
	])("$name", ({ path, expected }) => {
		expect(isProtected(path)).toBe(expected);
	});
});

describe("isCritical", () => {
	it.each([
		{ name: "filesystem root", path: "/", expected: true },
		{ name: "direct child of root", path: "/etc", expected: true },
		{ name: "deep system path", path: "/etc/passwd", expected: false },
		{ name: "the scope root itself", path: proj, expected: true },
		{ name: "an ancestor of the scope root", path: root, expected: true },
		{ name: "a child of the scope root", path: join(proj, "sub"), expected: false },
		{ name: "the home directory", path: home, expected: true },
		{ name: "inside home", path: join(home, "x"), expected: false },
		{ name: "prefix-sibling of the root", path: `${proj}x`, expected: false },
	])("$name", ({ path, expected }) => {
		expect(isCritical(path, [proj])).toBe(expected);
	});
});

describe("scopedTarget", () => {
	const roots = () => scopeRoots(proj, proj);
	it("accepts a plain in-scope file", () => {
		expect(scopedTarget("file.txt", proj, roots())).toEqual([join(proj, "file.txt"), join(proj, "file.txt")]);
	});

	it.each([
		{ name: "outside the scope", arg: join(outside, "out.txt") },
		{ name: "protected lexical path", arg: ".git/config" },
		{ name: "protected file", arg: ".bashrc" },
		{ name: "tilde of another user", arg: "~root/x" },
		{ name: "a symlink whose real path leaves the scope", arg: "escapelink" },
	])("$name is rejected", ({ arg }) => {
		if (arg === "escapelink") symlinkSync(join(outside, "out.txt"), join(proj, "escapelink"));
		expect(scopedTarget(arg, proj, roots())).toBeUndefined();
	});

	it("rejects a target matched by the exclude patterns", () => {
		const exclude = { project: proj, patterns: ["file.txt"] };
		expect(scopedTarget("file.txt", proj, roots(), exclude)).toBeUndefined();
		expect(scopedTarget("sub/nested.txt", proj, roots(), exclude)).toBeDefined();
	});

	it("ignores an empty exclude pattern list", () => {
		const exclude = { project: proj, patterns: [] };
		expect(scopedTarget("file.txt", proj, roots(), exclude)).toBeDefined();
	});

	it("resolves a home path inside the scope when home is a root", () => {
		writeFileSync(join(home, "h.txt"), "x");
		const roots = scopeRoots(proj, proj, [home]);
		expect(scopedTarget("~/h.txt", proj, roots)).toBeDefined();
	});
});

describe("noProtectedBelow", () => {
	it("is true for a plain file and for a symlink", () => {
		expect(noProtectedBelow(join(proj, "file.txt"))).toBe(true);
		expect(noProtectedBelow(join(proj, "link.txt"))).toBe(true);
	});

	it("is false for a missing path", () => {
		expect(noProtectedBelow(join(proj, "missing"))).toBe(false);
	});

	it("is true for a clean tree and false once a protected entry exists anywhere below", () => {
		mkdirSync(join(proj, "tree", "inner"), { recursive: true });
		writeFileSync(join(proj, "tree", "inner", "a.txt"), "x");
		expect(noProtectedBelow(join(proj, "tree"))).toBe(true);
		mkdirSync(join(proj, "tree", "inner", ".git"));
		expect(noProtectedBelow(join(proj, "tree"))).toBe(false);
	});

	it("does not follow symlinked directories", () => {
		mkdirSync(join(proj, "tree2"), { recursive: true });
		symlinkSync(proj, join(proj, "tree2", "dirlink"));
		expect(noProtectedBelow(join(proj, "tree2"))).toBe(true);
	});
});

describe("noProtectedBelow walk limit", () => {
	it("fails closed past the walk limit of 5000 entries", () => {
		const big = join(proj, "bigtree");
		mkdirSync(big, { recursive: true });
		for (let i = 0; i < 5001; i++) writeFileSync(join(big, `f${i}`), "x");
		expect(noProtectedBelow(big)).toBe(false);
	}, 20000);

	it("accepts a tree exactly at the limit", () => {
		const mid = join(proj, "midtree");
		mkdirSync(mid, { recursive: true });
		for (let i = 0; i < 5000; i++) writeFileSync(join(mid, `f${i}`), "x");
		expect(noProtectedBelow(mid)).toBe(true);
	}, 20000);
});

describe("isProtected nested worktrees and config-git precision", () => {
	it("protects a worktrees child of another protected dir", () => {
		expect(isProtected("/x/.git/worktrees/y")).toBe(true);
		expect(isProtected("/x/.vscode/worktrees/y")).toBe(true);
	});

	it("protects only .config/git, not any parent of a git child", () => {
		expect(isProtected("/x/z/git/config")).toBe(false);
		expect(isProtected("/x/.config/git/config")).toBe(true);
	});
});

describe("scopedTarget exclude precision", () => {
	it("excludes when only the real path matches the pattern", () => {
		writeFileSync(join(proj, "secret.txt"), "x");
		symlinkSync(join(proj, "secret.txt"), join(proj, "plain-link"));
		const exclude = { project: proj, patterns: ["secret.txt"] };
		expect(scopedTarget("plain-link", proj, scopeRoots(proj, proj), exclude)).toBeUndefined();
		expect(scopedTarget("file.txt", proj, scopeRoots(proj, proj), exclude)).toBeDefined();
	});

	it("excludes through a home-anchored pattern", () => {
		writeFileSync(join(home, "h.txt"), "x");
		const roots = scopeRoots(proj, proj, [home]);
		const exclude = { project: proj, patterns: ["~/h.txt"] };
		expect(scopedTarget("~/h.txt", proj, roots, exclude)).toBeUndefined();
	});
});

describe("noProtectedBelow unreadable directories", () => {
	it("fails closed when a directory cannot be read", () => {
		const closed = join(proj, "closed");
		mkdirSync(closed, { recursive: true });
		writeFileSync(join(closed, "x"), "x");
		chmodSync(closed, 0o000);
		try {
			expect(noProtectedBelow(closed)).toBe(false);
		} finally {
			chmodSync(closed, 0o755);
		}
	});
});
