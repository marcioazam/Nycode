"""Harbor command line, the environment the Harbor process gets and the agent spec of each arm."""

import os
import shutil
from pathlib import Path

from bench import runners as rn
from bench.tests.helpers import MP


def test_harbor_cmd_and_agents(monkeypatch: MP) -> None:
    monkeypatch.setenv("BENCH_HARBOR", "/h/harbor")
    cmd = rn.harbor_cmd("ds@1", ["-a", "oracle"], "j", Path("/o"), ["t1", "t2"], k=3)
    assert (
        cmd[:3] == ["/h/harbor", "run", "-d"]
        and cmd.count("-i") == 2
        and "-x" not in cmd
    )
    assert cmd[cmd.index("-k") + 1] == "3" and cmd[cmd.index("-n") + 1] == "4"
    # setup is unscored: every Harbor run gets 3x the 360 s default (TB 2.1 Claude Code install timeouts)
    assert cmd[cmd.index("--agent-setup-timeout-multiplier") + 1] == "3"
    cmd = rn.harbor_cmd("ds@1", [], "j", Path("/o"), None, 5, ["z", "a"])
    assert cmd[cmd.index("-l") + 1] == "5" and cmd.count("-x") == 2 and "-i" not in cmd
    cc = rn.harbor_agent("cc-vanilla", "m", Path("/hd"))
    assert (
        cc[0][:2] == ["-a", "claude-code"]
        and cc[2] == "CLAUDE_CODE_OAUTH_TOKEN"
        and cc[1]["CLAUDE_FORCE_OAUTH"]
    )
    assert "version=2.1.336" in cc[0]
    assert "version=1.8.0" in rn.harbor_agent("pi-vanilla", "m", Path("/hd"))[0]
    mp = rn.harbor_agent("nycode", "m", Path("/hd"))
    assert "nycode_agent:NycodeAgent" in mp[0] and mp[1] == {"PYTHONPATH": "/hd"}
    capped = rn.harbor_cmd("ds", [], "j", Path("/o"), ["t"], timeout_mult=0.125)
    assert capped[capped.index("--agent-timeout-multiplier") + 1] == "0.125"
    assert "--agent-timeout-multiplier" not in rn.harbor_cmd(
        "ds", [], "j", Path("/o"), ["t"]
    )
    monkeypatch.delenv("BENCH_HARBOR")
    # ADR-0051: a `harbor` on PATH is ignored (a `uv tool` upgrade moved it to 0.28.0 in the middle of a round on
    # 2026-12-09); each path runs the version its comparison base ran, so a new pin needs a new base
    monkeypatch.setattr(shutil, "which", lambda _: "/usr/bin/harbor")
    uvx = ["uvx", "--from"]
    # docs/bench/baseline-main (suite s2) ran 0.28.0; the TB 2.1 Reference Vault ran 0.27.0
    assert rn.harbor_bin() == [*uvx, "harbor==0.28.0", "harbor"]
    assert rn.harbor_cmd("ds", [], "j", Path("/o"))[:4] == rn.harbor_bin()
    vault = rn.harbor_cmd("ds", [], "j", Path("/o"), harbor_version="0.27.0")
    assert vault[:3] == [*uvx, "harbor==0.27.0"] and rn.SOTA_HARBOR_VERSION == "0.27.0"


def test_run_harbor_gives_harbor_a_disk_tmpdir(tmp_path: Path, monkeypatch: MP) -> None:
    # Harbor keeps each trial's compose files under TMPDIR until `docker compose down`. On
    # 2026-12-11 a host cleaner of the /tmp tmpfs deleted them mid-trial: `compose down`
    # failed and the containers kept running. Harbor gets a disk directory under
    # $BENCH_STATE; the bench process keeps its own TMPDIR (arms/oauth-token.sh locks there).
    state = tmp_path / "state"
    monkeypatch.setenv("BENCH_STATE", str(state))
    monkeypatch.setenv("TMPDIR", str(tmp_path))
    seen = tmp_path / "seen"

    def make(chunk: list[str], job: str) -> list[str]:
        return ["bash", "-c", f'echo "$TMPDIR" > {seen}']

    rn.run_harbor(tmp_path / "jobs", "s2", {"TMPDIR": "/tmp"}, [["a"]], 5.0, make)
    assert seen.read_text().strip() == str((state / "harbor-tmp").resolve())
    assert (state / "harbor-tmp").stat().st_mode & 0o777 == 0o700
    assert os.environ["TMPDIR"] == str(tmp_path)
    # A relative BENCH_STATE still gives Harbor an absolute directory (Harbor changes cwd).
    monkeypatch.chdir(tmp_path)
    assert rn.harbor_tmpdir({"BENCH_STATE": "rel"}) == str(
        tmp_path.resolve() / "rel/harbor-tmp"
    )


def test_harbor_tmpdir_falls_back_to_the_process_bench_state(
    tmp_path: Path, monkeypatch: MP
) -> None:
    # An env without BENCH_STATE (tests hand build_harbor_env explicit dicts) takes the
    # process's BENCH_STATE before the home default, so it never writes the host's state.
    monkeypatch.setenv("BENCH_STATE", str(tmp_path / "proc"))
    monkeypatch.setenv("HOME", str(tmp_path / "home"))
    got = rn.harbor_tmpdir({"PATH": "/usr/bin"})
    assert got == str((tmp_path / "proc" / "harbor-tmp").resolve())
    assert not (tmp_path / "home").exists()
