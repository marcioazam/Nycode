"""Shared bootstrap primitives + Pillar B (>90% paired certainty, stdlib only, fixed seed).

Implements:
  - `bca_ci`, `prob_superior_strict`, `normalize_runs` shared by Pillars A and B.
  - Task-clustered BCa bootstrap (10,000 resamples, fixed seed) with strict >90% certainty
    (P(better | data) > 0.90 with ties = 0 AND BCa CI strictly excluding the null).
  - Joint cluster bootstrap for cost-per-solved (`US$/acerto`).
  - Combined PARETO_WIN verdict (non-inferiority in accuracy + >90% certain cost savings).
  - Step-down Holm-Bonferroni multiplicity adjustment over the pre-registered primary family.
  - Lan-DeMets O'Brien-Fleming alpha-spending + predictable always-valid betting e-values.
"""

from __future__ import annotations

import math
import random
import statistics
from collections import defaultdict
from collections.abc import Iterable
from statistics import NormalDist
from typing import Any

from bench import stats

ND = NormalDist()
SEED = stats.SEED
N_BOOT = 10_000
ALPHA_90 = 0.10
ALPHA_95 = 0.05
CERTAINTY_P = 0.90
DEFAULT_DELTA_NI = 0.03
MAX_INFRA_ERR = 0.05
PRIMARY_FAMILY = ("pass_rate", "cost_per_solved", "cost_per_task")
Run = dict[str, Any]


def _bca_bounds(
    theta: float,
    boots_sorted: list[float],
    jack_source: list[float],
    alpha: float,
) -> tuple[float, float]:
    n_boot = len(boots_sorted)
    below = sum(b < theta for b in boots_sorted) / n_boot
    z0 = ND.inv_cdf(min(max(below, 1.0 / (n_boot + 1)), 1.0 - 1.0 / (n_boot + 1)))
    n = len(jack_source)
    if n > 1:
        total = sum(jack_source)
        jack = [(total - x) / (n - 1) for x in jack_source]
        jm = sum(jack) / n
        num = sum((jm - j) ** 3 for j in jack)
        den = 6.0 * (sum((jm - j) ** 2 for j in jack) ** 1.5)
        a = num / den if den > 0 else 0.0
    else:
        a = 0.0

    def q(p: float) -> float:
        z = ND.inv_cdf(p)
        denom = 1.0 - a * (z0 + z)
        adj = ND.cdf(z0 + (z0 + z) / denom) if abs(denom) > 1e-12 else p
        idx = min(n_boot - 1, max(0, int(adj * n_boot)))
        return boots_sorted[idx]

    return q(alpha / 2.0), q(1.0 - alpha / 2.0)


def bca_ci(
    values: list[float],
    alpha: float = ALPHA_90,
    n_boot: int = N_BOOT,
    seed: int = SEED,
) -> tuple[float, float]:
    """BCa bootstrap CI for the mean of `values` (deterministic seed)."""
    n = len(values)
    if n == 0:
        raise ValueError("bca_ci requires at least one observation")
    theta = sum(values) / n
    if n == 1 or max(values) == min(values):
        return theta, theta
    rng = random.Random(seed)
    boots = sorted(sum(rng.choices(values, k=n)) / n for _ in range(n_boot))
    return _bca_bounds(theta, boots, values, alpha)


def prob_superior_strict(
    diffs: list[float],
    lower_is_better: bool = False,
    n_boot: int = N_BOOT,
    seed: int = SEED,
) -> float:
    """P(candidate strictly better than reference | data) via task-clustered bootstrap; ties = 0."""
    return stats.prob_superior(
        diffs, lower_is_better=lower_is_better, n_boot=n_boot, seed=seed
    )


def normalize_runs(runs: Iterable[Run]) -> tuple[dict[str, list[Run]], int, int]:
    """Group valid runs by task_id; agent timeouts count as failures, real infra errors are excluded."""
    by_task: dict[str, list[Run]] = defaultdict(list)
    total = 0
    infra = 0
    for r in runs:
        total += 1
        if stats.agent_timeout(r):
            by_task[str(r["task_id"])].append({**r, "passed": False})
        elif stats.excluded_run(r):
            infra += 1
        else:
            by_task[str(r["task_id"])].append(r)
    return dict(by_task), infra, total


def holm_bonferroni(p_values: dict[str, float]) -> dict[str, float]:
    """Step-down Holm-Bonferroni adjusted p-values for a pre-registered metric family."""
    if not p_values:
        return {}
    m = len(p_values)
    ordered = sorted(p_values.items(), key=lambda kv: kv[1])
    adj: dict[str, float] = {}
    running_max = 0.0
    for i, (name, p) in enumerate(ordered):
        val = min(1.0, (m - i) * max(0.0, p))
        running_max = max(running_max, val)
        adj[name] = running_max
    return adj


def obf_spending(
    info_fracs: list[float], alpha: float = 0.05
) -> list[dict[str, float]]:
    """Lan-DeMets O'Brien-Fleming one-sided alpha-spending schedule across planned looks."""
    if not info_fracs:
        return []
    z_crit = ND.inv_cdf(1.0 - alpha)
    out: list[dict[str, float]] = []
    prev = 0.0
    for look, raw_t in enumerate(info_fracs, start=1):
        t = min(1.0, max(1e-6, raw_t))
        cum = alpha if t >= 1.0 - 1e-9 else (1.0 - ND.cdf(z_crit / math.sqrt(t)))
        cum = max(prev, min(alpha, cum))
        inc = max(1e-12, cum - prev)
        z_bound = ND.inv_cdf(1.0 - inc)
        out.append(
            {
                "look": float(look),
                "info_frac": t,
                "alpha_cum": cum,
                "alpha_inc": inc,
                "z_bound": z_bound,
            }
        )
        prev = cum
    return out


def betting_evalue(
    diffs: list[float],
    null_val: float = 0.0,
    scale: float = 1.0,
    alpha: float = 0.05,
    lower_is_better: bool = False,
) -> dict[str, float | bool]:
    """Always-valid predictable betting e-value (Waudby-Smith & Ramdas) for optional stopping."""
    if not diffs or scale <= 0:
        return {"e_value": 1.0, "threshold": 1.0 / alpha, "rejected": False, "n": 0}
    sign = -1.0 if lower_is_better else 1.0
    xs = [max(-1.0, min(1.0, sign * (d - null_val) / scale)) for d in diffs]
    log_e = 0.0
    max_log_e = 0.0
    s1 = 0.0
    s2 = 0.0
    for i, x in enumerate(xs):
        if i == 0:
            lam = 0.0
        else:
            mu_prev = s1 / i
            var_prev = max(0.0, s2 / i - mu_prev * mu_prev)
            lam = max(0.0, min(0.5, mu_prev / (var_prev + 0.25)))
        log_e += math.log(max(1e-15, 1.0 + lam * x))
        max_log_e = max(max_log_e, log_e)
        s1 += x
        s2 += x * x
    e_val = math.exp(min(max_log_e, 700.0))
    thresh = 1.0 / alpha
    return {
        "e_value": e_val,
        "current_e_value": math.exp(min(log_e, 700.0)),
        "threshold": thresh,
        "rejected": e_val >= thresh,
        "n": len(xs),
    }


def _paired_cost_per_solved(
    cand_by_task: dict[str, list[Run]],
    ref_by_task: dict[str, list[Run]],
    tasks: list[str],
    alpha: float,
    n_boot: int,
    seed: int,
) -> dict[str, Any] | None:
    """Joint task-clustered bootstrap of log(CPS_cand / CPS_ref) where CPS = sum(cost) / sum(rate)."""
    rows: list[tuple[float, float, float, float]] = []
    for t in tasks:
        cp = [r for r in cand_by_task[t] if r.get("cost_usd") is not None]
        rp = [r for r in ref_by_task[t] if r.get("cost_usd") is not None]
        if not cp or not rp:
            continue
        cc = sum(float(r["cost_usd"]) for r in cp) / len(cp)
        cr = sum(bool(r["passed"]) for r in cp) / len(cp)
        rc = sum(float(r["cost_usd"]) for r in rp) / len(rp)
        rr = sum(bool(r["passed"]) for r in rp) / len(rp)
        rows.append((cc, cr, rc, rr))
    if not rows:
        return None
    sc, sr_c = sum(x[0] for x in rows), sum(x[1] for x in rows)
    sb, sr_b = sum(x[2] for x in rows), sum(x[3] for x in rows)
    if sr_c <= 0 or sr_b <= 0 or sc <= 0 or sb <= 0:
        return None
    cps_c, cps_r = sc / sr_c, sb / sr_b
    ratio = cps_c / cps_r
    n = len(rows)
    rng = random.Random(seed + 71)
    log_boots: list[float] = []
    better = 0
    for _ in range(n_boot):
        draw = rng.choices(rows, k=n)
        dsc, dsr_c = sum(x[0] for x in draw), sum(x[1] for x in draw)
        dsb, dsr_b = sum(x[2] for x in draw), sum(x[3] for x in draw)
        if dsr_c > 0 and dsr_b > 0 and dsc > 0 and dsb > 0:
            lr = math.log((dsc / dsr_c) / (dsb / dsr_b))
            log_boots.append(lr)
            if lr < -1e-12:
                better += 1
    if len(log_boots) < max(100, n_boot // 4):
        return None
    log_boots.sort()
    p_better = better / len(log_boots)
    lo90 = math.exp(log_boots[int((alpha / 2.0) * len(log_boots))])
    hi90 = math.exp(
        log_boots[min(len(log_boots) - 1, int((1.0 - alpha / 2.0) * len(log_boots)))]
    )
    lo95 = math.exp(log_boots[int((ALPHA_95 / 2.0) * len(log_boots))])
    hi95 = math.exp(
        log_boots[min(len(log_boots) - 1, int((1.0 - ALPHA_95 / 2.0) * len(log_boots)))]
    )
    return {
        "n": n,
        "cand": cps_c,
        "ref": cps_r,
        "ratio": ratio,
        "savings_pct": 1.0 - ratio,
        "ci90": [lo90, hi90],
        "ci95": [lo95, hi95],
        "savings_ci90": [1.0 - hi90, 1.0 - lo90],
        "p_better": p_better,
        "p_one_sided": max(1.0 / (len(log_boots) + 1), 1.0 - p_better),
    }


def paired_comparison(
    cand_runs: Iterable[Run],
    ref_runs: Iterable[Run],
    *,
    alpha: float = ALPHA_90,
    certainty_p: float = CERTAINTY_P,
    delta_ni: float = DEFAULT_DELTA_NI,
    n_boot: int = N_BOOT,
    seed: int = SEED,
) -> dict[str, Any]:
    """Pillar B: paired >90% certainty comparison on accuracy, cost/task, cost/solved + Holm + e-values."""
    c_list = list(cand_runs)
    r_list = list(ref_runs)
    c_by, c_infra, c_tot = normalize_runs(c_list)
    r_by, r_infra, r_tot = normalize_runs(r_list)
    bad_c = {str(r["task_id"]) for r in c_list if stats.excluded_run(r)}
    bad_r = {str(r["task_id"]) for r in r_list if stats.excluded_run(r)}
    common_all = (set(c_by) | bad_c) & (set(r_by) | bad_r)
    tasks = sorted((set(c_by) & set(r_by)) - bad_c - bad_r)
    dropped_infra = len(common_all) - len(tasks)
    infra_share = dropped_infra / len(common_all) if common_all else 0.0

    if not tasks:
        return {
            "n": 0,
            "dropped_infra": dropped_infra,
            "infra_share": infra_share,
            "verdict": "SEM_DADOS",
            "primary": {},
            "exclusive_cand": [],
            "exclusive_ref": [],
        }

    c_rates = [sum(bool(r["passed"]) for r in c_by[t]) / len(c_by[t]) for t in tasks]
    r_rates = [sum(bool(r["passed"]) for r in r_by[t]) / len(r_by[t]) for t in tasks]
    acc_diffs = [a - b for a, b in zip(c_rates, r_rates, strict=True)]
    acc_lo90, acc_hi90 = bca_ci(acc_diffs, alpha, n_boot, seed)
    acc_lo95, acc_hi95 = bca_ci(acc_diffs, ALPHA_95, n_boot, seed)
    acc_p = prob_superior_strict(
        acc_diffs, lower_is_better=False, n_boot=n_boot, seed=seed
    )
    acc_e = betting_evalue(acc_diffs, null_val=0.0, scale=1.0, alpha=alpha / 2.0)
    acc_ni_ok = round(acc_lo90, 9) > -delta_ni
    acc_sup = acc_p > certainty_p and round(acc_lo90, 9) > 0.0
    acc_inf = round(acc_hi90, 9) < -delta_ni

    log_cost: list[float] = []
    c_cost_sum = r_cost_sum = 0.0
    for t in tasks:
        cc_vals = [
            float(r["cost_usd"]) for r in c_by[t] if r.get("cost_usd") is not None
        ]
        rc_vals = [
            float(r["cost_usd"]) for r in r_by[t] if r.get("cost_usd") is not None
        ]
        if cc_vals and rc_vals:
            cm, rm = statistics.mean(cc_vals), statistics.mean(rc_vals)
            c_cost_sum += cm
            r_cost_sum += rm
            if cm > 0 and rm > 0:
                log_cost.append(math.log(cm / rm))
    cost_entry: dict[str, Any] | None = None
    if log_cost:
        clo90, chi90 = bca_ci(log_cost, alpha, n_boot, seed + 11)
        clo95, chi95 = bca_ci(log_cost, ALPHA_95, n_boot, seed + 11)
        geo_c = math.exp(statistics.mean(log_cost))
        p_c = prob_superior_strict(
            log_cost, lower_is_better=True, n_boot=n_boot, seed=seed + 11
        )
        scale_c = max(1.0, max(abs(x) for x in log_cost))
        e_c = betting_evalue(
            log_cost,
            null_val=0.0,
            scale=scale_c,
            alpha=alpha / 2.0,
            lower_is_better=True,
        )
        cost_entry = {
            "n": len(log_cost),
            "cand_sum": c_cost_sum,
            "ref_sum": r_cost_sum,
            "sum_ratio": c_cost_sum / r_cost_sum if r_cost_sum > 0 else None,
            "ratio": geo_c,
            "savings_pct": 1.0 - geo_c,
            "ci90": [math.exp(clo90), math.exp(chi90)],
            "ci95": [math.exp(clo95), math.exp(chi95)],
            "savings_ci90": [1.0 - math.exp(chi90), 1.0 - math.exp(clo90)],
            "p_better": p_c,
            "p_one_sided": max(1.0 / (n_boot + 1), 1.0 - p_c),
            "e_value": e_c,
            "ahead_90": p_c > certainty_p and round(math.exp(chi90), 9) < 1.0,
        }

    cps_entry = _paired_cost_per_solved(c_by, r_by, tasks, alpha, n_boot, seed)
    if cps_entry is not None:
        cps_entry["ahead_90"] = (
            cps_entry["p_better"] > certainty_p and round(cps_entry["ci90"][1], 9) < 1.0
        )

    raw_ps: dict[str, float] = {"pass_rate": max(1.0 / (n_boot + 1), 1.0 - acc_p)}
    if cps_entry is not None:
        raw_ps["cost_per_solved"] = float(cps_entry["p_one_sided"])
    if cost_entry is not None:
        raw_ps["cost_per_task"] = float(cost_entry["p_one_sided"])
    holm = holm_bonferroni(raw_ps)
    holm_alpha = alpha / 2.0

    acc_entry: dict[str, Any] = {
        "n": len(tasks),
        "cand": statistics.mean(c_rates),
        "ref": statistics.mean(r_rates),
        "diff": statistics.mean(acc_diffs),
        "ci90": [acc_lo90, acc_hi90],
        "ci95": [acc_lo95, acc_hi95],
        "p_better": acc_p,
        "p_one_sided": raw_ps["pass_rate"],
        "p_holm": holm["pass_rate"],
        "e_value": acc_e,
        "non_inferior": acc_ni_ok,
        "ahead_90": acc_sup,
        "ahead_holm": acc_sup and holm["pass_rate"] <= holm_alpha,
    }
    if cps_entry is not None:
        cps_entry["p_holm"] = holm["cost_per_solved"]
        cps_entry["ahead_holm"] = (
            bool(cps_entry["ahead_90"]) and holm["cost_per_solved"] <= holm_alpha
        )
    if cost_entry is not None:
        cost_entry["p_holm"] = holm["cost_per_task"]
        cost_entry["ahead_holm"] = (
            bool(cost_entry["ahead_90"]) and holm["cost_per_task"] <= holm_alpha
        )

    cost_win = bool(
        (cps_entry and cps_entry["ahead_90"]) or (cost_entry and cost_entry["ahead_90"])
    )
    cost_regressed = bool(cost_entry and round(cost_entry["ci90"][0], 9) > 1.0)
    if infra_share > MAX_INFRA_ERR:
        verdict = "NOT_VERIFIED"
    elif acc_inf:
        verdict = "INFERIOR"
    elif acc_sup and not cost_regressed:
        verdict = "SUPERIOR"
    elif acc_ni_ok and cost_win:
        verdict = "PARETO_WIN"
    elif acc_ni_ok:
        verdict = "NON_INFERIOR"
    else:
        verdict = "INCONCLUSIVE"

    excl_cand = [
        t
        for t, a, b in zip(tasks, c_rates, r_rates, strict=True)
        if a > 0.5 and b == 0.0
    ]
    excl_ref = [
        t
        for t, a, b in zip(tasks, c_rates, r_rates, strict=True)
        if a == 0.0 and b > 0.5
    ]

    return {
        "n": len(tasks),
        "dropped_infra": dropped_infra,
        "infra_share": infra_share,
        "cand_infra_rate": c_infra / c_tot if c_tot else 0.0,
        "ref_infra_rate": r_infra / r_tot if r_tot else 0.0,
        "alpha": alpha,
        "certainty_p": certainty_p,
        "delta_ni": delta_ni,
        "verdict": verdict,
        "primary": {
            "pass_rate": acc_entry,
            "cost_per_solved": cps_entry,
            "cost_per_task": cost_entry,
        },
        "holm_p": holm,
        "exclusive_cand": excl_cand,
        "exclusive_ref": excl_ref,
    }
