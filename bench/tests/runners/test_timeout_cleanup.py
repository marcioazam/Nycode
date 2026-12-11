"""Regression tests for run_case timeouts: process-group cleanup (s09-002) and workdir removal."""

import os
import signal
import stat
import subprocess
import tempfile
import time
from pathlib import Path

from bench import runners as rn
from bench.tests.helpers import CC_ARM, MP, make_case, script


def _pid_running(pid: int) -> bool:
    try:
        stat = Path(f"/proc/{pid}/stat").read_text()
    except (FileNotFoundError, ProcessLookupError):
        return False
    # A SIGKILLed orphan stays a zombie (state Z) until init reaps it.
    return stat.rsplit(")", 1)[1].split()[0] != "Z"


def _pid_alive(pid: int, wait_s: float = 5.0) -> bool:
    """True if pid is still running after wait_s; SIGKILL delivery and reaping lag under load."""
    deadline = time.monotonic() + wait_s
    while _pid_running(pid):
        if time.monotonic() >= deadline:
            return True
        time.sleep(0.05)
    return False


def _reap_if_alive(pid: int) -> None:
    try:
        os.kill(pid, signal.SIGKILL)
    except ProcessLookupError:
        pass


def test_pid_alive_waits_and_ignores_zombies() -> None:
    assert _pid_alive(os.getpid(), wait_s=0.1)
    child = subprocess.Popen(["true"])
    try:
        assert not _pid_alive(child.pid, wait_s=5.0)  # exits, then lingers as a zombie
    finally:
        child.wait()
    assert not _pid_running(child.pid)


def test_agent_timeout_kills_descendant_processes(tmp_path: Path) -> None:
    """s09-002: an agent timeout must kill descendant processes, not only the direct child."""
    pid_file = tmp_path / "child.pid"
    arm = script(
        tmp_path / "arm",
        f"""
sleep 60 </dev/null >/dev/null 2>&1 &
echo $! > "{pid_file}"
sleep 60
""",
    )
    case = make_case(tmp_path / "cases", "t-agent", timeout_s=1)
    r = rn.run_case(case, "s4", 0, "cc", arm, "m", {})
    assert not r["passed"] and r["error"] == "timeout"
    child_pid = int(pid_file.read_text().strip())
    try:
        assert not _pid_alive(child_pid), f"descendant pid {child_pid} survived timeout"
    finally:
        _reap_if_alive(child_pid)


def test_test_cmd_timeout_kills_descendant_processes(
    tmp_path: Path, monkeypatch: MP
) -> None:
    """s09-002: a test_cmd timeout must also kill its descendant processes."""
    pid_file = tmp_path / "test-child.pid"
    arm = script(tmp_path / "arm", CC_ARM)
    case = make_case(
        tmp_path / "cases",
        "t-cmd",
        test_cmd=f'sleep 60 </dev/null >/dev/null 2>&1 & echo $! > "{pid_file}"; sleep 60',
    )
    monkeypatch.setattr(rn, "TEST_TIMEOUT_S", 1)
    r = rn.run_case(case, "s4", 0, "cc", arm, "m", {})
    assert not r["passed"] and r["error"] == "test timeout"
    child_pid = int(pid_file.read_text().strip())
    try:
        assert not _pid_alive(child_pid), (
            f"test_cmd descendant pid {child_pid} survived timeout"
        )
    finally:
        _reap_if_alive(child_pid)


def _isolated_tmp(tmp_path: Path, monkeypatch: MP) -> Path:
    """Point run_case's mkdtemp at an empty directory the test can inspect."""
    tmp = tmp_path / "tmp"
    tmp.mkdir()
    monkeypatch.setattr(tempfile, "tempdir", str(tmp))
    return tmp


def test_agent_timeout_removes_a_workdir_the_agent_locked(
    tmp_path: Path, monkeypatch: MP
) -> None:
    """A directory the agent locked (chmod 000) before timing out must not leak the workdir: one leaked into a
    subagent's TMPDIR made the next subagent spawn fail with EACCES on its scratch sweep (2026-12-10)."""
    tmp = _isolated_tmp(tmp_path, monkeypatch)
    locked = tmp_path / "locked.done"
    arm = script(
        tmp_path / "arm",
        f'mkdir -p locked/sub\nchmod 000 locked/sub locked\ntouch "{locked}"\nsleep 60\n',
    )
    case = make_case(tmp_path / "cases", "t-locked", timeout_s=1)
    r = rn.run_case(case, "s4", 0, "cc", arm, "m", {})
    assert not r["passed"] and r["error"] == "timeout"
    assert locked.exists(), "the agent timed out before it locked its workdir"
    assert list(tmp.iterdir()) == []


def test_workdir_cleanup_never_chmods_through_a_swapped_workdir(
    tmp_path: Path, monkeypatch: MP
) -> None:
    """The cleanup unlocks only the tree run_case made: a workdir the agent swapped for a symlink is not followed."""
    _isolated_tmp(tmp_path, monkeypatch)
    # run_case runs git in the swapped workdir; never let it find a repository above the test's directory.
    monkeypatch.setenv("GIT_CEILING_DIRECTORIES", str(tmp_path))
    outside = tmp_path / "outside" / "sub"
    outside.mkdir(parents=True)
    outside.chmod(0o755)
    before = {p: stat.S_IMODE(p.stat().st_mode) for p in (outside.parent, outside)}
    swapped = tmp_path / "swapped.done"
    arm = script(
        tmp_path / "arm",
        f'd=$PWD\ncd /\nrm -r "$d"\nln -s "{outside.parent}" "$d"\ntouch "{swapped}"\nsleep 60\n',
    )
    case = make_case(tmp_path / "cases", "t-swap", timeout_s=1)
    r = rn.run_case(case, "s4", 0, "cc", arm, "m", {})
    assert r["error"] == "timeout"
    assert swapped.exists(), "the agent timed out before it swapped its workdir"
    assert {p: stat.S_IMODE(p.stat().st_mode) for p in before} == before
