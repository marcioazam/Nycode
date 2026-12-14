"""bench/harbor/bundle.sh on a fake checkout and a fake arm stage: what the tarball holds, and what stops it."""

import os
import shutil
import subprocess
import tarfile
from pathlib import Path

import pytest

from bench.tests.helpers import BENCH

BUNDLE_SH = BENCH / "harbor/bundle.sh"


def _fixture(tmp: Path) -> tuple[Path, Path]:
    """(repo, stage): a built checkout and a stage whose agent dir also holds files that must never ship."""
    pkg = tmp / "repo/packages/coding-agent"
    for d in (
        "dist/bundle/chunks",
        "dist/modes/interactive/theme",
        "dist/modes/interactive/assets",
        "dist/core/export-html",
        "dist/cli.js.map.d",  # tsc output that the bundle does not need
        "docs",
        "examples",
    ):
        (pkg / d).mkdir(parents=True)
    (pkg / "dist/bundle/cli.js").write_text("#!/usr/bin/env node\n")
    (pkg / "dist/bundle/chunks/a.js").write_text("a")
    (pkg / "dist/modes/interactive/theme/dark.json").write_text("{}")
    (pkg / "dist/modes/interactive/assets/x.png").write_text("p")
    (pkg / "dist/core/export-html/template.html").write_text("<html>")
    for f in (
        "package.json",
        "README.md",
        "CHANGELOG.md",
        "docs/a.md",
        "examples/e.ts",
    ):
        (pkg / f).write_text("x")
    for m in ("jiti", "@silvia-odwyer/photon-node", "chalk"):
        (tmp / "repo/node_modules" / m).mkdir(parents=True)
        (tmp / "repo/node_modules" / m / "package.json").write_text("{}")
    agent = tmp / "stage/.nycode/agent"
    (agent / "sessions").mkdir(parents=True)
    for f in (
        "settings.json",
        "AGENTS.md",
        "auth.json",
        "models.json",
        "sessions/s.jsonl",
        ".env",
    ):
        (agent / f).write_text("secret-ish")
    res = pkg / "resources"
    for f in (
        "instructions/headless.md",
        "skills/ponytail/SKILL.md",
        "bin/tool",
        "bin/tests/test_tool.py",
        "bin/test_tool.py",
        "bin/__pycache__/tool.cpython-312.pyc",
        "bin/helper.pyc",
    ):
        (res / f).parent.mkdir(parents=True, exist_ok=True)
        (res / f).write_text("x")
    (res / "bin/tool").chmod(0o755)
    # the real resources/.npmignore: npm leaves these out of the package, so the bundle must too
    (res / ".npmignore").write_text("__pycache__/\ntest_*.py\ntests/\n*.pyc\n")
    # resources/ ships tracked files only: bundle.sh reads the git index, so the fixture repo is a real one; -f so a
    # global gitignore of the host (often __pycache__/ and *.pyc) cannot leave the exclusion cases untested
    git_env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
    for cmd in (["init", "-q"], ["add", "-f", "packages/coding-agent/resources"]):
        subprocess.run(["git", "-C", str(tmp / "repo"), *cmd], env=git_env, check=True)
    return tmp / "repo", tmp / "stage"


def _bundle(repo: Path, stage: Path, out: Path) -> subprocess.CompletedProcess[str]:
    # the ceiling keeps git from finding a repository above the fixture (the no-checkout case)
    return subprocess.run(
        ["bash", str(BUNDLE_SH), str(out)],
        env={"PATH": "/usr/bin:/bin", "HOME": str(stage), "NYCODE_REPO": str(repo),
             "GIT_CEILING_DIRECTORIES": str(repo.parent)},
        capture_output=True, text=True, check=False,
    )  # fmt: skip


def test_bundle_holds_the_build_runtime_and_only_the_owner_layer(
    tmp_path: Path,
) -> None:
    repo, stage = _fixture(tmp_path)
    out = tmp_path / "b.tgz"
    r = _bundle(repo, stage, out)
    assert r.returncode == 0, r.stderr
    with tarfile.open(out) as t:
        names = set(t.getnames())
    assert {".nycode/agent/settings.json", ".nycode/agent/AGENTS.md"} <= names
    assert {
        ".local/lib/nycode/package.json",
        ".local/lib/nycode/dist/bundle/cli.js",
        ".local/lib/nycode/dist/bundle/chunks/a.js",
        ".local/lib/nycode/dist/modes/interactive/theme/dark.json",
        ".local/lib/nycode/dist/modes/interactive/assets/x.png",
        ".local/lib/nycode/dist/core/export-html/template.html",
        ".local/lib/nycode/docs/a.md",
        ".local/lib/nycode/resources/instructions/headless.md",
        ".local/lib/nycode/resources/skills/ponytail/SKILL.md",
        ".local/lib/nycode/node_modules/jiti/package.json",
        ".local/lib/nycode/node_modules/@silvia-odwyer/photon-node/package.json",
    } <= names
    # nothing else from the stage (credentials, sessions, dotenv) and no unrelated runtime package
    assert not [
        n
        for n in names
        if "auth.json" in n or "models.json" in n or "sessions" in n or ".env" in n
    ]
    assert not [
        n
        for n in names
        if "node_modules/chalk" in n or n.startswith(".local/lib/nycode/dist/cli")
    ]
    assert "bundle ok" in r.stdout


def test_bundle_ships_tracked_resources_only_and_keeps_modes(tmp_path: Path) -> None:
    """The npm package and the binary ship resources/ (contract, skills, ponytail); a bundle without it measures a
    product nobody installs (2026-12-12). Untracked files of a checkout (pycache, test output) must stay out."""
    repo, stage = _fixture(tmp_path)
    junk = repo / "packages/coding-agent/resources/skills/ponytail/notes-untracked.txt"
    junk.write_text("junk")
    out = tmp_path / "b.tgz"
    r = _bundle(repo, stage, out)
    assert r.returncode == 0, r.stderr
    with tarfile.open(out) as t:
        names = set(t.getnames())
        tool = t.getmember(".local/lib/nycode/resources/bin/tool")
    assert ".local/lib/nycode/resources/skills/ponytail/SKILL.md" in names
    assert (
        ".local/lib/nycode/resources/skills/ponytail/notes-untracked.txt" not in names
    )
    assert tool.mode & 0o111
    # what resources/.npmignore keeps out of the npm package stays out of the bundle, though git tracks it
    tracked = subprocess.run(
        ["git", "-C", str(repo), "ls-files", "packages/coding-agent/resources/bin"],
        capture_output=True, text=True, check=True,
    ).stdout  # fmt: skip
    assert (
        "bin/__pycache__/tool.cpython-312.pyc" in tracked
        and "bin/helper.pyc" in tracked
    )
    assert not [
        n
        for n in names
        if "/resources/bin/tests" in n
        or "__pycache__" in n
        or n.endswith(("test_tool.py", ".pyc"))
    ]


def test_bundle_refuses_when_resources_are_not_tracked(tmp_path: Path) -> None:
    """git ls-files listing nothing (a sparse checkout, or NYCODE_REPO pointing at an untracked copy) must stop the
    bundle, not ship one without resources/ (bench-reviewer, 2026-12-12: an empty tar list exits 0)."""
    repo, stage = _fixture(tmp_path)
    git_env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
    subprocess.run(
        ["git", "-C", str(repo), "rm", "-q", "-r", "--cached", "packages/coding-agent/resources"],
        env=git_env, check=True,
    )  # fmt: skip
    out = tmp_path / "b.tgz"
    r = _bundle(repo, stage, out)
    assert r.returncode == 1 and "missing from the bundle" in r.stderr
    assert not out.exists()


@pytest.mark.parametrize("pattern", ["bin/tests/", "!keep.py", "te[sx]t.py", "a\\ b"])
def test_bundle_refuses_an_npmignore_pattern_it_cannot_mirror(
    tmp_path: Path, pattern: str
) -> None:
    """A slash inside, a negation, an escape or a character class has no pathspec equivalent: a literal glob would
    ship files npm leaves out, or drop files npm ships (bench-reviewer, 2026-12-12)."""
    repo, stage = _fixture(tmp_path)
    (repo / "packages/coding-agent/resources/.npmignore").write_text(pattern + "\n")
    r = _bundle(repo, stage, tmp_path / "b.tgz")
    assert r.returncode == 1 and "not a plain name" in r.stderr


def test_bundle_refuses_a_copy_that_is_not_a_git_checkout(tmp_path: Path) -> None:
    repo, stage = _fixture(tmp_path)
    shutil.rmtree(repo / ".git")
    out = tmp_path / "b.tgz"
    r = _bundle(repo, stage, out)
    assert r.returncode == 1 and "not a git checkout" in r.stderr
    assert not out.exists()


def test_bundle_refuses_an_unbuilt_checkout(tmp_path: Path) -> None:
    repo, stage = _fixture(tmp_path)
    (repo / "packages/coding-agent/dist/bundle/cli.js").unlink()
    r = _bundle(repo, stage, tmp_path / "b.tgz")
    assert r.returncode == 1 and "npm run build" in r.stderr
    assert not (tmp_path / "b.tgz").exists()


def test_bundle_refuses_missing_runtime_package_and_stage(tmp_path: Path) -> None:
    repo, stage = _fixture(tmp_path)
    (repo / "node_modules/jiti/package.json").unlink()
    (repo / "node_modules/jiti").rmdir()
    r = _bundle(repo, stage, tmp_path / "b.tgz")
    assert r.returncode == 1 and "jiti missing" in r.stderr
    repo2, _ = _fixture(tmp_path / "two")
    r = _bundle(repo2, tmp_path / "no-stage", tmp_path / "c.tgz")
    assert r.returncode == 1 and "owner layer missing" in r.stderr


def test_bundle_asserts_no_credential_path_even_inside_copied_trees(
    tmp_path: Path,
) -> None:
    repo, stage = _fixture(tmp_path)
    (repo / "packages/coding-agent/docs/auth.json").write_text("{}")
    out = tmp_path / "b.tgz"
    r = _bundle(repo, stage, out)
    assert r.returncode == 1 and "BUNDLE ASSERT FAILED" in r.stderr
    assert "auth.json" in r.stderr


def test_bundle_replaces_the_tarball_atomically(tmp_path: Path) -> None:
    """Two Harbor suites of one round bundle into the same path at once (2026-11-25, PR #429: under load one run
    read the other's half-written tarball and failed). The tarball must land by rename, never be rewritten in place."""
    repo, stage = _fixture(tmp_path)
    out = tmp_path / "b.tgz"
    out.write_text("previous round")
    before = out.stat().st_ino
    r = _bundle(repo, stage, out)
    assert r.returncode == 0, r.stderr
    assert out.stat().st_ino != before
    assert not list(tmp_path.glob("b.tgz.*"))  # no temporary left behind


def test_bundle_finds_the_launcher_in_a_large_tarball(tmp_path: Path) -> None:
    """grep -q in a pipe under pipefail: grep stops at the match, printf takes SIGPIPE and the assert read the
    launcher as missing once the list outgrew the pipe buffer (bench-pr on PR #436, 2026-11-25)."""
    repo, stage = _fixture(tmp_path)
    docs = repo / "packages/coding-agent/docs"
    for i in range(6000):
        (docs / f"page-{i:05d}-{'x' * 40}.md").write_text("x")
    r = _bundle(repo, stage, tmp_path / "b.tgz")
    assert r.returncode == 0, r.stderr


def test_bundle_allows_example_sessions_dir_but_refuses_a_real_sessions_dir(
    tmp_path: Path,
) -> None:
    repo, stage = _fixture(tmp_path)
    ex = repo / "packages/coding-agent/examples/extensions/sessions"
    ex.mkdir(parents=True)
    (ex / "x.ts").write_text("export {}")
    out = tmp_path / "b.tgz"
    r = _bundle(repo, stage, out)
    assert r.returncode == 0, r.stderr
    with tarfile.open(out) as t:
        assert ".local/lib/nycode/examples/extensions/sessions/x.ts" in t.getnames()
    # the same directory name outside examples/ is still session data
    docs_sessions = repo / "packages/coding-agent/docs/sessions"
    docs_sessions.mkdir()
    (docs_sessions / "s.jsonl").write_text("{}")
    r = _bundle(repo, stage, tmp_path / "c.tgz")
    assert r.returncode == 1 and "BUNDLE ASSERT FAILED" in r.stderr


def test_bundle_refuses_credentials_inside_examples(tmp_path: Path) -> None:
    repo, stage = _fixture(tmp_path)
    ex = repo / "packages/coding-agent/examples/extensions/demo"
    ex.mkdir(parents=True)
    (ex / "auth.json").write_text("{}")
    r = _bundle(repo, stage, tmp_path / "b.tgz")
    assert r.returncode == 1 and "examples/extensions/demo/auth.json" in r.stderr
