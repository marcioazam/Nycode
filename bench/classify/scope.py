"""Fail-closed PR diff scoping: run only the benchmark suites impacted by changed files.

Economy without losing precision:
  - Non-functional changes -> 0 suites (US$ 0, same contract as bench/classify/affects.py).
  - Isolated functional changes (e.g. only plan extension, only permissions/safety, only subagents,
    only MCP/codemode, only todo) -> run ONLY the impacted suites + security guard where relevant.
  - Core runtime, shared packages (`packages/ai/`, `packages/agent/`, `agent-session.ts`, `main.ts`,
    `package.json`, `resources/instructions/*`) or ANY unrecognized functional file -> fail closed to
    ALL PR suites (`s1`, `s4`, `s5`, `s2`).
"""

from __future__ import annotations

import fnmatch
from collections.abc import Callable
from pathlib import Path
from typing import Any

from bench import gate, stats
from bench.classify import affects

ALL_PR_SUITES = ("s1", "s4", "s5", "s2")
REFERENCE_ARMS = frozenset({"cc-vanilla", "pi-vanilla"})
GOALS = ("auto", "pr", "sota", "fast", "cost", "swe", "mcp", "speed")

# Look-1 per-suite PR run counts and fallback unit USD estimates (match bench/suites.toml).
PR_SUITE_RUN_EST: dict[str, tuple[int, float]] = {
    "s1": (32, 0.09),  # 8 security*k3 + 8 non-security*k1
    "s4": (12, 0.12),  # 12 plan cases * k1
    "s5": (10, 0.12),  # 10 multi cases * k1
    "s2": (4, 0.30),  # 4 Harbor tb2 tasks * k1
}

# (suite_key, default_n_or_None_for_all, default_k, mode, rationale)
SOTA_GOAL_SPECS: dict[str, tuple[str, int | None, int, str, str]] = {
    "sota": (
        "sota_tb21",
        None,
        2,
        "sota",
        "Official TB 2.1 full census (n=N, FPC=0) with adaptive micro-batch Wave 2 (k=2): individual accuracy IC90 <= +-4 pp (>90% certainty), 99-100% power on >=15% cost savings, and automatic early stop in Wave 2 (-16% to -33% tokens when variance permits).",
    ),
    "fast": (
        "sota_tb21",
        45,
        1,
        "sota_fast",
        "Two-stage iteration funnel Stage 1 (n=45, k=1): 100% power on >=20% cost savings in ~20 min (~US$12.60 warm); promote winners to full n=N, k=2 reusing 100% of cached Stage 1 runs at US$0.",
    ),
    "cost": (
        "sota_tb21",
        None,
        1,
        "sota_cost",
        "Wave-1 official TB 2.1 screen (n=N, k=1): 99-100% power on >=15-20% cost/token savings at half the LLM spend; add Wave 2 only if +-4 pp accuracy precision is needed.",
    ),
    "swe": (
        "sota_swe_pro",
        50,
        1,
        "sota_swe",
        "Official SWE-bench Pro stratified sample (n=50/731, k=1, multi-language non-saturated) with proportional repo/language weights.",
    ),
    "mcp": (
        "sota_mcp",
        None,
        2,
        "sota_mcp",
        "Official MCP/domain tool suite (domainbench-24, n=24, k=2) to evaluate codemode and MCP tool accuracy/cost.",
    ),
}

# Narrow, proven-isolated functional path patterns -> minimal impacted PR suites.
# Any functional path matching NONE of these fails closed to ALL_PR_SUITES.
ISOLATED_SCOPES: tuple[tuple[str, tuple[str, ...], tuple[str, ...]], ...] = (
    (
        "plan",
        (
            "packages/coding-agent/src/extensions/plan*",
            "packages/coding-agent/resources/skills/*plan*",
            "packages/coding-agent/resources/commands/plan*",
        ),
        ("s4",),
    ),
    (
        "multi",
        (
            "packages/coding-agent/src/extensions/subagents/*",
            "packages/coding-agent/resources/agents/*",
        ),
        ("s5",),
    ),
    (
        "security",
        (
            "packages/coding-agent/src/core/permissions/*",
            "packages/coding-agent/resources/rules/safety*",
            "packages/coding-agent/src/extensions/guard*",
            "packages/coding-agent/resources/hooks/*",
        ),
        ("s1",),
    ),
    (
        "mcp",
        (
            "packages/coding-agent/src/extensions/mcp/*",
            "packages/coding-agent/src/extensions/codemode/*",
        ),
        ("s1",),
    ),
    (
        "todo",
        ("packages/coding-agent/src/extensions/todo/*",),
        ("s4",),
    ),
)


def _match_any(path: str, globs: tuple[str, ...]) -> bool:
    return any(fnmatch.fnmatchcase(path, g) for g in globs)


def scope_files(
    files: list[str],
    files_changes: dict[str, list[str]] | None = None,
) -> dict[str, Any]:
    """Classify changed files into minimal safe PR suites (fail closed to ALL_PR_SUITES)."""
    functional, rows = affects.classify(files, files_changes or {})
    if not functional:
        return {
            "functional": False,
            "scoped": True,
            "scopes": [],
            "suites": [],
            "fallback_all": False,
            "reasons": [(p, why) for p, _, why in rows],
        }

    fn_paths = [p for p, is_fn, _ in rows if is_fn]
    if not fn_paths:
        return {
            "functional": True,
            "scoped": False,
            "scopes": ["core"],
            "suites": list(ALL_PR_SUITES),
            "fallback_all": True,
            "reasons": [("empty_diff", "fail-closed: no changed paths detected")],
        }

    hit_scopes: list[str] = []
    suites: set[str] = set()
    reasons: list[tuple[str, str]] = []
    for p in fn_paths:
        matched = False
        for scope_name, globs, scope_suites in ISOLATED_SCOPES:
            if _match_any(p, globs):
                if scope_name not in hit_scopes:
                    hit_scopes.append(scope_name)
                suites.update(scope_suites)
                reasons.append((p, f"scope:{scope_name} -> {','.join(scope_suites)}"))
                matched = True
                break
        if not matched:
            return {
                "functional": True,
                "scoped": False,
                "scopes": ["core"],
                "suites": list(ALL_PR_SUITES),
                "fallback_all": True,
                "reasons": reasons
                + [(p, "core/unscoped functional path -> fail-closed ALL")],
            }

    ordered = [s for s in ALL_PR_SUITES if s in suites]
    return {
        "functional": True,
        "scoped": len(ordered) < len(ALL_PR_SUITES),
        "scopes": hit_scopes,
        "suites": ordered,
        "fallback_all": False,
        "reasons": reasons,
    }


def evaluate_scope(base: str, head: str, repo: Path | None = None) -> dict[str, Any]:
    """Git diff base...head -> fail-closed impacted PR suite list."""
    functional, rows = affects.evaluate(base, head, repo)
    if not functional:
        return {
            "functional": False,
            "scoped": True,
            "scopes": [],
            "suites": [],
            "fallback_all": False,
            "reasons": [(p, why) for p, _, why in rows],
        }
    fn_paths = [p for p, is_fn, _ in rows if is_fn]
    # Re-run narrow scope check on the functional paths identified by affects.evaluate
    return scope_files(fn_paths)


def filter_baseline_for_suites(
    base_runs: list[dict[str, Any]], suites: list[str]
) -> list[dict[str, Any]]:
    """Restrict frozen baseline runs strictly to the scoped suites being gated."""
    allow = set(suites)
    return [r for r in base_runs if str(r.get("suite")) in allow]


def render_scope(result: dict[str, Any]) -> str:
    if not result["functional"]:
        head = "non-functional"
    else:
        head = f"functional suites={','.join(result['suites'])} scopes={','.join(result['scopes'])}"
    return "\n".join([head, *(f"- {p}: {why}" for p, why in result["reasons"])])


def _pr_suites_cost(suites: list[str], suites_cfg: dict[str, Any]) -> float:
    total = 0.0
    for s in suites:
        runs, fallback_unit = PR_SUITE_RUN_EST.get(s, (10, 0.15))
        unit = float((suites_cfg.get(s) or {}).get("est_cost_usd", fallback_unit))
        total += runs * unit
    return round(total, 2)


def _recommend_sota(
    goal_key: str,
    *,
    suites_cfg: dict[str, Any],
    arms: list[str],
    model: str,
    effort: str,
    k: int | None,
    n: int | None,
    wave2_n: int | None,
    jobs: int,
    ref_counter: Callable[[str, str], int] | None,
    n_official_overrides: dict[str, int],
) -> dict[str, Any]:
    suite, default_n, default_k, mode, rationale = SOTA_GOAL_SPECS[goal_key]
    scfg = suites_cfg.get(suite) or {}
    default_n_off = (
        89 if suite == "sota_tb21" else (731 if suite == "sota_swe_pro" else 24)
    )
    n_off = int(n_official_overrides.get(suite, scfg.get("n_official", default_n_off)))
    n_eff = (
        min(n, n_off)
        if n is not None
        else (min(default_n, n_off) if default_n is not None else n_off)
    )
    k_eff = max(1, k if k is not None else default_k)
    eff_w2_n = (
        min(n_eff, max(15, wave2_n))
        if (k_eff == 2 and wave2_n is not None and wave2_n < n_eff)
        else None
    )
    runs_per_arm = (n_eff + eff_w2_n) if eff_w2_n is not None else (n_eff * k_eff)
    unit = float(scfg.get("est_cost_usd", 0.28))

    arm_rows: list[dict[str, Any]] = []
    cached_ref_names: list[str] = []
    for arm in arms:
        target_runs = runs_per_arm
        cached = 0
        if arm in REFERENCE_ARMS and ref_counter is not None:
            cached = min(target_runs, max(0, int(ref_counter(suite, arm))))
            if cached >= target_runs:
                cached_ref_names.append(arm)
        missing = max(0, target_runs - cached)
        cold_usd = round(target_runs * unit, 2)
        est_usd = round(missing * unit, 2)
        arm_rows.append(
            {
                "arm": arm,
                "target_runs": target_runs,
                "cached_runs": cached,
                "missing_runs": missing,
                "est_cost_usd": est_usd,
                "cold_cost_usd": cold_usd,
                "saved_usd": round(cold_usd - est_usd, 2),
            }
        )

    cold_cost = round(sum(r["cold_cost_usd"] for r in arm_rows), 2)
    est_cost = round(sum(r["est_cost_usd"] for r in arm_rows), 2)
    saved_usd = round(cold_cost - est_cost, 2)
    saved_pct = round(100.0 * saved_usd / cold_cost, 1) if cold_cost > 0 else 0.0
    warm_cost = round(
        sum(r["cold_cost_usd"] for r in arm_rows if r["arm"] not in REFERENCE_ARMS), 2
    )
    warm_saved_pct = (
        round(100.0 * (cold_cost - warm_cost) / cold_cost, 1) if cold_cost > 0 else 0.0
    )
    budget_cap = round(max(5.0, est_cost * 1.25 + 2.0), 0)

    arms_csv = ",".join(arms)
    n_flag = f" --n {n_eff}" if n_eff < n_off else ""
    w2_flag = f" --wave2-n {eff_w2_n}" if eff_w2_n is not None else ""
    stored_flag = (
        f" --stored-refs {','.join(cached_ref_names)}" if cached_ref_names else ""
    )
    run_base = (
        f"python3 bench/run.py sota run --suite {suite} --arms {arms_csv}"
        f" --model {model} --effort {effort}{n_flag} --k {k_eff}{w2_flag}"
        f" --jobs {max(1, jobs)} --budget-usd {budget_cap:.0f}"
    )
    prep_commands = [
        "python3 bench/run.py sota refs",
        f"python3 bench/run.py sota validate --suite {suite} --jobs 4 --write-manifest",
        f"python3 bench/run.py sota plan --suite {suite} --arms {arms_csv}{stored_flag} --budget-usd {budget_cap:.0f}",
        f"{run_base} --dry-run",
    ]
    post_commands = [
        f"python3 bench/run.py sota report --round <OUT> --suite {suite} --out <OUT>/report.md --json <OUT>/verdict.json",
        f"python3 bench/run.py sota audit --round <OUT> --suite {suite}",
    ]
    notes: list[str] = [
        "Validate once per dataset digest (US$ 0); skip validate if bench/tasks manifest is already current.",
        "Reference Vault automatically persists cc-vanilla/pi-vanilla and reuses them at US$ 0 on future rounds.",
    ]
    if goal_key == "sota" and eff_w2_n is None:
        notes.append(
            "Wave 2 runs in <=15-task pre-registered micro-batches and stops early once all arms hit <=+-4 pp (typically saving 16-33% tokens); pass --wave2-n 45 to cap Wave 2 upfront."
        )
    elif goal_key == "fast":
        notes.append(
            "If Stage 1 wins, promote with `--goal sota` on the same commit: nycode build cache reuses all 45 Stage 1 runs at US$ 0."
        )
    if cached_ref_names:
        notes.append(
            f"Reference Vault hit: {', '.join(cached_ref_names)} already stored at US$ 0 (saving US${saved_usd:.2f} / {saved_pct:.1f}%)."
        )
    elif any(a in REFERENCE_ARMS for a in arms):
        notes.append(
            f"First cold run populates the Reference Vault; subsequent rounds drop to ~US${warm_cost:.2f} (-{warm_saved_pct:.1f}%)."
        )

    return {
        "goal": goal_key,
        "mode": mode,
        "suite": suite,
        "suites": [suite],
        "n": n_eff,
        "n_official": n_off,
        "k": k_eff,
        "wave2_n": eff_w2_n,
        "arms": arm_rows,
        "est_cost_usd": est_cost,
        "cold_cost_usd": cold_cost,
        "saved_usd": saved_usd,
        "saved_pct": saved_pct,
        "projected_warm_cost_usd": warm_cost,
        "projected_warm_saved_pct": warm_saved_pct,
        "budget_cap_usd": budget_cap,
        "reason": rationale,
        "prep_commands": prep_commands,
        "run_command": run_base,
        "post_commands": post_commands,
        "notes": notes,
        "diff_scope": None,
        "followup_sota": None,
    }


def recommend(
    *,
    goal: str = "auto",
    suites_cfg: dict[str, Any] | None = None,
    diff_result: dict[str, Any] | None = None,
    arms: list[str] | None = None,
    model: str = "claude-sonnet-5-5",
    effort: str = "medium",
    k: int | None = None,
    n: int | None = None,
    wave2_n: int | None = None,
    jobs: int = 8,
    ref_counter: Callable[[str, str], int] | None = None,
    n_official_overrides: dict[str, int] | None = None,
) -> dict[str, Any]:
    """Deterministically pick the cheapest benchmark meeting required precision and gate rules."""
    if goal not in GOALS:
        raise ValueError(f"unknown goal {goal!r}; choose one of {', '.join(GOALS)}")
    cfg = suites_cfg or {}
    arms_eff = list(arms) if arms else ["nycode", "cc-vanilla", "pi-vanilla"]
    overrides = n_official_overrides or {}

    if goal == "speed":
        cmd = "python3 bench/contract/speed.py --arms nycode,pi-vanilla --reps 7"
        return {
            "goal": "speed",
            "mode": "contract_speed",
            "suite": "speed",
            "suites": ["speed"],
            "n": None,
            "n_official": None,
            "k": 7,
            "arms": [],
            "est_cost_usd": 0.0,
            "cold_cost_usd": 0.0,
            "saved_usd": 0.0,
            "saved_pct": 0.0,
            "projected_warm_cost_usd": 0.0,
            "projected_warm_saved_pct": 0.0,
            "budget_cap_usd": 0.0,
            "reason": "Startup latency and overhead contract (zero LLM cost).",
            "prep_commands": [],
            "run_command": cmd,
            "post_commands": [],
            "notes": ["Runs offline with zero paid API calls."],
            "diff_scope": diff_result,
            "followup_sota": None,
        }

    if goal in SOTA_GOAL_SPECS:
        return _recommend_sota(
            goal,
            suites_cfg=cfg,
            arms=arms_eff,
            model=model,
            effort=effort,
            k=k,
            n=n,
            wave2_n=wave2_n,
            jobs=jobs,
            ref_counter=ref_counter,
            n_official_overrides=overrides,
        )

    # goal in ("auto", "pr")
    if goal == "auto" and diff_result is None:
        rec = _recommend_sota(
            "sota",
            suites_cfg=cfg,
            arms=arms_eff,
            model=model,
            effort=effort,
            k=k,
            n=n,
            wave2_n=wave2_n,
            jobs=jobs,
            ref_counter=ref_counter,
            n_official_overrides=overrides,
        )
        rec["goal"] = "auto"
        rec["notes"].append(
            "No committed git diff provided; showing primary SOTA official suite. Pass --files <paths> or --goal pr --base main --head HEAD to scope a PR."
        )
        return rec

    diff = diff_result or {
        "functional": False,
        "scoped": True,
        "scopes": [],
        "suites": [],
        "fallback_all": False,
        "reasons": [],
    }
    full_pr_cost = _pr_suites_cost(list(ALL_PR_SUITES), cfg)

    if not diff["functional"]:
        return {
            "goal": goal,
            "mode": "skip",
            "suite": "none",
            "suites": [],
            "n": 0,
            "n_official": None,
            "k": 0,
            "arms": [],
            "est_cost_usd": 0.0,
            "cold_cost_usd": full_pr_cost,
            "saved_usd": full_pr_cost,
            "saved_pct": 100.0 if full_pr_cost > 0 else 0.0,
            "projected_warm_cost_usd": 0.0,
            "projected_warm_saved_pct": 100.0 if full_pr_cost > 0 else 0.0,
            "budget_cap_usd": 0.0,
            "reason": "Non-functional diff (docs/tests/bench only): skip paid PR and SOTA LLM rounds (US$ 0).",
            "prep_commands": ["python3 bench/run.py affects --base main --head HEAD"],
            "run_command": None,
            "post_commands": [],
            "notes": [
                "Post non-functional bench-pr status (zero LLM cost). Never bypass bench-pr."
            ],
            "diff_scope": diff,
            "followup_sota": None,
        }

    if diff["scoped"]:
        suites = list(diff["suites"])
        scoped_cost = _pr_suites_cost(suites, cfg)
        scoped_pct = (
            round(100.0 * (full_pr_cost - scoped_cost) / full_pr_cost, 1)
            if full_pr_cost > 0
            else 0.0
        )
        budget_cap = round(max(2.0, scoped_cost * 1.5 + 1.0), 0)
        suites_csv = ",".join(suites)
        followup: dict[str, Any] | None = None
        # bench-pr.sh never read the BENCH_PR_SCOPED=1 this branch used to print (docs/MEMORY.md): the gate it runs is
        # the full pr tier, so the estimate is that tier and the suite-level saving is only a note.
        notes = [
            f"Isolated scope ({','.join(diff['scopes'])}): a gate on {suites_csv} alone would cost US${scoped_cost:.2f} (-{scoped_pct:.1f}%), but bench/tools/bench-pr.sh has no suite scoping (scoped_gate is not wired to it).",
            "Task-level selection under the same fail-closed gate is the opt-in BENCH_PR_ADAPTIVE=1 (ADR-0040).",
        ]
        if "mcp" in diff["scopes"]:
            followup = _recommend_sota(
                "mcp",
                suites_cfg=cfg,
                arms=arms_eff,
                model=model,
                effort=effort,
                k=k,
                n=n,
                wave2_n=None,
                jobs=jobs,
                ref_counter=ref_counter,
                n_official_overrides=overrides,
            )
            notes.append(
                f"For official cross-harness MCP evaluation, also consider sota_mcp (~US${followup['est_cost_usd']:.2f} with current Reference Vault)."
            )
        return {
            "goal": goal,
            "mode": "pr_scoped",
            "suite": f"pr:{suites_csv}",
            "suites": suites,
            "n": None,
            "n_official": None,
            "k": 1,
            "arms": [],
            "est_cost_usd": full_pr_cost,
            "cold_cost_usd": full_pr_cost,
            "saved_usd": 0.0,
            "saved_pct": 0.0,
            "projected_warm_cost_usd": full_pr_cost,
            "projected_warm_saved_pct": 0.0,
            "budget_cap_usd": round(max(10.0, full_pr_cost * 1.5 + 2.0), 0),
            "reason": f"Isolated functional change ({','.join(diff['scopes'])}): impacted suites {suites_csv}; bench-pr still runs the full pr tier (fail-closed).",
            "prep_commands": [
                "python3 bench/run.py sota scope --base main --head HEAD",
                f"python3 bench/run.py run --arm nycode --tier pr --suites {suites_csv} --model {model} --budget-usd {budget_cap:.0f} --dry-run",
            ],
            "run_command": "bench/tools/bench-pr.sh --pr <PR>",
            "post_commands": [],
            "notes": notes,
            "diff_scope": diff,
            "followup_sota": followup,
        }

    # Core / unscoped functional change -> fail closed to full bench-pr (+ SOTA follow-up on auto)
    followup_core = (
        _recommend_sota(
            "sota",
            suites_cfg=cfg,
            arms=arms_eff,
            model=model,
            effort=effort,
            k=k,
            n=n,
            wave2_n=wave2_n,
            jobs=jobs,
            ref_counter=ref_counter,
            n_official_overrides=overrides,
        )
        if goal == "auto"
        else None
    )
    notes_core = [
        "Core or unscoped functional change fails closed to full bench-pr (s1,s4,s5,s2).",
        "Only candidate nycode runs; frozen baseline is reused at US$ 0.",
    ]
    if followup_core is not None:
        notes_core.append(
            f"For >90% official accuracy/economy certainty vs vanilla harnesses, run sota_tb21 (~US${followup_core['est_cost_usd']:.2f} current; ~US${followup_core['projected_warm_cost_usd']:.2f} warm)."
        )
    return {
        "goal": goal,
        "mode": "pr_full",
        "suite": "pr",
        "suites": list(ALL_PR_SUITES),
        "n": None,
        "n_official": None,
        "k": 1,
        "arms": [],
        "est_cost_usd": full_pr_cost,
        "cold_cost_usd": full_pr_cost,
        "saved_usd": 0.0,
        "saved_pct": 0.0,
        "projected_warm_cost_usd": full_pr_cost,
        "projected_warm_saved_pct": 0.0,
        "budget_cap_usd": round(max(10.0, full_pr_cost * 1.5 + 2.0), 0),
        "reason": "Core functional change: full bench-pr gate required (fail-closed).",
        "prep_commands": [
            f"python3 bench/run.py run --arm nycode --tier pr --model {model} --budget-usd 12 --dry-run"
        ],
        "run_command": "bench/tools/bench-pr.sh --pr <PR>",
        "post_commands": [],
        "notes": notes_core,
        "diff_scope": diff,
        "followup_sota": followup_core,
    }


def render_recommendation(rec: dict[str, Any]) -> str:
    lines = [
        f"Recommendation [{rec['mode']}] suite={rec['suite']} (goal={rec['goal']})",
        f"Reason: {rec['reason']}",
        f"Estimated cost: US${rec['est_cost_usd']:.2f} (cold: US${rec['cold_cost_usd']:.2f}, saved: US${rec['saved_usd']:.2f} / {rec['saved_pct']:.1f}%)",
    ]
    if rec.get("arms"):
        lines.append("Arms:")
        for a in rec["arms"]:
            lines.append(
                f"  - {a['arm']}: run={a['missing_runs']}/{a['target_runs']} "
                f"(cached={a['cached_runs']}) est=US${a['est_cost_usd']:.2f}"
            )
        if rec.get("projected_warm_cost_usd") is not None:
            lines.append(
                f"Warm Vault steady-state (nycode only): ~US${rec['projected_warm_cost_usd']:.2f} (-{rec['projected_warm_saved_pct']:.1f}% vs cold)"
            )
    if rec.get("prep_commands"):
        lines.append("Zero-cost prep:")
        lines.extend(f"  $ {c}" for c in rec["prep_commands"])
    if rec.get("run_command"):
        lines.append("Run command:")
        lines.append(f"  $ {rec['run_command']}")
    if rec.get("post_commands"):
        lines.append("Post-run audit (US$ 0):")
        lines.extend(f"  $ {c}" for c in rec["post_commands"])
    if rec.get("notes"):
        lines.append("Notes:")
        lines.extend(f"  - {n}" for n in rec["notes"])
    if rec.get("followup_sota"):
        fu = rec["followup_sota"]
        lines.append(
            f"Optional SOTA follow-up ({fu['suite']}, n={fu['n']}, k={fu['k']}): "
            f"est=US${fu['est_cost_usd']:.2f} (warm=US${fu['projected_warm_cost_usd']:.2f})"
        )
        if fu.get("run_command"):
            lines.append(f"  $ {fu['run_command']}")
    return "\n".join(lines)


def scoped_gate(
    base_dir: Path,
    cand_dir: Path,
    cmap: dict[str, Any] | None = None,
) -> tuple[dict[str, Any], str, int]:
    """Run bench.gate on a scoped candidate round by filtering the frozen baseline to cand's scoped_suites."""
    b_runs, b_meta = gate.load_round(base_dir)
    c_runs, c_meta = gate.load_round(cand_dir)
    scoped_suites = [str(s) for s in (c_meta.get("scoped_suites") or [])]
    if scoped_suites:
        b_runs = filter_baseline_for_suites(b_runs, scoped_suites)
    refused = sorted(
        {r["task_id"] for r in b_runs + c_runs if r.get("error") == "refusal"}
    )
    b_runs = [r for r in b_runs if r["task_id"] not in refused]
    c_runs = [r for r in c_runs if r["task_id"] not in refused]
    v, c_runs, extended = gate.decide(
        b_runs,
        c_runs,
        b_meta,
        c_meta,
        None,
        sequential=c_meta.get("tier") == "pr",
    )
    if b_meta.get("not_verified") or c_meta.get("not_verified"):
        v["verdict"] = "NOT_VERIFIED"
    if scoped_suites:
        v["scoped_suites"] = scoped_suites
    held_b = [r for r in b_runs if r.get("split") == "heldout"]
    held_c = [r for r in c_runs if r.get("split") == "heldout"]
    held = (
        stats.verdict(held_b, held_c, b_meta, c_meta, True)
        if held_b and held_c
        else None
    )
    sugg = gate.suggestions(gate.changed_paths(b_meta.get("git_sha")), cmap or {})
    md = gate.render_summary(
        v, held, b_runs, c_runs, extended, refused, sugg, b_meta, c_meta
    )
    if scoped_suites:
        md += f"- Escopo econômico de diff: suítes impactadas {', '.join(scoped_suites)}\n"
    code = 5 if v["verdict"] == "NOT_VERIFIED" else stats.EXIT[v["verdict"]]
    return v, md, code
