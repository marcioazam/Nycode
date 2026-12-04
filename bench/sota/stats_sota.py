"""SOTA statistical engine — Pillar A (individual per-harness >90% certainty) + Pillar B facade.

Pillar A (individual accuracy per harness):
  Two-stage variance decomposition (Cochran Theorem 11.2) with finite-population correction (FPC)
  over N_official tasks, optional stratification, and two-stage BCa bootstrap (IC90 & IC95).
  Anti-illusion guard: when k == 1, between-task and within-task variance are not separately
  identifiable, so the conservative total-variance bound is reported instead of artificial zero SE.

Pillar B (paired comparison, Holm-Bonferroni, Lan-DeMets OBF, betting e-values) lives in
`bench.sota.stats_paired` and is re-exported here so callers use one unified module.
"""

from __future__ import annotations

import math
import random
import statistics
from collections import defaultdict
from collections.abc import Iterable
from statistics import NormalDist
from typing import TypedDict

from bench.sota.stats_paired import (
    ALPHA_90,
    ALPHA_95,
    CERTAINTY_P,
    DEFAULT_DELTA_NI,
    MAX_INFRA_ERR,
    N_BOOT,
    PRIMARY_FAMILY,
    SEED,
    Run,
    bca_ci,
    betting_evalue,
    holm_bonferroni,
    normalize_runs,
    obf_spending,
    paired_comparison,
    prob_superior_strict,
)

__all__ = [
    "ALPHA_90",
    "ALPHA_95",
    "CERTAINTY_P",
    "DEFAULT_DELTA_NI",
    "DEFAULT_EPS_BENCH",
    "DEFAULT_EPS_GEN",
    "MAX_INFRA_ERR",
    "MIN_MULTI_TASKS",
    "N_BOOT",
    "PRIMARY_FAMILY",
    "SEED",
    "Z90",
    "Z95",
    "IndividualEstimate",
    "Run",
    "bca_ci",
    "betting_evalue",
    "cost_per_solved_ci",
    "holm_bonferroni",
    "individual_accuracy",
    "normalize_runs",
    "obf_spending",
    "paired_comparison",
    "prob_superior_strict",
    "t_quantile",
    "wilson_ci",
]

ND = NormalDist()
Z90 = ND.inv_cdf(1.0 - ALPHA_90 / 2.0)
Z95 = ND.inv_cdf(1.0 - ALPHA_95 / 2.0)
DEFAULT_EPS_BENCH = 0.04
DEFAULT_EPS_GEN = 0.05
MIN_MULTI_TASKS = 15
_MIXED_SE_BOOST = 0.75


def t_quantile(df: int, z: float = Z90) -> float:
    """Upper Student-t critical value via 3rd-order Cornish-Fisher expansion (exact to ~1e-4 for df>=5)."""
    if df <= 0 or df >= 500:
        return z
    return (
        z
        + (z**3 + z) / (4.0 * df)
        + (5.0 * z**5 + 16.0 * z**3 + 3.0 * z) / (96.0 * df * df)
        + (3.0 * z**7 + 19.0 * z**5 + 17.0 * z**3 - 15.0 * z) / (384.0 * df**3)
    )


class IndividualEstimate(TypedDict):
    arm: str
    n: int
    n_official: int | None
    k_mean: float
    k_min: int
    k1_conservative: bool
    runs: int
    infra_excluded_runs: int
    infra_error_rate: float
    pass_rate: float | None
    pass_k: float | None
    flip_rate: float | None
    var_between: float | None
    var_within: float | None
    se_bench: float | None
    se_gen: float | None
    ci90_bench: list[float] | None
    ci95_bench: list[float] | None
    hw90_bench: float | None
    ci90_gen: list[float] | None
    ci95_gen: list[float] | None
    hw90_gen: float | None
    eps_bench: float
    eps_gen: float
    p_within_eps_bench: float | None
    p_within_eps_gen: float | None
    precision_ok: bool
    precision_status: str
    recommended_n_k: dict[str, int] | None
    cost_per_task: float | None
    cost_per_task_ci90: list[float] | None
    cost_per_solved: float | None
    cost_per_solved_ci90: list[float] | None


def _clip01(x: float) -> float:
    return min(1.0, max(0.0, x))


def wilson_ci(successes: float, total: int, z: float = Z90) -> tuple[float, float]:
    """Wilson score interval for binomial proportion (handles 0/n and n/n cleanly)."""
    if total <= 0:
        return 0.0, 1.0
    ph = _clip01(successes / total)
    denom = 1.0 + z * z / total
    center = (ph + z * z / (2.0 * total)) / denom
    half = (
        z * math.sqrt(ph * (1.0 - ph) / total + z * z / (4.0 * total * total)) / denom
    )
    return _clip01(center - half), _clip01(center + half)


def _pooled_sigma_eff(
    outcomes_by_task: dict[str, list[bool]],
) -> tuple[int, float | None]:
    """Compute (m_multi, conservative_sigma_w1) across all replicated tasks, or None if m < min_req."""
    n = len(outcomes_by_task)
    s_w1_vals: list[float] = []
    for outs in outcomes_by_task.values():
        k_i = len(outs)
        if k_i >= 2:
            p_i = sum(outs) / k_i
            s_w1_vals.append((k_i / (k_i - 1)) * p_i * (1.0 - p_i))
    m = len(s_w1_vals)
    if m < min(n, MIN_MULTI_TASKS):
        return m, None
    raw = sum(s_w1_vals) / m
    se_sw = (
        math.sqrt(sum((x - raw) ** 2 for x in s_w1_vals) / max(1, m - 1)) / math.sqrt(m)
        if m > 1
        else 0.0
    )
    sigma_eff = max((sum(s_w1_vals) + 0.5) / (m + 1.0), raw + _MIXED_SE_BOOST * se_sw)
    return m, sigma_eff


def _two_stage_variance(
    outcomes_by_task: dict[str, list[bool]],
    n_official: int | None,
    pooled_sigma_eff: float | None = None,
) -> tuple[float, float, float, float, bool]:
    """Return (mean, var_between, var_within, var_bench, k1_conservative) via Cochran Theorem 11.2.

    Supports both uniform k >= 2 and unbiased partial Wave 2 designs where a pre-registered random
    subset of m >= MIN_MULTI_TASKS tasks has k_i >= 2 while the remaining n - m tasks have k_i == 1.
    """
    tasks = sorted(outcomes_by_task)
    n = len(tasks)
    if n == 0:
        return 0.0, 0.0, 0.0, 0.0, True
    rates = [sum(outcomes_by_task[t]) / len(outcomes_by_task[t]) for t in tasks]
    mean = sum(rates) / n
    s2_hat = sum((r - mean) ** 2 for r in rates) / (n - 1) if n > 1 else 0.0
    multi_tasks = [t for t in tasks if len(outcomes_by_task[t]) >= 2]
    m = len(multi_tasks)
    min_req = min(n, MIN_MULTI_TASKS)

    if m < min_req and pooled_sigma_eff is None:
        binom_floor = (
            (mean * (1.0 - mean)) / n if 0.0 < mean < 1.0 else (0.25 / ((n + 1) ** 2))
        )
        var_total = max(s2_hat / n if n > 1 else binom_floor, binom_floor)
        return mean, max(0.0, s2_hat), 0.0, var_total, True

    replicated_var_sum = 0.0
    for t in multi_tasks:
        outs = outcomes_by_task[t]
        k_i = len(outs)
        p_i = sum(outs) / k_i
        replicated_var_sum += p_i * (1.0 - p_i) / (k_i - 1)

    if m == n:
        bar_v_w = replicated_var_sum / n
    else:
        sigma_eff = (
            pooled_sigma_eff
            if pooled_sigma_eff is not None
            else _pooled_sigma_eff(outcomes_by_task)[1]
        )
        assert sigma_eff is not None
        bar_v_w = (replicated_var_sum + (n - m) * sigma_eff) / n

    var_between = max(0.0, s2_hat - bar_v_w)
    fpc = (
        max(0.0, 1.0 - n / n_official)
        if (n_official is not None and n_official >= n)
        else 1.0
    )
    var_bench = fpc * (var_between / n) + (bar_v_w / n)
    return mean, var_between, bar_v_w, var_bench, False


def _stratified_two_stage(
    outcomes_by_task: dict[str, list[bool]],
    n_official: int | None,
    strata: dict[str, str] | None,
    strata_totals: dict[str, int] | None,
) -> tuple[float, float, float, float, float, bool]:
    """Compute (mean, var_between, var_within, var_bench, var_gen, k1_conservative)."""
    tasks = sorted(outcomes_by_task)
    n = len(tasks)
    if not strata or not strata_totals:
        mean, vb, vw, v_bench, k1 = _two_stage_variance(outcomes_by_task, n_official)
        rates = [sum(outcomes_by_task[t]) / len(outcomes_by_task[t]) for t in tasks]
        s2 = sum((r - mean) ** 2 for r in rates) / (n - 1) if n > 1 else vw
        v_gen = (
            v_bench if k1 else max(s2 / n if n > 1 else vw / max(1, n), vw / max(1, n))
        )
        return mean, vb, vw, v_bench, v_gen, k1

    grouped: dict[str, dict[str, list[bool]]] = defaultdict(dict)
    for t in tasks:
        grouped[strata.get(t, "default")][t] = outcomes_by_task[t]
    total_pop = sum(strata_totals.get(g, len(gs)) for g, gs in grouped.items())
    if total_pop <= 0:
        return _stratified_two_stage(outcomes_by_task, n_official, None, None)

    mean = vb = vw = v_bench = v_gen = 0.0
    any_k1 = False
    _, global_sigma = _pooled_sigma_eff(outcomes_by_task)
    for g, gs in sorted(grouped.items()):
        ng_pop = max(len(gs), strata_totals.get(g, len(gs)))
        w = ng_pop / total_pop
        mg, vbg, vwg, vbg_bench, k1g = _two_stage_variance(
            gs, ng_pop, pooled_sigma_eff=global_sigma
        )
        rates_g = [sum(v) / len(v) for v in gs.values()]
        s2_g = (
            sum((r - mg) ** 2 for r in rates_g) / (len(gs) - 1) if len(gs) > 1 else vwg
        )
        v_gen_g = vbg_bench if k1g else max(s2_g / len(gs), vwg / len(gs))
        mean += w * mg
        vb += (w**2) * vbg
        vw += (w**2) * vwg
        v_bench += (w**2) * vbg_bench
        v_gen += (w**2) * v_gen_g
        any_k1 = any_k1 or k1g
    return mean, vb, vw, v_bench, v_gen, any_k1


def _two_stage_bootstrap_ci(
    outcomes_by_task: dict[str, list[bool]],
    mean: float,
    se_bench: float,
    n_official: int | None,
    k1_conservative: bool,
    n_boot: int,
    seed: int,
    df_mixed: int | None = None,
) -> tuple[list[float], list[float], list[float], list[float], list[float]]:
    """Return (ci90_bench, ci95_bench, ci90_gen, ci95_gen, bench_boot_samples)."""
    tasks = sorted(outcomes_by_task)
    n = len(tasks)
    rates = [sum(outcomes_by_task[t]) / len(outcomes_by_task[t]) for t in tasks]
    crit90 = t_quantile(df_mixed, Z90) if df_mixed is not None else Z90
    crit95 = t_quantile(df_mixed, Z95) if df_mixed is not None else Z95

    if max(rates) == min(rates):
        w90 = wilson_ci(sum(rates), n, Z90)
        w95 = wilson_ci(sum(rates), n, Z95)
        ci90_gen = [w90[0], w90[1]]
        ci95_gen = [w95[0], w95[1]]
    else:
        lo90, hi90 = bca_ci(rates, ALPHA_90, n_boot, seed)
        lo95, hi95 = bca_ci(rates, ALPHA_95, n_boot, seed)
        ci90_gen = [_clip01(lo90), _clip01(hi90)]
        ci95_gen = [_clip01(lo95), _clip01(hi95)]

    if k1_conservative:
        rng = random.Random(seed + 17)
        samples = [
            _clip01(mean + rng.gauss(0.0, se_bench)) if se_bench > 0 else mean
            for _ in range(n_boot)
        ]
        lo90 = min(ci90_gen[0], _clip01(mean - Z90 * se_bench))
        hi90 = max(ci90_gen[1], _clip01(mean + Z90 * se_bench))
        lo95 = min(ci95_gen[0], _clip01(mean - Z95 * se_bench))
        hi95 = max(ci95_gen[1], _clip01(mean + Z95 * se_bench))
        return [lo90, hi90], [lo95, hi95], ci90_gen, ci95_gen, samples

    fpc = (
        max(0.0, 1.0 - n / n_official)
        if (n_official is not None and n_official >= n)
        else 1.0
    )
    sqrt_fpc = math.sqrt(fpc)
    rng = random.Random(seed + 31)
    boots: list[float] = []
    multi_data = [
        (
            outcomes_by_task[t],
            len(outcomes_by_task[t]),
            sum(outcomes_by_task[t]) / len(outcomes_by_task[t]),
        )
        for t in tasks
        if len(outcomes_by_task[t]) >= 2
    ]
    n_single = n - len(multi_data)
    single_sd = 0.0
    if n_single > 0 and multi_data:
        sws = [(k_i / (k_i - 1)) * p_i * (1.0 - p_i) for _, k_i, p_i in multi_data]
        m = len(sws)
        raw_s = sum(sws) / m
        se_sw = (
            math.sqrt(sum((x - raw_s) ** 2 for x in sws) / max(1, m - 1)) / math.sqrt(m)
            if m > 1
            else 0.0
        )
        sigma_eff = max((sum(sws) + 0.5) / (m + 1.0), raw_s + _MIXED_SE_BOOST * se_sw)
        single_sd = math.sqrt(sigma_eff * n_single) / n

    for _ in range(n_boot):
        between_delta = 0.0
        if sqrt_fpc > 0.0 and n > 1:
            picked = rng.choices(rates, k=n)
            between_delta = sqrt_fpc * (sum(picked) / n - mean)
        within_delta = 0.0
        for outs, k, p_i in multi_data:
            if 0.0 < p_i < 1.0:
                draw_rate = sum(rng.choices(outs, k=k)) / k
                within_delta += math.sqrt(k / (k - 1)) * (draw_rate - p_i)
        within_delta /= n
        if single_sd > 0.0:
            within_delta += rng.gauss(0.0, single_sd)
        boots.append(_clip01(mean + between_delta + within_delta))
    boots.sort()

    b90_lo = boots[int((ALPHA_90 / 2.0) * n_boot)]
    b90_hi = boots[min(n_boot - 1, int((1.0 - ALPHA_90 / 2.0) * n_boot))]
    b95_lo = boots[int((ALPHA_95 / 2.0) * n_boot)]
    b95_hi = boots[min(n_boot - 1, int((1.0 - ALPHA_95 / 2.0) * n_boot))]
    a90_lo, a90_hi = (
        _clip01(mean - crit90 * se_bench),
        _clip01(mean + crit90 * se_bench),
    )
    a95_lo, a95_hi = (
        _clip01(mean - crit95 * se_bench),
        _clip01(mean + crit95 * se_bench),
    )
    if se_bench == 0.0 and max(rates) == min(rates):
        total_reps = sum(len(outcomes_by_task[t]) for t in tasks)
        w90 = wilson_ci(sum(sum(outcomes_by_task[t]) for t in tasks), total_reps, Z90)
        w95 = wilson_ci(sum(sum(outcomes_by_task[t]) for t in tasks), total_reps, Z95)
        return [w90[0], w90[1]], [w95[0], w95[1]], ci90_gen, ci95_gen, boots
    return (
        [min(b90_lo, a90_lo), max(b90_hi, a90_hi)],
        [min(b95_lo, a95_lo), max(b95_hi, a95_hi)],
        ci90_gen,
        ci95_gen,
        boots,
    )


def _prob_within_eps(
    se: float,
    eps: float,
    boot_samples: list[float] | None,
    mean: float,
    df_mixed: int | None = None,
) -> float:
    scale = (t_quantile(df_mixed, Z90) / Z90) if df_mixed is not None else 1.0
    se_eff = se * scale
    p_ana = (
        1.0 if se_eff <= 1e-12 else max(0.0, min(1.0, 2.0 * ND.cdf(eps / se_eff) - 1.0))
    )
    if not boot_samples:
        return p_ana
    p_boot = sum(abs(b - mean) <= eps + 1e-12 for b in boot_samples) / len(boot_samples)
    return min(p_ana, p_boot)


def _recommend_n_k(
    var_between: float,
    var_within_k1: float,
    n_official: int | None,
    eps_bench: float,
    k_cur: int,
) -> dict[str, int]:
    """Cheapest (n, k) achieving analytical Z90 * SE_bench <= eps_bench."""
    n_cap = n_official or 500
    best: tuple[int, int, int] | None = None
    target_var = (eps_bench / Z90) ** 2
    for k in range(max(2, k_cur), 9):
        vw = var_within_k1 / k
        if n_official is not None:
            denom = target_var + var_between / n_official
            n_req = math.ceil((var_between + vw) / denom) if denom > 0 else n_official
            if n_req > n_official:
                if vw / n_official <= target_var:
                    n_req = n_official
                else:
                    continue
        else:
            n_req = math.ceil((var_between + vw) / target_var)
        n_req = max(1, min(n_req, n_cap))
        cand = (n_req * k, n_req, k)
        if best is None or cand < best:
            best = cand
    if best is None:
        return {"n": n_cap, "k": max(3, k_cur + 1)}
    return {"n": best[1], "k": best[2]}


def cost_per_solved_ci(
    by_task: dict[str, list[Run]],
    alpha: float = ALPHA_90,
    n_boot: int = N_BOOT,
    seed: int = SEED,
) -> tuple[float | None, list[float] | None]:
    """Task-averaged cost per solved task with cluster-BCa CI (joint numerator/denominator)."""
    pairs: list[tuple[float, float]] = []
    for t in sorted(by_task):
        priced = [r for r in by_task[t] if r.get("cost_usd") is not None]
        if not priced:
            continue
        c_mean = sum(float(r["cost_usd"]) for r in priced) / len(priced)
        r_mean = sum(bool(r["passed"]) for r in priced) / len(priced)
        pairs.append((c_mean, r_mean))
    if not pairs:
        return None, None
    sum_c = sum(c for c, _ in pairs)
    sum_r = sum(r for _, r in pairs)
    if sum_r <= 0:
        return None, None
    point = sum_c / sum_r
    n = len(pairs)
    if n == 1:
        return point, [point, point]
    rng = random.Random(seed + 41)
    boots: list[float] = []
    for _ in range(n_boot):
        draw = rng.choices(pairs, k=n)
        sr = sum(r for _, r in draw)
        if sr > 0:
            boots.append(sum(c for c, _ in draw) / sr)
    if len(boots) < max(100, n_boot // 4):
        return point, None
    boots.sort()
    lo = boots[int((alpha / 2.0) * len(boots))]
    hi = boots[min(len(boots) - 1, int((1.0 - alpha / 2.0) * len(boots)))]
    return point, [lo, hi]


def individual_accuracy(
    runs: Iterable[Run],
    *,
    n_official: int | None = None,
    strata: dict[str, str] | None = None,
    strata_totals: dict[str, int] | None = None,
    eps_bench: float = DEFAULT_EPS_BENCH,
    eps_gen: float = DEFAULT_EPS_GEN,
    n_boot: int = N_BOOT,
    seed: int = SEED,
    arm: str = "",
    require_gen: bool = False,
) -> IndividualEstimate:
    """Pillar A: >90% certainty estimate of a single harness's individual accuracy and efficiency."""
    by_task, infra_runs, total_runs = normalize_runs(runs)
    infra_rate = infra_runs / total_runs if total_runs > 0 else 0.0
    n = len(by_task)
    if n == 0:
        return {
            "arm": arm,
            "n": 0,
            "n_official": n_official,
            "k_mean": 0.0,
            "k_min": 0,
            "k1_conservative": True,
            "runs": total_runs - infra_runs,
            "infra_excluded_runs": infra_runs,
            "infra_error_rate": infra_rate,
            "pass_rate": None,
            "pass_k": None,
            "flip_rate": None,
            "var_between": None,
            "var_within": None,
            "se_bench": None,
            "se_gen": None,
            "ci90_bench": None,
            "ci95_bench": None,
            "hw90_bench": None,
            "ci90_gen": None,
            "ci95_gen": None,
            "hw90_gen": None,
            "eps_bench": eps_bench,
            "eps_gen": eps_gen,
            "p_within_eps_bench": None,
            "p_within_eps_gen": None,
            "precision_ok": False,
            "precision_status": "SEM_DADOS",
            "recommended_n_k": None,
            "cost_per_task": None,
            "cost_per_task_ci90": None,
            "cost_per_solved": None,
            "cost_per_solved_ci90": None,
        }

    outcomes = {t: [bool(r["passed"]) for r in rs] for t, rs in by_task.items()}
    ks = [len(v) for v in outcomes.values()]
    k_mean = sum(ks) / n
    k_min = min(ks)
    multi = [v for v in outcomes.values() if len(v) >= 2]
    pass_k = sum(all(v) for v in multi) / len(multi) if multi else None
    flip_rate = (
        sum(any(v) and not all(v) for v in multi) / len(multi) if multi else None
    )

    mean, vb, vw, v_bench, v_gen, k1_cons = _stratified_two_stage(
        outcomes, n_official, strata, strata_totals
    )
    se_bench = math.sqrt(max(0.0, v_bench))
    se_gen = math.sqrt(max(0.0, v_gen))
    df_mixed = (len(multi) - 1) if (not k1_cons and 0 < len(multi) < n) else None
    ci90_b, ci95_b, ci90_g, ci95_g, bench_boots = _two_stage_bootstrap_ci(
        outcomes,
        mean,
        se_bench,
        n_official,
        k1_cons,
        n_boot,
        seed,
        df_mixed=df_mixed,
    )
    hw90_b = (ci90_b[1] - ci90_b[0]) / 2.0
    hw90_g = (ci90_g[1] - ci90_g[0]) / 2.0
    p_eps_b = _prob_within_eps(
        se_bench, eps_bench, bench_boots, mean, df_mixed=df_mixed
    )
    p_eps_g = _prob_within_eps(se_gen, eps_gen, None, mean)

    infra_ok = infra_rate <= MAX_INFRA_ERR
    bench_ok = hw90_b <= eps_bench + 1e-9 and p_eps_b >= CERTAINTY_P
    gen_ok = (not require_gen) or (hw90_g <= eps_gen + 1e-9 and p_eps_g >= CERTAINTY_P)
    precision_ok = infra_ok and bench_ok and gen_ok

    if not infra_ok:
        status = f"INVALIDO_INFRA ({infra_rate:.1%} > {MAX_INFRA_ERR:.0%})"
    elif precision_ok:
        status = "PRECISÃO OK"
    else:
        status = "PRECISÃO INSUFICIENTE"

    vw_k1 = (vw * k_mean) if not k1_cons else max(0.066, mean * (1.0 - mean) * 0.35)
    rec = (
        None
        if precision_ok
        else _recommend_n_k(vb, vw_k1, n_official, eps_bench, max(1, k_min))
    )

    task_costs = [
        sum(float(r["cost_usd"]) for r in rs if r.get("cost_usd") is not None)
        / sum(1 for r in rs if r.get("cost_usd") is not None)
        for rs in by_task.values()
        if any(r.get("cost_usd") is not None for r in rs)
    ]
    cpt = statistics.mean(task_costs) if task_costs else None
    cpt_ci: list[float] | None = None
    if task_costs:
        lo_c, hi_c = bca_ci(task_costs, ALPHA_90, n_boot, seed + 53)
        cpt_ci = [lo_c, hi_c]
    cps, cps_ci = cost_per_solved_ci(by_task, ALPHA_90, n_boot, seed)

    return {
        "arm": arm,
        "n": n,
        "n_official": n_official,
        "k_mean": round(k_mean, 2),
        "k_min": k_min,
        "k1_conservative": k1_cons,
        "runs": total_runs - infra_runs,
        "infra_excluded_runs": infra_runs,
        "infra_error_rate": infra_rate,
        "pass_rate": mean,
        "pass_k": pass_k,
        "flip_rate": flip_rate,
        "var_between": vb,
        "var_within": vw,
        "se_bench": se_bench,
        "se_gen": se_gen,
        "ci90_bench": ci90_b,
        "ci95_bench": ci95_b,
        "hw90_bench": hw90_b,
        "ci90_gen": ci90_g,
        "ci95_gen": ci95_g,
        "hw90_gen": hw90_g,
        "eps_bench": eps_bench,
        "eps_gen": eps_gen,
        "p_within_eps_bench": p_eps_b,
        "p_within_eps_gen": p_eps_g,
        "precision_ok": precision_ok,
        "precision_status": status,
        "recommended_n_k": rec,
        "cost_per_task": cpt,
        "cost_per_task_ci90": cpt_ci,
        "cost_per_solved": cps,
        "cost_per_solved_ci90": cps_ci,
    }
