"""Regression tests for scripts/check-leaks.sh."""

import os
import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path

_SCRIPT = Path(__file__).resolve().parents[2] / "check-leaks.sh"

_TRUFFLEHOG_STUB = """#!/bin/sh
if [ "${1:-}" = filesystem ]; then
  shift
fi
for arg in "$@"; do
  case "$arg" in
    -*) continue ;;
  esac
  if grep -rqs -- FAKESECRET "$arg" 2>/dev/null; then
    exit 183
  fi
done
exit 0
"""


@dataclass(frozen=True)
class _Env:
    repo: Path
    env: dict[str, str]


def _write_exec(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")
    path.chmod(0o755)


def _git(repo: Path, *args: str) -> str:
    env = {**os.environ, "GIT_CONFIG_GLOBAL": os.devnull, "GIT_CONFIG_NOSYSTEM": "1"}
    out = subprocess.run(
        ["git", "-c", "user.name=t", "-c", "user.email=t@t", *args],
        cwd=repo,
        env=env,
        check=True,
        capture_output=True,
        text=True,
    )
    return out.stdout.strip()


def _setup(tmp_path: Path, *, with_trufflehog: bool = True) -> _Env:
    repo = tmp_path / "repo"
    home = tmp_path / "home"
    bin_dir = tmp_path / "bin"
    tmp_dir = tmp_path / "tmp"
    repo.mkdir()
    home.mkdir()
    bin_dir.mkdir()
    tmp_dir.mkdir()

    for tool in ("git", "rg"):
        resolved = shutil.which(tool)
        assert resolved is not None, f"{tool} must be on PATH"
        (bin_dir / tool).symlink_to(resolved)

    _write_exec(bin_dir / "gitleaks", "#!/bin/sh\nexit 0\n")
    _write_exec(bin_dir / "curl", "#!/bin/sh\nexit 1\n")
    # install_trufflehog only installs on Linux x86_64: pin the probe so the tests run on any host.
    _write_exec(
        bin_dir / "uname",
        '#!/bin/sh\ncase "$1" in -s) echo Linux ;; -m) echo x86_64 ;; esac\n',
    )
    if with_trufflehog:
        _write_exec(bin_dir / "trufflehog", _TRUFFLEHOG_STUB)

    _git(repo, "init", "-q")
    script_dst = repo / "scripts" / "check-leaks.sh"
    script_dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(_SCRIPT, script_dst)
    (repo / ".gitleaks.toml").write_text("", encoding="utf-8")
    (repo / ".git" / "ids").write_text("leakprobe-7f3a\n", encoding="utf-8")

    env = {
        "PATH": f"{bin_dir}:/usr/bin:/bin",
        "HOME": str(home),
        "TMPDIR": str(tmp_dir),
        "NYCODE_IDENTIFIERS": ".git/ids",
        "GIT_CONFIG_GLOBAL": os.devnull,
        "GIT_CONFIG_NOSYSTEM": "1",
    }
    return _Env(repo=repo, env=env)


def _run_leaks(ctx: _Env, *args: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["bash", str(ctx.repo / "scripts" / "check-leaks.sh"), *args],
        cwd=ctx.repo,
        env=ctx.env,
        check=False,
        capture_output=True,
        text=True,
    )


def test_staged_identifier_deleted_from_worktree_fails(tmp_path: Path) -> None:
    ctx = _setup(tmp_path)
    target = ctx.repo / "f.txt"
    target.write_text("see leakprobe-7f3a/work\n", encoding="utf-8")
    _git(ctx.repo, "add", "f.txt")
    target.unlink()

    res = _run_leaks(ctx, "--staged", "f.txt")

    assert res.returncode != 0
    assert "f.txt:1:" in res.stdout


def test_staged_clean_index_with_dirty_worktree_passes(tmp_path: Path) -> None:
    ctx = _setup(tmp_path)
    target = ctx.repo / "f.txt"
    target.write_text("clean\n", encoding="utf-8")
    _git(ctx.repo, "add", "f.txt")
    target.write_text("leakprobe-7f3a\nFAKESECRET\n", encoding="utf-8")

    res = _run_leaks(ctx, "--staged", "f.txt")

    assert res.returncode == 0, res.stdout + res.stderr


def test_staged_secret_deleted_from_worktree_fails(tmp_path: Path) -> None:
    ctx = _setup(tmp_path)
    target = ctx.repo / "f.txt"
    target.write_text("token=FAKESECRET\n", encoding="utf-8")
    _git(ctx.repo, "add", "f.txt")
    target.unlink()

    res = _run_leaks(ctx, "--staged", "f.txt")

    assert res.returncode != 0


def test_staged_leading_dash_filename_with_secret_fails(tmp_path: Path) -> None:
    ctx = _setup(tmp_path)
    (ctx.repo / "-x.txt").write_text("token=FAKESECRET\n", encoding="utf-8")
    _git(ctx.repo, "add", "--", "-x.txt")

    res = _run_leaks(ctx, "--staged", "-x.txt")

    assert res.returncode != 0


def test_staged_leak_allow_suppresses_identifier(tmp_path: Path) -> None:
    ctx = _setup(tmp_path)
    (ctx.repo / ".leak-allow").write_text("f.txt:leakprobe\n", encoding="utf-8")
    (ctx.repo / "f.txt").write_text("see leakprobe-7f3a/work\n", encoding="utf-8")
    _git(ctx.repo, "add", "f.txt")

    res = _run_leaks(ctx, "--staged", "f.txt")

    assert res.returncode == 0, res.stdout + res.stderr


def test_tree_ignores_gitignored_file_with_identifier(tmp_path: Path) -> None:
    ctx = _setup(tmp_path)
    (ctx.repo / ".gitignore").write_text("ignored.txt\n", encoding="utf-8")
    (ctx.repo / "ignored.txt").write_text("leakprobe-7f3a\n", encoding="utf-8")

    res = _run_leaks(ctx, "--tree")

    assert res.returncode == 0, res.stdout + res.stderr


def test_tree_catches_identifier_in_tracked_file(tmp_path: Path) -> None:
    ctx = _setup(tmp_path)
    (ctx.repo / "tracked.txt").write_text("leakprobe-7f3a\n", encoding="utf-8")
    _git(ctx.repo, "add", "tracked.txt")
    _git(ctx.repo, "commit", "-qm", "init")

    res = _run_leaks(ctx, "--tree")

    assert res.returncode != 0
    assert "tracked.txt:1:" in res.stdout


def test_tree_leading_dash_tracked_file_does_not_skip_secret(tmp_path: Path) -> None:
    ctx = _setup(tmp_path)
    (ctx.repo / "--help").write_text("harmless\n", encoding="utf-8")
    (ctx.repo / "secret.txt").write_text("token=FAKESECRET\n", encoding="utf-8")
    _git(ctx.repo, "add", "--", "--help", "secret.txt")
    _git(ctx.repo, "commit", "-qm", "init")

    res = _run_leaks(ctx, "--tree")

    assert res.returncode != 0


def test_missing_trufflehog_installs_via_install_tools(tmp_path: Path) -> None:
    ctx = _setup(tmp_path, with_trufflehog=False)
    args_log = tmp_path / "install-tools.args"
    stub = (
        "#!/bin/sh\n"
        f'printf "%s\\n" "$*" > "{args_log}"\n'
        'mkdir -p "$TOOLS_BIN"\n'
        'printf "#!/bin/sh\\nexit 0\\n" > "$TOOLS_BIN/trufflehog"\n'
        'chmod +x "$TOOLS_BIN/trufflehog"\n'
    )
    _write_exec(ctx.repo / "scripts" / "ci" / "install-tools.sh", stub)
    (ctx.repo / "f.txt").write_text("clean\n", encoding="utf-8")
    _git(ctx.repo, "add", "f.txt")

    res = _run_leaks(ctx, "--staged", "f.txt")

    assert res.returncode == 0, res.stdout + res.stderr
    assert args_log.read_text(encoding="utf-8").strip() == "trufflehog"


def test_missing_trufflehog_fails_when_install_tools_fails(tmp_path: Path) -> None:
    ctx = _setup(tmp_path, with_trufflehog=False)
    _write_exec(ctx.repo / "scripts" / "ci" / "install-tools.sh", "#!/bin/sh\nexit 1\n")
    (ctx.repo / "f.txt").write_text("clean\n", encoding="utf-8")
    _git(ctx.repo, "add", "f.txt")

    res = _run_leaks(ctx, "--staged", "f.txt")

    assert res.returncode != 0
