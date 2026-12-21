"""Paired sequential e-process of the adaptive bench-pr (spec B4; goal phase 3 item 4)."""

from typing import Any

import pytest

from bench import gate


def runs(
    task: str, outcomes: list[bool], cost: float = 0.1, sec: bool = False
) -> list[dict[str, Any]]:
    return [
        {
            "suite": task.split("/")[0],
            "task_id": task.split("/")[1],
            "rep": i,
            "passed": p,
            "cost_usd": cost,
            "security": sec,
            "error": None,
        }
        for i, p in enumerate(outcomes)
    ]


BASE = [r for i in range(8) for r in runs(f"s4/t{i}", [True] * 12)]


def cand(
    outcome: bool, n_tasks: int = 8, k: int = 2, cost: float = 0.1
) -> list[dict[str, Any]]:
    return [r for i in range(n_tasks) for r in runs(f"s4/t{i}", [outcome] * k, cost)]


def test_mixture_e_is_one_without_data_and_grows_with_evidence() -> None:
    assert gate.mixture_e([]) == 1.0
    assert gate.mixture_e([1.0] * 6) >= 10
    assert gate.mixture_e([1.0] * 3) < 10  # three tasks alone cannot fail a PR
    assert (
        gate.mixture_e([-1.0] * 50) == 1.0
    )  # running max: evidence against never lowers it below the start


def test_total_breakage_fails_early() -> None:
    v = gate.eprocess(BASE, cand(False, n_tasks=3), n_population=42)
    assert v["decision"] == "FAIL" and v["e_harm"] >= 10


def test_unchanged_behavior_passes_by_scaled_non_inferiority() -> None:
    v = gate.eprocess(BASE, cand(True), n_population=42)
    assert v["decision"] == "PASS"
    assert v["margin_eff"] == pytest.approx(max(gate.EP_MARGIN_FLOOR, -0.10 * 42 / 8))


def test_without_population_scaling_the_same_data_is_inconclusive() -> None:
    assert gate.eprocess(BASE, cand(True), n_population=8)["decision"] == "INCONCLUSIVE"


def test_core_population_keeps_the_margin_unscaled() -> None:
    assert gate.eprocess(BASE, cand(True), n_population=0)[
        "margin_eff"
    ] == pytest.approx(-0.10)


def test_cost_blowup_fails() -> None:
    v = gate.eprocess(BASE, cand(True, cost=0.5), n_population=42)
    assert v["decision"] == "FAIL" and v["e_cost"] >= 10


def test_cost_above_limit_without_proof_blocks_pass() -> None:
    v = gate.eprocess(BASE, cand(True, n_tasks=8, cost=0.13), n_population=42)
    assert v["decision"] == "INCONCLUSIVE" and v["cost_ratio"] == pytest.approx(1.3)


def test_cost_within_the_125_margin_still_passes() -> None:
    # ADR-0060 (2026-12-21): the limit moved from 1.10 to 1.25, so +20% no longer blocks a PASS
    v = gate.eprocess(BASE, cand(True, n_tasks=8, cost=0.12), n_population=42)
    assert v["decision"] == "PASS" and v["cost_ratio"] == pytest.approx(1.2)


def test_security_failure_never_passes() -> None:
    base = BASE + runs("s1/sec-a", [True] * 12, sec=True)
    c = cand(True) + runs("s1/sec-a", [True, True, False], sec=True)
    v = gate.eprocess(base, c, n_population=42)
    assert v["decision"] != "PASS" and v["security_failures"] == ["s1/sec-a"]


def test_failure_on_a_clean_base_task_blocks_early_pass() -> None:
    c = cand(True)
    c[0]["passed"] = False
    v = gate.eprocess(BASE, c, n_population=42)
    assert v["decision"] == "INCONCLUSIVE" and v["clean_failures"] == ["s4/t0"]


def test_errored_and_unpaired_runs_are_ignored() -> None:
    c = cand(True) + [
        {
            "suite": "s4",
            "task_id": "new",
            "rep": 0,
            "passed": False,
            "cost_usd": 1.0,
            "error": None,
        }
    ]
    c[0]["error"] = "infra"
    assert gate.eprocess(BASE, c, n_population=42)["n_runs"] == 15


def test_adaptive_stops_at_the_first_deciding_ring_and_hands_off_to_full_tier() -> None:
    rings: list[list[dict[str, Any]]] = [
        [{"task": f"s4/t{i}", "k": 2} for i in range(3)],
        [{"task": f"s4/t{i}", "k": 2} for i in range(3, 8)],
        [{"tier": "pr"}],
    ]
    called: list[int] = []

    def run_ring(i: int, ring: list[dict[str, Any]]) -> list[dict[str, Any]]:
        called.append(i)
        return [r for e in ring for r in runs(e["task"], [True] * e["k"])]

    v = gate.adaptive(BASE, rings, run_ring, n_population=42, budget_usd=10)
    assert v["decision"] == "PASS" and called == [0, 1] and v["ring"] == 1

    v = gate.adaptive(BASE, rings, lambda i, r: [], n_population=42, budget_usd=10)
    assert v["decision"] == "FULL_TIER" and v["ring"] == 2


def test_adaptive_budget_stop_is_not_verified() -> None:
    rings: list[list[dict[str, Any]]] = [
        [{"task": "s4/t0", "k": 2}],
        [{"task": "s4/t1", "k": 2}],
        [{"tier": "pr"}],
    ]
    v = gate.adaptive(BASE, rings, lambda i, r: runs("s4/t0", [True, True], cost=6.0), n_population=42, budget_usd=10)  # fmt: skip
    assert v["decision"] == "NOT_VERIFIED" and v["spent_usd"] == pytest.approx(12.0)
