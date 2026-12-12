"""Tests for ts_diff_coverage.py: a fixture repo whose change is untested fails the gate, a tested one passes."""

import json
import os
import subprocess
import sys
from pathlib import Path

import pytest

SCRIPT = Path(__file__).with_name("ts_diff_coverage.py")
OLD = "export function old(): number {\n\treturn 1;\n}\n"
NEW = (
    OLD
    + "export function added(x: number): number {\n\tif (x > 1) {\n\t\treturn x;\n\t}\n\treturn 0;\n}\n"
)
NEW_LINES = (5, 6, 8)  # the lines of `added` a V8 report lists


def run(cmd: list[str], cwd: Path, **env: str) -> subprocess.CompletedProcess[str]:
    ident = {
        "GIT_AUTHOR_NAME": "t",
        "GIT_AUTHOR_EMAIL": "t@t",
        "GIT_COMMITTER_NAME": "t",
        "GIT_COMMITTER_EMAIL": "t@t",
    }
    full = {k: v for k, v in os.environ.items() if k != "GITHUB_HEAD_REF"} | ident | env
    return subprocess.run(
        cmd, check=False, cwd=cwd, env=full, capture_output=True, text=True
    )


def commit(repo: Path, files: dict[str, str], message: str) -> str:
    for name, text in files.items():
        path = repo / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text)
    run(["git", "add", "-A"], repo)
    run(["git", "commit", "-qm", message], repo)
    return run(["git", "rev-parse", "HEAD"], repo).stdout.strip()


@pytest.fixture
def repo(tmp_path: Path) -> Path:
    run(["git", "init", "-q", "-b", "main"], tmp_path)
    (tmp_path / ".gitignore").write_text("out/\n")
    commit(
        tmp_path,
        {"packages/demo/src/a.ts": OLD, "packages/demo/package.json": "{}"},
        "base",
    )
    return tmp_path


def write_lcov(repo: Path, hits: int, path: str = "src/a.ts") -> None:
    lcov = repo / "out" / "demo" / "lcov.info"
    lcov.parent.mkdir(parents=True, exist_ok=True)
    das = "".join(f"DA:{n},{hits}\n" for n in NEW_LINES)
    lcov.write_text(f"TN:\nSF:{path}\nDA:2,1\n{das}end_of_record\n")


def gate(repo: Path, base: str, **env: str) -> subprocess.CompletedProcess[str]:
    return run(
        [sys.executable, str(SCRIPT), "--base", base, "--out", "out", "gate"],
        repo,
        **env,
    )


def test_untested_change_fails_and_tested_change_passes(repo: Path) -> None:
    base = run(["git", "rev-parse", "HEAD"], repo).stdout.strip()
    commit(repo, {"packages/demo/src/a.ts": NEW}, "add a function")
    write_lcov(repo, hits=0)
    red = gate(repo, base)
    assert red.returncode != 0, red.stdout
    write_lcov(repo, hits=3)
    green = gate(repo, base)
    assert green.returncode == 0, green.stdout + green.stderr
    assert "100%" in green.stdout


def test_a_new_file_no_test_loads_counts_as_uncovered(repo: Path) -> None:
    base = run(["git", "rev-parse", "HEAD"], repo).stdout.strip()
    commit(
        repo, {"packages/demo/src/b.ts": "// header\n" + NEW}, "add an untested file"
    )
    write_lcov(repo, hits=3, path="src/a.ts")
    result = gate(repo, base)
    assert result.returncode != 0, result.stdout
    assert "no test loads it" in result.stdout


def test_an_upstream_sync_head_reports_without_failing(repo: Path) -> None:
    base = run(["git", "rev-parse", "HEAD"], repo).stdout.strip()
    commit(repo, {"packages/demo/src/a.ts": NEW}, "add a function")
    write_lcov(repo, hits=0)
    result = gate(repo, base, GITHUB_HEAD_REF="sync/upstream-2026-12-12")
    assert result.returncode == 0, result.stdout
    assert "report only" in result.stdout
    assert "0%" in result.stdout


def test_a_missing_report_is_an_error(repo: Path) -> None:
    base = run(["git", "rev-parse", "HEAD"], repo).stdout.strip()
    commit(repo, {"packages/demo/src/a.ts": NEW}, "add a function")
    result = gate(repo, base, GITHUB_HEAD_REF="feature/x")
    assert result.returncode != 0
    assert "is missing" in result.stderr


def test_scope_is_first_party_sources_only(repo: Path) -> None:
    base = run(["git", "rev-parse", "HEAD"], repo).stdout.strip()
    commit(
        repo,
        {
            "packages/ai/src/models.generated.ts": NEW,
            "packages/demo/src/types.d.ts": "export type T = number;\n",
            "packages/demo/test/a.test.ts": NEW,
            "scripts/tool.ts": NEW,
        },
        "changes outside the scope",
    )
    listed = run([sys.executable, str(SCRIPT), "--base", base, "packages"], repo)
    assert listed.stdout.strip() == ""
    assert gate(repo, base).returncode == 0
    commit(
        repo, {"packages/demo/src/a.ts": NEW, "packages/ai/src/x.ts": NEW}, "sources"
    )
    assert run(
        [sys.executable, str(SCRIPT), "--base", base, "packages"], repo
    ).stdout.split() == ["ai", "demo"]
    only = run(
        [sys.executable, str(SCRIPT), "--base", base, "packages", "--only", "ai"], repo
    )
    rest = run(
        [sys.executable, str(SCRIPT), "--base", base, "packages", "--except", "ai"],
        repo,
    )
    assert only.stdout.split() == ["ai"] and rest.stdout.split() == ["demo"]


@pytest.mark.parametrize(
    ("script", "expected"),
    [
        ("vitest --run", "vitest --run --coverage.enabled"),
        ("vitest run --config c.ts", "vitest run --coverage.enabled"),
        ('vitest --run && node --test "r/**/*.cjs"', "vitest --run --coverage.enabled"),
        (
            'NYCODE_TUI_STRICT=1 node --test --test-reporter=dot "t/**"',
            "node --test --experimental-test-coverage",
        ),
    ],
)
def test_coverage_flags_are_spliced_into_the_package_test_script(
    repo: Path, script: str, expected: str
) -> None:
    (repo / "packages/demo/package.json").write_text(
        json.dumps({"scripts": {"test": script}})
    )
    sys.path.insert(0, str(SCRIPT.parent))
    import ts_diff_coverage

    command = ts_diff_coverage.coverage_command(repo, "demo", repo / "out")
    assert expected in command
    assert (
        command.count("--coverage.enabled")
        + command.count("--experimental-test-coverage")
        == 1
    )
    if "&&" in script:
        assert command.endswith('node --test "r/**/*.cjs"')


def test_a_test_script_without_a_known_runner_is_refused(repo: Path) -> None:
    (repo / "packages/demo/package.json").write_text(
        json.dumps({"scripts": {"test": "jest"}})
    )
    sys.path.insert(0, str(SCRIPT.parent))
    import ts_diff_coverage

    with pytest.raises(SystemExit):
        ts_diff_coverage.coverage_command(repo, "demo", repo / "out")
