"""Pillar A unit & Monte Carlo tests: individual per-harness >90% accuracy certainty."""

from __future__ import annotations

import math
import random
from typing import Any

from bench.sota import stats_sota


def _make_runs(
    task_outcomes: dict[str, list[bool]],
    cost: float = 0.25,
    infra_tasks: int = 0,
) -> list[dict[str, Any]]:
    runs: list[dict[str, Any]] = []
    for t, outs in sorted(task_outcomes.items()):
        for rep, ok in enumerate(outs):
            runs.append(
                {
                    "suite": "sota_tb21",
                    "task_id": t,
                    "rep": rep,
                    "passed": ok,
                    "cost_usd": cost,
                    "wall_s": 120.0,
                    "error": None,
                }
            )
    for i in range(infra_tasks):
        runs.append(
            {
                "suite": "sota_tb21",
                "task_id": f"infra-{i}",
                "rep": 0,
                "passed": False,
                "cost_usd": None,
                "wall_s": 1.0,
                "error": "infra: no model spend",
            }
        )
    return runs


def test_full_benchmark_n_equals_N_k2_zeros_between_task_variance() -> None:
    """When n == N and k >= 2, FPC = 0 so only within-task stochastic variance remains."""
    # 77 tasks: 40 deterministic pass (1,1), 22 deterministic fail (0,0), 15 stochastic (1,0)
    outcomes: dict[str, list[bool]] = {}
    for i in range(40):
        outcomes[f"p-{i:02d}"] = [True, True]
    for i in range(22):
        outcomes[f"f-{i:02d}"] = [False, False]
    for i in range(15):
        outcomes[f"s-{i:02d}"] = [True, False]

    est = stats_sota.individual_accuracy(
        _make_runs(outcomes),
        n_official=77,
        eps_bench=0.05,
        n_boot=2_000,
        arm="nycode",
    )
    assert est["n"] == 77
    assert est["n_official"] == 77
    assert est["k_min"] == 2
    assert est["k1_conservative"] is False
    # Exact Cochran within-task SE: 15 tasks each have p_i(1-p_i)/(k-1) = 0.25; mean = 15*0.25/77; var = mean/77
    expected_se_bench = math.sqrt((15 * 0.25) / (77 * 77))
    assert est["se_bench"] is not None
    assert abs(est["se_bench"] - expected_se_bench) < 1e-9
    # Out-of-sample (gen) SE must be strictly larger because it includes between-task variance!
    assert est["se_gen"] is not None
    assert est["se_gen"] > est["se_bench"] * 1.5
    assert est["hw90_bench"] is not None and est["hw90_bench"] <= 0.05
    assert est["precision_ok"] is True
    assert est["precision_status"] == "PRECISÃO OK"
    assert est["recommended_n_k"] is None
    assert est["pass_k"] == 40 / 77
    assert est["flip_rate"] == 15 / 77


def test_k1_anti_illusion_never_fabricates_zero_variance_when_n_equals_N() -> None:
    """With k == 1 on n == N, within-task variance is unidentifiable -> conservative bound used."""
    outcomes = {f"t-{i:02d}": [i < 46] for i in range(77)}  # ~60% pass rate, k=1
    est = stats_sota.individual_accuracy(
        _make_runs(outcomes),
        n_official=77,
        eps_bench=0.04,
        n_boot=1_500,
        arm="nycode",
    )
    assert est["k1_conservative"] is True
    assert est["se_bench"] is not None and est["se_bench"] > 0.05
    assert est["hw90_bench"] is not None and est["hw90_bench"] > 0.08
    assert est["precision_ok"] is False
    assert est["precision_status"] == "PRECISÃO INSUFICIENTE"
    assert est["recommended_n_k"] is not None
    assert est["recommended_n_k"]["k"] >= 2


def test_all_pass_edge_case_uses_wilson_floor_not_zero_ci() -> None:
    outcomes = {f"t-{i:02d}": [True, True] for i in range(20)}
    est = stats_sota.individual_accuracy(
        _make_runs(outcomes), n_official=20, n_boot=1_000
    )
    assert est["pass_rate"] == 1.0
    assert est["ci90_bench"] is not None
    assert est["ci90_bench"][0] < 1.0 and est["ci90_bench"][1] == 1.0


def test_infra_error_rate_above_5pct_invalidates_precision_seal() -> None:
    outcomes = {f"t-{i:02d}": [True, True] for i in range(40)}
    est = stats_sota.individual_accuracy(
        _make_runs(outcomes, infra_tasks=10),  # 10 / 90 = 11.1% > 5%
        n_official=40,
        eps_bench=0.05,
        n_boot=1_000,
    )
    assert est["infra_error_rate"] > 0.05
    assert est["precision_ok"] is False
    assert est["precision_status"].startswith("INVALIDO_INFRA")


def test_stratified_estimator_reduces_variance_across_heterogeneous_strata() -> None:
    """When easy stratum is ~95% and hard stratum is ~15%, stratified SE < unstratified SE."""
    outcomes: dict[str, list[bool]] = {}
    strata: dict[str, str] = {}
    for i in range(30):
        t = f"easy-{i:02d}"
        outcomes[t] = [True, True] if i < 28 else [True, False]
        strata[t] = "easy"
    for i in range(30):
        t = f"hard-{i:02d}"
        outcomes[t] = [False, False] if i < 26 else [True, False]
        strata[t] = "hard"

    unstrat = stats_sota.individual_accuracy(
        _make_runs(outcomes), n_official=300, n_boot=1_000
    )
    strat = stats_sota.individual_accuracy(
        _make_runs(outcomes),
        n_official=300,
        strata=strata,
        strata_totals={"easy": 150, "hard": 150},
        n_boot=1_000,
    )
    assert strat["se_bench"] is not None and unstrat["se_bench"] is not None
    assert strat["se_bench"] < unstrat["se_bench"] * 0.6


def test_monte_carlo_coverage_of_ic90_bench_meets_nominal_90pct() -> None:
    """Empirical coverage of Pillar A IC90 (with FPC, n=N=60, k=2) over 250 draws must be >= 86%."""
    rng = random.Random(20261203)
    # Population of 60 tasks: mix of deterministic and genuinely stochastic tasks
    true_p = [1.0] * 25 + [0.0] * 15 + [0.5] * 20
    true_mean = sum(true_p) / len(true_p)
    covered_90 = 0
    covered_95 = 0
    trials = 250
    for trial in range(trials):
        outcomes = {
            f"t-{i:02d}": [rng.random() < p for _ in range(2)]
            for i, p in enumerate(true_p)
        }
        est = stats_sota.individual_accuracy(
            _make_runs(outcomes),
            n_official=60,
            n_boot=400,
            seed=1000 + trial,
        )
        ci90 = est["ci90_bench"]
        ci95 = est["ci95_bench"]
        assert ci90 is not None and ci95 is not None
        if ci90[0] <= true_mean <= ci90[1]:
            covered_90 += 1
        if ci95[0] <= true_mean <= ci95[1]:
            covered_95 += 1
    assert covered_90 / trials >= 0.86
    assert covered_95 / trials >= 0.91


def test_individual_cost_per_task_and_cost_per_solved_ci() -> None:
    outcomes = {f"t-{i:02d}": [i < 15, i < 15] for i in range(20)}  # 75% pass rate
    est = stats_sota.individual_accuracy(
        _make_runs(outcomes, cost=0.30), n_official=20, n_boot=1_000
    )
    assert est["cost_per_task"] is not None and abs(est["cost_per_task"] - 0.30) < 1e-9
    # 0.30 / 0.75 = 0.40 USD per solved task
    assert (
        est["cost_per_solved"] is not None and abs(est["cost_per_solved"] - 0.40) < 1e-9
    )
    assert est["cost_per_solved_ci90"] is not None
    assert est["cost_per_solved_ci90"][0] <= 0.40 <= est["cost_per_solved_ci90"][1]


def test_partial_wave2_unbiased_mixed_estimator_and_min_guard() -> None:
    """Partial Wave 2 requires >= MIN_MULTI_TASKS replicated tasks; below that stays conservative."""
    # Only 8 tasks with k=2 out of 60 -> MUST stay conservative (anti-illusion)
    too_few = {
        f"t-{i:02d}": ([i < 35, i < 35] if i < 8 else [i < 35]) for i in range(60)
    }
    est_few = stats_sota.individual_accuracy(
        _make_runs(too_few), n_official=60, eps_bench=0.04, n_boot=500
    )
    assert est_few["k1_conservative"] is True
    assert est_few["precision_ok"] is False

    # 89 tasks: 45 pre-registered tasks have k=2 (only 6 flips), 44 have k=1 -> valid mixed estimate
    mixed: dict[str, list[bool]] = {}
    strata: dict[str, str] = {}
    for i in range(89):
        t = f"t-{i:02d}"
        strata[t] = "a" if i < 45 else "b"
        if i < 45:
            mixed[t] = (
                [True, False] if i < 6 else ([True, True] if i < 28 else [False, False])
            )
        else:
            mixed[t] = [i < 70]
    est = stats_sota.individual_accuracy(
        _make_runs(mixed),
        n_official=89,
        strata=strata,
        strata_totals={"a": 45, "b": 44},
        eps_bench=0.045,
        n_boot=1_000,
    )
    assert est["k1_conservative"] is False
    assert est["hw90_bench"] is not None and est["hw90_bench"] <= 0.045
    assert est["precision_ok"] is True


def test_monte_carlo_coverage_partial_wave2_meets_nominal_90pct() -> None:
    """Empirical coverage of mixed partial Wave 2 (n=89, m=45) IC90/IC95 meets nominal targets."""
    rng = random.Random(20261204)
    true_p = [1.0] * 38 + [0.0] * 31 + [0.5] * 20
    true_mean = sum(true_p) / len(true_p)
    cov90 = cov95 = 0
    trials = 180
    for trial in range(trials):
        w2_set = set(rng.sample(range(89), 45))
        outcomes = {
            f"t-{i:02d}": [rng.random() < p for _ in range(2 if i in w2_set else 1)]
            for i, p in enumerate(true_p)
        }
        est = stats_sota.individual_accuracy(
            _make_runs(outcomes), n_official=89, n_boot=300, seed=2000 + trial
        )
        ci90, ci95 = est["ci90_bench"], est["ci95_bench"]
        assert ci90 is not None and ci95 is not None
        cov90 += ci90[0] <= true_mean <= ci90[1]
        cov95 += ci95[0] <= true_mean <= ci95[1]
    assert cov90 / trials >= 0.87
    assert cov95 / trials >= 0.92
