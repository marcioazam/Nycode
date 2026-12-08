// Mutation tests targeting src/core/permissions/guard/rules/read.ts: exact decisions of the read/grep/listing rules.
import { mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import {
	canonicalizePathForGuard,
	checkDirListing,
	checkGrep,
	checkRead,
	devBlocked,
	GREP_DENY_GLOBS,
	inside,
	isReadDenied,
	readDenied,
	searchRootSecretArea,
	secretGlobComponent,
	secretPathName,
} from "../../../../../../src/core/permissions/guard/rules/read.ts";

const tmp = realpathSync(mkdtempSync(join(tmpdir(), "pyc-read-")));
afterAll(() => rmSync(tmp, { recursive: true }));

// The fixture home must exist with real content: the grep and listing rules walk directories.
// HOME is set to a symlink spelling so homes() holds two distinct entries (the link and its target),
// which keeps some/every flips over the homes list observable.
const realHome = join(tmp, "realhome");
const home = join(tmp, "homelink");
const proj = join(tmp, "proj");
const agentDir = join(tmp, "agent");
mkdirSync(join(realHome, ".ssh"), { recursive: true });
mkdirSync(join(realHome, ".config", "gcloud"), { recursive: true });
writeFileSync(join(realHome, ".ssh", "id_rsa"), "k");
writeFileSync(join(realHome, ".netrc"), "n");
symlinkSync(realHome, home);
mkdirSync(join(proj, "src"), { recursive: true });
writeFileSync(join(proj, "src", "index.ts"), "x");
mkdirSync(agentDir, { recursive: true });
writeFileSync(join(agentDir, "auth.json"), "a");

const ENV_KEYS = ["HOME", "NYCODE_CODING_AGENT_DIR"];
const saved = new Map<string, string | undefined>();
beforeEach(() => {
	for (const key of ENV_KEYS) saved.set(key, process.env[key]);
	process.env.HOME = home;
	process.env.NYCODE_CODING_AGENT_DIR = agentDir;
});
afterEach(() => {
	for (const key of ENV_KEYS) {
		const value = saved.get(key);
		if (value === undefined) delete process.env[key];
		else process.env[key] = value;
	}
	saved.clear();
});

describe("inside", () => {
	it("matches the root itself and descendants", () => {
		expect(inside("/a", "/a")).toBe(true);
		expect(inside("/a/b", "/a")).toBe(true);
		expect(inside("/a/b/c", "/a")).toBe(true);
	});

	it("rejects siblings, parents and prefix lookalikes", () => {
		expect(inside("/ab", "/a")).toBe(false);
		expect(inside("/a", "/a/b")).toBe(false);
		expect(inside("/abc/x", "/ab")).toBe(false);
		expect(inside("", "/a")).toBe(false);
	});

	it("treats trailing slashes on the root as one root", () => {
		expect(inside("/a/b", "/a/")).toBe(true);
		expect(inside("/a/b", "/a///")).toBe(true);
		expect(inside("/a/", "/a/")).toBe(true);
	});

	it("never matches an empty root", () => {
		expect(inside("/a", "")).toBe(false);
		expect(inside("", "")).toBe(false);
	});
});

describe("devBlocked", () => {
	it("blocks devices outside the safe list", () => {
		expect(devBlocked("/dev/sda")).toBe(true);
		expect(devBlocked("/dev/sda1")).toBe(true);
		expect(devBlocked("/dev/mmcblk0")).toBe(true);
		expect(devBlocked("/dev/loop0")).toBe(true);
	});

	it("allows the safe devices", () => {
		for (const d of ["/dev/null", "/dev/zero", "/dev/full", "/dev/stdout", "/dev/stderr", "/dev/stdin", "/dev/tty"]) {
			expect(devBlocked(d), d).toBe(false);
		}
		expect(devBlocked("/dev/fd/1")).toBe(false);
		expect(devBlocked("/dev/pts/0")).toBe(false);
		expect(devBlocked("/dev/shm/x")).toBe(false);
	});

	it("rejects lookalikes of safe names", () => {
		expect(devBlocked("/dev/nullx")).toBe(true);
		expect(devBlocked("/dev/null/x")).toBe(true);
		expect(devBlocked("/dev/fd")).toBe(true);
		expect(devBlocked("/dev/pts")).toBe(true);
	});

	it("resolves relative targets against the cwd", () => {
		expect(devBlocked("sda", "/dev")).toBe(true);
		expect(devBlocked("null", "/dev")).toBe(false);
		expect(devBlocked("sda", "/tmp")).toBe(false);
		expect(devBlocked("sda")).toBe(false);
		expect(devBlocked("sub/sda", "/dev")).toBe(true);
	});

	it("normalizes dotdot before judging", () => {
		expect(devBlocked("/dev/../dev/sda")).toBe(true);
		expect(devBlocked("/dev/null/../sda")).toBe(true);
		expect(devBlocked("//dev//sda")).toBe(true);
	});
});

describe("secretPathName and secretGlobComponent", () => {
	it("names secrets by exact lowercase name", () => {
		for (const n of [
			".netrc",
			"id_rsa",
			"ID_RSA",
			"auth.json",
			".credentials.json",
			".ssh",
			"claude-secrets",
			"secrets.env",
		]) {
			expect(secretPathName(n), n).toBe(true);
		}
		expect(secretPathName("id_rsa.pub")).toBe(false);
		expect(secretPathName("notes.txt")).toBe(false);
	});

	it("names .env files except the safe suffixes", () => {
		expect(secretPathName(".env")).toBe(true);
		expect(secretPathName(".env.local")).toBe(true);
		expect(secretPathName(".ENV")).toBe(true);
		expect(secretPathName(".env.example")).toBe(false);
		expect(secretPathName(".env.sample")).toBe(false);
		expect(secretPathName(".env.template")).toBe(false);
		expect(secretPathName(".env.dist")).toBe(false);
		expect(secretPathName(".env.examplex")).toBe(true);
		expect(secretPathName("env")).toBe(false);
	});

	it("matches globs that really hit secret names", () => {
		expect(secretGlobComponent("id_*")).toBe(true);
		expect(secretGlobComponent(".env*")).toBe(true);
		expect(secretGlobComponent(".env.*")).toBe(true);
		expect(secretGlobComponent("auth.jso?")).toBe(true);
		expect(secretGlobComponent("id*.ts")).toBe(false);
		expect(secretGlobComponent("x*")).toBe(false);
		expect(secretGlobComponent("*")).toBe(false);
		expect(secretGlobComponent("a?")).toBe(false);
		expect(secretGlobComponent("plain")).toBe(false);
	});
});

describe("readDenied", () => {
	it("denies the fixed credential files under home", () => {
		for (const f of [
			".netrc",
			".git-credentials",
			".npmrc",
			".pypirc",
			".aws/credentials",
			".config/gh/hosts.yml",
			".docker/config.json",
			".kube/config",
			".codex/auth.json",
			".config/mcp/secrets.env",
		]) {
			expect(readDenied(join(home, f)), f).toBe(true);
		}
	});

	it("denies the fixed credential directories under home", () => {
		for (const d of [".ssh", ".config/claude-secrets", ".gnupg", ".config/gcloud", ".gcloud"]) {
			expect(readDenied(join(home, d, "x")), d).toBe(true);
		}
		expect(readDenied(join(home, ".ssh"))).toBe(true);
	});

	it("denies the agent dir secret files", () => {
		for (const f of ["auth.json", "mcp-auth.json", ".credentials.json", "local.env"]) {
			expect(readDenied(join(agentDir, f)), f).toBe(true);
		}
		expect(readDenied(join(agentDir, "settings.json"))).toBe(false);
	});

	it("denies .claude credential profiles", () => {
		expect(readDenied(join(home, ".claude", ".credentials.json"))).toBe(true);
		expect(readDenied(join(home, ".claude-prof", ".credentials.json"))).toBe(true);
		expect(readDenied(join(home, ".claude", "other.json"))).toBe(false);
		expect(readDenied(join(home, ".claudeprof", ".credentials.json"))).toBe(false);
		expect(readDenied(join(home, ".claude", "sub", ".credentials.json"))).toBe(false);
	});

	it("denies .env basenames anywhere and /proc environ", () => {
		expect(readDenied(join(proj, ".env"))).toBe(true);
		expect(readDenied(join(proj, ".env.local"))).toBe(true);
		expect(readDenied(join(proj, ".env.example"))).toBe(false);
		expect(readDenied("/proc/self/environ")).toBe(true);
		expect(readDenied("/proc/1/task/2/environ")).toBe(true);
		expect(readDenied("/proc/1/environx")).toBe(false);
		expect(readDenied("/proc/environ")).toBe(false);
	});

	it("leaves ordinary files free", () => {
		expect(readDenied(join(proj, "src", "index.ts"))).toBe(false);
		expect(readDenied(join(home, "documents", "notes.txt"))).toBe(false);
	});

	it("folds case on darwin but not on linux", () => {
		expect(readDenied(join(home, ".SSH", "x"), "darwin")).toBe(true);
		expect(readDenied(join(home, ".SSH", "x"), "linux")).toBe(false);
		expect(readDenied(join(home, ".NETRC"), "darwin")).toBe(true);
		expect(readDenied(join(home, ".NETRC"), "linux")).toBe(false);
	});

	it("matches a trailing-newline claude credentials path", () => {
		expect(readDenied(`${join(home, ".claude", ".credentials.json")}\n`)).toBe(true);
		expect(readDenied(`${join(proj, ".env")}\n`)).toBe(true);
	});
});

describe("canonicalizePathForGuard", () => {
	it("lowercases on darwin and keeps case on linux", () => {
		expect(canonicalizePathForGuard("/Abc/DEF", "darwin")).toBe("/abc/def");
		expect(canonicalizePathForGuard("/Abc/DEF", "linux")).toBe("/Abc/DEF");
	});

	it("expands the tilde and normalizes", () => {
		expect(canonicalizePathForGuard("~/x", "linux")).toBe(join(realHome, "x"));
		expect(canonicalizePathForGuard("/a/./b/../c", "linux")).toBe("/a/c");
	});
});

describe("isReadDenied and checkRead", () => {
	it("denies secrets by path and by symlink target", () => {
		expect(isReadDenied(join(home, ".netrc"))).toBe(true);
		expect(isReadDenied(join(proj, "src", "index.ts"))).toBe(false);
		const linkDir = join(tmp, "links");
		mkdirSync(linkDir, { recursive: true });
		const link = join(linkDir, "envlink");
		try {
			symlinkSync(join(home, ".netrc"), link);
		} catch {
			// already created by a previous run in this process
		}
		expect(isReadDenied(link)).toBe(true);
	});

	it("checkRead returns a deny finding only for secrets", () => {
		expect(checkRead(join(home, ".netrc"), proj).map(([level]) => level)).toEqual(["deny"]);
		expect(checkRead(join(proj, "src", "index.ts"), proj)).toEqual([]);
		expect(checkRead("", proj)).toEqual([]);
		expect(checkRead("src/index.ts", proj)).toEqual([]);
		expect(checkRead("../homelink/.netrc", proj).map(([level]) => level)).toEqual(["deny"]);
	});
});

describe("checkGrep", () => {
	it("denies grepping a secret file or dir directly", () => {
		expect(checkGrep(join(home, ".netrc"), proj).map(([level]) => level)).toEqual(["deny"]);
		expect(checkGrep(join(home, ".ssh"), proj).map(([level]) => level)).toEqual(["deny"]);
		expect(checkGrep("/proc", proj).map(([level]) => level)).toEqual(["deny"]);
		expect(checkGrep("/proc/1", proj).map(([level]) => level)).toEqual(["deny"]);
	});

	it("denies grepping the home or the filesystem root", () => {
		expect(checkGrep(home, proj).map(([level]) => level)).toEqual(["deny"]);
		expect(checkGrep("/", proj).map(([level]) => level)).toEqual(["deny"]);
	});

	it("denies grepping an ancestor of secrets", () => {
		expect(checkGrep(tmp, proj).map(([level]) => level)).toEqual(["deny"]);
	});

	it("denies a directory holding a secret entry", () => {
		const holder = join(tmp, "holder");
		mkdirSync(holder, { recursive: true });
		writeFileSync(join(holder, ".env"), "x");
		expect(checkGrep(holder, proj).map(([level]) => level)).toEqual(["deny"]);
	});

	it("denies a directory with a symlink to a secret", () => {
		const holder = join(tmp, "linkholder");
		mkdirSync(holder, { recursive: true });
		symlinkSync(join(home, ".ssh"), join(holder, "innocent"));
		expect(checkGrep(holder, proj).map(([level]) => level)).toEqual(["deny"]);
	});

	it("allows a directory whose symlink points to an ordinary file", () => {
		const holder = join(tmp, "cleanlinkholder");
		mkdirSync(holder, { recursive: true });
		writeFileSync(join(holder, "ordinary.txt"), "x");
		symlinkSync(join(holder, "ordinary.txt"), join(holder, "ordinary-link"));
		expect(checkGrep(holder, proj)).toEqual([]);
	});

	it("allows an ordinary project directory and a missing path", () => {
		expect(checkGrep(proj, proj)).toEqual([]);
		expect(checkGrep(join(proj, "src"), proj)).toEqual([]);
		expect(checkGrep(join(proj, "no-such-dir-pyc"), proj)).toEqual([]);
		expect(checkGrep(undefined, proj)).toEqual([]);
	});
});

describe("checkDirListing", () => {
	it("denies listing secret areas", () => {
		expect(checkDirListing(join(home, ".ssh"), proj, "LS").map(([level]) => level)).toEqual(["deny"]);
		expect(checkDirListing(join(home, ".gnupg"), proj, "LS").map(([level]) => level)).toEqual(["deny"]);
		expect(checkDirListing(join(home, ".aws"), proj, "LS").map(([level]) => level)).toEqual(["deny"]);
		expect(checkDirListing(join(home, ".kube"), proj, "LS").map(([level]) => level)).toEqual(["deny"]);
		expect(checkDirListing(join(home, ".nycode", "agent"), proj, "LS").map(([level]) => level)).toEqual(["deny"]);
		expect(checkDirListing("/proc", proj, "LS").map(([level]) => level)).toEqual(["deny"]);
		expect(checkDirListing(join(home, ".netrc"), proj, "LS").map(([level]) => level)).toEqual(["deny"]);
	});

	it("allows ordinary listings even with an .env in the tree", () => {
		expect(checkDirListing(proj, proj, "LS")).toEqual([]);
		expect(checkDirListing(undefined, proj, "LS")).toEqual([]);
	});

	it("denies by the static prefix of a rooted pattern", () => {
		expect(checkDirListing(undefined, proj, "Glob", `${home}/.ssh/*`).map(([level]) => level)).toEqual(["deny"]);
		expect(checkDirListing(undefined, proj, "Glob", `${home}/.ssh/**/*.pub`).map(([level]) => level)).toEqual([
			"deny",
		]);
		expect(checkDirListing(undefined, proj, "Glob", `${proj}/**/*.ts`)).toEqual([]);
		expect(checkDirListing(undefined, proj, "Glob", "*.ts")).toEqual([]);
	});
});

describe("searchRootSecretArea", () => {
	it("reports secrets and free areas", () => {
		expect(searchRootSecretArea(join(home, ".ssh"), proj)).toBe("segredo");
		expect(searchRootSecretArea(home, proj)).toBe("diretório amplo (home ou raiz)");
		expect(searchRootSecretArea(proj, proj)).toBe("");
		expect(searchRootSecretArea(undefined, proj)).toBe("");
		expect(searchRootSecretArea(tmp, proj).startsWith("ancestral de ")).toBe(true);
	});
});

describe("readDenied across both home spellings", () => {
	it("denies secrets by the realpath spelling of home", () => {
		expect(readDenied(join(realHome, ".netrc"))).toBe(true);
		expect(readDenied(join(realHome, ".ssh", "x"))).toBe(true);
		expect(readDenied(join(realHome, ".claude", ".credentials.json"))).toBe(true);
	});

	it("denies by the link spelling of home", () => {
		expect(readDenied(join(home, ".netrc"))).toBe(true);
		expect(readDenied(join(home, ".ssh", "x"))).toBe(true);
	});

	it("matches the exact credential file, not a sibling", () => {
		expect(readDenied(join(home, ".netrcx"))).toBe(false);
		expect(readDenied(join(home, ".config", "gh", "hosts.ymlx"))).toBe(false);
		expect(readDenied(join(home, ".aws", "credentialsx"))).toBe(false);
		expect(readDenied(join(home, ".ssh2", "x"))).toBe(false);
		expect(readDenied(join(home, ".gcloudx", "x"))).toBe(false);
	});
});

describe("checkGrep edge behavior", () => {
	it("denies a grep path that is home with a trailing slash", () => {
		expect(checkGrep(`${home}/`, proj).map(([level]) => level)).toEqual(["deny"]);
	});

	it("denies the /proc root exactly and its children", () => {
		expect(checkGrep("/proc/", proj).map(([level]) => level)).toEqual(["deny"]);
		expect(searchRootSecretArea("/proc/self", proj)).toBe("segredo");
	});

	it("reads .env entries only at the top listing level", () => {
		const holder = join(tmp, "deepholder");
		mkdirSync(join(holder, "sub"), { recursive: true });
		writeFileSync(join(holder, "sub", ".env"), "x");
		expect(checkGrep(holder, proj)).toEqual([]);
		writeFileSync(join(holder, ".env"), "x");
		expect(checkGrep(holder, proj).map(([level]) => level)).toEqual(["deny"]);
	});

	it("treats a non-directory path that is free as free", () => {
		expect(checkGrep(join(proj, "src", "index.ts"), proj)).toEqual([]);
	});
});

describe("patternPathPrefix through checkDirListing", () => {
	it("ignores patterns without a root", () => {
		expect(checkDirListing(undefined, proj, "Glob", ".ssh/*")).toEqual([]);
		expect(checkDirListing(undefined, proj, "Glob", `~/.ssh/*`)).not.toEqual([]);
	});

	it("uses the static prefix before the first metacharacter", () => {
		expect(checkDirListing(undefined, proj, "Glob", `${home}/.ssh`).map(([level]) => level)).toEqual(["deny"]);
		expect(checkDirListing(undefined, proj, "Glob", `${proj}/src/*.ts`)).toEqual([]);
		expect(checkDirListing(undefined, proj, "Glob", `${proj}/*.ts`)).toEqual([]);
	});
});

describe("readDenied exactness and glob candidates", () => {
	it("does not deny lookalike paths", () => {
		expect(readDenied(join(home, ".sshconfig"))).toBe(false);
		expect(readDenied(join(home, ".config", "gcloud2", "x"))).toBe(false);
		expect(readDenied(join(proj, ".envx"))).toBe(false);
		expect(readDenied(join(proj, "x.env"))).toBe(false);
	});

	it("denies .env with any suffix but the safe ones", () => {
		expect(readDenied(join(proj, ".env.production"))).toBe(true);
		expect(readDenied(join(proj, ".env.example.txt"))).toBe(true);
		expect(readDenied(join(proj, ".env.example.bak"))).toBe(true);
	});
});

describe("checkGrep listing limit", () => {
	it("denies a directory too large to verify", () => {
		const big = join(tmp, "bigdir");
		mkdirSync(big, { recursive: true });
		if (readdirSync(big).length < 20001) {
			for (let i = 0; i < 20001; i++) writeFileSync(join(big, `f${i}`), "");
		}
		expect(checkGrep(big, proj).map(([level]) => level)).toEqual(["deny"]);
	});

	it("still allows a small directory", () => {
		expect(checkGrep(join(proj, "src"), proj)).toEqual([]);
	});
});

describe("agentDirs env handling", () => {
	it("trims the configured agent dir", () => {
		process.env.NYCODE_CODING_AGENT_DIR = `  ${agentDir}  `;
		expect(readDenied(join(agentDir, "auth.json"))).toBe(true);
	});

	it("ignores an empty agent dir", () => {
		process.env.NYCODE_CODING_AGENT_DIR = "";
		expect(readDenied(join(agentDir, "auth.json"))).toBe(false);
		process.env.NYCODE_CODING_AGENT_DIR = "   ";
		expect(readDenied(join(agentDir, "auth.json"))).toBe(false);
	});
});

describe("lexical and real path separation", () => {
	it("denies a secret filename even when its symlink target is ordinary", () => {
		const holder = join(tmp, "env-link-holder");
		mkdirSync(holder, { recursive: true });
		writeFileSync(join(holder, "ordinary.txt"), "x");
		const link = join(holder, ".env");
		try {
			symlinkSync(join(holder, "ordinary.txt"), link);
		} catch {
			// already created in this process
		}
		expect(isReadDenied(link)).toBe(true);
		expect(readDenied(join(holder, "ordinary.txt"))).toBe(false);
	});

	it("keeps an empty read path free even in a secret cwd", () => {
		expect(checkRead("", join(home, ".ssh"))).toEqual([]);
	});

	it("uses rooted env patterns but ignores unrooted ones as listing prefixes", () => {
		expect(checkDirListing(undefined, proj, "Glob", ".env*")).toEqual([]);
		expect(checkDirListing(undefined, proj, "Glob", `${home}/.env*`).map(([level]) => level)).toEqual(["deny"]);
	});

	it("continues to the realpath form when the lexical search root is free", () => {
		const link = join(tmp, "secret-root-link");
		try {
			symlinkSync(join(home, ".ssh"), link);
		} catch {
			// already created in this process
		}
		expect(searchRootSecretArea(link, proj)).toBe("segredo");
	});
});

describe("read rule tables and sentinels", () => {
	it("denies the fixed agent-secret paths below home", () => {
		for (const f of [
			".nycode/agent/auth.json",
			".nycode/agent/mcp-auth.json",
			".nycode/agent/.credentials.json",
			".nycode/agent/local.env",
		]) {
			expect(readDenied(join(home, f)), f).toBe(true);
		}
	});

	it("keeps an ordinary home listing outside the denied directory names", () => {
		expect(checkDirListing(join(home, "ordinary-notes"), proj, "LS")).toEqual([]);
	});

	it("keeps the exported grep excludes exact", () => {
		expect(GREP_DENY_GLOBS).toEqual(["!.env", "!**/.env"]);
	});

	it("distinguishes exact env glob candidates", () => {
		expect(secretGlobComponent(".e[n]v")).toBe(true);
		expect(secretGlobComponent(".env.[l]ocal")).toBe(true);
		expect(secretGlobComponent(".env.[p]roduction")).toBe(true);
		expect(secretGlobComponent(".env.[d]evelopment")).toBe(true);
		expect(secretGlobComponent(".env.[e]xample")).toBe(false);
	});
});
