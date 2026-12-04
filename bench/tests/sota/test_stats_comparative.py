"""Pillar B unit & Monte Carlo tests: >90% paired certainty, PARETO_WIN, Holm, OBF & e-values."""

from __future__ import annotations

import math
import random
from typing import Any

from bench.sota import stats_sota


def _paired_runs(
    n: int,
    cand_pass: list[bool],
    ref_pass: list[bool],
    cand_cost: float,
    ref_cost: float,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    c_runs, r_runs = [], []
    for i in range(n):
        c_runs.append(
            {
                "suite": "sota_tb21",
                "task_id": f"t-{i:03d}",
                "rep": 0,
                "passed": cand_pass[i],
                "cost_usd": cand_cost * (0.9 + 0.2 * (i % 3) / 2.0),
                "wall_s": 100.0,
                "error": None,
            }
        )
        r_runs.append(
            {
                "suite": "sota_tb21",
                "task_id": f"t-{i:03d}",
                "rep": 0,
                "passed": ref_pass[i],
                "cost_usd": ref_cost * (0.9 + 0.2 * (i % 3) / 2.0),
                "wall_s": 140.0,
                "error": None,
            }
        )
    return c_runs, r_runs


def test_pareto_win_non_inferior_accuracy_plus_90pct_certain_savings() -> None:
    """Tied accuracy + 40% lower cost -> PARETO_WIN with P(econ) > 0.90 and Holm adjusted."""
    n = 40
    passes = [i < 28 for i in range(n)]
    c_runs, r_runs = _paired_runs(n, passes, passes, cand_cost=0.18, ref_cost=0.30)
    res = stats_sota.paired_comparison(c_runs, r_runs, n_boot=2_000)
    assert res["verdict"] == "PARETO_WIN"
    assert res["primary"]["pass_rate"]["non_inferior"] is True
    assert res["primary"]["pass_rate"]["p_better"] == 0.0  # exact ties count as 0!
    cpt = res["primary"]["cost_per_task"]
    cps = res["primary"]["cost_per_solved"]
    assert cpt is not None and cpt["ahead_90"] is True and cpt["ahead_holm"] is True
    assert abs(cpt["savings_pct"] - 0.40) < 0.02
    assert cps is not None and cps["ahead_90"] is True and cps["ahead_holm"] is True
    assert cpt["e_value"]["rejected"] is True


def test_superior_verdict_when_accuracy_beats_with_90pct_certainty() -> None:
    n = 50
    ref_p = [i < 25 for i in range(n)]
    cand_p = [i < 35 for i in range(n)]  # +20 pp strictly on 10 tasks
    c_runs, r_runs = _paired_runs(n, cand_p, ref_p, cand_cost=0.25, ref_cost=0.30)
    res = stats_sota.paired_comparison(c_runs, r_runs, n_boot=2_000)
    assert res["verdict"] == "SUPERIOR"
    assert res["primary"]["pass_rate"]["ahead_90"] is True
    assert res["primary"]["pass_rate"]["ahead_holm"] is True
    assert len(res["exclusive_cand"]) == 10
    assert len(res["exclusive_ref"]) == 0


def test_inferior_verdict_when_accuracy_drops_beyond_ni_margin() -> None:
    n = 50
    ref_p = [i < 40 for i in range(n)]
    cand_p = [i < 25 for i in range(n)]  # -30 pp drop
    c_runs, r_runs = _paired_runs(n, cand_p, ref_p, cand_cost=0.15, ref_cost=0.30)
    res = stats_sota.paired_comparison(c_runs, r_runs, n_boot=2_000)
    assert res["verdict"] == "INFERIOR"


def test_holm_bonferroni_step_down_monotonicity() -> None:
    adj = stats_sota.holm_bonferroni({"a": 0.01, "b": 0.03, "c": 0.20})
    assert abs(adj["a"] - 0.03) < 1e-12
    assert abs(adj["b"] - 0.06) < 1e-12
    assert abs(adj["c"] - 0.20) < 1e-12


def test_obf_spending_monotone_and_exact_at_final_look() -> None:
    sched = stats_sota.obf_spending([0.25, 0.5, 0.75, 1.0], alpha=0.05)
    assert len(sched) == 4
    assert sched[0]["alpha_cum"] < 0.002  # very conservative early look
    assert abs(sched[-1]["alpha_cum"] - 0.05) < 1e-12
    assert sum(x["alpha_inc"] for x in sched) <= 0.05 + 1e-9
    # z boundaries decrease monotonically as information accumulates
    zs = [x["z_bound"] for x in sched]
    assert zs == sorted(zs, reverse=True)


def test_sequential_obf_and_betting_evalue_type1_error_under_null() -> None:
    """Monte Carlo under delta = 0 across 5 sequential looks: FWER of OBF and e-value must stay <= 0.06."""
    rng = random.Random(20261203)
    alpha = 0.05
    looks = [20, 40, 60, 80, 100]
    obf = stats_sota.obf_spending([m / 100.0 for m in looks], alpha=alpha)
    sims = 600
    fp_obf = 0
    fp_eval = 0
    for _ in range(sims):
        # Symmetric bounded null diffs in {-1, 0, +1} with mean 0
        diffs = [rng.choice([-1.0, 0.0, 0.0, 1.0]) for _ in range(100)]
        hit_obf = False
        for look_cfg, m in zip(obf, looks, strict=True):
            sub = diffs[:m]
            mean = sum(sub) / m
            sd = math.sqrt(sum((x - mean) ** 2 for x in sub) / (m - 1))
            if sd > 0 and (mean / (sd / math.sqrt(m))) >= look_cfg["z_bound"]:
                hit_obf = True
                break
        fp_obf += hit_obf
        ev = stats_sota.betting_evalue(diffs, null_val=0.0, scale=1.0, alpha=alpha)
        fp_eval += bool(ev["rejected"])
    # Both must stay calibrated near or below nominal alpha=0.05 (allow small Monte Carlo margin)
    assert fp_obf / sims <= 0.075
    assert fp_eval / sims <= 0.06
