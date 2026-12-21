"""Tests for validated Harbor argv and allowlisted environment builders (sota_exec + interleave executor)."""

from __future__ import annotations

import json
import shutil
import subprocess
from pathlib import Path
from typing import Any

import pytest

from bench.harbor import sota_exec
from bench.sota import interleave, official
from bench.tests.helpers import MP


@pytest.mark.parametrize(
    "task_id",
    [
        "adaptive-rejection-sampler",
        "install-windows-3.11",
        "terminal-bench/cad-model",
        "instance_ansible__ansible-39bd8b99ec8c6624207bf3556ac7f9626dad9173-v1055803c3a812189a1133297f7f5468579283f86",
        "t-00",
    ],
)
def test_validate_task_id_accepts_official_ids(task_id: str) -> None:
    assert sota_exec.validate_task_id(task_id) == task_id


@pytest.mark.parametrize(
    "bad_task",
    [
        "",
        "-evil",
        "--inject",
        "task; rm -rf /",
        "task$(id)",
        "task`id`",
        "task\nnext",
        "task\x00null",
        "org/../escape",
        "org//dup",
        "org/trailing/",
        "a" * 300,
    ],
)
def test_validate_task_id_rejects_untrusted_inputs(bad_task: str) -> None:
    with pytest.raises(ValueError, match="task_id"):
        sota_exec.validate_task_id(bad_task)


@pytest.mark.parametrize(
    "arm", ["nycode", "cc-vanilla", "pi-vanilla", "nycode-todo-v2"]
)
def test_validate_arm_accepts_known_patterns(arm: str) -> None:
    assert sota_exec.validate_arm(arm) == arm
    assert sota_exec.validate_arm(arm, {arm: {}}) == arm


@pytest.mark.parametrize(
    "bad_arm",
    ["", "-arm", "NYCODE", "nycode;id", "nycode\n", "nycode space", "a" * 70],
)
def test_validate_arm_rejects_invalid_names(bad_arm: str) -> None:
    with pytest.raises(ValueError, match="arm"):
        sota_exec.validate_arm(bad_arm)


def test_validate_arm_rejects_unconfigured_arm() -> None:
    with pytest.raises(ValueError, match="unknown arm"):
        sota_exec.validate_arm("rogue-arm", {"nycode": {}, "cc-vanilla": {}})


@pytest.mark.parametrize("effort", sorted(sota_exec.VALID_EFFORTS))
def test_validate_effort_accepts_allowlist(effort: str) -> None:
    assert sota_exec.validate_effort(effort) == effort


@pytest.mark.parametrize(
    "bad_effort",
    ["ultra", "MEDIUM", "--flag", "medium;id", "medium\n", "high\x00", "low high"],
)
def test_validate_effort_rejects_non_allowlisted(bad_effort: str) -> None:
    with pytest.raises(ValueError, match="effort"):
        sota_exec.validate_effort(bad_effort)


@pytest.mark.parametrize("key", ["A", "NYCODE_HEADLESS_TRIM", "FOO_123_BAR"])
def test_validate_env_key_accepts_valid(key: str) -> None:
    assert sota_exec.validate_env_key(key) == key


@pytest.mark.parametrize(
    "bad_key",
    [
        "",
        "lower",
        "1ABC",
        "FOO-BAR",
        "FOO=BAR",
        "FOO;ID",
        "FOO\nBAR",
        "LD_PRELOAD",
        "LD_LIBRARY_PATH",
        "PYTHONSTARTUP",
        "BASH_ENV",
        "NODE_OPTIONS",
    ],
)
def test_validate_env_key_rejects_invalid_and_forbidden(bad_key: str) -> None:
    with pytest.raises(ValueError, match="env key"):
        sota_exec.validate_env_key(bad_key)


@pytest.mark.parametrize(
    "bad_val", ["a\x00b", "line1\nline2", "line1\rline2", 123, None]
)
def test_validate_env_value_rejects_nul_newline_and_non_str(bad_val: Any) -> None:
    with pytest.raises(ValueError, match="env value"):
        sota_exec.validate_env_value(bad_val, "TEST_VAR")


@pytest.mark.parametrize("bad_model", ["", "-m", "claude;id", "claude\n5", "claude 5"])
def test_validate_model_rejects_invalid(bad_model: str) -> None:
    with pytest.raises(ValueError, match="model"):
        sota_exec.validate_model(bad_model)


@pytest.mark.parametrize("bad_job", ["", "-j", "../escape", "a/b", "job;id", "job\n"])
def test_validate_job_name_rejects_invalid(bad_job: str) -> None:
    with pytest.raises(ValueError, match="job_name"):
        sota_exec.validate_job_name(bad_job)


@pytest.mark.parametrize(
    "ds",
    [
        "terminal-bench@2.0",
        "terminal-bench/terminal-bench@4.1.0",
        "terminal-bench/tb21@sha256:1234567890abcdef",
        "git+https://github.com/scaleapi/SWE-bench_Pro-os@66f92766bba642462d4bbe5479e83f91f9211862#v2/tasks",
    ],
)
def test_validate_dataset_ref_accepts_valid(ds: str) -> None:
    assert sota_exec.validate_dataset_ref(ds) == ds


@pytest.mark.parametrize(
    "bad_ds", ["", "-d", "ds;id", "ds space", "ds\n", "org/../evil@1"]
)
def test_validate_dataset_ref_rejects_invalid(bad_ds: str) -> None:
    with pytest.raises(ValueError, match="dataset_ref"):
        sota_exec.validate_dataset_ref(bad_ds)


@pytest.mark.parametrize(
    "bad_ws", ["", "-w", "ws\r\nX-Injected: 1", "ws;id", "ws space", "ws:bad"]
)
def test_validate_workspace_id_rejects_invalid(bad_ws: str) -> None:
    with pytest.raises(ValueError, match="workspace"):
        sota_exec.validate_workspace_id(bad_ws)


@pytest.mark.parametrize("bad_tm", [0, -1.5, float("nan"), float("inf"), True, "1.0"])
def test_validate_timeout_mult_rejects_invalid(bad_tm: Any) -> None:
    with pytest.raises(ValueError, match="timeout_mult"):
        sota_exec.validate_timeout_mult(bad_tm)


@pytest.mark.parametrize(
    "bad_bin",
    [
        [],
        ["-e"],
        ["harbor;id"],
        ["harbor\nid"],
        ["harbor\x00"],
        ["harbor with space"],
    ],
)
def test_validate_harbor_bin_rejects_invalid(bad_bin: list[str]) -> None:
    with pytest.raises(ValueError, match="harbor"):
        sota_exec.validate_harbor_bin(bad_bin)


def test_validate_locked_env_args_accepts_official_and_rejects_tampered() -> None:
    args, _ = official.locked_env_args(probe_egress=True)
    assert sota_exec.validate_locked_env_args(args) == args

    for bad in (
        ["-e"],
        ["-e", "evil:Env"],
        ["--ek", "noequals"],
        ["--ek", "unknown_key=1"],
        ["--ek", "strict_egress=maybe"],
        ["--ek", "agent_allowed_hosts=api.anthropic.com;id"],
        ["--bad-flag", "x"],
    ):
        with pytest.raises(ValueError):
            sota_exec.validate_locked_env_args(bad)


def test_build_harbor_env_uses_explicit_allowlist_and_validates_overrides(
    tmp_path: Path,
) -> None:
    host = {
        "PATH": "/usr/bin:/bin",
        "HOME": "/home/tester",
        "DOCKER_HOST": "unix:///var/run/docker.sock",
        "AWS_SECRET_ACCESS_KEY": "must-not-leak",
        "GITHUB_TOKEN": "must-not-leak",
        "LD_PRELOAD": "/tmp/evil.so",
        "ANTHROPIC_OAUTH_TOKEN": "ambient-oauth",
        "CLAUDE_CODE_OAUTH_TOKEN": "ambient-cc-oauth",
        "BENCH_API_KEY_FILE": "/tmp/secret-key",
        "BENCH_CC_CREDENTIALS": "/tmp/creds.json",
        "UNRELATED_HOST_VAR": "noise",
    }
    hdir = tmp_path / "harbor_mod"
    bundle = tmp_path / "nycode.tgz"
    penv = sota_exec.build_harbor_env(
        host,
        arm_env={"NYCODE_HEADLESS_TRIM": "0"},
        lock_env={"PYTHONPATH": f"{hdir}:/extra"},
        extra_env={"PYTHONPATH": str(hdir)},
        auth_env={"ANTHROPIC_API_KEY": "sk-test", "ANTHROPIC_WORKSPACE_ID": "wrk_1"},
        api_mode=True,
        bundle_path=bundle,
        harbor_dir=hdir,
    )
    assert penv["PATH"] == "/usr/bin:/bin"
    assert penv["HOME"] == "/home/tester"
    assert penv["DOCKER_HOST"] == "unix:///var/run/docker.sock"
    assert penv["NYCODE_HEADLESS_TRIM"] == "0"
    assert penv["ANTHROPIC_API_KEY"] == "sk-test"
    assert penv["ANTHROPIC_WORKSPACE_ID"] == "wrk_1"
    assert penv["NYCODE_BUNDLE"] == str(bundle.resolve())
    assert penv["NYCODE_SOTA_EXPORT_DIFF"] == "1"
    assert (
        "NYCODE_REASONING_EFFORT" not in penv
    )  # nothing read it: effort is a Harbor agent flag
    assert penv["PYTHONPATH"] == f"{hdir.resolve()}:/extra"
    for secret in (
        "AWS_SECRET_ACCESS_KEY",
        "GITHUB_TOKEN",
        "LD_PRELOAD",
        "ANTHROPIC_OAUTH_TOKEN",
        "CLAUDE_CODE_OAUTH_TOKEN",
        "BENCH_API_KEY_FILE",
        "BENCH_CC_CREDENTIALS",
        "UNRELATED_HOST_VAR",
    ):
        assert secret not in penv


def test_build_harbor_env_passes_host_nycode_bundle() -> None:
    # `sota run` gives no bundle_path: an exported NYCODE_BUNDLE was dropped and nycode_agent.py fell back to
    # /tmp/nycode-bundle.tgz, measuring whatever build was last written there (2026-12-09).
    penv = sota_exec.build_harbor_env(
        {"NYCODE_BUNDLE": "/state/round/nycode-bundle.tgz"}
    )
    assert penv["NYCODE_BUNDLE"] == "/state/round/nycode-bundle.tgz"
    assert "NYCODE_SOTA_EXPORT_DIFF" not in penv


def test_build_harbor_env_gives_harbor_a_disk_tmpdir(tmp_path: Path) -> None:
    # As runners.run_harbor (bench/tests/runners/test_harbor_cmd.py): a host cleaner of the
    # /tmp tmpfs deleted Harbor's compose files mid-trial on 2026-12-11, so neither the
    # host's TMPDIR nor an arm's reaches Harbor; BENCH_STATE comes from the given host env.
    host = {"PATH": "/usr/bin", "TMPDIR": "/tmp", "BENCH_STATE": str(tmp_path)}
    penv = sota_exec.build_harbor_env(
        host, arm_env={"TMPDIR": "/tmp"}, extra_env={"TMPDIR": "/tmp"}
    )
    assert penv["TMPDIR"] == str((tmp_path / "harbor-tmp").resolve())
    assert (tmp_path / "harbor-tmp").stat().st_mode & 0o777 == 0o700


def test_run_harbor_check_gives_harbor_a_disk_tmpdir(
    tmp_path: Path, monkeypatch: MP
) -> None:
    # The third Harbor path (`sota validate`, nop/oracle trials) gets the same directory.
    monkeypatch.setenv("BENCH_STATE", str(tmp_path))
    monkeypatch.setattr(shutil, "which", lambda _: "/usr/bin/harbor")
    seen: dict[str, str] = {}

    def fake_run(
        argv: list[str], *, env: dict[str, str], **_: Any
    ) -> subprocess.CompletedProcess[str]:
        seen.update(env)
        return subprocess.CompletedProcess(argv, 1, "", "boom")

    monkeypatch.setattr(subprocess, "run", fake_run)
    official._run_harbor_check(
        "terminal-bench@2.0",
        "t-00",
        "oracle",
        tmp_path / "o",
        "j",
        [],
        {"TMPDIR": "/tmp"},
    )
    assert seen["TMPDIR"] == str((tmp_path / "harbor-tmp").resolve())


def test_build_harbor_env_rejects_bad_allowlisted_host_value_and_arm_env() -> None:
    with pytest.raises(ValueError, match="TERM"):
        sota_exec.build_harbor_env({"TERM": "xterm\ninjected"})
    with pytest.raises(ValueError, match="env key"):
        sota_exec.build_harbor_env({}, arm_env={"bad_lower": "1"})
    with pytest.raises(ValueError, match="env value"):
        sota_exec.build_harbor_env({}, arm_env={"NYCODE_FLAG": "1\x00"})


def test_build_harbor_cmd_cc_vanilla_api_effort_and_locked(
    tmp_path: Path, monkeypatch: MP
) -> None:
    monkeypatch.setenv("BENCH_HARBOR", "/usr/local/bin/harbor")
    env_args, _ = official.locked_env_args()
    cmd, extra, tok_name = sota_exec.build_harbor_cmd(
        dataset_ref="terminal-bench@2.0",
        arm="cc-vanilla",
        model="claude-sonnet-5-5",
        job_name="wave-0-1-t-00",
        harbor_root=tmp_path / "harbor",
        task_id="adaptive-rejection-sampler",
        harbor_dir=tmp_path / "hdir",
        api=True,
        workspace="wrk_123",
        timeout_mult=0.5,
        env_args=env_args,
        effort="high",
        arms_cfg={"cc-vanilla": {}},
    )
    assert cmd[0] == "/usr/local/bin/harbor"
    assert cmd[1] == "run"
    assert "-i" in cmd and "adaptive-rejection-sampler" in cmd
    assert "--ae" in cmd
    assert "ANTHROPIC_CUSTOM_HEADERS=anthropic-workspace-id: wrk_123" in cmd
    assert "CLAUDE_CODE_EFFORT_LEVEL=high" in cmd
    assert "locked_docker:LockedDockerEnvironment" in cmd
    assert extra == {}
    assert tok_name == "ANTHROPIC_API_KEY"


def test_build_harbor_cmd_rejects_tainted_bench_harbor(
    tmp_path: Path, monkeypatch: MP
) -> None:
    monkeypatch.setenv("BENCH_HARBOR", "harbor; rm -rf /")
    with pytest.raises(ValueError, match="harbor"):
        sota_exec.build_harbor_cmd(
            dataset_ref="terminal-bench@2.0",
            arm="nycode",
            model="claude-sonnet-5-5",
            job_name="wave-0-1-t-00",
            harbor_root=tmp_path / "harbor",
            task_id="t-00",
            harbor_dir=tmp_path / "hdir",
        )


def test_sota_paths_run_the_reference_vault_harbor(
    tmp_path: Path, monkeypatch: MP
) -> None:
    """ADR-0051: `bench sota` compares with references measured on Harbor 0.27.0 and never rerun, so its runs, task
    discovery and nop/oracle checks pin that version instead of the `harbor` on PATH."""
    monkeypatch.delenv("BENCH_HARBOR", raising=False)
    monkeypatch.setattr(shutil, "which", lambda _: "/usr/bin/harbor")
    pin = ["uvx", "--from", "harbor==0.27.0", "harbor"]
    cmd, _, _ = sota_exec.build_harbor_cmd(
        dataset_ref="terminal-bench@2.0",
        arm="nycode",
        model="claude-sonnet-5-5",
        job_name="wave-0-1-t-00",
        harbor_root=tmp_path / "harbor",
        task_id="t-00",
        harbor_dir=tmp_path / "hdir",
    )
    assert cmd[:5] == [*pin, "run"]
    seen: list[list[str]] = []

    def fake_run(argv: list[str], **_: Any) -> subprocess.CompletedProcess[str]:
        seen.append(argv)
        return subprocess.CompletedProcess(argv, 1, "", "boom")

    monkeypatch.setattr(subprocess, "run", fake_run)
    with pytest.raises(RuntimeError, match="download"):
        official.discover_dataset_tasks("terminal-bench@2.0", tmp_path / "ds")
    ran = official._run_harbor_check(
        "terminal-bench@2.0", "t-00", "oracle", tmp_path / "o", "j", [], {}
    )
    assert ran == (None, {}, "boom") and [c[:4] for c in seen] == [pin, pin]


def test_make_harbor_executor_runs_with_sanitized_cmd_and_env(
    tmp_path: Path, monkeypatch: MP
) -> None:
    key_file = tmp_path / "api.key"
    key_file.write_text("sk-ant-test-key\n")
    monkeypatch.setenv("BENCH_HARBOR", "/usr/bin/harbor")
    monkeypatch.setenv("BENCH_API_KEY_FILE", str(key_file))
    monkeypatch.setenv("BENCH_ANTHROPIC_WORKSPACE_ID", "wrk_clean_1")
    monkeypatch.setenv("AWS_SECRET_ACCESS_KEY", "should-not-pass")
    monkeypatch.setenv("ANTHROPIC_OAUTH_TOKEN", "should-not-pass")

    captured: dict[str, Any] = {}

    def fake_run(
        cmd: list[str], *, env: dict[str, str], **kwargs: Any
    ) -> subprocess.CompletedProcess[str]:
        captured["cmd"] = cmd
        captured["env"] = env
        job_dir = Path(cmd[cmd.index("-o") + 1]) / cmd[cmd.index("--job-name") + 1]
        tdir = job_dir / "t-00__trial"
        (tdir / "agent").mkdir(parents=True)
        (tdir / "result.json").write_text(
            json.dumps(
                {
                    "task_name": "t-00",
                    "started_at": "2026-12-03T10:00:00Z",
                    "finished_at": "2026-12-03T10:00:30Z",
                    "verifier_result": {"rewards": {"reward": 1.0}},
                    "agent_result": {"cost_usd": 0.12},
                }
            )
        )
        (tdir / "agent" / "sota_provenance.json").write_text(
            json.dumps({"image_digest": "sha256:abc123", "egress_blocked_lines": 0})
        )
        return subprocess.CompletedProcess(cmd, 0, "", "")

    monkeypatch.setattr(subprocess, "run", fake_run)

    run_fn = interleave._make_harbor_executor(
        suite="sota_tb2",
        suite_cfg={"dataset": "terminal-bench@2.0"},
        model="claude-sonnet-5-5",
        effort="medium",
        locked=True,
        verifier_mode="no_network",
        pricing=official.load_pricing(),
        out_dir=tmp_path / "out",
        bundles={"nycode": tmp_path / "nycode.tgz"},
        arms_cfg={"nycode": {"env": {"NYCODE_HEADLESS_TRIM": "0"}}},
    )
    run, trial_dir = run_fn(
        "nycode", "t-00", 0, tmp_path / "out" / "arms" / "nycode", "wave-0-1-t-00"
    )
    assert run["passed"] is True
    assert run["image_digest"] == "sha256:abc123"
    assert trial_dir is not None and trial_dir.is_dir()
    assert captured["cmd"][0] == "/usr/bin/harbor"
    assert captured["env"]["ANTHROPIC_API_KEY"] == "sk-ant-test-key"
    assert captured["env"]["ANTHROPIC_WORKSPACE_ID"] == "wrk_clean_1"
    assert captured["env"]["NYCODE_HEADLESS_TRIM"] == "0"
    assert "NYCODE_REASONING_EFFORT" not in captured["env"]
    assert captured["cmd"][captured["cmd"].index("--ak") + 1] == "thinking=medium"
    assert "AWS_SECRET_ACCESS_KEY" not in captured["env"]
    assert "ANTHROPIC_OAUTH_TOKEN" not in captured["env"]


def test_make_harbor_executor_rejects_bad_inputs_before_subprocess(
    tmp_path: Path, monkeypatch: MP
) -> None:
    called = False

    def fail_if_called(*args: Any, **kwargs: Any) -> Any:
        nonlocal called
        called = True
        raise AssertionError("subprocess.run must not be called on rejected input")

    monkeypatch.setattr(subprocess, "run", fail_if_called)

    # Factory-time rejections
    with pytest.raises(ValueError, match="effort"):
        interleave._make_harbor_executor(
            suite="sota_tb2",
            suite_cfg={"dataset": "terminal-bench@2.0"},
            model="claude-sonnet-5-5",
            effort="bogus;id",
            locked=True,
            verifier_mode="no_network",
            pricing={},
            out_dir=tmp_path,
            bundles={},
            arms_cfg={"nycode": {}},
        )

    # Per-trial rejections
    key_file = tmp_path / "api.key"
    key_file.write_text("sk-ant-test-key\n")
    monkeypatch.setenv("BENCH_HARBOR", "/usr/bin/harbor")
    monkeypatch.setenv("BENCH_API_KEY_FILE", str(key_file))
    monkeypatch.setenv("BENCH_ANTHROPIC_WORKSPACE_ID", "wrk_ok")

    run_fn = interleave._make_harbor_executor(
        suite="sota_tb2",
        suite_cfg={"dataset": "terminal-bench@2.0"},
        model="claude-sonnet-5-5",
        effort="medium",
        locked=True,
        verifier_mode="no_network",
        pricing={},
        out_dir=tmp_path,
        bundles={},
        arms_cfg={"nycode": {}},
    )

    with pytest.raises(ValueError, match="task_id"):
        run_fn("nycode", "t-00; id", 0, tmp_path / "arm", "wave-0-1-t-00")

    with pytest.raises(ValueError, match="unknown arm"):
        run_fn("cc-vanilla", "t-00", 0, tmp_path / "arm", "wave-0-1-t-00")

    with pytest.raises(ValueError, match="job_name"):
        run_fn("nycode", "t-00", 0, tmp_path / "arm", "../escape")

    monkeypatch.setenv("BENCH_ANTHROPIC_WORKSPACE_ID", "wrk\r\nInjected: 1")
    with pytest.raises(ValueError, match="workspace"):
        run_fn("nycode", "t-00", 0, tmp_path / "arm", "wave-0-1-t-00")

    assert called is False


def test_prepare_harbor_trial_oauth_mode_and_empty_key_rejection(
    tmp_path: Path, monkeypatch: MP
) -> None:
    monkeypatch.setenv("BENCH_HARBOR", "/usr/bin/harbor")

    # Empty key file -> ValueError
    empty_key = tmp_path / "empty.key"
    empty_key.write_text("   \n")
    with pytest.raises(ValueError, match="BENCH_API_KEY_FILE is empty"):
        sota_exec.prepare_harbor_trial(
            dataset_ref="terminal-bench@2.0",
            arm="nycode",
            model="claude-sonnet-5-5",
            effort="default",
            task_id="t-00",
            job_name="wave-0-1-t-00",
            harbor_root=tmp_path / "harbor",
            harbor_dir=tmp_path / "hdir",
            bench_dir=tmp_path,
            host_env={"BENCH_API_KEY_FILE": str(empty_key)},
        )

    # OAuth mode -> invokes oauth-token.sh with allowlisted env only
    oauth_seen: dict[str, Any] = {}

    def fake_oauth_run(
        cmd: list[str], *, env: dict[str, str], **kwargs: Any
    ) -> subprocess.CompletedProcess[str]:
        oauth_seen["cmd"] = cmd
        oauth_seen["env"] = env
        return subprocess.CompletedProcess(cmd, 0, "oauth-secret-tok\n", "")

    monkeypatch.setattr(subprocess, "run", fake_oauth_run)
    cmd, penv = sota_exec.prepare_harbor_trial(
        dataset_ref="terminal-bench@2.0",
        arm="nycode",
        model="claude-sonnet-5-5",
        effort="default",
        task_id="t-00",
        job_name="wave-0-1-t-00",
        harbor_root=tmp_path / "harbor",
        harbor_dir=tmp_path / "hdir",
        bench_dir=tmp_path,
        host_env={
            "PATH": "/usr/bin",
            "HOME": "/home/u",
            "BENCH_CC_CREDENTIALS": "/home/u/.claude/creds.json",
            "UNRELATED": "drop-me",
        },
    )
    assert cmd[0] == "/usr/bin/harbor"
    assert oauth_seen["cmd"][:4] == ["bash", "--noprofile", "--norc", "-c"]
    assert set(oauth_seen["env"]) == {"PATH", "HOME", "BENCH_CC_CREDENTIALS"}
    assert penv["ANTHROPIC_OAUTH_TOKEN"] == "oauth-secret-tok"
    assert "BENCH_CC_CREDENTIALS" not in penv
    assert "UNRELATED" not in penv


def test_host_policy_accepts_the_tb21_allowlist_and_rejects_injection() -> None:
    from bench.harbor import sota_cli

    hosts = sota_cli._TB21_PKG_HOSTS
    assert len("nodejs.org," + hosts) > 512 and "*.us.archive.org" in hosts
    for spec in ("nodejs.org," + hosts, "allowlist:" + hosts):
        assert sota_exec.validate_host_policy(spec) == spec
    setup = sota_cli.DEFAULT_SOTA_SUITES["sota_tb21"]["setup_allowed_hosts"]
    assert {"nodejs.org", "downloads.claude.ai", "registry.npmjs.org"} <= set(
        setup.split(",")
    )
    assert sota_exec.validate_host_policy(setup) == setup
    for bad in ("a.org,*", "a.org;rm", "*a.org", "a.org $(x)", "-x", "a" * 2049):
        with pytest.raises(ValueError):
            sota_exec.validate_host_policy(bad)
