import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { checkBash } from "../../../src/core/permissions/guard/bash/rules.ts";
import { nativeRealpath } from "../../../src/core/permissions/guard/py-path.ts";
import {
	canonicalizePathForGuard,
	checkRead,
	isReadDenied,
	readDenied,
} from "../../../src/core/permissions/guard/rules/read.ts";

let tempDir: string;
const savedHome = process.env.HOME;

beforeEach(() => {
	tempDir = mkdtempSync(path.join(tmpdir(), "nycode-guard-fd-case-"));
});

afterEach(() => {
	rmSync(tempDir, { recursive: true, force: true });
	if (savedHome === undefined) delete process.env.HOME;
	else process.env.HOME = savedHome;
});

describe("guard fd/fdfind -x/-X indirection (Achado 01)", () => {
	it("blocks secret reads and destructive subcommands wrapped in fd / fdfind exec flags", () => {
		const blockedCases = [
			"fd -x cat .env",
			"fd .env -x cat",
			"fd id_rsa ~/.ssh -x cat {}",
			"fd --exec rm -rf {}",
			"fd -X rm -rf /",
			'fdfind -X sh -c "cat .env"',
			"fd -Hx cat .env",
			"fd --search-path ~/.ssh id_rsa --exec-batch head {}",
		];

		for (const cmd of blockedCases) {
			const findings = checkBash(cmd, tempDir);
			expect(
				findings.some((f) => f[0] === "deny"),
				`expected deny for: ${cmd}, got ${JSON.stringify(findings)}`,
			).toBe(true);
		}
	});

	it("allows benign fd -x commands targeting non-secret project files", () => {
		const findings = checkBash("fd -e ts src -x wc -l {}", tempDir);
		expect(findings).toEqual([]);
	});
});

describe("guard case-insensitive canonicalization and nativeRealpath (Achado 01)", () => {
	it("denies .ENV and .Env.local across all platforms while keeping .ENV.EXAMPLE allowed", () => {
		for (const platform of ["linux", "darwin", "win32"] as const) {
			expect(readDenied(path.join(tempDir, ".ENV"), platform)).toBe(true);
			expect(readDenied(path.join(tempDir, ".Env.local"), platform)).toBe(true);
			expect(readDenied(path.join(tempDir, ".ENV.EXAMPLE"), platform)).toBe(false);
		}
	});

	it("folds secret directory and credential filenames on darwin/win32 while preserving case sensitivity on linux", () => {
		const fakeHome = path.join(tempDir, "home");
		mkdirSync(fakeHome, { recursive: true });
		process.env.HOME = fakeHome;

		const upperSsh = path.join(fakeHome, ".SSH", "id_rsa");
		const upperAws = path.join(fakeHome, ".AWS", "CREDENTIALS");
		const upperClaude = path.join(fakeHome, ".CLAUDE", ".CREDENTIALS.JSON");

		for (const platform of ["darwin", "win32"] as const) {
			expect(checkRead(upperSsh, tempDir, platform).some((f) => f[0] === "deny")).toBe(true);
			expect(isReadDenied(upperAws, platform)).toBe(true);
			expect(readDenied(upperClaude, platform)).toBe(true);
		}

		// On case-sensitive Linux, uppercase non-.env paths remain distinct from lowercase secret paths.
		expect(checkRead(upperSsh, tempDir, "linux")).toEqual([]);
		expect(isReadDenied(upperAws, "linux")).toBe(false);
		expect(readDenied(upperClaude, "linux")).toBe(false);
	});

	it("resolves symlinked ancestor directories for non-existent child paths via nativeRealpath", () => {
		const fakeHome = path.join(tempDir, "home");
		const realSsh = path.join(fakeHome, ".ssh");
		mkdirSync(realSsh, { recursive: true });
		process.env.HOME = fakeHome;

		const linkDir = path.join(tempDir, "ssh-link");
		symlinkSync(realSsh, linkDir);

		const futureChild = path.join(linkDir, "id_ed25519_future");
		const expectedResolved = path.join(realpathSync.native(realSsh), "id_ed25519_future");
		expect(nativeRealpath(futureChild)).toBe(expectedResolved);
		expect(canonicalizePathForGuard(futureChild, "darwin")).toBe(expectedResolved.toLowerCase());
		expect(checkRead(futureChild, tempDir, "linux").some((f) => f[0] === "deny")).toBe(true);
	});

	it("blocks secret files referenced through symlinks even when accessed with case-folded names on darwin", () => {
		const secretDir = path.join(tempDir, "vault");
		mkdirSync(secretDir, { recursive: true });
		const realEnv = path.join(secretDir, ".env");
		writeFileSync(realEnv, "SECRET=1\n");
		const linkFile = path.join(tempDir, "SAFE_LINK");
		symlinkSync(realEnv, linkFile);

		expect(checkRead(linkFile, tempDir, "darwin").some((f) => f[0] === "deny")).toBe(true);
		expect(checkRead(linkFile, tempDir, "linux").some((f) => f[0] === "deny")).toBe(true);
	});
});
