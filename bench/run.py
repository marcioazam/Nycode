#!/usr/bin/env python3
"""bench: orchestrator for the S1-S7 benchmark (runbook docs/bench/RUNBOOK.md).

  run          run a tier for one arm (--dry-run prints the plan and the estimated cost, runs nothing)
  gate         paired verdict of a candidate round against the frozen base round + summary (bench/gate.py)
  affects      functional|non-functional verdict of a PR diff (bench/classify/affects.py); bench-pr skips non-functional PRs
  post-status  publish the `bench-pr` commit status of a PR (L1: owner-authored PRs only)
  report       tables per suite and arm from rounds, used for the BASELINE
  scoreboard   the owner's three goal rules (accuracy, cost ceiling, exception) of Nycode against reference rounds
  evidence     per-run log paths, tool usage and cross-arm divergences (local only)
  probe        S6 offline capability probes (`<arm> --help` contains the flag)

A round directory holds meta.json {arm, arm_version, model, overlay_sha, git_sha, started, budget_usd, ...}
and runs.jsonl in the common run format (see runners.make_run). The OAuth token is never printed or stored.
"""

import argparse
import glob
import json
import os
import shutil
import subprocess
import sys
import threading
import tomllib
from collections.abc import Callable, Collection
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

if __package__ in (None, ""):
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from bench import evidence, gate, report, runners
from bench.classify import affects
from bench.harbor import datasets, sota_cli
from bench.metrics import summary as metrics_summary
from bench.power import midrange
from bench.power import sim as power_sim
from bench.select import plan as select_plan
from bench.stage import STAGE_PREFIX, STAGED_ARMS, harness_stage, overlay_sha

BENCH = Path(__file__).resolve().parent
REPO = BENCH.parent
HARBOR_DIR = BENCH / "harbor"  # Harbor agents and bundle scripts of every arm (09 §2.2)
NOT_VERIFIED_EXIT = 5
MAX_ERROR_SHARE = (
    0.10  # a stage with more errored runs than this ends the round (infra, not a score)
)
Key = tuple[str, str, int]  # (suite, task_id, rep)
Step = dict[str, Any]


def load_toml(p: Path) -> dict[str, Any]:
    with p.open("rb") as f:
        return tomllib.load(f)


def arm_info(arm: str, arms: dict[str, Any]) -> tuple[str, Path]:
    """(kind cc|pi, absolute binary path) from bench/arms.toml."""
    a = arms[arm]
    return ("cc" if a["runner"] == "run.py" else "pi"), BENCH / a["bin"]


# ------------------------------------------------------------------------------------------ plan


def _harbor_tasks(s: dict[str, Any], step: Step) -> list[str] | None:
    tf = BENCH / s["tasks_file"] if s.get("tasks_file") else None
    if not tf or not tf.exists():
        return None
    names, heldout = runners.load_tasks(tf)
    return runners.sample_tasks(
        names,
        runners.load_excluded(BENCH / s["excluded_file"]),
        step.get("n"),
        s["seed"],
        s["heldout_pct"],
        step.get("splits"),
        heldout,
    )


def resolve_tier(tier: str, suites_cfg: dict[str, Any]) -> str:
    """Canonical tier name: `[tier.smoke] alias = "pr"` (D-27) makes smoke the PR tier, so the round, its
    directory and the sequential gate (meta tier == "pr") all see `pr`."""
    return str(suites_cfg["tier"][tier].get("alias", tier))


def build_plan(
    tier: str,
    suites_cfg: dict[str, Any],
    only: list[str] | None = None,
    k: int | None = None,
    tasks: list[str] | None = None,
) -> list[Step]:
    steps: list[Step] = []
    for st in suites_cfg["tier"][tier]["steps"]:
        s = suites_cfg["suite"][st["suite"]]
        if (only and st["suite"] not in only) or (not only and s.get("status") == "obsolete"):  # fmt: skip
            continue
        kk = k or st["k"]
        step: Step = {
            "suite": st["suite"],
            "kind": s["kind"],
            "k": kk,
            "k_security": None
            if k
            else st.get("k_security"),  # sequential gate: security cases run more reps
            "est": s["est_cost_usd"],
            "cfg": s,
            "st": st,
        }
        if s["kind"] == "internal":
            step["tasks"] = s["pr_cases"] if st.get("subset") == "pr" else s["cases"]
        elif s["kind"] == "harbor":
            step["tasks"] = _harbor_tasks(s, st)
            step["units"] = (
                len(step["tasks"]) if step["tasks"] is not None else (st.get("n") or 89)
            )
        else:
            step["cases"] = runners.load_cases(BENCH / s["dir"], st.get("splits"))
            step["units"] = len(step["cases"])
        if (
            tasks is not None
        ):  # gate extension: only the named tasks, steps left empty are dropped
            if "cases" in step:
                step["cases"] = [c for c in step["cases"] if c["id"] in tasks]
                step["units"] = len(step["cases"])
            else:
                step["tasks"] = [t for t in step["tasks"] or [] if t in tasks]
                step["units"] = len(step["tasks"])
            if not step["units"]:
                continue
        step.setdefault("units", len(step.get("tasks") or []))
        reps = step["units"] * kk
        if step["k_security"] and "tasks" in step and s["kind"] == "internal":
            n_sec = len(runners.s1_security_cases(step["tasks"]))
            reps += n_sec * (step["k_security"] - kk)
        step["est_total"] = round(reps * step["est"], 2)
        steps.append(step)
    return steps


def render_plan(
    arm: str, tier: str, model: str, budget: float, steps: list[Step]
) -> str:
    lines = [f"plan: arm={arm} tier={tier} model={model} budget=US${budget:.2f}"]
    for s in steps:
        note = ""
        if s["kind"] == "harbor" and s["tasks"] is None:
            note = " (task list file missing: harbor -l/-x, size assumed)"
        if s["kind"] == "case" and not s["units"]:
            note = " (no cases yet)"
        lines.append(
            f"  {s['suite']:3} {s['kind']:8} units={s['units']:3} k={s['k']} "
            f"est=US${s['est_total']:.2f}{note}"
        )
    total = round(sum(s["est_total"] for s in steps), 2)
    lines.append(f"estimated total: US${total:.2f} (budget US${budget:.2f})")
    if total > budget:
        lines.append(
            "WARNING: estimate exceeds the budget; the run stops and ends not_verified at the cap"
        )
    lines.append("dry-run: nothing was executed")
    return "\n".join(lines)


# ----------------------------------------------------------------------------------------- exec


def oauth_token(reader: str = "bench_oauth_token") -> str:
    p = subprocess.run(
        ["bash", "-c", f'. "{BENCH}/arms/oauth-token.sh"; {reader}'],
        capture_output=True, text=True, check=True,
    )  # fmt: skip
    return p.stdout.strip()


def api_key_file(arm: str) -> Path | None:
    """BENCH_API_KEY_FILE: every arm bills an API key instead of the plan OAuth."""
    f = os.environ.get("BENCH_API_KEY_FILE")
    return Path(f) if f else None


def read_api_key(path: Path) -> str:
    try:
        key = path.read_text().strip()
    except OSError as e:
        raise RuntimeError(f"BENCH_API_KEY_FILE unreadable: {e.strerror}") from e
    if not key:
        raise RuntimeError("BENCH_API_KEY_FILE is empty")
    return key


def arm_meta(
    arm: str, arms: dict[str, Any], kind: str, bin_: Path, model: str, budget: float
) -> dict[str, Any]:
    ver = arms[arm].get("version", "")
    err = ""
    try:
        p = subprocess.run(
            [str(bin_), "--version"],
            capture_output=True,
            text=True,
            timeout=120,
            env={k: v for k, v in os.environ.items() if k != "BENCH_API_BASE_URL"},
            check=False,
        )
        if p.returncode == 0 and p.stdout.strip():
            ver = p.stdout.strip().splitlines()[0]
        err = p.stderr.strip()[-400:]
    except (OSError, subprocess.TimeoutExpired) as e:
        err = str(e)
    sha = subprocess.run(
        ["git", "-C", str(REPO), "rev-parse", "HEAD"],
        capture_output=True,
        text=True,
        check=False,
    ).stdout.strip()
    meta: dict[str, Any] = {
        "arm": arm, "arm_version": ver, "model": model, "git_sha": sha,
        "started": datetime.now(UTC).isoformat(timespec="seconds"), "budget_usd": budget,
    }  # fmt: skip
    if arm in STAGED_ARMS:
        meta["overlay_sha"] = overlay_sha(
            sha[:12], arms[arm].get("stage_prefix", STAGE_PREFIX)
        )
        if meta["overlay_sha"] is None:
            # --version builds the stage; without .ready every parallel run would rebuild it.
            raise RuntimeError(f"{arm} stage not built: {err or 'no .ready'}")
    return meta


def _harbor_step(
    s: Step,
    arm: str,
    model: str,
    out: Path,
    left: float,
    done: Collection[Key] = (),
    sink: Callable[[list[dict[str, Any]]], None] | None = None,
    jobs_n: int = 4,
) -> tuple[list[dict[str, Any]], bool]:
    cfg = s["cfg"]
    kf = api_key_file(arm)
    ws = os.environ.get("BENCH_ANTHROPIC_WORKSPACE_ID")
    agent_args, extra, tok_name = runners.harbor_agent(
        arm, model, HARBOR_DIR, api=bool(kf), workspace=ws
    )
    if kf:
        env = {"ANTHROPIC_API_KEY": read_api_key(kf), **extra}
        if ws:
            env["ANTHROPIC_WORKSPACE_ID"] = ws
        for t in ("ANTHROPIC_OAUTH_TOKEN", "CLAUDE_CODE_OAUTH_TOKEN"):
            os.environ.pop(
                t, None
            )  # run_harbor inherits os.environ: no OAuth in this mode
    else:
        env = {tok_name: oauth_token(), **extra}
    if arm in STAGED_ARMS:
        short = subprocess.run(
            ["git", "-C", str(REPO), "rev-parse", "--short=12", "HEAD"],
            capture_output=True, text=True, check=True,
        ).stdout.strip()  # fmt: skip
        stage = harness_stage(short, os.environ.get("BENCH_STAGE_PREFIX", STAGE_PREFIX))
        if stage is None:
            raise RuntimeError(f"{arm} stage for {short} not built; run the arm first")
        out.mkdir(parents=True, exist_ok=True)
        bundle = out / "nycode-bundle.tgz"
        made = subprocess.run(
            ["bash", str(HARBOR_DIR / "bundle.sh"), str(bundle)],
            check=False, capture_output=True, text=True, env={**os.environ, "HOME": str(stage)},
        )  # fmt: skip
        # Its stderr is the only diagnosis: bench-pr logs only this traceback.
        if made.returncode != 0:
            raise RuntimeError(
                f"bundle.sh exit {made.returncode}: {made.stderr.strip()[-2000:]}"
            )
        env["NYCODE_BUNDLE"] = str(bundle)
    excl = (
        runners.load_excluded(BENCH / cfg["excluded_file"])
        if cfg.get("excluded_file")
        else {}
    )
    tasks = s["tasks"]
    if tasks and done:  # resume: a task is finished once every rep is valid
        tasks = [
            t
            for t in tasks
            if not all((s["suite"], t, i) in done for i in range(s["k"]))
        ]
        if not tasks:
            return [], False  # [] would make harbor run the whole dataset
    datasets.fetch_dataset(
        cfg["dataset"]
    )  # a pinned git dataset is cloned once, before the first trial
    jobs = out / "harbor"
    tf = BENCH / cfg["tasks_file"] if cfg.get("tasks_file") else None
    heldout = runners.load_tasks(tf)[1] if tf and tf.exists() else None
    splits = {
        t: runners.split_of(t, cfg["seed"], cfg["heldout_pct"], heldout)
        for t in tasks or []
    }
    n = max(4, jobs_n)  # sliding window: n single-task `harbor run` at once
    chunks = [[t] for t in tasks] if tasks else [[]]  # [[]]: harbor picks the dataset

    pinned = [f for r in ("cpus", "memory") if cfg.get(r) for f in (f"--{r}", str(cfg[r]))]  # fmt: skip

    def make(chunk: list[str], job: str) -> list[str]:
        cmd = runners.harbor_cmd(
            cfg["dataset"],
            agent_args,
            job,
            jobs,
            chunk or None,
            s["st"].get("n"),
            excl,
            s["k"],
            concurrent=1
            if chunk
            else n,  # one trial per process; no list = whole dataset
            timeout_mult=cfg.get("agent_timeout_multiplier"),
        )
        cmd += pinned
        return cmd

    return runners.run_harbor(
        jobs, s["suite"], env, chunks, left, make, splits, sink, workers=n, commit=cfg.get("dataset_commit")
    )  # fmt: skip


def _kept_runs(runs_f: Path) -> list[dict[str, Any]]:
    """--resume: keep every run but infra rows (`runners.is_infra`), as the interleaved `sota run --resume` does."""
    if not runs_f.exists():
        return []
    rs = [json.loads(x) for x in runs_f.read_text().splitlines() if x.strip()]
    return [r for r in rs if not runners.is_infra(r)]


def execute(
    arm: str,
    tier: str,
    model: str,
    budget: float,
    steps: list[Step],
    arms: dict[str, Any],
    out: Path,
    resume: bool = False,
    jobs: int = 1,
) -> int:
    """Run the steps. jobs > 1: suites run side by side and each runs `jobs` units at once. Wall time is then only
    comparable between rounds with the same `jobs` (recorded in meta, checked by the gate)."""
    kind, bin_ = arm_info(arm, arms)
    out.mkdir(parents=True, exist_ok=True)
    host = {"cpus": os.cpu_count(), "mem_mb": os.sysconf("SC_PAGE_SIZE") * os.sysconf("SC_PHYS_PAGES") >> 20}  # fmt: skip
    resources = {s["suite"]: {r: s["cfg"].get(r) for r in ("cpus", "memory")} for s in steps if s["kind"] == "harbor"}  # fmt: skip
    meta = arm_meta(arm, arms, kind, bin_, model, budget) | {
        "tier": tier,
        "jobs": jobs,
        "not_verified": False,
        "errors": [],
        "host": host,
        "harbor_resources": resources,
    }
    runs_f = out / "runs.jsonl"
    kept = _kept_runs(runs_f) if resume else []
    runs_f.write_text("".join(json.dumps(r) + "\n" for r in kept))
    done: set[Key] = {(r["suite"], r["task_id"], r["rep"]) for r in kept}
    # reused runs (`source`: base or cache, bench/select/plan.py) were paid for by an earlier round
    spent = [runners.run_cost(r for r in kept if not r.get("source"))]
    lock = threading.Lock()

    def save(rs: list[dict[str, Any]]) -> None:
        with lock, runs_f.open("a") as f:
            for r in rs:
                f.write(json.dumps(r) + "\n")
            spent[0] += runners.run_cost(rs)

    def fresh(rs: list[dict[str, Any]]) -> list[dict[str, Any]]:
        return [r for r in rs if (r["suite"], r["task_id"], r["rep"]) not in done]

    def step(s: Step) -> None:
        with lock:
            left = budget - spent[0]
            # S1 and Harbor take the remaining budget up front; parallel suites can overshoot by one stage.
            if meta["not_verified"]:
                return  # an earlier or sibling stage stopped the round
            if left <= 0:
                meta["not_verified"] = True
                return
        rs: list[dict[str, Any]] = []
        planned, stage_err = (
            False,
            None,
        )  # planned: the stage had units to run; zero rows then is no result
        if s["kind"] == "internal":
            sec = (
                runners.s1_security_cases(s["tasks"]) if s.get("k_security") else set()
            )
            groups = [
                (s["k"], [t for t in s["tasks"] if t not in sec]),
                (s.get("k_security"), [t for t in s["tasks"] if t in sec]),
            ]  # one S1 call per k: the evals runner takes a single --k
            for kk, ts in groups:
                reps = runners.s1_case_reps(ts, kk)
                todo = [
                    t for t in ts
                    if not all((s["suite"], t, i) in done for i in range(reps[t]))
                ]  # fmt: skip
                planned = planned or bool(todo)
                if todo:
                    part, err = runners.run_s1(
                        kind, bin_, todo, kk, model, left - runners.run_cost(rs),
                        f"bench-{arm}-{tier}", {}, max(2, jobs),
                    )  # fmt: skip
                    if err:
                        stage_err = err
                        with lock:
                            meta["errors"].append(f"s1: {err}")
                    rs += fresh(part)
            save(rs)
        elif s["kind"] == "harbor":
            # Each chunk is recorded as it ends: a killed round keeps its finished trials.
            rs, exhausted = _harbor_step(
                s, arm, model, out, left, done, lambda got: save(fresh(got)), jobs
            )
            rs = fresh(rs)
            if exhausted:
                with lock:
                    meta["not_verified"] = True
        else:
            units = [
                (c, rep) for c in s["cases"] for rep in range(s["k"])
                if (s["suite"], c["id"], rep) not in done
            ]  # fmt: skip
            planned = bool(units)

            def one(u: tuple[dict[str, Any], int]) -> dict[str, Any]:
                with lock:
                    remaining = budget - spent[0]
                r = runners.run_case(
                    u[0], s["suite"], u[1], kind, bin_, model, {},
                    remaining, out / "artifacts",
                )  # fmt: skip
                save([r])
                return r

            stopped_early = False
            for i in range(
                0, len(units), jobs
            ):  # a batch is the unit checked for budget and infra failures
                with lock:
                    stop = (
                        bool(meta["not_verified"])
                        or budget - spent[0] <= 0
                        or runners.infra_streak(rs) >= runners.INFRA_STREAK
                    )
                    if stop:
                        meta["not_verified"] = True
                if stop:
                    stopped_early = True
                    break
                with ThreadPoolExecutor(jobs) as ex:
                    rs += list(ex.map(one, units[i : i + jobs]))
            if stopped_early and not rs:
                return
        bad = sum(1 for r in rs if r.get("error"))
        with lock:
            if planned and (stage_err or not rs):
                meta["not_verified"] = True  # an empty or failed stage proves nothing
                if not rs:
                    meta["errors"].append(f"{s['suite']}: stage returned no runs")
            if rs and bad / len(rs) > MAX_ERROR_SHARE:
                # quota (429), auth, disk or sandbox failures are no score: stop before the next stage
                meta["errors"].append(
                    f"{s['suite']}: {bad}/{len(rs)} runs with error (> {MAX_ERROR_SHARE:.0%}), infra suspected"
                )
                meta["not_verified"] = True
            if spent[0] >= budget:
                meta["not_verified"] = True

    # Record proxy writes baseUrl into shared stage models.json: run S1 (internal) before S4/S5.
    if os.environ.get("BENCH_API_BASE_URL"):
        s1 = [s for s in steps if s["kind"] == "internal"]
        rest = [s for s in steps if s["kind"] != "internal"]
        phases = [g for g in (s1, rest) if g]
    else:
        phases = [steps] if steps else []
    for group in phases:
        with ThreadPoolExecutor(len(group) if jobs > 1 else 1) as ex:
            list(ex.map(step, group))  # stage exceptions fail the round, as before
    meta["cost_usd"] = round(spent[0], 4)
    (out / "meta.json").write_text(json.dumps(meta, indent=2) + "\n")
    print(f"round: {out} cost=US${spent[0]:.4f} not_verified={meta['not_verified']}")
    return NOT_VERIFIED_EXIT if meta["not_verified"] else 0


# ------------------------------------------------------------------------------------------ probe


def probe(
    arms: dict[str, Any], caps: dict[str, Any], env: dict[str, str] | None = None
) -> str:
    """S6: offline flag probes via `--help`; Nycode uses the pi-vanilla binary (same pi core)."""
    helps: dict[str, str | None] = {}
    for arm in ("cc-vanilla", "pi-vanilla"):
        try:
            p = subprocess.run(
                [str(arm_info(arm, arms)[1]), "--help"], capture_output=True, text=True, timeout=60,
                env={**os.environ, **(env or {})}, check=False)  # fmt: skip
            helps[arm] = p.stdout + p.stderr if p.returncode == 0 else None
        except (OSError, subprocess.TimeoutExpired):
            helps[arm] = None
    helps["nycode"] = helps["pi-vanilla"]
    lines = [
        "| recurso | cc-vanilla | pi-vanilla | nycode |",
        "|---|---|---|---|",
    ]
    for name, row in caps.items():
        cells = []
        for arm in ("cc-vanilla", "pi-vanilla", "nycode"):
            e = row[arm]
            mark = ""
            if e.get("flag"):
                h = helps[arm]
                mark = (
                    " (sonda: não executada)"
                    if h is None
                    else (
                        f" (sonda ok {e['flag']})"
                        if e["flag"] in h
                        else f" (sonda FALHOU {e['flag']})"
                    )
                )
            cells.append(f"{e['value']}{mark}")
        lines.append(f"| {name} | " + " | ".join(cells) + " |")
    return "\n".join(lines) + "\n"


# ------------------------------------------------------------------------------------------ main


def main(argv: list[str] | None = None) -> int:
    raw = sys.argv[1:] if argv is None else argv
    if raw and raw[0] == "sota":
        return sota_cli.main(raw[1:])
    p = argparse.ArgumentParser(prog="bench")
    sub = p.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("run")
    r.add_argument("--arm", required=True)
    r.add_argument(
        "--tier",
        required=True,
        choices=[
            "pr",
            "smoke",
            "baseline",
            "full",
            "vanilla",
            "tb41",
            "hard",
            "behavior",
            "security",
            "long",
        ],
    )
    r.add_argument("--model", required=True)
    r.add_argument("--budget-usd", type=float, required=True)
    r.add_argument("--suites", nargs="*")
    r.add_argument("--k", type=int)
    r.add_argument(
        "--tasks",
        type=lambda s: [t for t in s.split(",") if t],
        help="comma-separated task ids; default BENCH_EXTEND_TASKS when --extension",
    )
    r.add_argument(
        "--extension",
        action="store_true",
        help="gate --extend-with-cmd hook: run BENCH_EXTEND_TASKS x BENCH_EXTEND_REPS and append to BENCH_EXTEND_OUT",
    )
    r.add_argument("--dry-run", action="store_true")
    r.add_argument(
        "--jobs",
        type=int,
        default=int(os.environ.get("BENCH_JOBS", "4")),
        help="units in parallel per suite; above 1 the suites also run side by side (1 = fully sequential)",
    )
    r.add_argument(
        "--resume",
        action="store_true",
        help="keep every run in <out>/runs.jsonl except infra rows (paid failures stay), redo those",
    )
    r.add_argument("--out", type=Path)
    g = sub.add_parser("gate")
    g.add_argument("--base", type=Path, required=True)
    g.add_argument("--cand", type=Path, required=True)
    g.add_argument("--extend-with-cmd")
    g.add_argument(
        "--parity",
        action="store_true",
        help="compare two different arms: ignore arm_version and overlay_sha (model and jobs still must match), cost margin 1.10",
    )
    af = sub.add_parser("affects")
    af.add_argument("--base", required=True)
    af.add_argument("--head", required=True)
    af.add_argument("--repo", type=Path, default=REPO)
    s = sub.add_parser("post-status")
    s.add_argument("--pr", type=int, required=True)
    s.add_argument(
        "--state", required=True, choices=["pending", "success", "failure", "error"]
    )
    s.add_argument("--description", required=True)
    s.add_argument(
        "--sha",
        required=True,
        help="head the status is for; refused if the PR head differs",
    )
    rp = sub.add_parser("report")
    rp.add_argument("--runs", nargs="+", type=Path, required=True)
    rp.add_argument("--out", type=Path, required=True)
    sb = sub.add_parser("scoreboard")
    sb.add_argument("--ny", type=Path, required=True)
    sb.add_argument("--refs", nargs="+", type=Path, required=True)
    sb.add_argument("--out", type=Path)
    ev = sub.add_parser("evidence")
    ev.add_argument("--runs", nargs="+", type=Path, required=True)
    ev.add_argument("--out", type=Path, required=True)
    ev.add_argument("--focus", default="nycode", help="arm whose gaps are detailed")
    ev.add_argument(
        "--strict", action="store_true", help="exit 1 when a run has no transcript"
    )
    mt = sub.add_parser(
        "metrics", help="layer-1 metrics from stored transcripts, per arm and paired"
    )
    mt.add_argument(
        "--rounds", nargs="+", required=True, help="round directories (globs allowed)"
    )
    mt.add_argument(
        "--focus", default="nycode", help="arm compared with every other arm"
    )
    mt.add_argument("--json", type=Path, dest="json_out")
    pw = sub.add_parser(
        "power", help="power of the P(ahead) claim by simulation, per (delta, k, n)"
    )
    pw.add_argument("--ny", type=Path, required=True)
    pw.add_argument("--ref", type=Path, required=True)
    pw.add_argument(
        "--deltas", default=power_sim.DEFAULT_DELTAS, help="true pass-rate gaps"
    )
    pw.add_argument("--ks", default=power_sim.DEFAULT_KS, help="repetitions per task")
    pw.add_argument("--ns", default=power_sim.DEFAULT_NS, help="number of tasks")
    pw.add_argument(
        "--sims", type=int, default=power_sim.N_SIMS, help="simulations per cell"
    )
    pw.add_argument("--json", type=Path, dest="json_out")
    mr = sub.add_parser(
        "select-midrange",
        help="tasks with pooled pass rate in [lo, hi] over stored rounds (ranks arms, never gates)",
    )
    mr.add_argument("--runs", nargs="+", default=[str(midrange.default_runs())])
    mr.add_argument("--arm", default="nycode")
    mr.add_argument("--model", default="claude-sonnet-5-5")
    mr.add_argument("--lo", type=float, default=0.30)
    mr.add_argument("--hi", type=float, default=0.70)
    mr.add_argument("--min-runs", type=int, default=6)
    sub.add_parser("probe")
    a = p.parse_args(argv)

    if a.cmd == "run":
        arms, suites_cfg = (
            load_toml(BENCH / "arms.toml"),
            load_toml(BENCH / "suites.toml"),
        )
        if a.arm not in arms:
            p.error(f"unknown arm {a.arm}; known: {', '.join(arms)}")
        # The arm script and its children read these (`stage_prefix` selects the arm's own stage).
        os.environ.update(arms[a.arm].get("env", {}))
        if "stage_prefix" in arms[a.arm]:
            os.environ["BENCH_STAGE_PREFIX"] = arms[a.arm]["stage_prefix"]
        if a.extension:
            a.tasks = [t for t in os.environ["BENCH_EXTEND_TASKS"].split(",") if t]
            a.k = int(os.environ["BENCH_EXTEND_REPS"])
            # Each look gets its own directory: reps restart at 0, so a shared one lost the earlier look's artifacts.
            d, n = Path(os.environ["BENCH_EXTEND_DIR"]), 2
            a.out = d / "ext"
            while a.out.exists():
                a.out, n = d / f"ext-{n}", n + 1
            a.resume = bool(select_plan.prefill_extension(d, a.out, a.tasks, a.k))
        a.tier = resolve_tier(a.tier, suites_cfg)
        steps = build_plan(a.tier, suites_cfg, a.suites, a.k, a.tasks)
        if a.dry_run:
            print(render_plan(a.arm, a.tier, a.model, a.budget_usd, steps))
            return 0
        floor = float(os.environ.get("BENCH_MIN_FREE_GB", "30"))
        free = shutil.disk_usage(Path.home()).free / 2**30
        if (
            free < floor
        ):  # a full disk killed python (exit 120) with empty logs (baseline 2026-11-14)
            p.error(
                f"only {free:.1f} GB free in $HOME, below {floor:g} GB (BENCH_MIN_FREE_GB): free space first"
            )
        if a.resume and not a.out:
            p.error("--resume needs --out (the round directory to continue)")
        if kf := api_key_file(a.arm):
            try:  # never print the key
                read_api_key(kf)
            except RuntimeError as e:
                p.error(str(e))
        else:
            if "BENCH_CC_CREDENTIALS" not in os.environ:
                p.error("BENCH_CC_CREDENTIALS is required for a real run")
            # Preflight reads once and fails fast: a dying token fails every run silently (baseline 2026-11-14);
            try:  # bench_oauth_token's wait of up to 40 min for a refresh is for a token that expires mid-round
                oauth_token("_bench_oauth_token_once")
            except subprocess.CalledProcessError as e:
                p.error(f"OAuth preflight failed: {(e.stderr or '').strip()[-300:]}")
        out = (
            a.out
            or Path(os.environ.get("BENCH_OUT", "/tmp"))
            / f"bench-{a.arm}-{a.tier}-{datetime.now(UTC):%Y%m%dT%H%M%S}"
        )
        rc = execute(
            a.arm,
            a.tier,
            a.model,
            a.budget_usd,
            steps,
            arms,
            out,
            a.resume,
            max(1, a.jobs),
        )
        if a.extension and (out / "runs.jsonl").exists():
            with open(os.environ["BENCH_EXTEND_OUT"], "a") as f:
                f.write((out / "runs.jsonl").read_text())
        return rc
    if a.cmd == "gate":
        cmf = REPO / "docs/bench/coverage-map.json"
        v, md, code = gate.gate(
            a.base,
            a.cand,
            a.extend_with_cmd,
            json.loads(cmf.read_text()) if cmf.exists() else {},
            a.parity,
        )
        print(md)
        if os.environ.get("GITHUB_STEP_SUMMARY"):
            with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as f:
                f.write(md)
        (a.cand / "verdict.json").write_text(json.dumps(v, indent=2) + "\n")
        return code
    if a.cmd == "affects":
        try:
            print(affects.render(*affects.evaluate(a.base, a.head, a.repo)))
        except (
            subprocess.CalledProcessError
        ) as e:  # fail closed: unknown diff = functional
            print(f"functional\nF (diff unreadable: git exit {e.returncode})")
        return 0
    if a.cmd == "post-status":
        return gate.post_status(a.pr, a.state, a.description, a.sha)
    if a.cmd == "scoreboard":
        md = report.scoreboard(a.ny, a.refs)[1]
        print(md)
        if a.out:
            a.out.write_text(md)
        return 0  # informative: never a gate
    if a.cmd == "report":
        dirs = [Path(x) for pat in a.runs for x in (glob.glob(str(pat)) or [str(pat)])]
        a.out.write_text(report.render(dirs))
        print(f"report: {a.out}")
        return 0
    if a.cmd == "metrics":
        dirs = [Path(x) for pat in a.rounds for x in (glob.glob(pat) or [pat])]
        data = metrics_summary.compute(dirs, a.focus)
        print(metrics_summary.render(data))
        if a.json_out:
            a.json_out.write_text(json.dumps(data, indent=1))
        return 0
    if a.cmd == "power":
        print(power_sim.run(a.ny, a.ref, a.deltas, a.ks, a.ns, a.sims, a.json_out))
        return 0
    if a.cmd == "select-midrange":
        print(midrange.run(a.runs, a.arm, a.model, a.lo, a.hi, a.min_runs))
        return 0
    if a.cmd == "evidence":
        dirs = [Path(x) for pat in a.runs for x in (glob.glob(str(pat)) or [str(pat)])]
        rows = evidence.collect(dirs)
        a.out.write_text(evidence.render(rows, a.focus))
        lost = len(evidence.missing(rows))
        print(f"evidence: {a.out} ({len(rows)} runs, {lost} without a transcript)")
        return 1 if a.strict and lost else 0
    print(probe(load_toml(BENCH / "arms.toml"), load_toml(BENCH / "capabilities.toml")))
    return 0


if __name__ == "__main__":
    sys.exit(main())
