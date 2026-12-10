"""CI cleanup and stdin regressions for test_merge_policy.sh and local.sh."""

import hashlib
import os
import pty
import shlex
import shutil
import signal
import subprocess
from pathlib import Path
from typing import NamedTuple

import pytest

REPO_ROOT = Path(__file__).resolve().parents[3]
MERGE_POLICY_TEST = REPO_ROOT / "scripts/ci/merge-policy/test_merge_policy.sh"
LOCAL_SH = REPO_ROOT / "scripts/ci/local.sh"
TOOLS = (
    "actionlint",
    "gitleaks",
    "trufflehog",
    "osv-scanner",
    "shellcheck",
    "shfmt",
    "rg",
)


class LocalEnv(NamedTuple):
    repo: Path
    cache: Path
    install_log: Path
    tty_log: Path


def git(repo: Path, *args: str) -> str:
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


def run_with_pty(
    cmd: list[str],
    *,
    cwd: Path,
    tmp_path: Path,
    env_extra: dict[str, str] | None = None,
    timeout: float = 30.0,
) -> tuple[int, str, str]:
    tmp_dir = tmp_path / "tmpdir"
    tmp_dir.mkdir(exist_ok=True)
    env = {
        **os.environ,
        "GIT_CONFIG_GLOBAL": os.devnull,
        "GIT_CONFIG_NOSYSTEM": "1",
        "TMPDIR": str(tmp_dir),
        **(env_extra or {}),
    }
    master, slave = pty.openpty()
    try:
        proc = subprocess.Popen(
            cmd,
            cwd=cwd,
            env=env,
            stdin=slave,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            start_new_session=True,
        )
        os.close(slave)
        try:
            out, err = proc.communicate(timeout=timeout)
        except subprocess.TimeoutExpired:
            os.killpg(proc.pid, signal.SIGKILL)
            out, err = proc.communicate()
            msg = (err or out).decode(errors="replace")
            pytest.fail(f"timed out after {timeout}s: {msg}")
    finally:
        # Keep master open until exit so interactive rm blocks instead of reading EOF.
        os.close(master)
    return proc.wait(), out.decode(errors="replace"), err.decode(errors="replace")


def write_exec(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")
    path.chmod(0o755)


def make_local_env(tmp_path: Path, *, static_exit: int = 0) -> LocalEnv:
    repo = tmp_path / "repo"
    cache = tmp_path / "cache"
    install_log = tmp_path / "install.log"
    tty_log = tmp_path / "tty.log"
    repo.mkdir()
    cache.mkdir()
    git(repo, "init", "-q", "-b", "main")

    ci_dir = repo / "scripts/ci"
    ci_dir.mkdir(parents=True)
    shutil.copy2(LOCAL_SH, ci_dir / "local.sh")

    req_text = "pytest==0.0.0\n"
    (ci_dir / "requirements-ci.txt").write_text(req_text, encoding="utf-8")
    venv_hash = hashlib.sha256(req_text.encode("utf-8")).hexdigest()[:16]
    # Pre-populate the hashed venv so local.sh skips python3 -m venv and pip install.
    write_exec(
        cache / f"venv-{venv_hash}" / "bin/python",
        "#!/usr/bin/env bash\nexit 0\n",
    )

    install_dst = shlex.quote(str(install_log))
    install_stub = (
        "#!/usr/bin/env bash\n"
        "set -euo pipefail\n"
        f'printf "%s\\n" "$*" >> {install_dst}\n'
        'mkdir -p "$TOOLS_BIN"\n'
        'for name in "$@"; do\n'
        '  printf "%s\\n" "#!/bin/sh" "exit 0" > "$TOOLS_BIN/$name"\n'
        '  chmod +x "$TOOLS_BIN/$name"\n'
        "done\n"
    )
    write_exec(ci_dir / "install-tools.sh", install_stub)

    tty_dst = shlex.quote(str(tty_log))
    static_stub = (
        "#!/usr/bin/env bash\n"
        f"if [ -t 0 ]; then echo tty; else echo notty; fi > {tty_dst}\n"
        f"exit {static_exit}\n"
    )
    write_exec(ci_dir / "run-static.sh", static_stub)
    write_exec(ci_dir / "run-security.sh", "#!/usr/bin/env bash\nexit 0\n")
    (ci_dir / "instruction_budget.py").write_text("pass\n", encoding="utf-8")

    git(repo, "add", "scripts/ci")
    git(repo, "commit", "-q", "-m", "init")
    return LocalEnv(repo=repo, cache=cache, install_log=install_log, tty_log=tty_log)


def run_local(
    env_bundle: LocalEnv,
    *,
    path_prefix: Path | None = None,
) -> subprocess.CompletedProcess[str]:
    path_val = os.environ["PATH"]
    if path_prefix is not None:
        path_val = f"{path_prefix}:{path_val}"
    env = {
        **os.environ,
        "CI_LOCAL_CACHE": str(env_bundle.cache),
        "BASE_SHA": "HEAD",
        "GIT_CONFIG_GLOBAL": os.devnull,
        "GIT_CONFIG_NOSYSTEM": "1",
        "PATH": path_val,
    }
    return subprocess.run(
        ["bash", str(env_bundle.repo / "scripts/ci/local.sh")],
        cwd=env_bundle.repo,
        env=env,
        stdin=subprocess.DEVNULL,
        capture_output=True,
        text=True,
        check=False,
    )


def make_failing_rm(tmp_path: Path) -> Path:
    fake_bin = tmp_path / "fake-bin"
    write_exec(fake_bin / "rm", "#!/usr/bin/env bash\nexit 7\n")
    return fake_bin


def test_merge_policy_selftest_completes_with_pty_stdin(tmp_path: Path) -> None:
    rc, out, err = run_with_pty(
        ["bash", str(MERGE_POLICY_TEST)],
        cwd=REPO_ROOT,
        tmp_path=tmp_path,
    )
    assert rc == 0, err or out
    assert "test_merge_policy: ok" in out


def test_local_tools_cache_misses_unhashed_bin_dir(tmp_path: Path) -> None:
    env_bundle = make_local_env(tmp_path)
    for tool in TOOLS:
        write_exec(env_bundle.cache / "bin" / tool, "#!/usr/bin/env bash\nexit 0\n")
    res = run_local(env_bundle)
    assert res.returncode == 0, res.stderr or res.stdout
    assert env_bundle.install_log.exists()
    calls = env_bundle.install_log.read_text(encoding="utf-8").splitlines()
    assert calls == [" ".join(TOOLS)]


def test_local_tools_cache_reuses_tools_on_second_run(tmp_path: Path) -> None:
    env_bundle = make_local_env(tmp_path)
    first = run_local(env_bundle)
    assert first.returncode == 0, first.stderr or first.stdout
    assert env_bundle.install_log.exists()
    env_bundle.install_log.unlink()
    second = run_local(env_bundle)
    assert second.returncode == 0, second.stderr or second.stdout
    assert not env_bundle.install_log.exists()


def test_local_gates_get_non_tty_stdin_under_pty(tmp_path: Path) -> None:
    env_bundle = make_local_env(tmp_path)
    rc, out, err = run_with_pty(
        ["bash", str(env_bundle.repo / "scripts/ci/local.sh")],
        cwd=env_bundle.repo,
        tmp_path=tmp_path,
        env_extra={"CI_LOCAL_CACHE": str(env_bundle.cache), "BASE_SHA": "HEAD"},
    )
    assert rc == 0, err or out
    assert env_bundle.tty_log.read_text(encoding="utf-8").strip() == "notty"


def test_local_cleanup_error_warns_and_keeps_zero_exit(tmp_path: Path) -> None:
    env_bundle = make_local_env(tmp_path)
    res = run_local(env_bundle, path_prefix=make_failing_rm(tmp_path))
    assert res.returncode == 0, res.stderr or res.stdout
    assert "local-ci: could not remove" in res.stderr


def test_local_cleanup_error_warns_and_keeps_gate_exit(tmp_path: Path) -> None:
    env_bundle = make_local_env(tmp_path, static_exit=1)
    res = run_local(env_bundle, path_prefix=make_failing_rm(tmp_path))
    assert res.returncode == 1, res.stderr or res.stdout
    assert "local-ci: could not remove" in res.stderr
