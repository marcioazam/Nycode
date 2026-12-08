// Mutation tests targeting src/core/permissions/guard/ps/paths.ts: windows spellings, catastrophic targets, secret paths.
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";

const tmp = realpathSync(mkdtempSync(join(tmpdir(), "pyc-psp-")));
afterAll(() => rmSync(tmp, { recursive: true }));

import {
	catastrophicPsTarget,
	directoryTarget,
	isPsSecretPath,
} from "../../../../../../src/core/permissions/guard/ps/paths.ts";

const home = "/pyc-pshome-x";
const CWD = "/pyc-psproj-x";

const saved = new Map<string, string | undefined>();
beforeEach(() => {
	saved.set("HOME", process.env.HOME);
	process.env.HOME = home;
});
afterEach(() => {
	const value = saved.get("HOME");
	if (value === undefined) delete process.env.HOME;
	else process.env.HOME = value;
	saved.clear();
});

describe("catastrophicPsTarget roots and drives", () => {
	it("catches the filesystem root in all spellings", () => {
		expect(catastrophicPsTarget("/")).toBe(true);
		expect(catastrophicPsTarget("//")).toBe(true);
		expect(catastrophicPsTarget("///")).toBe(true);
		expect(catastrophicPsTarget("/*")).toBe(true);
	});

	it("catches drive roots and windows system roots", () => {
		expect(catastrophicPsTarget("C:\\")).toBe(true);
		expect(catastrophicPsTarget("c:/")).toBe(true);
		expect(catastrophicPsTarget("C:")).toBe(true);
		expect(catastrophicPsTarget("C:\\Windows")).toBe(true);
		expect(catastrophicPsTarget("c:/program files")).toBe(true);
		expect(catastrophicPsTarget("C:\\Program Files (x86)")).toBe(true);
		expect(catastrophicPsTarget("C:\\Users")).toBe(true);
		expect(catastrophicPsTarget("C:\\Windows\\System32")).toBe(false);
		expect(catastrophicPsTarget("D:\\")).toBe(true);
	});

	it("catches posix system roots but not their children", () => {
		for (const root of [
			"/home",
			"/usr",
			"/etc",
			"/bin",
			"/sbin",
			"/lib",
			"/lib64",
			"/boot",
			"/var",
			"/opt",
			"/root",
			"/srv",
		]) {
			expect(catastrophicPsTarget(root), root).toBe(true);
		}
		expect(catastrophicPsTarget("/usr/local")).toBe(false);
		expect(catastrophicPsTarget("/home/user")).toBe(false);
		expect(catastrophicPsTarget("/homey")).toBe(false);
	});

	it("catches home variables and the tilde home", () => {
		expect(catastrophicPsTarget("~")).toBe(true);
		expect(catastrophicPsTarget("$home")).toBe(true);
		// biome-ignore lint/suspicious/noTemplateCurlyInString: literal PowerShell variable syntax in test input
		expect(catastrophicPsTarget("${home}")).toBe(true);
		expect(catastrophicPsTarget("$env:userprofile")).toBe(true);
		expect(catastrophicPsTarget("$env:windir")).toBe(true);
		expect(catastrophicPsTarget(home)).toBe(true);
		expect(catastrophicPsTarget(`${home}/`)).toBe(true);
		expect(catastrophicPsTarget(`${home}/sub`)).toBe(false);
	});

	it("reads through windows spellings", () => {
		expect(catastrophicPsTarget("//?/C:/")).toBe(true);
		expect(catastrophicPsTarget("//./C:/")).toBe(true);
		expect(catastrophicPsTarget("//host/c$/")).toBe(true);
		expect(catastrophicPsTarget("//host/c$/windows")).toBe(true);
		expect(catastrophicPsTarget("//wsl$/distro/")).toBe(true);
		expect(catastrophicPsTarget("//wsl.localhost/distro/etc")).toBe(true);
		expect(catastrophicPsTarget("//wsl$/distro/etc/x")).toBe(false);
	});

	it("ignores ordinary directories", () => {
		expect(catastrophicPsTarget("")).toBe(false);
		expect(catastrophicPsTarget("x")).toBe(false);
		expect(catastrophicPsTarget("./build")).toBe(false);
		expect(catastrophicPsTarget("C:\\temp")).toBe(false);
		expect(catastrophicPsTarget("/tmp")).toBe(false);
	});
});

describe("directoryTarget", () => {
	it("resolves directories against the cwd", () => {
		expect(directoryTarget("sub", CWD)).toBe(`${CWD}/sub`);
		expect(directoryTarget("/abs", CWD)).toBe("/abs");
	});

	it("expands the tilde and home variables", () => {
		expect(directoryTarget("~", CWD)).toBe(home);
		expect(directoryTarget("~/sub", CWD)).toBe(`${home}/sub`);
		expect(directoryTarget("$home", CWD)).toBe(home);
		expect(directoryTarget("$home/sub", CWD)).toBe(`${home}/sub`);
		expect(directoryTarget("$env:userprofile/sub", CWD)).toBe(`${home}/sub`);
		// biome-ignore lint/suspicious/noTemplateCurlyInString: literal PowerShell variable syntax in test input
		expect(directoryTarget("${home}/sub", CWD)).toBe(`${home}/sub`);
	});

	it("gives up on unknown variables and navigation shortcuts", () => {
		expect(directoryTarget("$dir", CWD)).toBeUndefined();
		expect(directoryTarget("-", CWD)).toBeUndefined();
		expect(directoryTarget("+", CWD)).toBeUndefined();
		expect(directoryTarget("", CWD)).toBeUndefined();
		expect(directoryTarget("$homex/sub", CWD)).toBeUndefined();
	});

	it("strips quotes and provider prefixes", () => {
		expect(directoryTarget("'sub'", CWD)).toBe(`${CWD}/sub`);
		expect(directoryTarget('"sub"', CWD)).toBe(`${CWD}/sub`);
		expect(directoryTarget("Filesystem::sub", CWD)).toBe(`${CWD}/sub`);
	});
});

describe("isPsSecretPath", () => {
	it("catches secrets by plain and windows spelling", () => {
		expect(isPsSecretPath(".env", CWD)).toBe(true);
		expect(isPsSecretPath(`${CWD}/.env`, CWD)).toBe(true);
		expect(isPsSecretPath(".env.local", CWD)).toBe(true);
		expect(isPsSecretPath(`${home}/.ssh/id_rsa`, CWD)).toBe(true);
		expect(isPsSecretPath("~/.netrc", CWD)).toBe(true);
		expect(isPsSecretPath("~/.ssh/config", CWD)).toBe(true);
	});

	it("catches ntfs aliases of secrets", () => {
		expect(isPsSecretPath(".env.", CWD)).toBe(true);
		expect(isPsSecretPath(".env::$DATA", CWD)).toBe(true);
		expect(isPsSecretPath(".env ", CWD)).toBe(true);
	});

	it("catches env glob components and secret globs", () => {
		expect(isPsSecretPath(".env*", CWD)).toBe(true);
		expect(isPsSecretPath(".env*", CWD)).toBe(true);
		expect(isPsSecretPath("id_*", CWD)).toBe(true);
		expect(isPsSecretPath("x*.ts", CWD)).toBe(false);
	});

	it("catches case variants through the lowercase fallback", () => {
		expect(isPsSecretPath(".ENV", CWD)).toBe(true);
		expect(isPsSecretPath(".Env", CWD)).toBe(true);
	});

	it("catches windows user-profile secret paths", () => {
		expect(isPsSecretPath("C:\\Users\\me\\.ssh\\id_rsa", CWD)).toBe(true);
		expect(isPsSecretPath("C:\\Users\\me\\.netrc", CWD)).toBe(true);
		expect(isPsSecretPath("C:\\Users\\me\\documents\\x.txt", CWD)).toBe(false);
	});

	it("leaves ordinary paths free", () => {
		expect(isPsSecretPath("", CWD)).toBe(false);
		expect(isPsSecretPath("src/index.ts", CWD)).toBe(false);
		expect(isPsSecretPath(".env.example", CWD)).toBe(false);
		expect(isPsSecretPath(`${CWD}/notes.txt`, CWD)).toBe(false);
	});
});

describe("catastrophicPsTarget spellings and edges", () => {
	it("reads drive-relative paths as non-root", () => {
		expect(catastrophicPsTarget("C:x")).toBe(false);
		expect(catastrophicPsTarget("C:x/y")).toBe(false);
		expect(catastrophicPsTarget("c:/users")).toBe(true);
	});

	it("reads extended-length and share spellings", () => {
		expect(catastrophicPsTarget("//?/c:/windows")).toBe(true);
		expect(catastrophicPsTarget("//host/d$")).toBe(true);
		expect(catastrophicPsTarget("//wsl$/d")).toBe(true);
	});

	it("strips trailing slashes and wildcard slashes", () => {
		expect(catastrophicPsTarget("/etc/")).toBe(true);
		expect(catastrophicPsTarget("/etc//")).toBe(true);
		expect(catastrophicPsTarget("/etc/x/")).toBe(false);
	});

	it("normalizes dotdot and duplicate leading slashes before judging roots", () => {
		expect(catastrophicPsTarget("/x/../etc")).toBe(true);
		expect(catastrophicPsTarget("//etc")).toBe(true);
		expect(catastrophicPsTarget("x/../etc")).toBe(false);
	});

	it("reads home spellings only as the exact home", () => {
		expect(catastrophicPsTarget("~/")).toBe(true);
		expect(catastrophicPsTarget("~/.ssh")).toBe(false);
		expect(catastrophicPsTarget("~x")).toBe(false);
		expect(catastrophicPsTarget("$home/")).toBe(true);
		// biome-ignore lint/suspicious/noTemplateCurlyInString: literal PowerShell variable syntax in test input
		expect(catastrophicPsTarget("${env:home}/x")).toBe(false);
	});
});

describe("directoryTarget windows spellings", () => {
	it("reads drive-relative paths against the cwd", () => {
		expect(directoryTarget("C:x/y", CWD)).toBe(`${CWD}/x/y`);
		expect(directoryTarget("c:", CWD)).toBe(`${CWD}/c:`);
	});

	it("resolves dot and dotdot", () => {
		expect(directoryTarget(".", CWD)).toBe(CWD);
		expect(directoryTarget("..", CWD)).toBe("/");
		expect(directoryTarget("/", CWD)).toBe("/");
		expect(directoryTarget("~/", CWD)).toBe(home);
		expect(directoryTarget("$home/", CWD)).toBe(home);
	});
});

describe("isPsSecretPath ntfs aliases", () => {
	it("strips trailing dots and stream suffixes", () => {
		expect(isPsSecretPath(".env..", CWD)).toBe(true);
		expect(isPsSecretPath(".env:stream", CWD)).toBe(true);
		expect(isPsSecretPath("x.env", CWD)).toBe(false);
		expect(isPsSecretPath("c:/users/x/.env", CWD)).toBe(true);
		expect(isPsSecretPath("C:\\temp\\.env:stream", CWD)).toBe(true);
		expect(isPsSecretPath("C:\\temp\\.env.", CWD)).toBe(true);
	});
});

describe("catastrophicPsTarget wildcard stripping", () => {
	it("strips trailing wildcard components", () => {
		expect(catastrophicPsTarget("/etc/*")).toBe(true);
		expect(catastrophicPsTarget("/*")).toBe(true);
		expect(catastrophicPsTarget("/home/*")).toBe(true);
		expect(catastrophicPsTarget("/x/*")).toBe(false);
		expect(catastrophicPsTarget("*")).toBe(false);
		expect(catastrophicPsTarget("/etc/**")).toBe(false);
		expect(catastrophicPsTarget("/**")).toBe(false);
		expect(catastrophicPsTarget("/etc/*/x")).toBe(false);
	});
});

describe("isPsSecretPath empty and case fallback", () => {
	it("does not reinterpret an empty path as a secret-named cwd", () => {
		expect(isPsSecretPath("", join(CWD, ".env"))).toBe(false);
	});

	it("catches uppercase secret basenames below home through the lowercase fallback", () => {
		expect(isPsSecretPath(".SSH", home)).toBe(true);
		expect(isPsSecretPath(".NETRC", home)).toBe(true);
		expect(isPsSecretPath("PLAIN.TXT", home)).toBe(false);
	});
});

describe("isPsSecretPath through symlinks", () => {
	it("catches a path whose real form is a secret", () => {
		// A symlinked directory on the way: the lexical form is clean, the real form inside the fixture home is not.
		const realHomeDir = join(tmp, "pshome-real");
		mkdirSync(join(realHomeDir, ".ssh"), { recursive: true });
		const linkDir = join(tmp, "pshome-link");
		try {
			symlinkSync(realHomeDir, linkDir);
		} catch {
			// fixture already created in this process
		}
		process.env.HOME = realHomeDir;
		expect(isPsSecretPath(join(linkDir, ".ssh", "id_rsa"), CWD)).toBe(true);
	});
});
