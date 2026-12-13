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

// A throwaway repo with the real hooks and verify-all.sh; every check they reach is a stub that drains stdin, as a
// misbehaving child would, and logs its call.
function hookRepo() {
	const repo = mkdtempSync(join(tmpdir(), "git-hooks-"));
	run(repo, ["git", "init", "-q"]);
	for (const file of [
		".husky/pre-commit",
		".husky/pre-push",
		"scripts/harness/repo/verify-all.sh",
		"scripts/ci/changed-files.sh",
	]) {
		mkdirSync(dirname(join(repo, file)), { recursive: true });
		copyFileSync(join(root, file), join(repo, file));
	}
	writeFileSync(join(repo, "package.json"), JSON.stringify({ scripts: { check: "node scripts/biome-check.mjs --write" } }));
	// The coverage gate's package listing: a repo without commits has no change to list, so it prints nothing.
	mkdirSync(join(repo, "scripts/ci/ts-coverage"), { recursive: true });
	writeFileSync(join(repo, "scripts/ci/ts-coverage/ts_diff_coverage.py"), "");
	// The gitignored model data that tsc needs (npm run hydrate:model-data in a real checkout).
	mkdirSync(join(repo, "packages/ai/src/providers/data"), { recursive: true });
	const bin = join(repo, "bin");
	for (const stub of ["bin/npm", "scripts/check-leaks.sh", "scripts/ci/local.sh", "node_modules/.bin/biome"]) {
		const name = stub.split("/").pop();
		mkdirSync(dirname(join(repo, stub)), { recursive: true });
		writeFileSync(join(repo, stub), `#!/bin/sh\ncat >/dev/null\necho "${name} $*" >> "${repo}/calls.log"\n`);
		chmodSync(join(repo, stub), 0o755);
	}
	// `node -p` reads package.json for verify-all.sh's check mode, so the node stub passes that call through.
	writeFileSync(
		join(bin, "node"),
		`#!/bin/sh\n[ "$1" = -p ] && exec "${process.execPath}" "$@"\ncat >/dev/null\necho "node $*" >> "${repo}/calls.log"\n`,
	);
	chmodSync(join(bin, "node"), 0o755);
	// git-lfs logs the stdin it gets: git's ref lines must reach it.
	writeFileSync(join(bin, "git-lfs"), `#!/bin/sh\necho "git-lfs $*" >> "${repo}/calls.log"\ncat >> "${repo}/calls.log"\n`);
	chmodSync(join(bin, "git-lfs"), 0o755);
	const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, BASE_SHA: "" };
	return { repo, env, calls: () => readFileSync(join(repo, "calls.log"), "utf8") };
}

test("pre-commit hook runs verify-all fast to the end when a child reads stdin", () => {
	const { repo, env, calls } = hookRepo();
	try {
		writeFileSync(join(repo, "a.ts"), "export const a = 1;\n");
		run(repo, ["git", "add", "a.ts"]);
		const result = run(repo, ["sh", ".husky/pre-commit"], env, "stdin payload\n");

		assert.equal(result.status, 0, result.stderr);
		assert.match(result.stdout, /verify-all fast: ok \(3 passed, 0 skipped\)/);
		assert.match(calls(), /check-leaks\.sh --staged a\.ts\nbiome check .*-- a\.ts\n$/);
	} finally {
		rmSync(repo, { recursive: true });
	}
});

test("pre-push hook runs verify-all pr, then hands git's ref lines to git lfs pre-push", () => {
	const { repo, env, calls } = hookRepo();
	try {
		const refs = "refs/heads/x 1111 refs/heads/x 0000\n";
		const result = run(repo, ["sh", ".husky/pre-push", "origin", "git@example.invalid:r.git"], env, refs);

		assert.equal(result.status, 0, result.stderr);
		assert.match(result.stdout, /verify-all pr: ok /);
		assert.match(
			calls(),
			/node scripts\/biome-check\.mjs\nlocal\.sh \ngit-lfs pre-push origin git@example\.invalid:r\.git\nrefs\/heads\/x 1111 refs\/heads\/x 0000\n$/,
		);
	} finally {
		rmSync(repo, { recursive: true });
	}
});

test("pre-push hook stops before git lfs when verify-all fails", () => {
	const { repo, env, calls } = hookRepo();
	try {
		writeFileSync(join(repo, "scripts/ci/local.sh"), "#!/bin/sh\nexit 1\n");
		const result = run(repo, ["sh", ".husky/pre-push", "origin", "url"], env, "");

		assert.notEqual(result.status, 0);
		assert.match(result.stderr, /verify-all pr: failed ci-gates/);
		assert.doesNotMatch(calls(), /git-lfs/);
	} finally {
		rmSync(repo, { recursive: true });
	}
});
