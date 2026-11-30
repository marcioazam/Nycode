"""Regression tests for s09-002: process-group cleanup on run_case timeouts."""

import os
import signal
from pathlib import Path

from bench import runners as rn
from bench.tests.helpers import CC_ARM, MP, make_case, script


def _pid_alive(pid: int) -> bool:
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    return True


def _reap_if_alive(pid: int) -> None:
    try:
        os.kill(pid, signal.SIGKILL)
    except ProcessLookupError:
        pass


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
