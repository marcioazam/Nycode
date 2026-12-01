"""Tests for git_guard.py: which git calls the repo hook denies, and that everything else passes."""

import importlib.util
import io
import json
import subprocess
import sys
import unittest
from pathlib import Path
from unittest import mock

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("git_guard", HERE / "git_guard.py")
assert spec is not None and spec.loader is not None
guard = importlib.util.module_from_spec(spec)
spec.loader.exec_module(guard)


TEST_CWD = "/home/dev/source/nycode"


def bash(command: str, cwd: str = TEST_CWD) -> dict[str, object]:
    return {"tool_name": "Bash", "cwd": cwd, "tool_input": {"command": command}}


class Decide(unittest.TestCase):
    def test_denies_forbidden_calls(self) -> None:
        for command in [
            "git add -A",
            "git add .",
            "git add --all",
            "git add -u",
            "git -C packages/tui add -- .",
            "git stash",
            "git stash push -m wip",
            "git stash pop",
            "git reset --hard HEAD~1",
            "git checkout .",
            "git checkout -- .",
            "git restore .",
            "git restore --worktree .",
            "git restore -W .",
            "git restore --staged --worktree .",
            "git restore -SW .",
            "git restore --staged -W .",
            "git clean -fd",
            "git clean --force",
            "git commit -am 'msg'",
            "git commit --all -m msg",
            "git commit --no-verify -m msg",
            "npm run check && git add -A && git commit -m x",
            "GIT_AUTHOR_NAME=x /usr/bin/git add .",
            "git -c core.quotepath=off stash",
            # spellings git accepts beyond the canonical ones (plan-reviewer, 2026-11-26)
            "git add -Af",
            "git add --al",
            "git add ./",
            "git add :/",
            "git add packages/..",
            "git checkout -- ./",
            "git checkout -f main",
            "git switch --discard-changes main",
            "git restore -s HEAD -- .",
            "git clean --for -d",
            "git reset --har",
            "git commit -n -m msg",
            "git commit --no-v -m msg",
            "git push --force",
            "git push -f origin feat/x",
            "git push --force-with-lease origin feat/x",
            "git push origin +feat/x",
            "git commit -am '-n'",
            "git commit -m msg -a",
            # plan-reviewer round 3, 2026-11-26
            "git add -A -n --no-dry-run",
            "git clean -f -n --no-dry-run",
            "git add --pathspec-from-file=f",
            "git restore --pathspec-from-file f",
            "git checkout --pathspec-from-file=-",
            "git commit --pathspec-from-file=f",
            "git commit .",
            "git commit -- .",
            "git commit :/",
            "git commit --mes x -a",
            "git commit -m -- -a",
            "git commit --dry-run --no-dry-run -a",
            # plan-reviewer round 4, 2026-11-26
            "git add /home/dev/source/nycode",
            "git add /home/dev/source/nycode/",
            "git restore -- /home/dev/source/nycode",
            "git checkout -- /home/dev/source/nycode",
            "git commit -m x /home/dev/source/nycode",
            "git add /home/dev",
            "git add -u .",
        ]:
            with self.subTest(command=command):
                self.assertIsNotNone(guard.decide(bash(command)))

    def test_allows_safe_calls(self) -> None:
        for command in [
            "git add packages/tui/src/tui.ts docs/README.md",
            "git status --short",
            "git stash list",
            "git stash show -p",
            "git reset HEAD packages/tui/src/tui.ts",
            "git checkout -b feat/x",
            "git restore --staged packages/tui/src/tui.ts",
            "git restore --staged .",
            "git restore -S .",
            "git restore --staged -- .",
            "git restore --stag .",
            "git clean -n",
            "git clean -fn",
            "git add -A --dry-run",
            "git add -An",
            "git add ./packages/tui",
            "git commit -m 'fix -a flag parsing'",
            "git commit -m'-a'",
            # option values in the next word are data (plan-reviewer round 2, 2026-11-26)
            "git commit -m '-a'",
            "git commit -m -n",
            "git commit -F -a",
            "git commit --message -a",
            "git checkout -b -f",
            "git push -o -f origin feat/x",
            "git clean -e -f -n",
            "git commit --amend --no-edit",
            # plan-reviewer round 3, 2026-11-26
            "git add -A --no-dry-run --dry-run",
            "git commit --mes -a",
            "git commit --fixup HEAD~1 -m x",
            "git add -- -A",
            "git add -- -u",
            "git commit --dry-run -a",
            "git commit --dry-run --all",
            "git commit -m msg -- packages/tui/src/tui.ts",
            # plan-reviewer round 4, 2026-11-26
            "git add /home/dev/source/nycode/packages/tui/src/tui.ts",
            "git add -u packages/tui/src/tui.ts",
            "git add -A packages/tui",
            "git reset --soft HEAD~1",
            "git switch -c feat/x",
            "git push -u origin feat/x",
            "git push --follow-tags origin main",
            "echo git add -A",
            "rg 'git stash' AGENTS.md",
            "git",
            "",
            "echo 'unterminated",
        ]:
            with self.subTest(command=command):
                self.assertIsNone(guard.decide(bash(command)))

    def test_subdirectory_cwd(self) -> None:
        # plan-reviewer round 4, 2026-11-26: `..` from a subdirectory covers the working tree
        payload = bash("git add ..", cwd="/home/dev/source/nycode/packages")
        self.assertIsNotNone(guard.decide(payload))

    def test_ignores_other_payloads(self) -> None:
        self.assertIsNone(
            guard.decide({"tool_name": "Edit", "tool_input": {"command": "git add -A"}})
        )
        self.assertIsNone(
            guard.decide({"tool_name": "Bash", "tool_input": "git add -A"})
        )
        self.assertIsNone(
            guard.decide({"tool_name": "Bash", "tool_input": {"command": 3}})
        )
        self.assertIsNone(guard.decide(["not", "a", "dict"]))

    def test_reason_names_the_rule(self) -> None:
        reason = guard.decide(bash("git stash"))
        assert reason is not None
        self.assertIn("AGENTS.md", reason)
        self.assertIn("stash", reason)


class Main(unittest.TestCase):
    def run_main(self, stdin: str) -> str:
        out = io.StringIO()
        with (
            mock.patch.object(sys, "stdin", io.StringIO(stdin)),
            mock.patch.object(sys, "stdout", out),
        ):
            self.assertEqual(guard.main(), 0)
        return out.getvalue()

    def test_deny_json(self) -> None:
        output = json.loads(self.run_main(json.dumps(bash("git add -A"))))
        hook = output["hookSpecificOutput"]
        self.assertEqual(hook["hookEventName"], "PreToolUse")
        self.assertEqual(hook["permissionDecision"], "deny")

    def test_allow_prints_nothing(self) -> None:
        self.assertEqual(self.run_main(json.dumps(bash("git status"))), "")

    def test_bad_json_is_allowed(self) -> None:
        self.assertEqual(self.run_main("{not json"), "")

    def test_runs_as_a_script(self) -> None:
        result = subprocess.run(
            [sys.executable, str(HERE / "git_guard.py")],
            input=json.dumps(bash("git stash")),
            capture_output=True,
            text=True,
            check=True,
        )
        self.assertIn('"deny"', result.stdout)


if __name__ == "__main__":
    unittest.main()
