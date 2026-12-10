"""Tests for fail-closed PR diff scoping, scoped gate filtering, and benchmark recommender."""

from __future__ import annotations

import json
import re
from pathlib import Path

import pytest

from bench import run as bench_run
from bench.classify import scope
from bench.harbor import sota_cli
from bench.sota import official


def test_non_functional_diff_runs_zero_suites() -> None:
    res = scope.scope_files(["docs/bench/RUNBOOK.md", "bench/sota/planner.py"])
    assert res["functional"] is False
    assert res["suites"] == []


def test_isolated_plan_extension_scopes_to_s4_only() -> None:
    res = scope.scope_files(["packages/coding-agent/src/extensions/plan-mode/index.ts"])
    assert res["functional"] is True
    assert res["scoped"] is True
    assert res["suites"] == ["s4"]
    assert res["fallback_all"] is False


def test_isolated_subagents_and_permissions_combine_cleanly() -> None:
    res = scope.scope_files(
        [
            "packages/coding-agent/src/extensions/subagents/runner.ts",
            "packages/coding-agent/src/core/permissions/policy.ts",
        ]
    )
    assert res["functional"] is True
    assert res["scoped"] is True
    assert res["suites"] == ["s1", "s5"]


def test_core_or_unknown_functional_file_fails_closed_to_all_suites() -> None:
    for path in (
        "packages/ai/src/api/anthropic-messages.ts",
        "packages/coding-agent/src/core/agent-session.ts",
        "packages/coding-agent/package.json",
        "packages/coding-agent/src/extensions/unrecognized-ext/index.ts",
    ):
        res = scope.scope_files([path])
        assert res["functional"] is True
        assert res["fallback_all"] is True
        assert res["suites"] == list(scope.ALL_PR_SUITES)


def test_scoped_gate_filters_frozen_baseline_without_false_missing(
    tmp_path: Path,
) -> None:
    base_d = tmp_path / "base"
    cand_d = tmp_path / "cand"
    base_d.mkdir()
    cand_d.mkdir()
    meta = {"model": "m", "arm_version": "v", "overlay_sha": "o", "jobs": 4}
    (base_d / "meta.json").write_text(json.dumps(meta))
    (cand_d / "meta.json").write_text(json.dumps({**meta, "scoped_suites": ["s4"]}))
    b_runs = [
        {
            "suite": "s4",
            "task_id": f"p-{i}",
            "rep": rep,
            "passed": True,
            "cost_usd": 0.1,
            "wall_s": 5.0,
            "turns": 2,
        }
        for i in range(6)
        for rep in range(3)
    ] + [
        {
            "suite": "s2",
            "task_id": f"h-{i}",
            "rep": 0,
            "passed": True,
            "cost_usd": 0.3,
            "wall_s": 30.0,
            "turns": 5,
        }
        for i in range(4)
    ]
    c_runs = [
        {
            "suite": "s4",
            "task_id": f"p-{i}",
            "rep": rep,
            "passed": True,
            "cost_usd": 0.1,
            "wall_s": 5.0,
            "turns": 2,
        }
        for i in range(6)
        for rep in range(3)
    ]
    (base_d / "runs.jsonl").write_text("".join(json.dumps(r) + "\n" for r in b_runs))
    (cand_d / "runs.jsonl").write_text("".join(json.dumps(r) + "\n" for r in c_runs))

    v, md, code = scope.scoped_gate(base_d, cand_d)
    assert v["verdict"] == "PASS"
    assert code == 0
    assert v["n"] == 6
    assert v["missing"] == []
    assert v["scoped_suites"] == ["s4"]
    assert "Escopo econômico de diff: suítes impactadas s4" in md


def _suites_cfg() -> dict[str, dict[str, object]]:
    return dict(sota_cli.load_suites_cfg())


def test_recommend_speed_is_zero_cost() -> None:
    rec = scope.recommend(goal="speed", suites_cfg=_suites_cfg())
    assert rec["mode"] == "contract_speed"
    assert rec["est_cost_usd"] == 0.0
    assert "bench/contract/speed.py" in str(rec["run_command"])


def test_recommend_auto_non_functional_skips_paid_runs() -> None:
    diff = scope.scope_files(["docs/bench/RUNBOOK.md", "README.md"])
    rec = scope.recommend(goal="auto", suites_cfg=_suites_cfg(), diff_result=diff)
    assert rec["mode"] == "skip"
    assert rec["est_cost_usd"] == 0.0
    assert rec["saved_pct"] == 100.0
    assert rec["run_command"] is None


def test_recommend_auto_isolated_plan_and_mcp_scopes() -> None:
    cfg = _suites_cfg()
    plan_diff = scope.scope_files(
        ["packages/coding-agent/src/extensions/plan-mode/index.ts"]
    )
    rec_plan = scope.recommend(goal="auto", suites_cfg=cfg, diff_result=plan_diff)
    assert rec_plan["mode"] == "pr_scoped"
    assert rec_plan["suites"] == ["s4"]
    # bench-pr.sh runs the full pr tier: the estimate is that tier and the suite-level saving is only a note
    # (it never read the BENCH_PR_SCOPED=1 this used to print, docs/MEMORY.md).
    assert rec_plan["est_cost_usd"] == rec_plan["cold_cost_usd"] > 0
    assert rec_plan["saved_pct"] == 0.0
    assert rec_plan["run_command"] == "bench/tools/bench-pr.sh --pr <PR>"
    scoped_note = re.search(
        r"a gate on s4 alone would cost US\$[\d.]+ \(-([\d.]+)%\)", rec_plan["notes"][0]
    )
    assert scoped_note is not None and float(scoped_note.group(1)) > 70.0
    assert rec_plan["followup_sota"] is None

    mcp_diff = scope.scope_files(
        ["packages/coding-agent/src/extensions/codemode/index.ts"]
    )
    rec_mcp = scope.recommend(goal="auto", suites_cfg=cfg, diff_result=mcp_diff)
    assert rec_mcp["mode"] == "pr_scoped"
    assert rec_mcp["suites"] == ["s1"]
    assert rec_mcp["followup_sota"] is not None
    assert rec_mcp["followup_sota"]["suite"] == "sota_mcp"


def test_recommend_auto_core_fails_closed_with_sota_followup() -> None:
    core_diff = scope.scope_files(["packages/coding-agent/src/core/agent-session.ts"])
    rec = scope.recommend(goal="auto", suites_cfg=_suites_cfg(), diff_result=core_diff)
    assert rec["mode"] == "pr_full"
    assert rec["suites"] == list(scope.ALL_PR_SUITES)
    assert rec["followup_sota"] is not None
    assert rec["followup_sota"]["suite"] == "sota_tb21"


def test_recommend_sota_reflects_reference_vault_savings() -> None:
    cfg = _suites_cfg()
    cold = scope.recommend(goal="sota", suites_cfg=cfg, ref_counter=lambda _s, _a: 0)
    warm = scope.recommend(
        goal="sota",
        suites_cfg=cfg,
        ref_counter=lambda _s, arm: 178 if arm in scope.REFERENCE_ARMS else 0,
    )
    assert cold["suite"] == "sota_tb21"
    assert cold["n"] == 89 and cold["k"] == 2
    assert cold["saved_usd"] == 0.0
    assert warm["saved_pct"] == 66.7
    assert warm["est_cost_usd"] == warm["projected_warm_cost_usd"]
    assert warm["est_cost_usd"] < cold["est_cost_usd"]
    assert any(
        "--stored-refs cc-vanilla,pi-vanilla" in c for c in warm["prep_commands"]
    )


def test_recommend_cost_swe_mcp_and_invalid_goal() -> None:
    cfg = _suites_cfg()
    rec_cost = scope.recommend(goal="cost", suites_cfg=cfg)
    assert rec_cost["suite"] == "sota_tb21" and rec_cost["k"] == 1
    rec_swe = scope.recommend(goal="swe", suites_cfg=cfg)
    assert (
        rec_swe["suite"] == "sota_swe_pro" and rec_swe["n"] == 50 and rec_swe["k"] == 1
    )
    rec_mcp = scope.recommend(goal="mcp", suites_cfg=cfg)
    assert rec_mcp["suite"] == "sota_mcp" and rec_mcp["n"] == 24 and rec_mcp["k"] == 2
    rec_fast = scope.recommend(
        goal="fast",
        suites_cfg=cfg,
        ref_counter=lambda _s, arm: 45 if arm in scope.REFERENCE_ARMS else 0,
    )
    assert (
        rec_fast["mode"] == "sota_fast" and rec_fast["n"] == 45 and rec_fast["k"] == 1
    )
    assert rec_fast["est_cost_usd"] == round(45 * 0.28, 2)
    rec_w2 = scope.recommend(
        goal="sota",
        suites_cfg=cfg,
        wave2_n=45,
        ref_counter=lambda _s, arm: 134 if arm in scope.REFERENCE_ARMS else 0,
    )
    assert rec_w2["wave2_n"] == 45
    assert rec_w2["est_cost_usd"] == round(134 * 0.28, 2)
    assert "--wave2-n 45" in str(rec_w2["run_command"])
    with pytest.raises(ValueError, match="unknown goal"):
        scope.recommend(goal="bogus", suites_cfg=cfg)


def test_sota_cli_recommend_reads_reference_vault(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    cfg = _suites_cfg()
    ds = str(cfg["sota_tb21"]["dataset"])
    store = official.ReferenceStore(tmp_path)
    for arm in ("cc-vanilla", "pi-vanilla"):
        runs = [
            {
                "task_id": f"terminal-bench/task-{i:03d}",
                "rep": rep,
                "passed": True,
                "cost_usd": 0.25,
                "error": None,
            }
            for i in range(89)
            for rep in range(2)
        ]
        store.save_runs("sota_tb21", ds, "claude-sonnet-5-5", "medium", arm, runs, {})

    rc = sota_cli.main(
        [
            "recommend",
            "--goal",
            "sota",
            "--ref-store",
            str(tmp_path),
            "--json",
        ]
    )
    assert rc == 0
    payload = json.loads(capsys.readouterr().out)
    assert payload["suite"] == "sota_tb21"
    assert payload["saved_pct"] == 66.7
    rendered = scope.render_recommendation(payload)
    assert "Reference Vault hit" in rendered

    rc_files = sota_cli.main(
        [
            "recommend",
            "--goal",
            "auto",
            "--files",
            "packages/coding-agent/src/extensions/plan-mode/index.ts",
        ]
    )
    assert rc_files == 0
    out_text = capsys.readouterr().out
    assert "pr_scoped" in out_text
    assert "BENCH_PR_SCOPED" not in out_text
    assert "$ bench/tools/bench-pr.sh --pr <PR>" in out_text


def test_run_py_sota_subcommand_dispatch(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    rc = bench_run.main(
        [
            "sota",
            "recommend",
            "--goal",
            "auto",
            "--files",
            "docs/bench/RUNBOOK.md",
            "--ref-store",
            str(tmp_path),
            "--json",
        ]
    )
    assert rc == 0
    payload = json.loads(capsys.readouterr().out)
    assert payload["mode"] == "skip"
    assert payload["est_cost_usd"] == 0.0

    rc_plan = bench_run.main(
        [
            "sota",
            "plan",
            "--suite",
            "sota_tb2",
            "--ns",
            "40,77",
            "--ks",
            "1,2",
            "--sims",
            "100",
        ]
    )
    assert rc_plan == 0
    assert "sota_tb2" in capsys.readouterr().out
