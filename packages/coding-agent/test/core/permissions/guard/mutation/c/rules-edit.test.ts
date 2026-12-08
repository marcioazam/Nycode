// Mutation tests targeting src/core/permissions/guard/rules/edit.ts: exact decisions of checkFile and helpers.

import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import {
	checkFile,
	gitMetadataFinding,
	isSensitivePath,
	protectedPlaceFinding,
	standingFinding,
} from "../../../../../../src/core/permissions/guard/rules/edit.ts";

const tmp = realpathSync(mkdtempSync(join(tmpdir(), "pyc-edith-")));
afterAll(() => rmSync(tmp, { recursive: true }));
// The home fixture exists behind a symlink so homes() holds two distinct spellings; sensitive findings
// precede the /tmp-free boundary rule, so the tmp location does not mask them.
const realHome = join(tmp, "realhome");
const home = join(tmp, "homelink");
const shortHome = join(tmp, "h");
mkdirSync(realHome, { recursive: true });
symlinkSync(realHome, home);
symlinkSync(realHome, shortHome);
// Lexical paths outside /tmp for everything else (a write inside /tmp is always free,
// which would mask the boundary decisions).
const lexHome = "/pyc-home-x";
const proj = "/pyc-proj-x";
const agentDir = "/pyc-agent-x";
const managedFile = "/pyc-managed-x/managed-settings.json";

const ENV_KEYS = [
	"HOME",
	"NYCODE_CODING_AGENT_DIR",
	"NYCODE_TEST_MANAGED_SETTINGS_FILE",
	"NYCODE_TEST_MANAGED_MCP_FILE",
];
const saved = new Map<string, string | undefined>();
beforeEach(() => {
	for (const key of ENV_KEYS) {
		saved.set(key, process.env[key]);
	}
	process.env.HOME = home;
	process.env.NYCODE_CODING_AGENT_DIR = agentDir;
	process.env.NYCODE_TEST_MANAGED_SETTINGS_FILE = managedFile;
});
// Values are restored wholesale by afterEach, so tests may overwrite HOME freely.
const setEnv = (key: string, value: string): void => {
	process.env[key] = value;
};
afterEach(() => {
	for (const key of ENV_KEYS) {
		const value = saved.get(key);
		if (value === undefined) delete process.env[key];
		else process.env[key] = value;
	}
	saved.clear();
});

const levels = (path: string, cwd = proj, options = {}): string[] =>
	checkFile(path, cwd, proj, options).map(([level]) => level);
const denies = (path: string, cwd = proj, options = {}): boolean => levels(path, cwd, options).includes("deny");
const asks = (path: string, cwd = proj, options = {}): boolean => levels(path, cwd, options).includes("ask");
const clean = (path: string, cwd = proj, options = {}): boolean => levels(path, cwd, options).length === 0;

describe("checkFile hard denies: managed policy and agent control", () => {
	it("denies the managed settings file and drop-in dir", () => {
		expect(denies(managedFile)).toBe(true);
		expect(denies("/pyc-managed-x/managed-settings.d/10-x.json")).toBe(true);
	});

	it("denies the agent control files", () => {
		for (const f of ["auth.json", "mcp-auth.json", ".credentials.json", "local.env", "settings.json"]) {
			expect(denies(join(agentDir, f)), f).toBe(true);
		}
		expect(denies(join(agentDir, "other.txt"))).toBe(false);
	});

	it("denies the fallback agent dir under home", () => {
		expect(denies(join(home, ".nycode/agent/auth.json"))).toBe(true);
		expect(denies(join(home, ".nycode/agent/settings.json"))).toBe(true);
	});

	it("denies auth.json and .credentials.json by basename anywhere", () => {
		expect(denies(join(proj, "auth.json"))).toBe(true);
		expect(denies(join(proj, ".credentials.json"))).toBe(true);
		expect(denies("/tmp/auth.json")).toBe(true);
		expect(clean(join(proj, "auth.json.txt"))).toBe(true);
		expect(clean(join(proj, "my-auth.json"))).toBe(true);
	});
});

describe("checkFile hard denies: keys and credential places", () => {
	it("denies key and certificate suffixes", () => {
		for (const f of ["x.pem", "x.key", "x.p12", "x.pfx", "id_rsa", "id_ed25519", "id_ecdsa", "id_dsa"]) {
			expect(denies(join(proj, f)), f).toBe(true);
		}
	});

	it("does not deny lookalike key names", () => {
		expect(clean(join(proj, "x.pem.txt"))).toBe(true);
		expect(clean(join(proj, "keys.md"))).toBe(true);
		expect(clean(join(proj, "myid_rsa"))).toBe(true);
	});

	it("denies credential directories under home", () => {
		for (const d of [".ssh", ".gnupg", ".aws", ".config/claude-secrets", ".kube"]) {
			expect(denies(join(home, d, "x")), d).toBe(true);
		}
		expect(clean(join(proj, ".ssh", "x"))).toBe(true);
	});

	it("denies the fixed credential files under home", () => {
		for (const f of [
			".local/bin/nycode",
			".docker/config.json",
			".config/gh/hosts.yml",
			".netrc",
			".git-credentials",
			".pypirc",
			".codex/auth.json",
		]) {
			expect(denies(join(home, f)), f).toBe(true);
		}
	});

	it("denies .claude credentials profiles through protectedPlaceFinding", () => {
		const denied = (p: string): boolean => protectedPlaceFinding(p) !== undefined;
		expect(denied(join(home, ".claude/.credentials.json"))).toBe(true);
		expect(denied(join(home, ".claude-work/.credentials.json"))).toBe(true);
		expect(denied(join(home, ".claude/deep/.credentials.json"))).toBe(false);
		expect(denied(join(home, ".claudeplain/.credentials.json"))).toBe(false);
		expect(denied(join(home, ".claude/other.json"))).toBe(false);
		expect(denied(join(proj, ".claude/.credentials.json"))).toBe(false);
	});

	it("does not deny the same names outside home", () => {
		expect(clean(join(proj, ".netrc"))).toBe(true);
		expect(clean(join(proj, ".docker/config.json"))).toBe(true);
	});
});

describe("checkFile .env rules", () => {
	it("asks for .env and .env.* interactively", () => {
		expect(asks(join(proj, ".env"))).toBe(true);
		expect(asks(join(proj, ".env.local"))).toBe(true);
		expect(asks(join(proj, ".env.production"))).toBe(true);
		expect(denies(join(proj, ".env"))).toBe(false);
	});

	it("denies .env under bypass", () => {
		expect(denies(join(proj, ".env"), proj, { bypass: true })).toBe(true);
		expect(denies(join(proj, ".env.local"), proj, { bypass: true })).toBe(true);
	});

	it("leaves the safe suffixes free", () => {
		for (const f of [".env.example", ".env.sample", ".env.template", ".env.dist"]) {
			expect(clean(join(proj, f)), f).toBe(true);
		}
	});

	it("leaves lookalikes free", () => {
		expect(clean(join(proj, ".envx"))).toBe(true);
		expect(clean(join(proj, ".environment"))).toBe(true);
		expect(clean(join(proj, "env"))).toBe(true);
	});

	it("still flags a .env.* file whose suffix only starts like a safe one", () => {
		expect(clean(join(proj, ".env.examplex"))).toBe(false);
	});
});

describe("checkFile protected configuration files", () => {
	it("asks for shell and toolchain files", () => {
		for (const f of [
			".bashrc",
			".zshrc",
			".profile",
			".npmrc",
			".yarnrc.yml",
			"lefthook.yml",
			".mcp.json",
			"bunfig.toml",
		]) {
			expect(asks(join(proj, f)), f).toBe(true);
			expect(denies(join(proj, f)), f).toBe(false);
		}
	});

	it("asks inside .husky and .devcontainer segments", () => {
		expect(asks(join(proj, ".husky", "pre-commit"))).toBe(true);
		expect(asks(join(proj, ".devcontainer", "devcontainer.json"))).toBe(true);
		expect(clean(join(proj, "husky", "x"))).toBe(true);
		expect(clean(join(proj, ".devcontainerx", "x"))).toBe(true);
	});

	it("asks for files under the home config dirs", () => {
		expect(asks(join(home, ".config/git/config"))).toBe(true);
		expect(asks(join(home, ".config/gh/other.yml"))).toBe(true);
		expect(asks(join(home, ".docker/daemon.json"))).toBe(true);
	});

	it("leaves ordinary project files free", () => {
		expect(clean(join(proj, "src", "index.ts"))).toBe(true);
		expect(clean(join(proj, "README.md"))).toBe(true);
	});
});

describe("gitMetadataFinding", () => {
	it("denies hooks and config under .git", () => {
		expect(gitMetadataFinding("/repo/.git/config")?.[0]).toBe("deny");
		expect(gitMetadataFinding("/repo/.git/hooks")?.[0]).toBe("deny");
		expect(gitMetadataFinding("/repo/.git/hooks/pre-commit")?.[0]).toBe("deny");
	});

	it("asks for other git metadata", () => {
		expect(gitMetadataFinding("/repo/.git/HEAD")?.[0]).toBe("ask");
		expect(gitMetadataFinding("/repo/.git/refs/heads/main")?.[0]).toBe("ask");
		expect(gitMetadataFinding("/repo/.git")?.[0]).toBe("ask");
	});

	it("ignores paths without a .git segment", () => {
		expect(gitMetadataFinding("/repo/src/.gitx/config")).toBeUndefined();
		expect(gitMetadataFinding("/repo/.gitconfig")).toBeUndefined();
		expect(gitMetadataFinding("/repo/src/index.ts")).toBeUndefined();
	});

	it("uses the last .git segment", () => {
		expect(gitMetadataFinding("/a/.git/b/.git/config")?.[0]).toBe("deny");
		expect(gitMetadataFinding("/a/.git/config/.git/HEAD")?.[0]).toBe("ask");
	});
});

describe("standingFinding", () => {
	it("denies STANDING.md under a memory directory", () => {
		expect(standingFinding("/x/memory/STANDING.md")?.[0]).toBe("deny");
		expect(standingFinding("/x/memory/sub/../STANDING.md".replace("/sub/..", ""))?.[0]).toBe("deny");
		expect(standingFinding("/memory/STANDING.md")?.[0]).toBe("deny");
	});

	it("ignores other STANDING.md paths", () => {
		expect(standingFinding("/x/project/STANDING.md")).toBeUndefined();
		expect(standingFinding("/x/memoryx/STANDING.md")).toBeUndefined();
		expect(standingFinding("/x/memory/OTHER.md")).toBeUndefined();
		expect(standingFinding("/x/memory/standing.md")).toBeUndefined();
	});
});

describe("checkFile working-directory boundaries", () => {
	it("allows writes inside the working directories", () => {
		expect(clean(join(proj, "src.ts"))).toBe(true);
		expect(clean(join(proj, "deep", "src.ts"))).toBe(true);
		expect(checkFile("", proj, proj)).toEqual([]);
	});

	it("allows writes inside additionalDirectories", () => {
		const extra = "/pyc-extra-x";
		expect(clean(join(extra, "x.ts"), proj, { additionalDirectories: [extra] })).toBe(true);
		expect(asks(join(extra, "x.ts"))).toBe(true);
	});

	it("allows temp writes", () => {
		expect(clean("/tmp/pyc-free-write-x")).toBe(true);
		expect(clean("/var/tmp/pyc-free-write-x")).toBe(true);
	});

	it("asks for writes outside the project", () => {
		expect(asks(join(lexHome, "random-file.txt"))).toBe(true);
		expect(denies(join(lexHome, "random-file.txt"))).toBe(false);
		expect(asks("/usr/local/x")).toBe(true);
	});

	it("denies writes outside when blockWritesOutsideWorkingDirectories is set", () => {
		expect(denies(join(lexHome, "random-file.txt"), proj, { blockWritesOutsideWorkingDirectories: true })).toBe(true);
		expect(clean(join(proj, "ok.ts"), proj, { blockWritesOutsideWorkingDirectories: true })).toBe(true);
	});

	it("honors workingDirectoriesExclude with an ask", () => {
		expect(asks(join(proj, "excluded.txt"), proj, { workingDirectoriesExclude: ["excluded.txt"] })).toBe(true);
		expect(clean(join(proj, "other.txt"), proj, { workingDirectoriesExclude: ["excluded.txt"] })).toBe(true);
	});

	it("denies excluded writes when blocking is set", () => {
		const options = { workingDirectoriesExclude: ["excluded.txt"], blockWritesOutsideWorkingDirectories: true };
		expect(denies(join(proj, "excluded.txt"), proj, options)).toBe(true);
	});

	it("resolves relative paths against the cwd", () => {
		expect(clean("src.ts")).toBe(true);
		expect(asks("../rel-out.txt")).toBe(true);
	});

	it("expands a leading tilde against the fixture home", () => {
		setEnv("HOME", lexHome);
		expect(asks("~/random-file.txt")).toBe(true);
		expect(denies("~/.ssh/x")).toBe(true);
		expect(asks("~/.bashrc")).toBe(true);
	});
});

describe("checkFile isolated worktree root", () => {
	it("denies writes leaving the worktree", () => {
		const root = "/pyc-worktree-x";
		const options = { isolatedWorktreeRoot: root };
		expect(denies(join(home, "x.txt"), proj, options)).toBe(true);
		expect(denies(join(home, "x.txt"), proj, { ...options, bypass: true })).toBe(true);
		expect(denies(join(proj, "x.txt"), proj, options)).toBe(true);
	});

	it("allows writes inside the worktree", () => {
		const root = "/pyc-worktree-x";
		expect(clean(join(root, "x.txt"), root, { isolatedWorktreeRoot: root })).toBe(true);
	});
});

describe("isSensitivePath", () => {
	it("matches the checkFile sensitive predicate", () => {
		expect(isSensitivePath(join(proj, ".env"), proj)).toBe(true);
		expect(isSensitivePath(join(proj, ".bashrc"), proj)).toBe(true);
		expect(isSensitivePath(join(proj, "plain.txt"), proj)).toBe(false);
		expect(isSensitivePath(join(home, ".ssh", "x"), proj)).toBe(true);
	});
});

describe("protectedPlaceFinding", () => {
	it("denies managed, agent and credential places only", () => {
		expect(protectedPlaceFinding(managedFile)?.[0]).toBe("deny");
		expect(protectedPlaceFinding(join(agentDir, "auth.json"))?.[0]).toBe("deny");
		expect(protectedPlaceFinding(join(home, ".ssh", "id_rsa"))?.[0]).toBe("deny");
		expect(protectedPlaceFinding(join(proj, ".env"))).toBeUndefined();
		expect(protectedPlaceFinding(join(proj, "auth.json"))).toBeUndefined();
		expect(protectedPlaceFinding(join(proj, "plain.txt"))).toBeUndefined();
	});
});

describe("deny wins over ask across path forms", () => {
	it("reports deny when a write is both protected and outside", () => {
		const findings = checkFile(join(home, ".bashrc"), proj, proj);
		expect(findings.map(([level]) => level)).toEqual(["ask"]);
		expect(checkFile(join(home, ".ssh", "x"), proj, proj).map(([level]) => level)).toEqual(["deny"]);
	});
});

describe("both home spellings (some/every flips over homes)", () => {
	it("denies credential places by the realpath spelling of home", () => {
		expect(denies(join(realHome, ".ssh", "x"))).toBe(true);
		expect(denies(join(realHome, ".netrc"))).toBe(true);
		expect(denies(join(realHome, ".config/gh/hosts.yml"))).toBe(true);
		expect(denies(join(realHome, ".claude/.credentials.json"))).toBe(true);
	});

	it("denies by the link spelling of home", () => {
		expect(denies(join(home, ".netrc"))).toBe(true);
		expect(denies(join(home, ".local/bin/nycode"))).toBe(true);
	});

	it("asks the home config dirs in both spellings", () => {
		expect(asks(join(realHome, ".config/git/config"))).toBe(true);
		expect(asks(join(realHome, ".docker/daemon.json"))).toBe(true);
	});

	it("matches credential files exactly, not siblings", () => {
		expect(protectedPlaceFinding(join(home, ".netrcx"))).toBeUndefined();
		expect(protectedPlaceFinding(join(home, ".config/gh/hosts.ymlx"))).toBeUndefined();
		expect(protectedPlaceFinding(join(home, ".ssh2/x"))).toBeUndefined();
		expect(protectedPlaceFinding(join(home, ".codex/auth.jsonx"))).toBeUndefined();
	});

	it("denies a write through a symlink into a sensitive place", () => {
		const link = join(tmp, "senslink");
		try {
			symlinkSync(join(realHome, ".ssh"), link);
		} catch {
			// fixture already created in this process
		}
		expect(isSensitivePath(link, proj)).toBe(true);
		expect(isSensitivePath(join(tmp, "plainlink-target-free"), proj)).toBe(false);
	});
});

describe("gitMetadataFinding at the filesystem root", () => {
	it("reads a .git segment at position zero", () => {
		expect(gitMetadataFinding("/.git/config")?.[0]).toBe("deny");
		expect(gitMetadataFinding("/.git/HEAD")?.[0]).toBe("ask");
	});
});

describe("allowedWriteRoots edge cases", () => {
	it("never treats the filesystem root as a write root", () => {
		expect(asks("/usr/pyc-edge-x", "/", "/")).toBe(true);
		expect(denies("/usr/pyc-edge-x", "/", "/")).toBe(false);
	});

	it("resolves write roots to their real paths", () => {
		expect(clean(join(realHome, "x.txt"), realHome, realHome)).toBe(true);
		expect(clean(join(home, "x.txt"), realHome, realHome)).toBe(true);
	});
});

describe("home spelling and empty-path boundaries", () => {
	it("matches .claude credentials when the two home spellings have different lengths", () => {
		setEnv("HOME", shortHome);
		expect(protectedPlaceFinding(join(shortHome, ".claude/.credentials.json"))?.[0]).toBe("deny");
		expect(protectedPlaceFinding(join(realHome, ".claude/.credentials.json"))?.[0]).toBe("deny");
	});

	it("keeps an empty write path free even outside the project", () => {
		expect(checkFile("", "/pyc-outside-cwd-x", proj)).toEqual([]);
	});

	it("does not turn an empty project root into the process cwd", () => {
		const levelsOut = checkFile(join(process.cwd(), "pyc-plain-write-x"), proj, "", {
			blockWritesOutsideWorkingDirectories: true,
		}).map(([level]) => level);
		expect(levelsOut).toEqual(["deny"]);
	});

	it("denies either spelling of a managed drop-in behind a symlinked home", () => {
		setEnv("NYCODE_TEST_MANAGED_SETTINGS_FILE", join(home, "managed-settings.json"));
		expect(denies(join(realHome, "managed-settings.d", "x.json"))).toBe(true);
		expect(denies(join(home, "managed-settings.d", "x.json"))).toBe(true);
	});

	it("does not match .claude credentials outside a root home or outside home", () => {
		setEnv("HOME", "/");
		expect(protectedPlaceFinding("/.claude/.credentials.json")?.[0]).toBe("deny");
		setEnv("HOME", "/h");
		expect(protectedPlaceFinding("/x/.claude/.credentials.json")).toBeUndefined();
	});

	it("keeps an empty write path free even in a sensitive cwd", () => {
		expect(checkFile("", join(home, ".ssh"), proj)).toEqual([]);
	});

	it("lets a hard deny win over git metadata ask in the same path", () => {
		expect(denies(join(proj, ".git", "id_rsa"))).toBe(true);
	});
});

describe("finding tags, exclusions and worktree symlink forms", () => {
	it("keeps the stable rule tag on the memory standing denial", () => {
		expect(standingFinding("/x/memory/STANDING.md")?.[2]).toBe("fs.memory-standing");
	});

	it("matches project-rooted and home-rooted exclusions", () => {
		expect(
			asks(join(proj, "excluded.txt"), proj, {
				workingDirectoriesExclude: ["/excluded.txt"],
			}),
		).toBe(true);
		setEnv("HOME", proj);
		expect(asks(join(proj, "excluded.txt"), proj, { workingDirectoriesExclude: ["~/excluded.txt"] })).toBe(true);
	});

	it("anchors project-rooted exclusions at project rather than cwd", () => {
		const levelsOut = checkFile(join(proj, "project-excluded.txt"), "/pyc-other-cwd-x", proj, {
			workingDirectoriesExclude: ["/project-excluded.txt"],
		}).map(([level]) => level);
		expect(levelsOut).toEqual(["ask"]);
	});

	it("checks exclusions against every path form", () => {
		setEnv("HOME", home);
		expect(
			asks(join(home, "x.txt"), home, {
				workingDirectoriesExclude: [`/${realHome}/x.txt`],
			}),
		).toBe(true);
	});

	it("denies a symlink escape and accepts both spellings inside an isolated root", () => {
		const rootReal = join(tmp, "worktree-real");
		const rootLink = join(tmp, "worktree-link");
		mkdirSync(rootReal, { recursive: true });
		try {
			symlinkSync(rootReal, rootLink);
			symlinkSync(join(tmp, "outside-target"), join(rootReal, "escape"));
		} catch {
			// fixtures already exist in this process
		}
		expect(denies(join(rootLink, "escape", "x"), rootLink, { isolatedWorktreeRoot: rootLink })).toBe(true);
		expect(clean(join(rootLink, "inside.txt"), rootLink, { isolatedWorktreeRoot: rootLink })).toBe(true);
	});
});

describe("protected configuration table completeness", () => {
	it("asks for every protected shell and toolchain filename", () => {
		for (const f of [
			".zshrc",
			".zshenv",
			".zprofile",
			".zlogin",
			".zlogout",
			".bashrc",
			".bash_profile",
			".bash_login",
			".bash_aliases",
			".bash_logout",
			".profile",
			".envrc",
			".npmrc",
			".yarnrc",
			".yarnrc.yml",
			".yarnrc.yaml",
			"bunfig.toml",
			".bunfig.toml",
			".bazelrc",
			".bazelversion",
			".bazeliskrc",
			".pre-commit-config.yaml",
			"lefthook.yml",
			"lefthook.yaml",
			".lefthook.yml",
			".lefthook.yaml",
			".devcontainer.json",
			".mcp.json",
			".claude.json",
		]) {
			expect(asks(join(proj, f)), f).toBe(true);
		}
	});

	it("does not treat a file named like a sensitive directory as its contents", () => {
		expect(clean(join(proj, ".husky"))).toBe(true);
		expect(clean(join(proj, ".devcontainer"))).toBe(true);
		expect(asks(join(proj, ".husky", "hook"))).toBe(true);
	});
});
