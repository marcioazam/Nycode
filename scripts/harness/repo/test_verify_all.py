"""Tests for verify-all.sh: each mode runs in a throwaway git repo where every check is a stub that logs its call."""

import hashlib
import json
import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
CHECK = "node scripts/biome-check.mjs --write && npm run lint"
# Logs "<name> <args>" and fails with 7 when <name> is listed in $FAIL. `node -p` reaches the real node: the script
# reads package.json with it.
STUB = """#!/bin/sh
{passthrough}echo "{name}${{*:+ $*}}" >> "$CALLS"
case " $FAIL " in *" {name} "*) exit 7 ;; esac
"""
NODE_PASSTHROUGH = 'if [ "$1" = -p ]; then exec "$REAL_NODE" "$@"; fi\n'
CHECK_CALLS = ["node scripts/biome-check.mjs", "npm run lint"]
MODEL_DATA = "packages/ai/src/providers/data"
# Stands in for scripts/ci/ts-coverage/ts_diff_coverage.py: logs its call next to the other stubs' (the coverage run
# gets an empty environment, so the log path comes from the script's own location); `packages` lists $TS_PACKAGES.
TS_TOOL = "scripts/ci/ts-coverage/ts_diff_coverage.py"
TS_STUB = """import os
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[3]
if sys.argv[1] == "packages":
    print(os.environ.get("TS_PACKAGES", ""))
    sys.exit(0)
with (root.parent / "calls.log").open("a") as log:
    log.write("ts_diff_coverage " + " ".join(sys.argv[1:]) + "\\n")
if sys.argv[1] == "gate" and (root.parent / "gate-fails").exists():
    sys.exit(7)
"""
# Hermetic git: the CI gates run with a throwaway HOME (no identity), and a developer's global config (signing, hooks)
# must not leak in either.
GIT_ENV = {
    "GIT_CONFIG_GLOBAL": os.devnull,
    "GIT_CONFIG_NOSYSTEM": "1",
    "GIT_AUTHOR_NAME": "t",
    "GIT_AUTHOR_EMAIL": "t@example.invalid",
    "GIT_COMMITTER_NAME": "t",
    "GIT_COMMITTER_EMAIL": "t@example.invalid",
}


def git(repo: Path, *args: str) -> None:
    subprocess.run(
        ["git", *args],
        cwd=repo,
        check=True,
        capture_output=True,
        env={**os.environ, **GIT_ENV},
    )


class VerifyAll(unittest.TestCase):
    def setUp(self) -> None:
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.tmp = Path(tmp.name)
        self.repo = self.tmp / "repo"
        self.calls = self.tmp / "calls.log"
        self.env = {
            **os.environ,
            **GIT_ENV,
            "PATH": f"{self.tmp / 'bin'}:{os.environ['PATH']}",
            "CALLS": str(self.calls),
            "REAL_NODE": shutil.which("node") or "node",
            "FAIL": "",
            "BASE_SHA": "",
        }
        self.write(
            "scripts/harness/repo/verify-all.sh", (HERE / "verify-all.sh").read_text()
        )
        self.write(
            "scripts/ci/changed-files.sh",
            (ROOT / "scripts/ci/changed-files.sh").read_text(),
        )
        self.write("package.json", json.dumps({"scripts": {"check": CHECK}}))
        self.write(TS_TOOL, TS_STUB)
        requirements = self.write("scripts/ci/requirements-ci.txt", "diff-cover==0\n")
        venv = f"venv-{hashlib.sha256(requirements.read_bytes()).hexdigest()[:16]}"
        self.env["CI_LOCAL_CACHE"] = str(self.tmp / "cache")
        self.stub(self.tmp / "cache" / venv / "bin/diff-cover", "diff-cover")
        self.write(".gitignore", "node_modules/\n")
        for path, name in [
            ("scripts/check-leaks.sh", "check-leaks.sh"),
            ("scripts/ci/local.sh", "local.sh"),
            ("test.sh", "test.sh"),
            ("node_modules/.bin/biome", "biome"),
        ]:
            self.stub(self.repo / path, name)
        self.stub(self.tmp / "bin/npm", "npm")
        self.stub(self.tmp / "bin/node", "node", NODE_PASSTHROUGH)
        # The gitignored model data that tsc needs (npm run hydrate:model-data in a real checkout).
        (self.repo / MODEL_DATA).mkdir(parents=True)
        git(self.repo, "init", "-q", "-b", "main")
        git(self.repo, "add", ".")
        git(self.repo, "commit", "-q", "-m", "base")

    def write(self, rel: str, text: str) -> Path:
        path = self.repo / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text)
        return path

    def stub(self, path: Path, name: str, passthrough: str = "") -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(STUB.format(name=name, passthrough=passthrough))
        path.chmod(0o755)

    def commit(self, rel: str) -> str:
        self.write(rel, "x\n")
        git(self.repo, "add", rel)
        git(self.repo, "commit", "-q", "-m", rel)
        return subprocess.run(
            ["git", "rev-parse", "HEAD~1"],
            cwd=self.repo,
            check=True,
            capture_output=True,
            text=True,
        ).stdout.strip()

    def run_mode(self, *args: str, **env: str) -> subprocess.CompletedProcess[str]:
        return subprocess.run(
            ["bash", "scripts/harness/repo/verify-all.sh", *args],
            check=False,
            cwd=self.repo,
            env={**self.env, **env},
            capture_output=True,
            text=True,
        )

    def logged(self) -> list[str]:
        return self.calls.read_text().splitlines() if self.calls.exists() else []

    def test_usage_error_exits_2_before_any_step(self) -> None:
        for args in [(), ("fastt",), ("fast", "extra")]:
            with self.subTest(args=args):
                result = self.run_mode(*args)
                self.assertEqual(result.returncode, 2)
                self.assertIn("usage:", result.stderr)
                self.assertEqual(self.logged(), [])

    def test_fast_without_staged_files_skips_the_file_checks(self) -> None:
        result = self.run_mode("fast")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(
            self.logged(), ["node scripts/checks/check-lockfile-commit.mjs"]
        )
        self.assertIn("skipped leaks (nothing staged)", result.stdout)
        self.assertIn("skipped biome (nothing staged)", result.stdout)
        self.assertNotIn("passed leaks", result.stdout)

    def test_fast_checks_the_staged_files_and_never_restages(self) -> None:
        self.write("src/a.ts", "export const a = 1;\n")
        self.write("notes.md", "n\n")
        git(self.repo, "add", "src/a.ts", "notes.md")
        # An unstaged edit on top of the staged one must stay unstaged.
        self.write("src/a.ts", "export const a = 2;\n")
        result = self.run_mode("fast")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(
            self.logged(),
            [
                "node scripts/checks/check-lockfile-commit.mjs",
                "check-leaks.sh --staged notes.md src/a.ts",
                "biome check --error-on-warnings --no-errors-on-unmatched -- src/a.ts",
            ],
        )
        self.assertIn("verify-all fast: ok (3 passed, 0 skipped)", result.stdout)
        unstaged = subprocess.run(
            ["git", "diff", "--name-only"],
            cwd=self.repo,
            check=True,
            capture_output=True,
            text=True,
        ).stdout
        self.assertEqual(unstaged, "src/a.ts\n")

    def test_fast_skips_biome_without_code_files(self) -> None:
        self.write("notes.md", "n\n")
        git(self.repo, "add", "notes.md")
        result = self.run_mode("fast")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("skipped biome (no staged JS, TS or JSON file)", result.stdout)
        self.assertNotIn("biome check", "\n".join(self.logged()))

    def test_fast_stops_at_the_first_failed_step(self) -> None:
        self.write("src/a.ts", "export const a = 1;\n")
        git(self.repo, "add", "src/a.ts")
        result = self.run_mode("fast", FAIL="check-leaks.sh")
        self.assertEqual(result.returncode, 1)
        self.assertIn("failed leaks (exit 7", result.stderr)
        self.assertNotIn("biome check", "\n".join(self.logged()))
        self.assertNotIn(": ok (", result.stdout)

    def test_check_runs_the_package_chain_without_write(self) -> None:
        result = self.run_mode("check")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.logged(), CHECK_CALLS)

    def test_check_fails_closed_when_the_chain_changes(self) -> None:
        self.write(
            "package.json",
            json.dumps({"scripts": {"check": "biome check --write . && npm run lint"}}),
        )
        result = self.run_mode("check")
        self.assertEqual(result.returncode, 1)
        self.assertIn("update check_readonly", result.stderr)
        self.assertEqual(self.logged(), [])

    def test_check_names_the_missing_model_data(self) -> None:
        (self.repo / MODEL_DATA).rmdir()
        result = self.run_mode("check")
        self.assertEqual(result.returncode, 1)
        self.assertIn(
            f"{MODEL_DATA} is missing; run npm run hydrate:model-data", result.stderr
        )
        self.assertEqual(self.logged(), [])

    def test_pr_runs_check_then_the_gates(self) -> None:
        result = self.run_mode("pr")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.logged(), [*CHECK_CALLS, "local.sh"])
        self.assertIn("skipped p2-check (no apps/p2)", result.stdout)
        self.assertNotIn("test.sh", "\n".join(self.logged()))

    def test_pr_checks_p2_only_when_the_change_reaches_it(self) -> None:
        self.commit("apps/p2/package.json")
        for rel, expected in [("packages/x/src/a.ts", True), ("docs/a.md", False)]:
            with self.subTest(rel=rel):
                self.calls.unlink(missing_ok=True)
                base = self.commit(rel)
                result = self.run_mode("pr", BASE_SHA=base)
                self.assertEqual(result.returncode, 0, result.stderr)
                p2 = "npm --prefix apps/p2 run check"
                self.assertEqual(
                    self.logged(),
                    [*CHECK_CALLS, *([p2] if expected else []), "local.sh"],
                )

    def test_pr_does_not_run_the_gates_after_a_failed_check(self) -> None:
        result = self.run_mode("pr", FAIL="npm")
        self.assertEqual(result.returncode, 1)
        self.assertIn("failed check", result.stderr)
        self.assertNotIn("local.sh", "\n".join(self.logged()))

    def test_full_adds_mutation_build_tests_and_e2e(self) -> None:
        result = self.run_mode("full")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(
            self.logged(),
            [
                *CHECK_CALLS,
                "local.sh --mutation",
                "npm run build:offline",
                "test.sh",
                "npm run test:e2e",
            ],
        )
        self.assertIn("verify-all full: ok (5 passed, 2 skipped)", result.stdout)
        self.assertIn(
            "skipped ts-coverage (no first-party TypeScript source", result.stdout
        )

    def test_pr_and_full_run_the_same_ts_coverage_gate_for_the_changed_packages(
        self,
    ) -> None:
        base = self.commit("packages/x/src/a.ts")
        run_and_gate = [f"ts_diff_coverage {c}" for c in ("run x y", "gate x y")]
        for mode, others in [
            ("pr", ["local.sh", "npm run build:offline"]),
            ("full", ["local.sh --mutation", "npm run build:offline"]),
        ]:
            with self.subTest(mode=mode):
                self.calls.unlink(missing_ok=True)
                result = self.run_mode(mode, BASE_SHA=base, TS_PACKAGES="x\ny")
                self.assertEqual(result.returncode, 0, result.stderr)
                expected = [*CHECK_CALLS, *others, *run_and_gate]
                self.assertEqual(
                    self.logged(),
                    [
                        *expected,
                        *(["test.sh", "npm run test:e2e"] if mode == "full" else []),
                    ],
                )
                self.assertIn("passed ts-coverage", result.stdout)

    def test_a_failed_ts_coverage_gate_fails_the_run_before_the_tests(self) -> None:
        base = self.commit("packages/x/src/a.ts")
        (self.tmp / "gate-fails").write_text("")
        result = self.run_mode("full", BASE_SHA=base, TS_PACKAGES="x")
        self.assertEqual(result.returncode, 1)
        self.assertIn("failed ts-coverage (exit 7", result.stderr)
        self.assertNotIn("test.sh", "\n".join(self.logged()))

    def test_ts_coverage_needs_the_diff_cover_venv(self) -> None:
        base = self.commit("packages/x/src/a.ts")
        result = self.run_mode(
            "pr", BASE_SHA=base, TS_PACKAGES="x", CI_LOCAL_CACHE=str(self.tmp / "none")
        )
        self.assertEqual(result.returncode, 1)
        self.assertIn("diff-cover is missing", result.stderr)


if __name__ == "__main__":
    unittest.main()
