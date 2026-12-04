"""Zero-cost SOTA precision & power planner tests."""

from __future__ import annotations

from pathlib import Path

from bench.harbor import sota_cli
from bench.sota import planner


def test_planner_recommends_tb2_full_k2_and_calibrates_null(tmp_path: Path) -> None:
    data = planner.plan(
        suite="sota_tb21",
        n_official=77,
        arms=["nycode", "cc-vanilla"],
        stored_ref_arms=["cc-vanilla"],
        est_cost_usd=0.28,
        est_wall_s=210.0,
        jobs=8,
        budget_usd=60.0,
        eps_bench=0.04,
        target_savings=0.20,
        ns=[40, 77],
        ks=[1, 2],
        sims=200,
    )
    assert data["status"] == "READY"
    assert data["recommended"] is not None
    assert data["recommended"]["n"] == 77
    assert data["recommended"]["k"] == 2
    assert data["recommended"]["hw90_bench_med"] <= 0.04
    assert data["recommended"]["power_cost_win"] >= 0.90
    # Null false-positive rate stays well-calibrated (~0.05)
    for nc in data["null_calibration"]:
        assert nc["fp_acc_sup"] <= 0.12
        assert nc["fp_cost_win"] <= 0.12

    md = planner.render_plan(data)
    assert "READY" in md and "cc-vanilla" in md
    out_j = tmp_path / "plan.json"
    planner.save_plan(data, out_j)
    assert out_j.is_file()


def test_planner_fires_futility_gate_when_budget_too_small() -> None:
    data = planner.plan(
        suite="sota_swe_pro",
        n_official=731,
        arms=["nycode", "cc-vanilla"],
        est_cost_usd=1.20,
        budget_usd=10.0,
        eps_bench=0.03,
        ns=[30, 50],
        ks=[1, 2],
        sims=150,
    )
    assert data["status"] == "FUTILE"
    assert data["recommended"] is None
    assert "FUTILIDADE" in data["reason"]


def test_sota_cli_parser_and_dry_run_tb2_exact_n_official() -> None:
    """Regression: argparse help strings parse on Python 3.14 and legacy tb2.json subtracts excluded -> N=77."""
    rc = sota_cli.main(
        [
            "run",
            "--suite",
            "sota_tb2",
            "--arms",
            "nycode,cc-vanilla",
            "--model",
            "claude-sonnet-5-5",
            "--k",
            "2",
            "--budget-usd",
            "100",
            "--dry-run",
        ]
    )
    assert rc == 0


def test_planner_recommends_partial_wave2_under_tight_budget() -> None:
    """When budget fits partial Wave 2 (US$ 37.5) but not full k=2 (US$ 49.8), planner picks partial Wave 2."""
    data = planner.plan(
        suite="sota_tb21",
        n_official=89,
        arms=["nycode", "cc-vanilla", "pi-vanilla"],
        stored_ref_arms=["cc-vanilla", "pi-vanilla"],
        est_cost_usd=0.28,
        est_wall_s=210.0,
        jobs=8,
        budget_usd=42.0,
        eps_bench=0.04,
        stochastic_share=0.20,
        ns=[89],
        ks=[1, 2],
        sims=200,
    )
    assert data["status"] == "READY"
    rec = data["recommended"]
    assert rec is not None
    assert rec["n"] == 89 and rec["k"] == 2
    assert rec["wave2_n"] in (30, 45, 60)
    assert rec["est_cost_exp"] <= 42.0
    assert rec["hw90_bench_med"] <= 0.04
    assert rec["power_cost_win"] >= 0.90
    md = planner.render_plan(data)
    assert f"2 (w2={rec['wave2_n']})" in md
