"""Pinned model and effort (bench/pins, suites.toml [pins]): scope lookup, refusals, the flags each arm gets.

Tests use the pinned ids themselves (no env bypass of the pins exists)."""

import itertools
import json
import re
from pathlib import Path

import pytest

from bench import pins
from bench import run as rb
from bench.harbor import sota_cli, sota_exec
from bench.tests.helpers import BENCH, CF, MP, script

SONNET, OPUS, EFFORT = "claude-sonnet-5-5", "claude-opus-5-5", "medium"
ARMS = ("nycode", "cc-vanilla", "pi-vanilla")


def test_scope_lookup() -> None:
    for name in ("pr", "baseline", "tb41", "s2", "sota_tb21", "sota_tb2", "unknown"):
        assert pins.scope_for(name) == pins.Pin("default", SONNET, EFFORT)
    assert pins.scope_for("sota_tb41_opus") == pins.Pin("opus", OPUS, EFFORT)


@pytest.mark.parametrize(
    ("name", "model", "effort"),
    [
        ("pr", OPUS, None),
        ("sota_tb21", OPUS, EFFORT),
        ("sota_tb41_opus", SONNET, EFFORT),
        ("sota_tb41_opus", OPUS, "high"),
        ("sota_tb21", SONNET, "default"),
        ("sota_tb21", SONNET, "none"),
        ("sota_tb21", SONNET, ""),
    ],
)
def test_require_refuses_a_model_or_effort_that_is_not_the_pin(name: str, model: str, effort: str | None) -> None:  # fmt: skip
    with pytest.raises(pins.PinError, match=r"pinned to .*bench/suites\.toml \[pins\.(default|opus)\]"):  # fmt: skip
        pins.require(name, model, effort)


def test_require_accepts_the_pin_and_absent_values() -> None:
    assert pins.require("pr", SONNET, EFFORT).model == SONNET
    assert pins.require("sota_tb41_opus", OPUS).effort == EFFORT
    assert pins.require("sota_tb41_opus").table == "opus"


def test_pins_are_outside_the_suite_tables_and_the_opus_suite_loads() -> None:
    assert "pins" not in rb.load_toml(BENCH / "suites.toml")["suite"]
    cfg = sota_cli.load_suites_cfg()["sota_tb41_opus"]
    assert cfg["dataset"].startswith(
        "terminal-bench/terminal-bench-cpu-only@sha256:ff571d94"
    )
    assert (cfg["n_official"], cfg["seed"], cfg["heldout_pct"], cfg["agent_timeout_multiplier"]) == (63, 20261220, 0, 0.125)  # fmt: skip
    # the manifest is bench/tasks/tb41cpu.json, written by `sota validate --write-manifest`
    manifest, _ = sota_cli._load_suite_manifest("sota_tb41_opus", cfg)
    assert manifest["tasks"]


def test_opus_pricing_row() -> None:
    row = json.loads((BENCH / "tasks/pricing.json").read_text())["models"][OPUS]
    assert (row["input_per_mtok"], row["output_per_mtok"], row["cache_read_per_mtok"], row["cache_write_per_mtok"]) == (4.0, 20.0, 0.2, 5.0)  # fmt: skip


def test_sonnet_pricing_row_is_the_published_rate() -> None:
    row = json.loads((BENCH / "tasks/pricing.json").read_text())["models"][SONNET]
    assert (row["input_per_mtok"], row["output_per_mtok"], row["cache_read_per_mtok"], row["cache_write_per_mtok"], row["reasoning_per_mtok"]) == (2.0, 10.0, 0.1, 2.5, 10.0)  # fmt: skip


def test_agent_args_per_arm() -> None:
    assert pins.agent_args("cc-vanilla", EFFORT) == ["--ae", "CLAUDE_CODE_EFFORT_LEVEL=medium"]  # fmt: skip
    for arm in ("pi-vanilla", "nycode", "nycode-todo-v1"):
        assert pins.agent_args(arm, EFFORT) == ["--ak", "thinking=medium"]


def test_arm_scripts_carry_the_pinned_effort() -> None:
    eff = pins.scope_for("pr").effort
    want = {
        "claude-vanilla": rf"CLAUDE_CODE_EFFORT_LEVEL={eff}\b",
        "pi-vanilla": rf"--thinking {eff}\b",
        "nycode": rf'exec "\$bin" --thinking {eff}\b',
    }
    for name, pattern in want.items():
        assert re.search(pattern, (BENCH / "arms" / name).read_text()), name
    arms = rb.load_toml(BENCH / "arms.toml")
    assert {a["effort"] for a in arms.values()} == {eff}


@pytest.mark.parametrize("arm", [*ARMS, "nycode-ponytail-off"])
def test_sota_cmd_sets_the_effort_for_every_arm(arm: str, tmp_path: Path, monkeypatch: MP) -> None:  # fmt: skip
    monkeypatch.setenv("BENCH_HARBOR", "/usr/local/bin/harbor")
    cmd, _, _ = sota_exec.build_harbor_cmd(
        dataset_ref="terminal-bench@2.0", arm=arm, model=SONNET, job_name="j-1",
        harbor_root=tmp_path / "h", task_id="t-00", harbor_dir=tmp_path / "hd",
        effort=EFFORT, arms_cfg={arm: {}},
    )  # fmt: skip
    flag, value = pins.agent_args(arm, EFFORT)
    assert (flag, value) in itertools.pairwise(cmd)
    assert ("CLAUDE_CODE_EFFORT_LEVEL=medium" in cmd) == (arm == "cc-vanilla")
    assert ("thinking=medium" in cmd) == (arm != "cc-vanilla")


@pytest.mark.parametrize("arm", [*ARMS, "nycode-ponytail-off"])
def test_tier_harbor_step_sets_the_effort_for_every_arm(arm: str, tmp_path: Path, monkeypatch: MP) -> None:  # fmt: skip
    rec = tmp_path / "argv"
    monkeypatch.setenv(
        "BENCH_HARBOR", str(script(tmp_path / "h", f'echo "$@" >> {rec}\n'))
    )
    monkeypatch.setenv("BENCH_STAGE", str(tmp_path))
    monkeypatch.setattr(rb, "oauth_token", lambda: "tok")
    (tmp_path / ".ready").touch()
    (tmp_path / ".overlay-sha").write_text("x")
    hd = tmp_path / "hd"
    hd.mkdir()
    script(hd / "bundle.sh", "touch $1\n")
    monkeypatch.setattr(rb, "HARBOR_DIR", hd)
    s: rb.Step = {
        "suite": "s2", "k": 1, "st": {}, "tasks": ["a"],
        "cfg": {"dataset": "ds", "seed": 1, "heldout_pct": 10},
    }  # fmt: skip
    rb._harbor_step(s, arm, SONNET, tmp_path / "o", 5.0)
    argv = rec.read_text()
    assert ("CLAUDE_CODE_EFFORT_LEVEL=medium" in argv) == (arm == "cc-vanilla")
    assert ("thinking=medium" in argv) == (arm != "cc-vanilla")


def test_bench_run_refuses_another_model(capsys: CF) -> None:  # fmt: skip
    argv = ["run", "--arm", "nycode", "--tier", "pr", "--budget-usd", "1", "--dry-run"]
    assert rb.main([*argv, "--model", OPUS]) == 2
    assert "pinned to 'claude-sonnet-5-5'" in capsys.readouterr().err
    assert rb.main([*argv, "--model", SONNET]) == 0


def test_execute_records_the_effort_next_to_the_model(tmp_path: Path) -> None:
    arms = {"fake": {"runner": "run.py", "bin": str(script(tmp_path / "farm", "echo v\n")), "version": "v0"}}  # fmt: skip
    out = tmp_path / "out"
    rb.execute("fake", "pr", SONNET, 1.0, [], arms, out)
    meta = json.loads((out / "meta.json").read_text())
    assert (meta["model"], meta["effort"]) == (SONNET, EFFORT)


@pytest.mark.parametrize("sub", ["run", "plan"])
@pytest.mark.parametrize(
    ("suite", "model", "effort"),
    [
        ("sota_tb21", OPUS, EFFORT),
        ("sota_tb21", SONNET, "high"),
        ("sota_tb41_opus", SONNET, EFFORT),
        ("sota_tb41_opus", OPUS, "low"),
    ],
)
def test_sota_refuses_a_model_or_effort_that_is_not_the_pin(sub: str, suite: str, model: str, effort: str, capsys: CF) -> None:  # fmt: skip
    extra = ["--budget-usd", "1", "--dry-run"] if sub == "run" else []
    assert sota_cli.main([sub, "--suite", suite, "--model", model, "--effort", effort, *extra]) == 2  # fmt: skip
    assert "pinned to" in capsys.readouterr().err


def test_sota_accepts_the_pins(capsys: CF) -> None:
    ok = ["run", "--suite", "sota_tb41_opus", "--arms", ",".join(ARMS), "--model", OPUS, "--effort", EFFORT, "--budget-usd", "250", "--dry-run"]  # fmt: skip
    assert sota_cli.main(ok) == 0
    assert sota_cli.main(["plan", "--suite", "sota_tb41_opus", "--sims", "20", "--model", OPUS]) == 0  # fmt: skip
    assert sota_cli.main(["plan", "--suite", "sota_tb21", "--sims", "20"]) == 0
