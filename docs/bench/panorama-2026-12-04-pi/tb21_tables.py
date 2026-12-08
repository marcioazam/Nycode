"""TB 2.1 tables for the Pi 1.8.0 panorama: per category, per task, and Pi x Claude Code paired by task.

Category comes from each task's task.toml in the Harbor cache (~/.cache/harbor/tasks).
Infra-errored runs (verifier timeouts, setup errors) are excluded; agent timeouts count as failures.
Prints markdown; --json writes the same tables as data.

usage: tb21_tables.py PI_RUNS_JSONL [--cc CC_RUNS_JSONL] [--json OUT]
"""

from __future__ import annotations

import json
import statistics
import sys
import tomllib
from collections import defaultdict
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parents[3]))

from bench.sota.stats_sota import wilson_ci

Run = dict[str, Any]


def is_infra(run: Run) -> bool:
    err = run.get("error")
    if not err:
        return False
    kind = err.get("exception_type", "") if isinstance(err, dict) else str(err)
    return kind != "AgentTimeoutError"


def load(path: Path) -> list[Run]:
    rows = [json.loads(x) for x in path.read_text().splitlines() if x.strip()]
    return [r for r in rows if not is_infra(r)]


def categories(cache: Path) -> dict[str, str]:
    out: dict[str, str] = {}
    # Two cache layouts: <hash>/<name>/task.toml and packages/terminal-bench/<name>/<digest>/task.toml.
    for toml in [*cache.glob("*/*/task.toml"), *cache.glob("packages/*/*/*/task.toml")]:
        key = toml.parent.parent.name if "packages" in toml.parts else toml.parent.name
        out[key] = str(
            tomllib.loads(toml.read_text()).get("metadata", {}).get("category", "?")
        )
    return out


def name(run: Run) -> str:
    return str(run["task_id"]).split("/")[-1]


def by_task(runs: list[Run]) -> dict[str, list[Run]]:
    g: dict[str, list[Run]] = defaultdict(list)
    for r in runs:
        g[name(r)].append(r)
    return g


def group_stats(runs: list[Run]) -> dict[str, Any]:
    n, ok = len(runs), sum(bool(r["passed"]) for r in runs)
    cost = sum(float(r.get("cost_usd") or 0) for r in runs)
    lo, hi = wilson_ci(ok, n)
    tasks = by_task(runs)
    return {
        "runs": n,
        "passed": ok,
        "pass1": ok / n if n else None,
        "ci90": [round(lo, 4), round(hi, 4)],
        "pass_k": sum(all(r["passed"] for r in v) for v in tasks.values()) / len(tasks)
        if tasks
        else None,
        "usd_per_task": cost / len(tasks) if tasks else None,
        "usd_per_success": cost / ok if ok else None,
        "usd": cost,
    }


def tables(pi: list[Run], cc: list[Run] | None, cats: dict[str, str]) -> dict[str, Any]:
    per_cat: dict[str, list[Run]] = defaultdict(list)
    for r in pi:
        per_cat[cats.get(name(r), "?")].append(r)
    pt, ct = by_task(pi), by_task(cc or [])
    tasks = {}
    for t in sorted(pt):
        row: dict[str, Any] = {
            "category": cats.get(t, "?"),
            "pi_passed": sum(bool(r["passed"]) for r in pt[t]),
            "pi_runs": len(pt[t]),
            "pi_usd": round(sum(float(r.get("cost_usd") or 0) for r in pt[t]), 4),
            "pi_wall_med": statistics.median(
                float(r.get("wall_s") or 0) for r in pt[t]
            ),
        }
        if t in ct:
            row |= {
                "cc_passed": sum(bool(r["passed"]) for r in ct[t]),
                "cc_runs": len(ct[t]),
                "cc_usd": round(sum(float(r.get("cost_usd") or 0) for r in ct[t]), 4),
            }
        tasks[t] = row
    paired = [t for t in tasks if "cc_runs" in tasks[t]]
    pair: dict[str, Any] = {"tasks": len(paired)}
    if paired:
        d = [
            tasks[t]["pi_passed"] / tasks[t]["pi_runs"]
            - tasks[t]["cc_passed"] / tasks[t]["cc_runs"]
            for t in paired
        ]
        pair["pass_diff_mean"] = statistics.mean(d)
        pi_usd = sum(tasks[t]["pi_usd"] for t in paired)
        cc_usd = sum(tasks[t]["cc_usd"] for t in paired)
        pair["cost_ratio_pi_over_cc"] = pi_usd / cc_usd if cc_usd else None
    return {
        "overall": group_stats(pi),
        "categories": {c: group_stats(v) for c, v in sorted(per_cat.items())},
        "tasks": tasks,
        "paired_cc": pair,
    }


def _pct(x: float | None) -> str:
    return "n/a" if x is None else f"{100 * x:.1f}%"


def _usd(x: float | None) -> str:
    return "n/a" if x is None else f"{x:.3f}"


def render(t: dict[str, Any]) -> str:
    out = [
        "| categoria | runs | pass@1 | IC90 | pass^k | US$/tarefa | US$/sucesso |",
        "|---|---|---|---|---|---|---|",
    ]
    for c, s in [("**total**", t["overall"]), *t["categories"].items()]:
        lo, hi = s["ci90"]
        out.append(
            f"| {c} | {s['runs']} | {_pct(s['pass1'])} | {_pct(lo)}-{_pct(hi)} | {_pct(s['pass_k'])} "
            f"| {_usd(s['usd_per_task'])} | {_usd(s['usd_per_success'])} |"
        )
    out += [
        "",
        "| tarefa | categoria | Pi | Pi US$ | Pi parede med s | CC 2.1.336 | CC US$ |",
        "|---|---|---|---|---|---|---|",
    ]
    for name_, r in t["tasks"].items():
        cc = (
            f"{r['cc_passed']}/{r['cc_runs']}"
            if "cc_runs" in r
            else "pendente: CC não terminou"
        )
        ccu = _usd(r.get("cc_usd")) if "cc_runs" in r else "-"
        out.append(
            f"| {name_} | {r['category']} | {r['pi_passed']}/{r['pi_runs']} | {_usd(r['pi_usd'])} "
            f"| {r['pi_wall_med']:.0f} | {cc} | {ccu} |"
        )
    return "\n".join(out) + "\n"


def main(argv: list[str]) -> int:
    if not argv or argv[0].startswith("-"):
        print(__doc__, file=sys.stderr)
        return 2
    cc = Path(argv[argv.index("--cc") + 1]) if "--cc" in argv else None
    t = tables(
        load(Path(argv[0])),
        load(cc) if cc else None,
        categories(Path.home() / ".cache/harbor/tasks"),
    )
    print(render(t))
    if "--json" in argv:
        Path(argv[argv.index("--json") + 1]).write_text(json.dumps(t, indent=1))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
