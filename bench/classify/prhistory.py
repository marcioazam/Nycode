"""Zero-cost replay of the adaptive bench-pr over stored bench-pr rounds (spec B7): no agent runs, no tokens.

For one stored round (~/.local/state/bench/runs/<head sha>: runs.jsonl = look 1, runs.ext.jsonl = later looks,
verdict.json = today's gate) it plans the PR's diff with bench/classify/select.py and feeds the rings to
gate.adaptive, answering each ring from the runs the round already measured:
- {"task", "k"}: the first k runs of that task (look 1, then later looks); fewer stored runs than k ends the
  simulation as a hand-off to today's gate (conservative: full cost, today's verdict);
- {"tier": "pr-look1"}: every look-1 run (the core ring; the population is the measured set, margin unscaled);
- {"tier": "pr"}: hand-off to today's gate, its stored verdict and cost;
- {"sota": ...}: TB 2.1 fast, priced at n * the suite estimate; its outcome cannot be replayed (decision unchanged).
A hand-off costs today's live cost plus the live cost of the task rings already run (they live in their own
directories); the pr-look1 ring is today's look 1, which today's gate resumes from (bench run --resume).
A regression is caught when today's verdict is FAIL and the adaptive one is not PASS.
"""

from __future__ import annotations

import datetime
import json
import subprocess
from pathlib import Path, PurePosixPath
from typing import Any

from bench import gate
from bench.classify import affects, select

TB21_EST_USD = (
    0.28  # bench/harbor/sota_cli.py DEFAULT_SOTA_SUITES["sota_tb21"]["est_cost_usd"]
)
BASELINE = "docs/bench/baseline-main/runs.jsonl"


def load_runs(f: Path) -> list[dict[str, Any]]:
    return (
        [json.loads(x) for x in f.read_text().splitlines() if x.strip()]
        if f.is_file()
        else []
    )


def _git(repo: Path, *args: str) -> str:
    return subprocess.run(
        ["git", "-C", str(repo), *args], capture_output=True, text=True, check=True
    ).stdout


def base_at(repo: Path, when: str) -> list[dict[str, Any]]:
    """The versioned main baseline in force at `when` (ISO date): the base today's gate compared against."""
    c = _git(
        repo, "log", "-1", f"--before={when}", "--format=%H", "--", BASELINE
    ).strip()
    if not c:
        raise ValueError(f"no {BASELINE} before {when}")
    return [
        json.loads(x)
        for x in _git(repo, "show", f"{c}:{BASELINE}").splitlines()
        if x.strip()
    ]


def pr_diff(
    repo: Path, head: str, main: str = "origin/main"
) -> tuple[list[str], dict[str, list[str]]]:
    """Files of merge-base(main, head)..head and the package.json `files` changes, as affects.evaluate reads them."""
    files = _git(repo, "diff", "--name-only", f"{main}...{head}").splitlines()
    mb = _git(repo, "merge-base", main, head).strip()
    changes: dict[str, list[str]] = {}
    for f in files:
        if PurePosixPath(f).name == "package.json":
            c = affects._files_change(["-C", str(repo)], mb, head, f)
            if c is not None:
                changes[f] = c
    return files, changes


def pr_files_gh(head: str) -> list[str]:
    """Files of the PR whose history holds `head`, from GitHub (paginated: `gh pr view` stops at 100 files), for
    rounds whose head shares no merge-base with today's main (histories before a rewrite)."""
    found = subprocess.run(
        ["gh", "pr", "list", "--state", "all", "--search", head, "--json", "number", "--jq", ".[].number"],
        capture_output=True, text=True, check=True,
    ).stdout.split()  # fmt: skip
    if len(found) != 1:
        raise ValueError(f"{head[:12]}: {len(found)} PRs found")
    api = f"repos/{{owner}}/{{repo}}/pulls/{found[0]}/files"
    out = subprocess.run(
        ["gh", "api", "--paginate", api, "--jq", ".[].filename"],
        capture_output=True,
        text=True,
        check=True,
    ).stdout
    return out.split()


def _key(r: dict[str, Any]) -> str:
    return f"{r.get('suite')}/{r['task_id']}"


def _live_cost(rs: list[dict[str, Any]]) -> float:
    return round(
        sum(float(r.get("cost_usd") or 0) for r in rs if not r.get("source")), 4
    )


def replay(
    round_dir: Path,
    b_runs: list[dict[str, Any]],
    plan: dict[str, Any],
    n_population: int,
) -> dict[str, Any]:
    """Adaptive verdict and cost of one stored round under `plan`, next to today's verdict and cost."""
    look1 = load_runs(round_dir / "runs.jsonl")
    later = load_runs(round_dir / "runs.ext.jsonl")
    today = json.loads((round_dir / "verdict.json").read_text())
    t_verdict, t_cost = str(today.get("verdict")), _live_cost(look1 + later)
    pool: dict[str, list[dict[str, Any]]] = {}
    for r in look1 + later:
        pool.setdefault(_key(r), []).append(r)
    used: dict[str, int] = {}
    extra: dict[str, Any] = {"usd": 0.0, "short": False, "ring_usd": 0.0}

    def run_ring(_i: int, ring: list[dict[str, Any]]) -> list[dict[str, Any]]:
        out: list[dict[str, Any]] = []
        for e in ring:
            if e.get("tier") == "pr-look1":
                out += look1
            elif "sota" in e:
                extra["usd"] += round(
                    int(e.get("n", 0)) * int(e.get("k", 1)) * TB21_EST_USD, 4
                )
            elif "task" in e:
                got = pool.get(e["task"], [])[
                    used.get(e["task"], 0) : used.get(e["task"], 0) + int(e["k"])
                ]
                if len(got) < int(e["k"]):
                    extra["short"] = True
                used[e["task"]] = used.get(e["task"], 0) + len(got)
                extra["ring_usd"] += _live_cost(got)
                out += got
        return out

    if plan["mode"] == "none":
        return {"mode": "none", "decision": "N/A", "decided_by": "affects", "ring": None, "cost_usd": 0.0,
                "today": t_verdict, "today_cost_usd": t_cost, "saving_usd": t_cost,
                "caught": None if t_verdict != "FAIL" else False, "false_alarm": False, "e": {}, "short_data": False}  # fmt: skip
    if (
        t_verdict == "NOT_COMPARABLE"
    ):  # metadata gate runs before any ring (stats.verdict); nothing to replay
        return {"mode": plan["mode"], "decision": t_verdict, "decided_by": "today", "ring": None,
                "cost_usd": t_cost, "today": t_verdict, "today_cost_usd": t_cost, "saving_usd": 0.0,
                "caught": None, "false_alarm": False, "e": {}, "short_data": False}  # fmt: skip
    rings = plan["rings"]
    v = gate.adaptive(
        b_runs,
        rings,
        run_ring,
        0 if plan["mode"] == "core" else n_population,
        budget_usd=1e9,
    )
    if extra["short"] or v["decision"] in ("FULL_TIER", "INCONCLUSIVE", "NOT_VERIFIED"):
        decision, cost, by = t_verdict, t_cost + extra["ring_usd"], "today"
    else:
        decision, cost, by = v["decision"], v["spent_usd"], "adaptive"
    cost = round(cost + extra["usd"], 4)
    return {
        "mode": plan["mode"], "decision": decision, "decided_by": by, "ring": v.get("ring"), "cost_usd": cost,
        "today": t_verdict, "today_cost_usd": t_cost, "saving_usd": round(t_cost - cost, 4),
        "caught": None if t_verdict != "FAIL" else decision != "PASS",
        "false_alarm": t_verdict == "PASS" and decision == "FAIL",
        "e": {k: v.get(k) for k in ("e_harm", "e_noninf", "e_cost", "n_runs")},
        "short_data": extra["short"],
    }  # fmt: skip


def summarize(rows: list[dict[str, Any]]) -> dict[str, Any]:
    fails = [r for r in rows if r.get("caught") is not None]
    return {
        "rounds": len(rows),
        "today_usd": round(sum(r["today_cost_usd"] for r in rows), 4),
        "adaptive_usd": round(sum(r["cost_usd"] for r in rows), 4),
        "regressions": len(fails),
        "caught": sum(bool(r["caught"]) for r in fails),
        "false_alarms": sum(bool(r.get("false_alarm")) for r in rows),
        "decided_early": sum(r.get("decided_by") == "adaptive" for r in rows),
    }


def replay_rounds(
    repo: Path, round_dirs: list[Path], pmap: dict[str, Any], sentinels: list[str],
    legacy_base: list[dict[str, Any]] | None = None,
) -> list[dict[str, Any]]:  # fmt: skip
    """One row per stored round with a gate verdict and a full look 1: both variants, or the reason it was skipped.
    `legacy_base`: the local main baseline rounds used before docs/bench/baseline-main was versioned."""
    rows: list[dict[str, Any]] = []
    for d in round_dirs:
        v = d / "verdict.json"
        if not v.is_file() or len(load_runs(d / "runs.jsonl")) < MIN_LOOK1:
            continue
        row: dict[str, Any] = {"sha": d.name, "when": _mtime(v)}
        try:
            try:
                files, changes = pr_diff(repo, d.name)
                row["diff"] = "git"
            except subprocess.CalledProcessError:
                files, changes, row["diff"] = pr_files_gh(d.name), {}, "github"
            try:
                b, row["base"] = base_at(repo, row["when"]), "versioned"
            except ValueError:
                if legacy_base is None:
                    raise
                b, row["base"] = legacy_base, "legacy"
        except (subprocess.CalledProcessError, ValueError) as e:
            rows.append(row | {"skipped": str(e).splitlines()[0][:160]})
            continue
        row["files"] = len(files)
        for var in select.VARIANTS:
            p = select.plan(files, changes, pmap, sentinels, variant=var)
            row[var] = replay(d, b, p, int(pmap["n_population"]))
        rows.append(row)
    return rows


MIN_LOOK1 = 50  # a full look 1 of the PR tier has 58 runs; shorter files are selection-only or aborted rounds


def _mtime(f: Path) -> str:
    return datetime.datetime.fromtimestamp(f.stat().st_mtime, datetime.UTC).isoformat(
        timespec="seconds"
    )
