import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");

function run(cwd, args, env = process.env, input = "") {
	return spawnSync(args[0], args.slice(1), { cwd, env, input, encoding: "utf8" });
}

function gitEnv(extra = {}) {
	return {
		...process.env,
		GIT_CONFIG_GLOBAL: "/dev/null",
		GIT_CONFIG_NOSYSTEM: "1",
		...extra,
	};
}

function git(cwd, args) {
	const result = run(cwd, ["git", "-c", "user.name=t", "-c", "user.email=t@t", ...args], gitEnv());
	assert.equal(result.status, 0, result.stderr);
	return result.stdout;
}

function setupRepo(npmBody = "") {
	const repo = mkdtempSync(join(tmpdir(), "pre-commit-stdin-"));
	git(repo, ["init", "-q"]);
	mkdirSync(join(repo, "scripts/harness/repo"), { recursive: true });
	mkdirSync(join(repo, "scripts/checks"), { recursive: true });
	mkdirSync(join(repo, ".husky"));
	for (const file of [".husky/pre-commit", "scripts/harness/repo/pre-commit.sh"]) {
		copyFileSync(join(root, file), join(repo, file));
	}
	writeFileSync(join(repo, "scripts/checks/check-lockfile-commit.mjs"), "");
	writeFileSync(join(repo, "scripts/check-leaks.sh"), "cat >/dev/null\n");

	// Stub node and npm: both drain stdin, as a misbehaving child would.
	const bin = join(repo, "bin");
	mkdirSync(bin);
	writeFileSync(join(bin, "node"), `#!/bin/sh\ncat >/dev/null\necho "node $*" >> "${repo}/calls.log"\n`);
	chmodSync(join(bin, "node"), 0o755);
	writeFileSync(join(bin, "npm"), `#!/bin/sh\ncat >/dev/null\necho "npm $*" >> "${repo}/calls.log"\n${npmBody}`);
	chmodSync(join(bin, "npm"), 0o755);

	return { repo, env: gitEnv({ PATH: `${bin}:${process.env.PATH}` }) };
}

test("pre-commit hook still runs every gate when a child reads stdin", () => {
	const { repo, env } = setupRepo();
	try {
		writeFileSync(join(repo, "a.txt"), "x\n");
		git(repo, ["add", "a.txt", "scripts", ".husky"]);

		const result = run(repo, ["sh", ".husky/pre-commit"], env, "stdin payload\n");

		assert.equal(result.status, 0, result.stderr);
		assert.match(result.stdout, /All pre-commit checks passed\./);
		assert.match(readFileSync(join(repo, "calls.log"), "utf8"), /npm run check/);
	} finally {
		rmSync(repo, { recursive: true });
	}
});

test("pre-commit leaves unstaged hunks out of the index", () => {
	const { repo, env } = setupRepo();
	try {
		writeFileSync(join(repo, "a.txt"), "staged\n");
		git(repo, ["add", "a.txt"]);
		writeFileSync(join(repo, "a.txt"), "staged\nunstaged\n");

		const result = run(repo, ["sh", ".husky/pre-commit"], env);

		assert.equal(result.status, 0, result.stderr);
		assert.equal(git(repo, ["show", ":a.txt"]), "staged\n");
	} finally {
		rmSync(repo, { recursive: true });
	}
});

test("pre-commit aborts without restaging when checks rewrite a partially staged file", () => {
	const { repo, env } = setupRepo("printf 'rewritten\\n' > a.txt\nprintf 'reformatted\\n' > c.txt\n");
	try {
		writeFileSync(join(repo, "a.txt"), "staged\n");
		writeFileSync(join(repo, "c.txt"), "clean\n");
		git(repo, ["add", "a.txt", "c.txt"]);
		writeFileSync(join(repo, "a.txt"), "staged\nunstaged\n");
		const before = git(repo, ["diff", "--cached"]);

		const result = run(repo, ["sh", ".husky/pre-commit"], env);

		assert.equal(result.status, 1, result.stderr);
		assert.match(result.stderr, /a\.txt/);
		assert.equal(git(repo, ["diff", "--cached"]), before);
	} finally {
		rmSync(repo, { recursive: true });
	}
});

test("pre-commit restages a fully staged file rewritten by checks", () => {
	const { repo, env } = setupRepo("printf 'after\\n' > a.txt\n");
	try {
		writeFileSync(join(repo, "a.txt"), "before\n");
		git(repo, ["add", "a.txt"]);

		const result = run(repo, ["sh", ".husky/pre-commit"], env);

		assert.equal(result.status, 0, result.stderr);
		assert.equal(git(repo, ["show", ":a.txt"]), "after\n");
	} finally {
		rmSync(repo, { recursive: true });
	}
});

test("pre-commit does not restage a file removed from the index with git rm --cached", () => {
	const { repo, env } = setupRepo();
	try {
		writeFileSync(join(repo, "b.txt"), "keep on disk\n");
		git(repo, ["add", "b.txt"]);
		git(repo, ["commit", "-qm", "init"]);
		git(repo, ["rm", "--cached", "b.txt"]);

		const result = run(repo, ["sh", ".husky/pre-commit"], env);

		assert.equal(result.status, 0, result.stderr);
		assert.equal(git(repo, ["ls-files", "--cached", "b.txt"]), "");
	} finally {
		rmSync(repo, { recursive: true });
	}
});

test("pre-commit restages a name with glob characters literally", () => {
	const { repo, env } = setupRepo();
	try {
		writeFileSync(join(repo, "a1.txt"), "base\n");
		git(repo, ["add", "a1.txt"]);
		git(repo, ["commit", "-qm", "init"]);
		writeFileSync(join(repo, "a1.txt"), "base\nunstaged\n");
		writeFileSync(join(repo, "a[1].txt"), "x\n");
		git(repo, ["--literal-pathspecs", "add", "--", "a[1].txt"]);

		const result = run(repo, ["sh", ".husky/pre-commit"], env);

		assert.equal(result.status, 0, result.stderr);
		assert.equal(git(repo, ["show", ":a1.txt"]), "base\n");
	} finally {
		rmSync(repo, { recursive: true });
	}
});
