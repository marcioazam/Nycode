"""Paired, interleaved, reference-cached SOTA Harbor orchestrator (stdlib only).

Core guarantees:
  1. Reference Vault (owner economy rule): `cc-vanilla` and `pi-vanilla` trials already stored
     for (suite, dataset_digest, model, effort, task_id, rep) are reused at US$ 0 and never
     re-executed unless `force_rerun_ref=True`.
  2. Nycode Build Cache: identical (git_sha, bundle sha256, model, effort, suite, task_id, rep)
     verified trials are reused across retries/rebases at US$ 0 when `use_nycode_cache=True`.
  3. Interleaved Wave Execution: wave 0 runs k=1, wave 1 completes k=2, etc., with seeded
     random arm order per task inside each stratified batch, single-queue lock, hard USD budget
     breaker, strict infra_error_rate <= 5%, and Lan-DeMets OBF + e-value sequential checkpoints.
  4. Zero artifact overwrite: every (arm, wave, task) writes to a unique job directory.
"""

from __future__ import annotations

import fcntl
import hashlib
import json
import os
import random
import subprocess
import threading
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from bench import runners
from bench.harbor import sota_exec
from bench.sota import official, planner, stats_sota

BENCH = Path(__file__).resolve().parent.parent
REPO = BENCH.parent
HARBOR_DIR = BENCH / "harbor"

RunFn = Callable[
    [str, str, int, Path, str],
    tuple[dict[str, Any], Path | None],
]


def _canonical_hash(obj: Any) -> str:
    payload = json.dumps(obj, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(payload).hexdigest()


def _git_sha() -> str:
    proc = subprocess.run(
        ["git", "-C", str(REPO), "rev-parse", "HEAD"],
        capture_output=True,
        text=True,
        check=False,
    )
    return proc.stdout.strip() or "unknown"


def _nycode_build_key(git_sha: str) -> str:
    """Nycode cache key: the bench checkout plus the sha256 of the bundle the container installs (build and overlay;
    NYCODE_BUNDLE, else bench/harbor/nycode_agent.py's default path). The git sha alone let a round with another
    bundle reuse this one's runs (iteration 1b, 2026-12-09)."""
    bundle = Path(os.environ.get("NYCODE_BUNDLE", "/tmp/nycode-bundle.tgz"))
    digest = (
        hashlib.sha256(bundle.read_bytes()).hexdigest()[:12]
        if bundle.is_file()
        else "no-bundle"
    )
    return f"{git_sha[:12]}-{digest}"


def _lock_path() -> Path:
    state = Path(
        os.environ.get("BENCH_STATE", Path.home() / ".local" / "state" / "bench")
    )
    state.mkdir(parents=True, exist_ok=True)
    return state / "lock"


def build_preregistration(
    *,
    suite: str,
    suite_cfg: dict[str, Any],
    manifest: dict[str, Any],
    tasks: list[str],
    strata_map: dict[str, str],
    strata_totals: dict[str, int],
    arms: list[str],
    model: str,
    effort: str,
    k: int,
    batch_size: int,
    jobs: int,
    budget_usd: float,
    locked: bool,
    verifier_mode: str,
    eps_bench: float,
    eps_gen: float,
    alpha: float,
    certainty_p: float,
    delta_ni: float,
    pricing: dict[str, Any],
    reused_counts: dict[str, int],
    wave2_n: int | None = None,
    wave2_order: list[str] | None = None,
) -> dict[str, Any]:
    """Create immutable pre-registration record + SHA-256 hash frozen before run #1."""
    body: dict[str, Any] = {
        "protocol_version": "sota-1.1",
        "suite": suite,
        "dataset": str(suite_cfg["dataset"]),
        "n_official": int(manifest.get("n_official", len(tasks))),
        "n": len(tasks),
        "k": k,
        "wave2_n": wave2_n,
        "wave2_order": wave2_order,
        "tasks": tasks,
        "strata_totals": strata_totals,
        "arms": arms,
        "model": model,
        "effort": effort,
        "jobs": jobs,
        "batch_size": batch_size,
        "budget_usd": budget_usd,
        "network_policy": {
            "locked": locked,
            "agent_allowed_hosts": str(
                suite_cfg.get("agent_allowed_hosts", "api.anthropic.com")
            ),
            "verifier_mode": verifier_mode,
        },
        "timeout_policy": {
            "mode": str(suite_cfg.get("timeout_mode", "official")),
            "agent_timeout_multiplier": suite_cfg.get("agent_timeout_multiplier"),
        },
        "stats_protocol": {
            "eps_bench": eps_bench,
            "eps_gen": eps_gen,
            "alpha": alpha,
            "certainty_p": certainty_p,
            "delta_ni": delta_ni,
            "primary_family": list(stats_sota.PRIMARY_FAMILY),
            "multiplicity": "holm-bonferroni+hierarchical",
            "sequential": "lan-demets-obf+betting-evalue",
            "max_infra_err": stats_sota.MAX_INFRA_ERR,
        },
        "pricing_snapshot": {
            "version": pricing.get("version"),
            "model_rates": official.model_pricing(pricing, model),
        },
        "image_digests": {
            t: manifest.get("image_digests", {}).get(t)
            for t in tasks
            if manifest.get("image_digests", {}).get(t)
        },
        "reused_from_store": reused_counts,
        "seed": int(suite_cfg.get("seed", stats_sota.SEED)),
        "git_sha": _git_sha(),
        "created_at": datetime.now(UTC).isoformat(timespec="seconds"),
    }
    body["preregistration_hash"] = _canonical_hash(
        {k_: v_ for k_, v_ in body.items() if k_ != "created_at"}
    )
    return body


def wave_task_order(tasks: list[str], rep: int, seed: int) -> list[str]:
    """Deterministic pre-registered task order for wave `rep` (independent of Wave 1 outcomes)."""
    order = list(tasks)
    random.Random(seed + rep * 1009).shuffle(order)
    return order


def build_wave_schedule(
    tasks: list[str],
    arms: list[str],
    k: int,
    batch_size: int,
    seed: int,
    skip_keys: dict[str, set[tuple[str, int]]],
    wave2_n: int | None = None,
) -> list[list[tuple[str, str, int]]]:
    """Build interleaved batches across waves: [(arm, task_id, rep), ...] per batch.

    Wave 1 (`rep=0`) runs all tasks in `batch_size` chunks. Wave 2+ (`rep>=1`) uses a pre-registered
    random order, optional partial cap `wave2_n`, and <=15-task micro-batches for adaptive stopping.
    """
    batches: list[list[tuple[str, str, int]]] = []
    rng = random.Random(seed)
    for rep in range(k):
        order_tasks = wave_task_order(tasks, rep, seed)
        if rep >= 1 and wave2_n is not None and wave2_n < len(order_tasks):
            order_tasks = order_tasks[:wave2_n]
        # Local runtime override (owner 2026-12-08, no early stop): the 15 cap only serves adaptive stopping.
        step = (
            min(max(1, batch_size), int(os.environ.get("BENCH_WAVE2_STEP", "15")))
            if rep >= 1
            else max(1, batch_size)
        )
        for i in range(0, len(order_tasks), step):
            chunk = order_tasks[i : i + step]
            batch_items: list[tuple[str, str, int]] = []
            for t in chunk:
                arm_order = list(arms)
                rng.shuffle(arm_order)
                for arm in arm_order:
                    if (t, rep) not in skip_keys.get(arm, set()):
                        batch_items.append((arm, t, rep))
            if batch_items:
                batches.append(batch_items)
    return batches


def render_dry_run(
    prereg: dict[str, Any],
    plan_data: dict[str, Any],
    schedule: list[list[tuple[str, str, int]]],
    est_cost_per_run: float,
    est_wall_s: float,
) -> str:
    """Detailed US$ 0 dry-run summary: tasks, digests, reused cache, precision, power, cost & wall."""
    paid_units = sum(len(b) for b in schedule)
    est_exp = round(paid_units * est_cost_per_run, 2)
    est_min = round(est_exp * 0.75, 2)
    est_max = round(est_exp * 1.35, 2)
    est_wall_min = round((paid_units / max(1, prereg["jobs"])) * (est_wall_s / 60.0), 1)
    cell = next(
        (
            c
            for c in plan_data["cells"]
            if c["n"] == prereg["n"]
            and c["k"] == prereg["k"]
            and c.get("wave2_n") == prereg.get("wave2_n")
        ),
        plan_data.get("recommended"),
    )
    w2_txt = (
        f", wave2_n={prereg['wave2_n']}" if prereg.get("wave2_n") is not None else ""
    )
    lines = [
        f"# Dry-run SOTA: {prereg['suite']} ({prereg['dataset']})",
        "",
        f"- Pré-registro SHA-256: `{prereg['preregistration_hash'][:16]}`",
        f"- Tarefas: n={prereg['n']} / N_official={prereg['n_official']}, k={prereg['k']}{w2_txt}, lotes={len(schedule)} (batch_size={prereg['batch_size']}), jobs={prereg['jobs']}",
        f"- Digests de imagem conhecidos no manifesto: {len(prereg['image_digests'])}/{prereg['n']}",
        f"- Braços: {', '.join(prereg['arms'])} | Modelo: {prereg['model']} | Effort: {prereg['effort']}",
        f"- Política de rede: locked={prereg['network_policy']['locked']} (agent={prereg['network_policy']['agent_allowed_hosts']}, verifier={prereg['network_policy']['verifier_mode']})",
        "- Reaproveitados do cofre/cache (US$ 0): "
        + ", ".join(f"{a}={c}" for a, c in prereg["reused_from_store"].items()),
        f"- Execuções pagas pendentes: {paid_units} | Custo estimado: US$ {est_min:.2f} / {est_exp:.2f} / {est_max:.2f} (teto US$ {prereg['budget_usd']:.2f}) | Tempo est.: ~{est_wall_min:.0f} min",
    ]
    if cell:
        lines.append(
            f"- Precisão individual esperada (IC90 bench FPC): ±{cell['hw90_bench_med'] * 100:.1f} pp "
            f"(P≤ε={cell['prob_prec_bench']:.2f}); poder economia={cell['power_cost_win']:.2f}; "
            f"poder Pareto={cell['power_pareto']:.2f}"
        )
    if est_exp > prereg["budget_usd"]:
        lines.append(
            "WARNING: custo esperado excede --budget-usd; a rodada para no teto com not_verified=True"
        )
    lines.append("dry-run: nenhuma chamada de API ou container foi executado")
    return "\n".join(lines) + "\n"


def _make_harbor_executor(
    suite: str,
    suite_cfg: dict[str, Any],
    model: str,
    effort: str,
    locked: bool,
    verifier_mode: str,
    pricing: dict[str, Any],
    out_dir: Path,
    bundles: dict[str, Path],
    arms_cfg: dict[str, Any],
) -> RunFn:
    """Build real Harbor single-trial executor with locked Docker and non-overwriting wave dirs."""
    dataset_ref = sota_exec.validate_dataset_ref(str(suite_cfg["dataset"]))
    clean_model = sota_exec.validate_model(model)
    clean_effort = sota_exec.validate_effort(effort)
    timeout_mult = sota_exec.validate_timeout_mult(
        suite_cfg.get("agent_timeout_multiplier")
    )
    setup_hosts = sota_exec.validate_host_policy(
        str(
            suite_cfg.get(
                "setup_allowed_hosts",
                "raw.githubusercontent.com,nodejs.org,registry.npmjs.org",
            )
        ),
        "setup_allowed_hosts",
    )
    agent_hosts = sota_exec.validate_host_policy(
        str(suite_cfg.get("agent_allowed_hosts", "api.anthropic.com")),
        "agent_allowed_hosts",
    )
    clean_vmode = sota_exec.validate_host_policy(verifier_mode, "verifier_mode")
    env_args, lock_env = (
        official.locked_env_args(
            setup_hosts=setup_hosts,
            agent_hosts=agent_hosts,
            verifier_mode=clean_vmode,
            probe_egress=False,
        )
        if locked
        else ([], {})
    )

    def _run_one(
        arm: str, task_id: str, rep: int, arm_out: Path, job_name: str
    ) -> tuple[dict[str, Any], Path | None]:
        clean_task = sota_exec.validate_task_id(task_id)
        clean_job = sota_exec.validate_job_name(job_name)
        harbor_root = Path(
            sota_exec.validate_path_arg(arm_out / "harbor", "harbor_root")
        )
        cmd, penv = sota_exec.prepare_harbor_trial(
            dataset_ref=dataset_ref,
            arm=arm,
            model=clean_model,
            effort=clean_effort,
            task_id=official.canonical_task_id(dataset_ref, clean_task),
            job_name=clean_job,
            harbor_root=harbor_root,
            harbor_dir=HARBOR_DIR,
            bench_dir=BENCH,
            timeout_mult=timeout_mult,
            env_args=env_args,
            lock_env=lock_env,
            arms_cfg=arms_cfg,
            bundle_path=bundles.get(arm),
        )
        harbor_root.mkdir(parents=True, exist_ok=True)
        proc = subprocess.run(
            cmd, env=penv, capture_output=True, text=True, check=False
        )
        job_dir = harbor_root / clean_job
        parsed = runners.parse_harbor_job(job_dir, suite) if job_dir.is_dir() else []
        if not parsed:
            r = runners.make_run(
                suite, task_id, rep, False, error=f"harbor exit {proc.returncode}"
            )
            return r, None
        r = dict(parsed[0], rep=rep)
        trial_dir = next(
            (p.parent for p in sorted(job_dir.glob("*/result.json"))), None
        )
        if trial_dir is not None:
            r["trial_dir"] = str(trial_dir)
            prov_f = trial_dir / "agent" / "sota_provenance.json"
            if prov_f.is_file():
                try:
                    prov = json.loads(prov_f.read_text())
                    r["image_digest"] = prov.get("image_digest")
                    r["egress_blocked_lines"] = prov.get("egress_blocked_lines", 0)
                except (OSError, ValueError):
                    pass
        std_cost = official.standardized_cost_usd(r.get("tokens"), pricing, model)
        if std_cost is not None:
            r["standardized_cost_usd"] = std_cost
            if r.get("cost_usd") is None:
                r["cost_usd"] = std_cost
        return r, trial_dir

    return _run_one


def _check_sequential_stop(
    runs_by_arm: dict[str, list[dict[str, Any]]],
    focus: str,
    n_official: int,
    n_planned: int,
    batch_idx: int,
    total_batches: int,
    eps_bench: float,
    alpha: float,
    certainty_p: float,
    delta_ni: float,
) -> tuple[bool, dict[str, Any]]:
    """Evaluate valid sequential stop after a batch: requires Pillar A precision OK AND OBF/e-value."""
    info_frac = min(1.0, (batch_idx + 1) / max(1, total_batches))
    indiv = {
        arm: stats_sota.individual_accuracy(
            rs,
            n_official=n_official,
            eps_bench=eps_bench,
            n_boot=2_000,
            arm=arm,
        )
        for arm, rs in runs_by_arm.items()
    }
    all_w1_done = bool(indiv) and all(x["n"] >= n_planned for x in indiv.values())
    all_prec_ok = all_w1_done and all(x["precision_ok"] for x in indiv.values())
    obf = stats_sota.obf_spending(
        [info_frac, 1.0] if info_frac < 1.0 else [1.0], alpha=alpha / 2.0
    )[0]

    paired_stops: dict[str, Any] = {}
    all_paired_decided = True
    refs = [a for a in runs_by_arm if a != focus]
    if focus in runs_by_arm and refs:
        for ref in refs:
            comp = stats_sota.paired_comparison(
                runs_by_arm[focus],
                runs_by_arm[ref],
                alpha=min(alpha, 2.0 * obf["alpha_inc"]),
                certainty_p=certainty_p,
                delta_ni=delta_ni,
                n_boot=2_000,
            )
            acc_e = (comp.get("primary") or {}).get("pass_rate", {}).get(
                "e_value"
            ) or {}
            cost_e = ((comp.get("primary") or {}).get("cost_per_task") or {}).get(
                "e_value"
            ) or {}
            decided = (
                comp["verdict"] in ("SUPERIOR", "PARETO_WIN", "INFERIOR")
                or bool(acc_e.get("rejected"))
                or bool(cost_e.get("rejected"))
            )
            paired_stops[ref] = {"verdict": comp["verdict"], "decided": decided}
            all_paired_decided = all_paired_decided and decided
    else:
        all_paired_decided = True

    can_stop = info_frac < 1.0 and all_prec_ok and all_paired_decided
    return can_stop, {
        "batch": batch_idx + 1,
        "total_batches": total_batches,
        "info_frac": round(info_frac, 3),
        "obf_alpha_inc": obf["alpha_inc"],
        "all_precision_ok": all_prec_ok,
        "paired": paired_stops,
        "stopped_early": can_stop,
    }


def run_sota(
    *,
    suite: str,
    suite_cfg: dict[str, Any],
    arms_cfg: dict[str, Any],
    manifest: dict[str, Any],
    excluded: dict[str, str],
    arms: list[str],
    model: str,
    effort: str,
    n: int | None,
    k: int,
    batch_size: int,
    jobs: int,
    budget_usd: float,
    out_dir: Path,
    locked: bool = True,
    verifier_mode: str | None = None,
    eps_bench: float = stats_sota.DEFAULT_EPS_BENCH,
    eps_gen: float = stats_sota.DEFAULT_EPS_GEN,
    alpha: float = stats_sota.ALPHA_90,
    certainty_p: float = stats_sota.CERTAINTY_P,
    delta_ni: float = stats_sota.DEFAULT_DELTA_NI,
    dry_run: bool = False,
    resume: bool = False,
    force_rerun_ref: bool = False,
    use_nycode_cache: bool = True,
    allow_early_stop: bool = True,
    ref_store: official.ReferenceStore | None = None,
    nycode_cache: official.ReferenceStore | None = None,
    executor: RunFn | None = None,
    use_lock: bool = True,
    splits: list[str] | None = None,
    wave2_n: int | None = None,
) -> dict[str, Any]:
    """Run (or dry-run) an interleaved, reference-cached SOTA benchmark round."""
    dataset_ref = str(suite_cfg["dataset"])
    seed = int(suite_cfg.get("seed", stats_sota.SEED))
    v_mode = verifier_mode or str(suite_cfg.get("verifier_mode", "no_network"))
    pricing = official.load_pricing()
    tasks, strata_map, strata_totals = official.stratified_sample(
        manifest, excluded, n, seed=seed, splits=splits
    )
    if not tasks:
        raise ValueError(f"no valid tasks selected for suite {suite}")
    eff_w2_n = (
        min(len(tasks), max(1, wave2_n))
        if (k >= 2 and wave2_n is not None and wave2_n < len(tasks))
        else None
    )
    w2_order = wave_task_order(tasks, 1, seed) if k >= 2 else None
    w2_set = (
        set(w2_order[:eff_w2_n]) if (w2_order and eff_w2_n is not None) else set(tasks)
    )
    target_pairs = [
        (t, rep) for rep in range(k) for t in tasks if rep == 0 or t in w2_set
    ]
    target_set = set(target_pairs)

    rstore = ref_store or official.ReferenceStore()
    ncache = nycode_cache or official.ReferenceStore(official.default_nycode_cache())
    git_sha = _git_sha()
    build_key = _nycode_build_key(git_sha)

    # Load already-stored reference runs (cc-vanilla, pi-vanilla) and resume/cache runs at US$ 0
    runs_by_arm: dict[str, list[dict[str, Any]]] = {a: [] for a in arms}
    skip_keys: dict[str, set[tuple[str, int]]] = {a: set() for a in arms}
    reused_counts: dict[str, int] = {a: 0 for a in arms}
    arm_sources: dict[str, str] = {}

    for arm in arms:
        if resume and (out_dir / "arms" / arm / "runs.jsonl").is_file():
            for line in (
                (out_dir / "arms" / arm / "runs.jsonl").read_text().splitlines()
            ):
                if not line.strip():
                    continue
                r = json.loads(line)
                # A paid task failure (agent timeout with cost) is a result; infra errors and unpaid failures
                # (runners.is_infra: no cost_usd) are retried.
                if not runners.is_infra(r):
                    key = (str(r["task_id"]), int(r["rep"]))
                    if key not in skip_keys[arm] and key in target_set:
                        runs_by_arm[arm].append(r)
                        skip_keys[arm].add(key)
                        reused_counts[arm] += 1

        if arm in official.REFERENCE_ARMS and not force_rerun_ref:
            cached, _ = rstore.load_valid(suite, dataset_ref, model, effort, arm)
            hit = 0
            for t, rep in target_pairs:
                if (t, rep) in cached and (t, rep) not in skip_keys[arm]:
                    runs_by_arm[arm].append(
                        {**cached[(t, rep)], "reused_from_store": True}
                    )
                    skip_keys[arm].add((t, rep))
                    reused_counts[arm] += 1
                    hit += 1
            if hit == len(target_pairs):
                arm_sources[arm] = "STORED_REFERENCE"
            elif hit > 0:
                arm_sources[arm] = "PARTIAL_STORED_REFERENCE"
            else:
                arm_sources[arm] = "CONCURRENT"
        elif use_nycode_cache and arm.startswith("nycode"):
            cached, _ = ncache.load_valid(
                suite, dataset_ref, model, effort, arm, build_key=build_key
            )
            for t, rep in target_pairs:
                if (t, rep) in cached and (t, rep) not in skip_keys[arm]:
                    runs_by_arm[arm].append(
                        {**cached[(t, rep)], "reused_from_cache": True}
                    )
                    skip_keys[arm].add((t, rep))
                    reused_counts[arm] += 1
            arm_sources[arm] = "CONCURRENT"
        else:
            arm_sources[arm] = "CONCURRENT"

    schedule = build_wave_schedule(
        tasks, arms, k, batch_size, seed, skip_keys, wave2_n=eff_w2_n
    )
    # the pool waits for a batch before the next one; without an early stop to decide in between, that only leaves idle slots.
    # The share of infrastructure errors is then read once, at the end; the budget and the streak of such errors, at every run.
    if schedule and not allow_early_stop and os.environ.get("BENCH_ONE_BATCH") == "1":
        schedule = [[item for batch in schedule for item in batch]]
    prereg = build_preregistration(
        suite=suite,
        suite_cfg=suite_cfg,
        manifest=manifest,
        tasks=tasks,
        strata_map=strata_map,
        strata_totals=strata_totals,
        arms=arms,
        model=model,
        effort=effort,
        k=k,
        batch_size=batch_size,
        jobs=jobs,
        budget_usd=budget_usd,
        locked=locked,
        verifier_mode=v_mode,
        eps_bench=eps_bench,
        eps_gen=eps_gen,
        alpha=alpha,
        certainty_p=certainty_p,
        delta_ni=delta_ni,
        pricing=pricing,
        reused_counts=reused_counts,
        wave2_n=eff_w2_n,
        wave2_order=w2_order[:eff_w2_n] if (w2_order and eff_w2_n) else w2_order,
    )
    est_cost = float(suite_cfg.get("est_cost_usd", 0.30))
    est_wall = float(suite_cfg.get("est_wall_s", 240.0))

    if dry_run:
        plan_data = planner.plan(
            suite=suite,
            n_official=prereg["n_official"],
            arms=arms,
            stored_ref_arms=[
                a for a, s in arm_sources.items() if s == "STORED_REFERENCE"
            ],
            est_cost_usd=est_cost,
            est_wall_s=est_wall,
            jobs=jobs,
            budget_usd=budget_usd,
            eps_bench=eps_bench,
            eps_gen=eps_gen,
            delta_ni=delta_ni,
            ns=[len(tasks)],
            ks=[k],
            wave2_ns=[eff_w2_n] if eff_w2_n is not None else [],
            sims=200,
        )
        text = render_dry_run(prereg, plan_data, schedule, est_cost, est_wall)
        return {
            "dry_run": True,
            "preregistration": prereg,
            "text": text,
            "plan": plan_data,
        }

    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "preregistration.json").write_text(json.dumps(prereg, indent=2) + "\n")
    for arm in arms:
        (out_dir / "arms" / arm).mkdir(parents=True, exist_ok=True)

    lock_f = _lock_path().open("w") if use_lock else None
    try:
        if lock_f is not None:
            fcntl.flock(lock_f.fileno(), fcntl.LOCK_EX)

        run_fn = executor or _make_harbor_executor(
            suite,
            suite_cfg,
            model,
            effort,
            locked,
            v_mode,
            pricing,
            out_dir,
            {},
            arms_cfg,
        )
        spent = 0.0
        not_verified = False
        errors: list[str] = []
        checkpoints: list[dict[str, Any]] = []
        recent_runs: list[dict[str, Any]] = []
        lock = threading.Lock()
        seq_counter = [0]

        def _flush_arm(arm: str) -> None:
            ad = out_dir / "arms" / arm
            (ad / "runs.jsonl").write_text(
                "".join(json.dumps(r) + "\n" for r in runs_by_arm[arm])
            )
            arm_meta = {
                "arm": arm,
                "arm_version": arms_cfg.get(arm, {}).get("version", arm),
                "model": model,
                "effort": effort,
                "git_sha": git_sha,
                "suite": suite,
                "dataset": dataset_ref,
                "n_official": prereg["n_official"],
                "jobs": jobs,
                "source_mode": arm_sources.get(arm, "CONCURRENT"),
                "reused_count": reused_counts.get(arm, 0),
                "pricing_snapshot": prereg["pricing_snapshot"],
                "preregistration_hash": prereg["preregistration_hash"],
                "not_verified": not_verified,
                "started": prereg["created_at"],
                "budget_usd": budget_usd,
            }
            (ad / "meta.json").write_text(json.dumps(arm_meta, indent=2) + "\n")

        for arm in arms:
            _flush_arm(arm)

        focus_arm = "nycode" if "nycode" in arms else arms[0]
        for b_idx, batch in enumerate(schedule):
            if not_verified:
                break

            def _exec_item(item: tuple[str, str, int]) -> None:
                nonlocal spent, not_verified
                arm, t, rep = item
                with lock:
                    if not_verified or spent >= budget_usd:
                        not_verified = True
                        return
                    # A resumed round restarts the counter: skip names an earlier attempt left, or Harbor
                    # returns that attempt's stale result instead of running the trial.
                    while True:
                        seq_counter[0] += 1
                        job_name = (
                            f"wave-{rep}-{seq_counter[0]}-{official._slug(t)[:24]}"
                        )
                        if not (out_dir / "arms" / arm / "harbor" / job_name).exists():
                            break
                r, trial_dir = run_fn(arm, t, rep, out_dir / "arms" / arm, job_name)
                with lock:
                    runs_by_arm[arm].append(r)
                    recent_runs.append(r)
                    spent += float(r.get("cost_usd") or 0.0)
                    _flush_arm(arm)
                    if not r.get("error"):
                        trial_map = {(t, rep): trial_dir} if trial_dir else None
                        if arm in official.REFERENCE_ARMS:
                            rstore.save_runs(
                                suite,
                                dataset_ref,
                                model,
                                effort,
                                arm,
                                [r],
                                {
                                    "arm_version": arms_cfg.get(arm, {}).get(
                                        "version", arm
                                    )
                                },
                                trial_sources=trial_map,
                            )
                        elif use_nycode_cache and arm.startswith("nycode"):
                            ncache.save_runs(
                                suite,
                                dataset_ref,
                                model,
                                effort,
                                arm,
                                [r],
                                {"git_sha": git_sha},
                                trial_sources=trial_map,
                                build_key=build_key,
                            )
                    if spent >= budget_usd:
                        not_verified = True
                        errors.append(
                            f"budget_exceeded: US$ {spent:.4f} >= {budget_usd:.4f}"
                        )
                    if runners.infra_streak(recent_runs) >= runners.INFRA_STREAK:
                        not_verified = True
                        errors.append(
                            f"infra_streak: {runners.INFRA_STREAK} consecutive infra errors"
                        )

            with ThreadPoolExecutor(max_workers=max(1, jobs)) as ex:
                list(ex.map(_exec_item, batch))

            # Check strict infra error threshold across every arm
            for arm, rs in runs_by_arm.items():
                _, infra_n, tot_n = stats_sota.normalize_runs(rs)
                if tot_n > 0 and (infra_n / tot_n) > stats_sota.MAX_INFRA_ERR:
                    not_verified = True
                    errors.append(
                        f"{arm}: infra_error_rate {infra_n}/{tot_n} > {stats_sota.MAX_INFRA_ERR:.0%}"
                    )

            if allow_early_stop and not not_verified and len(schedule) > 1:
                stop_early, cp = _check_sequential_stop(
                    runs_by_arm,
                    focus_arm,
                    prereg["n_official"],
                    len(tasks),
                    b_idx,
                    len(schedule),
                    eps_bench,
                    alpha,
                    certainty_p,
                    delta_ni,
                )
                checkpoints.append(cp)
                if stop_early:
                    break

        for arm in arms:
            _flush_arm(arm)

        meta = {
            **prereg,
            "finished_at": datetime.now(UTC).isoformat(timespec="seconds"),
            "cost_usd_spent": round(spent, 4),
            "not_verified": not_verified,
            "errors": errors,
            "arm_sources": arm_sources,
            "checkpoints": checkpoints,
        }
        (out_dir / "meta.json").write_text(json.dumps(meta, indent=2) + "\n")
        return {
            "dry_run": False,
            "out_dir": str(out_dir),
            "meta": meta,
            "runs_by_arm": runs_by_arm,
        }
    finally:
        if lock_f is not None:
            fcntl.flock(lock_f.fileno(), fcntl.LOCK_UN)
            lock_f.close()
