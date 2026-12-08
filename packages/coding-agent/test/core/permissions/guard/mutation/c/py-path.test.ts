// Mutation tests targeting src/core/permissions/guard/py-path.ts and index-at.ts: exact Python os.path behavior.
import {
	chmodSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { at } from "../../../../../../src/core/permissions/guard/index-at.ts";
import {
	expanduser,
	nativeRealpath,
	normpath,
	join as pyJoin,
	realpath,
	split,
	tempDir,
} from "../../../../../../src/core/permissions/guard/py-path.ts";

const root = realpathSync(mkdtempSync(join(tmpdir(), "pyc-")));
afterAll(() => rmSync(root, { recursive: true }));

mkdirSync(join(root, "real", "deep"), { recursive: true });
writeFileSync(join(root, "real", "file"), "x");
symlinkSync(join(root, "real"), join(root, "abs-link"));
symlinkSync("real", join(root, "rel-link"));
symlinkSync("rel-link", join(root, "chain"));
symlinkSync("loop-b", join(root, "loop-a"));
symlinkSync("loop-a", join(root, "loop-b"));
symlinkSync("real/deep", join(root, "xlink"));
symlinkSync("loop-a/x", join(root, "loopentry"));

const ENV_KEYS = ["HOME", "TMPDIR", "TEMP", "TMP"];
const savedEnv = new Map<string, string | undefined>();
afterEach(() => {
	for (const key of ENV_KEYS) {
		if (savedEnv.has(key)) {
			const value = savedEnv.get(key);
			if (value === undefined) delete process.env[key];
			else process.env[key] = value;
		}
	}
	savedEnv.clear();
});
function setEnv(key: string, value: string | undefined): void {
	if (!savedEnv.has(key)) savedEnv.set(key, process.env[key]);
	if (value === undefined) delete process.env[key];
	else process.env[key] = value;
}

describe("at", () => {
	it("returns the indexed element", () => {
		expect(at([1, 2, 3], 0)).toBe(1);
		expect(at(["a", "b"], 1)).toBe("b");
	});

	it("throws when the index is out of bounds", () => {
		expect(() => at([], 0)).toThrow();
		expect(() => at([1], 5)).toThrow();
		expect(() => at([undefined], 0)).toThrow();
	});
});

describe("normpath table", () => {
	const rows = [
		{ name: "empty", input: "", out: "." },
		{ name: "dot", input: ".", out: "." },
		{ name: "dotdot", input: "..", out: ".." },
		{ name: "root", input: "/", out: "/" },
		{ name: "double slash root", input: "//", out: "//" },
		{ name: "triple slash root", input: "///", out: "/" },
		{ name: "quad slash path", input: "////a", out: "/a" },
		{ name: "double slash path", input: "//a/b", out: "//a/b" },
		{ name: "triple slash path", input: "///a/b", out: "/a/b" },
		{ name: "single slash path", input: "/a", out: "/a" },
		{ name: "relative", input: "a/b", out: "a/b" },
		{ name: "leading dotdot", input: "../a", out: "../a" },
		{ name: "two leading dotdot", input: "../../x", out: "../../x" },
		{ name: "dotdot past relative", input: "a/../../b", out: "../b" },
		{ name: "collapse to dot", input: "a/..", out: "." },
		{ name: "dot segments", input: "./a/./b", out: "a/b" },
		{ name: "absolute dotdot", input: "/a/b/..", out: "/a" },
		{ name: "empty segments", input: "a//b", out: "a/b" },
		{ name: "collapse past root of relative", input: "foo/../..", out: ".." },
		{ name: "dotdot at root", input: "/../..", out: "/" },
		{ name: "dotdot chain", input: "../..", out: "../.." },
		{ name: "three dotdot", input: "../../..", out: "../../.." },
		{ name: "dotdot-like name", input: "..a/..", out: "." },
		{ name: "root dotdot", input: "/..", out: "/" },
		{ name: "trailing dot", input: "x/.", out: "x" },
		{ name: "trailing dotdot", input: "x/..", out: "." },
		{ name: "dot between dotdot", input: ".././../a", out: "../../a" },
		{ name: "deep collapse", input: "a/../../../b", out: "../../b" },
		{ name: "double slash dotdot", input: "//../a", out: "//a" },
		{ name: "triple slash dotdot root", input: "///../..", out: "/" },
		{ name: "root dot slash", input: "/./", out: "/" },
		{ name: "trailing slash dot", input: "a/.", out: "a" },
		{ name: "dotdot empty segments", input: "..//..", out: "../.." },
		{ name: "four dotdot", input: "../../../../x", out: "../../../../x" },
	];
	for (const row of rows) {
		it(`normalizes ${row.name}`, () => {
			expect(normpath(row.input)).toBe(row.out);
		});
	}
});

describe("split table", () => {
	const rows = [
		{ name: "trailing slash", input: "/a/b/", head: "/a/b", tail: "" },
		{ name: "triple slash head", input: "///a", head: "///", tail: "a" },
		{ name: "no slash", input: "a", head: "", tail: "a" },
		{ name: "root", input: "/", head: "/", tail: "" },
		{ name: "double slash root", input: "//", head: "//", tail: "" },
		{ name: "triple slash root", input: "///", head: "///", tail: "" },
		{ name: "simple", input: "a/b", head: "a", tail: "b" },
		{ name: "empty", input: "", head: "", tail: "" },
		{ name: "one trailing slash", input: "a/", head: "a", tail: "" },
		{ name: "two trailing slashes", input: "a//", head: "a", tail: "" },
		{ name: "three trailing slashes", input: "a///", head: "a", tail: "" },
		{ name: "double slash path", input: "//a", head: "//", tail: "a" },
		{ name: "multi slashes inside", input: "//a//b//", head: "//a//b", tail: "" },
		{ name: "dotdot", input: "..", head: "", tail: ".." },
		{ name: "dotdot slash dotdot", input: "../..", head: "..", tail: ".." },
	];
	for (const row of rows) {
		it(`splits ${row.name}`, () => {
			expect(split(row.input)).toEqual([row.head, row.tail]);
		});
	}
});

describe("join table", () => {
	const rows = [
		{ name: "empty first", a: "", b: "x", out: "x" },
		{ name: "root first", a: "/", b: "x", out: "/x" },
		{ name: "absolute second", a: "a", b: "/b", out: "/b" },
		{ name: "slash-terminated first", a: "a/", b: "b", out: "a/b" },
		{ name: "plain", a: "a", b: "b", out: "a/b" },
		{ name: "empty second", a: "a", b: "", out: "a/" },
	];
	for (const row of rows) {
		it(`joins ${row.name}`, () => {
			expect(pyJoin(row.a, row.b)).toBe(row.out);
		});
	}
});

describe("expanduser", () => {
	it("leaves paths without a tilde untouched", () => {
		expect(expanduser("plain")).toBe("plain");
		expect(expanduser("x")).toBe("x");
		expect(expanduser("/abs/path")).toBe("/abs/path");
		expect(expanduser("a/~b")).toBe("a/~b");
	});

	it("expands ~ from HOME stripping trailing slashes", () => {
		setEnv("HOME", "/home/x///");
		expect(expanduser("~")).toBe("/home/x");
		expect(expanduser("~/y")).toBe("/home/x/y");
		expect(expanduser("~/y/z")).toBe("/home/x/y/z");
	});

	it("expands a root HOME to the root fallback", () => {
		setEnv("HOME", "/");
		expect(expanduser("~")).toBe("/");
		expect(expanduser("~/y")).toBe("/y");
	});

	it("expands a HOME of only slashes to the root fallback", () => {
		setEnv("HOME", "///");
		expect(expanduser("~")).toBe("/");
	});

	it("expands ~user from the passwd entry of a non-first user", () => {
		const passwd = readFileSync("/etc/passwd", "utf8");
		const lines = passwd.split("\n").filter((line) => line !== "");
		const entry = lines.slice(1).find((line) => {
			const fields = line.split(":");
			return fields.length > 5 && !at(fields, 0).startsWith("#") && at(fields, 5).startsWith("/");
		});
		if (!entry) return;
		const fields = entry.split(":");
		const name = at(fields, 0);
		const home = at(fields, 5);
		expect(expanduser(`~${name}/x`)).toBe(`${home.replace(/\/+$/, "")}/x`);
		expect(expanduser(`~${name}`)).toBe(home.replace(/\/+$/, "") || "/");
	});

	it("keeps unknown users as written", () => {
		expect(expanduser("~no-such-user-pyc/x")).toBe("~no-such-user-pyc/x");
		expect(expanduser("~no-such-user-pyc")).toBe("~no-such-user-pyc");
	});
});

describe("realpath", () => {
	it("resolves chained symlinks and missing parts", () => {
		expect(realpath(join(root, "chain", "deep"))).toBe(join(root, "real", "deep"));
		expect(realpath(join(root, "abs-link", "missing", "x"))).toBe(join(root, "real", "missing", "x"));
	});

	it("keeps symlink loops as written", () => {
		expect(realpath(join(root, "loop-a", "x"))).toBe(join(root, "loop-a", "x"));
		expect(realpath(join(root, "loop-b"))).toBe(join(root, "loop-b"));
	});

	it("resolves dotdot lexically against the resolved path", () => {
		expect(realpath(`${root}/rel-link/../real/file`)).toBe(join(root, "real", "file"));
		expect(realpath(`${root}/abs-link/../abs-link/file`)).toBe(join(root, "real", "file"));
	});

	it("handles leading dotdot in relative paths without touching the filesystem", () => {
		expect(realpath("../../x")).toBe(resolve("../../x"));
		expect(realpath("../..")).toBe(resolve("../.."));
		expect(realpath("..")).toBe(resolve(".."));
	});

	it("resolves a symlink pointing above root lexically", () => {
		symlinkSync("../..", join(root, "up2"));
		expect(realpath(join(root, "up2", "x"))).toBe(join(dirname(dirname(root)), "x"));
	});

	it("does not throw for missing intermediate components", () => {
		expect(() => realpath(join(root, "real", "no-such-dir-pyc", "x"))).not.toThrow();
		expect(realpath("/no-such-root-pyc/a/b")).toBe("/no-such-root-pyc/a/b");
	});

	it("collapses dot and empty segments", () => {
		expect(realpath(`${root}/real/./file`)).toBe(join(root, "real", "file"));
		expect(realpath(`${root}/real//deep`)).toBe(join(root, "real", "deep"));
		expect(realpath(`${root}//real/file`)).toBe(join(root, "real", "file"));
		expect(realpath("//x")).toBe("/x");
	});

	it("resolves dotdot before a symlink so the symlink is still found", () => {
		expect(realpath(`${root}/nope/../xlink`)).toBe(join(root, "real", "deep"));
		expect(realpath(`${root}/real/deep/../../xlink`)).toBe(join(root, "real", "deep"));
	});

	it("resolves dotdot across skipped empty and dot components", () => {
		expect(realpath(`${root}/real//../xlink`)).toBe(join(root, "real", "deep"));
		expect(realpath(`${root}/real/./../xlink`)).toBe(join(root, "real", "deep"));
	});

	it("keeps the rest literal when a symlink resolution hits a loop", () => {
		expect(realpath(join(root, "loopentry"))).toBe(join(root, "loop-a", "x"));
		expect(realpath(join(root, "loopentry", "y"))).toBe(join(root, "loop-a", "x", "y"));
		expect(realpath(`${root}/loopentry/../x`)).toBe(join(root, "loop-a", "x"));
		expect(realpath(`${root}/loopentry/./y`)).toBe(join(root, "loop-a", "x", "y"));
	});

	it("keeps the first loop spelling when a looped entry is nested", () => {
		expect(realpath(join(root, "loopentry", "loopentry"))).toBe(join(root, "loop-a", "x", "loopentry"));
		expect(realpath(join(root, "loopentry", "loopentry", "x"))).toBe(join(root, "loop-a", "x", "loopentry", "x"));
	});

	it("reuses the resolution of a symlink seen twice", () => {
		expect(realpath(`${root}/abs-link/../abs-link/file`)).toBe(join(root, "real", "file"));
		expect(realpath(`${root}/chain/../chain/file`)).toBe(join(root, "real", "file"));
		expect(realpath(`${root}/rel-link/../rel-link/file`)).toBe(join(root, "real", "file"));
	});

	it("keeps a symlink name literal where it does not exist below the resolved path", () => {
		expect(realpath(`${root}/chain/./chain/deep`)).toBe(join(root, "real", "chain", "deep"));
	});
});

describe("nativeRealpath", () => {
	it("resolves a symlink leaf itself", () => {
		expect(nativeRealpath(join(root, "abs-link"))).toBe(join(root, "real"));
		expect(nativeRealpath(join(root, "chain"))).toBe(join(root, "real"));
	});

	it("resolves existing paths natively", () => {
		expect(nativeRealpath(join(root, "abs-link", "file"))).toBe(join(root, "real", "file"));
		expect(nativeRealpath(join(root, "real", "deep"))).toBe(realpathSync.native(join(root, "real", "deep")));
	});

	it("falls back to existing ancestors for a missing leaf", () => {
		expect(nativeRealpath(join(root, "real", "missing", "deep", "x"))).toBe(
			join(root, "real", "missing", "deep", "x"),
		);
		expect(nativeRealpath(join(root, "abs-link", "missing", "x"))).toBe(join(root, "real", "missing", "x"));
	});

	it("resolves relative paths against the real cwd", () => {
		expect(nativeRealpath("rel-pyc-x")).toBe(join(realpathSync.native(process.cwd()), "rel-pyc-x"));
	});

	it("throws on embedded null bytes", () => {
		expect(() => nativeRealpath("a\0b")).toThrow();
		expect(() => realpath("a\0b")).toThrow();
	});
});

describe("tempDir", () => {
	it("prefers TMPDIR when usable", () => {
		setEnv("TMPDIR", join(root, "real"));
		expect(tempDir()).toBe(join(root, "real"));
	});

	it("normalizes the candidate with abspath", () => {
		setEnv("TMPDIR", `${join(root, "real")}/`);
		expect(tempDir()).toBe(join(root, "real"));
	});

	it("skips candidates that are not directories", () => {
		const fake = join(root, "real", "file");
		chmodSync(fake, 0o755);
		try {
			setEnv("TMPDIR", fake);
			setEnv("TEMP", join(root, "real", "deep"));
			expect(tempDir()).toBe(join(root, "real", "deep"));
		} finally {
			chmodSync(fake, 0o644);
		}
	});

	it("skips missing candidates", () => {
		setEnv("TMPDIR", join(root, "no-such-dir-pyc"));
		setEnv("TEMP", join(root, "real"));
		expect(tempDir()).toBe(join(root, "real"));
	});

	it("skips unusable candidates without permissions", () => {
		const locked = join(root, "locked");
		mkdirSync(locked);
		chmodSync(locked, 0o000);
		setEnv("TMPDIR", locked);
		setEnv("TEMP", join(root, "real"));
		try {
			expect(tempDir()).toBe(join(root, "real"));
		} finally {
			chmodSync(locked, 0o755);
		}
	});

	it("falls back to /tmp with no env candidates", () => {
		setEnv("TMPDIR", undefined);
		setEnv("TEMP", undefined);
		setEnv("TMP", undefined);
		expect(tempDir()).toBe("/tmp");
	});

	it("uses TMP when TMPDIR and TEMP are unset", () => {
		setEnv("TMPDIR", undefined);
		setEnv("TEMP", undefined);
		setEnv("TMP", join(root, "real"));
		expect(tempDir()).toBe(join(root, "real"));
	});
});
