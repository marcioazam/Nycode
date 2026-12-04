"""Zero-cost SOTA precision & power planner (stdlib only, fixed seed).

Simulates a grid of (n tasks, k reps) before spending any LLM tokens, combining:
  - Pillar A: individual accuracy IC90 half-width per harness (with and without FPC) and
              probability of hitting <= eps_bench / eps_gen.
  - Pillar B: comparative power (>= 0.90) for accuracy superiority, cost savings, and joint
              PARETO_WIN (non-inferiority + cost savings), plus calibrated Type I error at delta = 0.
Selects the cheapest/fastest (n, k) that meets the target, estimates wall time and USD cost,
and fires a futility gate when the budget cannot reach the target.
"""

from __future__ import annotations

import json
import math
import random
from pathlib import Path
from statistics import NormalDist
from typing import Any

from bench import report
from bench.sota import stats_sota
from bench.tools import gate_sim

ND = NormalDist()
DEFAULT_KS = (1, 2, 3)
DEFAULT_DELTAS = (0.0, 0.03, 0.05, 0.08)
DEFAULT_SAVINGS = (0.0, 0.15, 0.25)
DEFAULT_SIMS = 400
DEFAULT_POWER_TARGET = 0.90


def _synthetic_task_rates(
    n_official: int,
    base_rate: float,
    stochastic_share: float,
    seed: int,
) -> list[float]:
    """Generate a transparent benchmark task-difficulty profile (deterministic + stochastic mix)."""
    rng = random.Random(seed)
    n_stoch = round(n_official * stochastic_share)
    n_det = max(0, n_official - n_stoch)
    n_always_pass = round(n_det * base_rate)
    n_always_fail = max(0, n_det - n_always_pass)
    rates = [1.0] * n_always_pass + [0.0] * n_always_fail
    # Stochastic tasks centered around base_rate via Beta(2, 2) shifted toward base_rate
    for _ in range(n_stoch):
        x = rng.betavariate(2.0, 2.0)
        rates.append(min(0.9, max(0.1, 0.5 * x + 0.5 * base_rate)))
    rng.shuffle(rates)
    return rates


def _rates_from_rounds(
    ny_dir: Path, ref_dir: Path
) -> tuple[list[float], list[float], float, float]:
    """Extract empirical-Bayes shrunk per-task rates and mean per-run costs from pilot rounds."""
    _, ny_runs = report._load(ny_dir)
    _, ref_runs = report._load(ref_dir)
    a, b = report._clean([ny_runs, ref_runs])
    tasks = sorted(a)
    if not tasks:
        raise ValueError("pilot rounds have no common valid tasks")

    def shrink(arm: dict[str, Any]) -> list[float]:
        counts = [(round(arm[t]["rate"] * arm[t]["n"]), arm[t]["n"]) for t in tasks]
        pa, pb = gate_sim.fit_prior(counts)
        return [(s + pa) / (n + pa + pb) for s, n in counts]

    c_ny = [float(c) for t in tasks if (c := a[t]["cost"]) is not None]
    c_ref = [float(c) for t in tasks if (c := b[t]["cost"]) is not None]
    return (
        shrink(a),
        shrink(b),
        sum(c_ny) / len(c_ny) if c_ny else 0.30,
        sum(c_ref) / len(c_ref) if c_ref else 0.45,
    )


def _shift_rates(rates: list[float], delta: float) -> tuple[list[float], float]:
    """Shift task rates by a constant clipped to [0, 1] so mean increase equals delta."""
    if abs(delta) < 1e-12:
        return list(rates), 0.0
    base_mean = sum(rates) / len(rates)
    target = min(1.0, max(0.0, base_mean + delta))
    lo, hi = -1.0, 1.0
    for _ in range(40):
        mid = (lo + hi) / 2.0
        m = sum(min(1.0, max(0.0, r + mid)) for r in rates) / len(rates)
        lo, hi = (mid, hi) if m < target else (lo, mid)
    c = (lo + hi) / 2.0
    out = [min(1.0, max(0.0, r + c)) for r in rates]
    return out, (sum(out) / len(out)) - base_mean


def _simulate_cell(
    ref_rates: list[float],
    n_official: int,
    n: int,
    k: int,
    delta: float,
    savings: float,
    eps_bench: float,
    eps_gen: float,
    delta_ni: float,
    cost_log_sd: float,
    sims: int,
    seed: str,
    wave2_n: int | None = None,
) -> dict[str, Any]:
    """Monte Carlo simulation of one (n, k, wave2_n, delta, savings) cell using analytical Cochran + paired t."""
    rng = random.Random(seed)
    cand_rates, eff_delta = _shift_rates(ref_rates, delta)
    m_pool = len(ref_rates)
    z90 = stats_sota.Z90
    is_partial_w2 = (
        k == 2 and wave2_n is not None and stats_sota.MIN_MULTI_TASKS <= wave2_n < n
    )
    m_w2 = wave2_n if (is_partial_w2 and wave2_n is not None) else n
    crit_b = stats_sota.t_quantile(m_w2 - 1, z90) if is_partial_w2 else z90
    hw_b_list: list[float] = []
    hw_g_list: list[float] = []
    prec_b_ok = 0
    prec_g_ok = 0
    acc_sup_ok = 0
    acc_ni_ok = 0
    cost_win_ok = 0
    pareto_ok = 0
    log_cost_mu = math.log(max(0.05, 1.0 - savings))
    fpc = max(0.0, 1.0 - n / n_official) if n_official >= n else 1.0

    for _ in range(sims):
        if n <= m_pool:
            idxs = rng.sample(range(m_pool), k=n)
        else:
            idxs = rng.choices(range(m_pool), k=n)

        c_task: list[float] = []
        r_task: list[float] = []
        vw_r = 0.0
        sw_vals: list[float] = []
        for pos, idx in enumerate(idxs):
            k_i = 1 if (is_partial_w2 and pos >= m_w2) else k
            pc, pr = cand_rates[idx], ref_rates[idx]
            sc = sum(1 for _ in range(k_i) if rng.random() < pc)
            sr = sum(1 for _ in range(k_i) if rng.random() < pr)
            rc = sc / k_i
            rr = sr / k_i
            c_task.append(rc)
            r_task.append(rr)
            if k_i >= 2:
                vw_i = rr * (1.0 - rr) / (k_i - 1)
                vw_r += vw_i
                sw_vals.append(vw_i * k_i)

        # Pillar A precision measured on the unshifted harness profile `r_task`
        mr = sum(r_task) / n
        s2_r = sum((x - mr) ** 2 for x in r_task) / (n - 1) if n > 1 else 0.0
        if k < 2:
            binom_floor = (
                (mr * (1.0 - mr)) / n if 0.0 < mr < 1.0 else (0.25 / ((n + 1) ** 2))
            )
            var_b = max(s2_r / n if n > 1 else binom_floor, binom_floor)
            var_g = var_b
        elif is_partial_w2:
            raw_s = sum(sw_vals) / m_w2
            se_sw = math.sqrt(
                sum((x - raw_s) ** 2 for x in sw_vals) / max(1, m_w2 - 1)
            ) / math.sqrt(m_w2)
            sigma_eff = max(
                (sum(sw_vals) + 0.5) / (m_w2 + 1.0),
                raw_s + stats_sota._MIXED_SE_BOOST * se_sw,
            )
            bar_vw = (vw_r + (n - m_w2) * sigma_eff) / n
            vb = max(0.0, s2_r - bar_vw)
            var_b = fpc * (vb / n) + bar_vw / n
            var_g = max(s2_r / n if n > 1 else bar_vw / n, bar_vw / n)
        else:
            bar_vw = vw_r / n
            vb = max(0.0, s2_r - bar_vw)
            var_b = fpc * (vb / n) + bar_vw / n
            var_g = max(s2_r / n if n > 1 else bar_vw / n, bar_vw / n)

        hw_b = crit_b * math.sqrt(max(0.0, var_b))
        hw_g = z90 * math.sqrt(max(0.0, var_g))
        hw_b_list.append(hw_b)
        hw_g_list.append(hw_g)
        prec_b_ok += hw_b <= eps_bench + 1e-12
        prec_g_ok += hw_g <= eps_gen + 1e-12

        # Paired accuracy difference
        diffs = [a - b for a, b in zip(c_task, r_task, strict=True)]
        md = sum(diffs) / n
        sd_d = (
            math.sqrt(sum((x - md) ** 2 for x in diffs) / max(1, n - 1))
            if n > 1
            else 0.0
        )
        se_d = sd_d / math.sqrt(n)
        lo_acc = md - z90 * se_d
        p_acc_sup = (
            1.0
            if (se_d == 0.0 and md > 1e-12)
            else (0.0 if se_d == 0.0 else ND.cdf(md / se_d))
        )
        is_sup = p_acc_sup > stats_sota.CERTAINTY_P and lo_acc > 0.0
        is_ni = lo_acc > -delta_ni
        acc_sup_ok += is_sup
        acc_ni_ok += is_ni

        # Paired log cost ratio per task (averaged over effective reps -> variance shrinks mildly with k_eff)
        k_eff = (n + m_w2) / n if is_partial_w2 else float(k)
        eff_sd = cost_log_sd / math.sqrt(1.0 + 0.5 * (k_eff - 1.0))
        lrs = [rng.gauss(log_cost_mu, eff_sd) for _ in range(n)]
        ml = sum(lrs) / n
        sd_l = (
            math.sqrt(sum((x - ml) ** 2 for x in lrs) / max(1, n - 1)) if n > 1 else 0.0
        )
        se_l = sd_l / math.sqrt(n)
        hi_log = ml + z90 * se_l
        p_cost = (
            1.0
            if (se_l == 0.0 and ml < -1e-12)
            else (0.0 if se_l == 0.0 else ND.cdf(-ml / se_l))
        )
        is_cost_win = p_cost > stats_sota.CERTAINTY_P and hi_log < 0.0
        cost_win_ok += is_cost_win
        pareto_ok += is_ni and is_cost_win

    hw_b_list.sort()
    hw_g_list.sort()
    return {
        "n": n,
        "k": k,
        "wave2_n": m_w2 if is_partial_w2 else None,
        "delta": delta,
        "effective_delta": round(eff_delta, 4),
        "savings": savings,
        "hw90_bench_med": round(hw_b_list[sims // 2], 4),
        "hw90_bench_p90": round(hw_b_list[min(sims - 1, int(0.9 * sims))], 4),
        "hw90_gen_med": round(hw_g_list[sims // 2], 4),
        "prob_prec_bench": round(prec_b_ok / sims, 3),
        "prob_prec_gen": round(prec_g_ok / sims, 3),
        "power_acc_sup": round(acc_sup_ok / sims, 3),
        "power_acc_ni": round(acc_ni_ok / sims, 3),
        "power_cost_win": round(cost_win_ok / sims, 3),
        "power_pareto": round(pareto_ok / sims, 3),
    }


def plan(
    *,
    suite: str,
    n_official: int,
    arms: list[str],
    stored_ref_arms: list[str] | None = None,
    est_cost_usd: float = 0.30,
    est_wall_s: float = 240.0,
    jobs: int = 8,
    budget_usd: float = 100.0,
    eps_bench: float = stats_sota.DEFAULT_EPS_BENCH,
    eps_gen: float = stats_sota.DEFAULT_EPS_GEN,
    delta_ni: float = stats_sota.DEFAULT_DELTA_NI,
    target_delta: float = 0.05,
    target_savings: float = 0.20,
    power_target: float = DEFAULT_POWER_TARGET,
    base_rate: float = 0.55,
    stochastic_share: float = 0.30,
    cost_log_sd: float = 0.35,
    ns: list[int] | None = None,
    ks: list[int] | None = None,
    wave2_ns: list[int] | None = None,
    sims: int = DEFAULT_SIMS,
    pilot_ny: Path | None = None,
    pilot_ref: Path | None = None,
) -> dict[str, Any]:
    """Run zero-cost precision & power simulation and pick the cheapest valid (n, k, wave2_n)."""
    if pilot_ny and pilot_ref:
        _, ref_rates, c_ny, c_ref = _rates_from_rounds(pilot_ny, pilot_ref)
        est_cost_usd = (c_ny + c_ref) / 2.0
        source = f"pilot ({pilot_ny.name} vs {pilot_ref.name})"
    else:
        ref_rates = _synthetic_task_rates(
            n_official, base_rate, stochastic_share, stats_sota.SEED
        )
        source = f"synthetic (base_rate={base_rate:.2f}, stoch={stochastic_share:.2f})"

    stored = set(stored_ref_arms or [])
    paid_arms = [a for a in arms if a not in stored]
    paid_arm_count = max(1, len(paid_arms))

    cand_ns = sorted(
        {
            min(n_official, max(10, x))
            for x in (ns or [min(30, n_official), min(50, n_official), n_official])
        }
    )
    cand_ks = list(ks or DEFAULT_KS)

    grid: list[tuple[int, int, int | None]] = []
    for k in cand_ks:
        for n in cand_ns:
            if k == 2:
                partials = (
                    [w for w in wave2_ns if stats_sota.MIN_MULTI_TASKS <= w < n]
                    if wave2_ns is not None
                    else (
                        [w for w in (30, 45, 60) if stats_sota.MIN_MULTI_TASKS <= w < n]
                        if n == n_official and n >= 45
                        else []
                    )
                )
                for pw in sorted(set(partials)):
                    grid.append((n, 2, pw))
            grid.append((n, k, None))

    cells: list[dict[str, Any]] = []
    null_cells: list[dict[str, Any]] = []
    for n, k, w2 in grid:
        c = _simulate_cell(
            ref_rates,
            n_official,
            n,
            k,
            target_delta,
            target_savings,
            eps_bench,
            eps_gen,
            delta_ni,
            cost_log_sd,
            sims,
            f"{stats_sota.SEED}:{suite}:{n}:{k}:{w2}:alt",
            wave2_n=w2,
        )
        runs_arm = (n + w2) if w2 is not None else (n * k)
        runs_paid = runs_arm * paid_arm_count
        est_exp = round(runs_paid * est_cost_usd, 2)
        c["runs_per_arm"] = runs_arm
        c["paid_runs"] = runs_paid
        c["est_cost_min"] = round(est_exp * 0.75, 2)
        c["est_cost_exp"] = est_exp
        c["est_cost_max"] = round(est_exp * 1.35, 2)
        c["est_wall_min"] = round((runs_paid / max(1, jobs)) * (est_wall_s / 60.0), 1)
        c["fits_budget"] = est_exp <= budget_usd
        cells.append(c)

        null_c = _simulate_cell(
            ref_rates,
            n_official,
            n,
            k,
            0.0,
            0.0,
            eps_bench,
            eps_gen,
            delta_ni,
            cost_log_sd,
            max(200, sims // 2),
            f"{stats_sota.SEED}:{suite}:{n}:{k}:{w2}:null",
            wave2_n=w2,
        )
        null_cells.append(
            {
                "n": n,
                "k": k,
                "wave2_n": w2,
                "fp_acc_sup": null_c["power_acc_sup"],
                "fp_cost_win": null_c["power_cost_win"],
            }
        )

    # Optimal (n, k, wave2_n): meets Pillar A individual precision (bench) AND Pillar B cost savings >= power_target
    viable = [
        c
        for c in cells
        if c["fits_budget"]
        and c["hw90_bench_med"] <= eps_bench + 1e-9
        and c["prob_prec_bench"] >= 0.70
        and c["power_cost_win"] >= power_target
    ]
    strict_viable = [c for c in viable if c["power_pareto"] >= power_target]
    recommended = (
        min(strict_viable, key=lambda c: (c["est_cost_exp"], c["est_wall_min"]))
        if strict_viable
        else (
            min(viable, key=lambda c: (c["est_cost_exp"], c["est_wall_min"]))
            if viable
            else None
        )
    )
    status = "READY" if recommended is not None else "FUTILE"
    w2_tag = (
        f", wave2_n={recommended['wave2_n']}"
        if recommended is not None and recommended.get("wave2_n") is not None
        else ""
    )
    reason = (
        f"Recomendado n={recommended['n']}, k={recommended['k']}{w2_tag} "
        f"(hw90_bench=±{recommended['hw90_bench_med'] * 100:.1f} pp, "
        f"poder econ={recommended['power_cost_win']:.2f}, "
        f"US$ {recommended['est_cost_exp']:.2f}, ~{recommended['est_wall_min']:.0f} min)"
        if recommended is not None
        else (
            f"FUTILIDADE: nenhuma célula dentro do orçamento de US$ {budget_usd:.2f} atinge "
            f"IC90 individual <= ±{eps_bench * 100:.1f} pp e poder de economia >= {power_target:.2f}. "
            "Aumente --budget-usd, reutilize referências salvas (--stored-refs) ou ajuste --eps-bench."
        )
    )
    return {
        "suite": suite,
        "n_official": n_official,
        "arms": arms,
        "paid_arms": paid_arms,
        "stored_ref_arms": sorted(stored),
        "source": source,
        "budget_usd": budget_usd,
        "jobs": jobs,
        "eps_bench": eps_bench,
        "eps_gen": eps_gen,
        "delta_ni": delta_ni,
        "target_delta": target_delta,
        "target_savings": target_savings,
        "power_target": power_target,
        "sims": sims,
        "status": status,
        "reason": reason,
        "recommended": recommended,
        "cells": cells,
        "null_calibration": null_cells,
    }


def render_plan(data: dict[str, Any]) -> str:
    """Render SOTA precision & power plan as concise technical Markdown."""
    out = [
        f"# Plano SOTA (custo US$ 0): {data['suite']} (N_official={data['n_official']})",
        "",
        f"- Fonte da simulação: {data['source']}; {data['sims']} simulações/célula; semente fixa.",
        f"- Braços: {', '.join(data['arms'])} | Braços pagos nesta rodada: {', '.join(data['paid_arms']) or 'nenhum (todos em cache)'} | Referências reutilizadas (US$ 0): {', '.join(data['stored_ref_arms']) or 'nenhuma'}.",
        f"- Metas: IC90 individual ≤ ±{data['eps_bench'] * 100:.1f} pp (bench FPC) / ±{data['eps_gen'] * 100:.1f} pp (gen); poder ≥ {data['power_target']:.2f} para economia {data['target_savings'] * 100:.0f}% (Δ acerto={data['target_delta'] * 100:+.0f} pp, NI={-data['delta_ni'] * 100:+.0f} pp); teto US$ {data['budget_usd']:.2f}; jobs={data['jobs']}.",
        f"- Status: **{data['status']}** — {data['reason']}",
        "",
        "| n | k | runs/braço | hw90 bench (med/p90) | P(hw≤ε) | hw90 gen | poder acerto | poder NI | poder econ | poder Pareto | US$ (mín/esp/máx) | tempo est. | cabe teto? |",
        "|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|",
    ]
    for c in data["cells"]:
        k_lbl = (
            f"2 (w2={c['wave2_n']})" if c.get("wave2_n") is not None else str(c["k"])
        )
        out.append(
            f"| {c['n']} | {k_lbl} | {c['runs_per_arm']} "
            f"| ±{c['hw90_bench_med'] * 100:.1f} / ±{c['hw90_bench_p90'] * 100:.1f} pp "
            f"| {c['prob_prec_bench']:.2f} | ±{c['hw90_gen_med'] * 100:.1f} pp "
            f"| {c['power_acc_sup']:.2f} | {c['power_acc_ni']:.2f} | {c['power_cost_win']:.2f} | {c['power_pareto']:.2f} "
            f"| {c['est_cost_min']:.1f}/{c['est_cost_exp']:.1f}/{c['est_cost_max']:.1f} "
            f"| {c['est_wall_min']:.0f} min | {'sim' if c['fits_budget'] else 'não'} |"
        )
    out += [
        "",
        "### Calibração de falso positivo sob Δ = 0 e economia = 0%",
        "",
        "| n | k | FP acerto (>90% + IC90>0) | FP economia (>90% + IC90<1) |",
        "|---:|---:|---:|---:|",
    ]
    for nc in data["null_calibration"]:
        k_lbl = (
            f"2 (w2={nc['wave2_n']})" if nc.get("wave2_n") is not None else str(nc["k"])
        )
        out.append(
            f"| {nc['n']} | {k_lbl} | {nc['fp_acc_sup']:.3f} | {nc['fp_cost_win']:.3f} |"
        )
    return "\n".join(out) + "\n"


def save_plan(data: dict[str, Any], json_out: Path | None) -> None:
    if json_out:
        json_out.parent.mkdir(parents=True, exist_ok=True)
        json_out.write_text(json.dumps(data, indent=2) + "\n")
