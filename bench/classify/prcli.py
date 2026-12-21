"""Adaptive bench-pr commands (spec part B, ADR-0040), dispatched from bench/cli/__init__.py (`python3 -m bench.cli`).

pieces-map   build docs/bench/pieces-map.json (file->piece from the esbuild import graph, piece->task from stored
             Nycode traces, per-task base rate and cost) and freeze docs/bench/pr-sentinels.json once; both sealed
pr-plan      print the selection plan (mode, rings) of a diff
pr-adaptive  run the plan's rings against the cached main baseline under the e-process; exit 0 PASS, 1 FAIL,
             4 NOT_COMPARABLE, 5 NOT_VERIFIED, HANDOFF when today's gate must decide (bench-pr.sh continues)
pr-replay    zero-cost replay over stored bench-pr rounds: adaptive vs today's verdict and cost, both variants
"""

from __future__ import annotations

import argparse
import datetime
import hashlib
import json
import os
import subprocess
import sys
from pathlib import Path
from typing import Any

from bench import gate, stats
from bench.classify import pieces, prhistory, select

HANDOFF = 10
MAP = Path("docs/bench/pieces-map.json")
SENTINELS = Path("docs/bench/pr-sentinels.json")
SENTINEL_SEED = 20261204
STATE = Path(os.environ.get("BENCH_STATE", Path.home() / ".local" / "state" / "bench"))
EXIT = {"PASS": 0, "FAIL": 1, "NOT_COMPARABLE": 4, "NOT_VERIFIED": 5}


def _load(f: Path) -> dict[str, Any]:
    doc: dict[str, Any] = json.loads(f.read_text())
    return doc


def _write(f: Path, doc: dict[str, Any]) -> None:
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps(doc, indent=1, sort_keys=True) + "\n")


def base_tasks(runs: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    """suite/task -> {rate, cost, security} of the versioned main baseline (errored runs excluded)."""
    acc: dict[str, list[dict[str, Any]]] = {}
    for r in runs:
        if not stats.excluded_run(r):
            acc.setdefault(f"{r.get('suite')}/{r['task_id']}", []).append(r)
    return {
        t: {
            "rate": round(sum(bool(r["passed"]) for r in rs) / len(rs), 4),
            "cost": round(sum(float(r.get("cost_usd") or 0) for r in rs) / len(rs), 5),
            "security": any(r.get("security") for r in rs),
        }
        for t, rs in sorted(acc.items())
    }


def build_map(
    repo: Path, graph: dict[str, list[str]], rounds: list[Path], base_runs: list[dict[str, Any]],
    known_uncovered: list[str],
) -> dict[str, Any]:  # fmt: skip
    meta = {
        "inputs": {k: {"imports": [{"path": p} for p in v]} for k, v in graph.items()}
    }
    own = pieces.owners(repo)
    tasks = base_tasks(base_runs)
    pt = pieces.piece_tasks([x for r in rounds for x in pieces.round_fired(r)])
    pt = {p: {t: s for t, s in ts.items() if t in tasks} for p, ts in pt.items()}
    return pieces.seal({
        "version": 1,
        "file_pieces": pieces.file_pieces(pieces.graph_from_metafiles([meta]), own),
        "piece_tasks": {p: ts for p, ts in sorted(pt.items()) if ts},
        "tasks": tasks,
        "n_population": len(tasks),
        "pieces": sorted(own),
        "known_uncovered": sorted(known_uncovered),
        "baseline_rounds": [r.name for r in rounds],
        "graph_sha256": hashlib.sha256(json.dumps(graph, sort_keys=True).encode()).hexdigest(),
    })  # fmt: skip


def cmd_pieces_map(a: argparse.Namespace) -> int:
    base_runs = prhistory.load_runs(a.repo / prhistory.BASELINE)
    known = _load(a.out).get("known_uncovered", []) if a.out.is_file() else []
    doc = build_map(a.repo, _load(a.graph), a.round, base_runs, known)
    if a.accept_uncovered:
        doc = pieces.seal({**doc, "known_uncovered": pieces.uncovered({p: [] for p in doc["pieces"]}, doc["piece_tasks"])})  # fmt: skip
    _write(a.out, doc)
    if (
        not a.sentinels.is_file()
    ):  # frozen: drawn once, a redraw is an explicit file deletion in review
        rates = {t: d["rate"] for t, d in doc["tasks"].items() if not d["security"]}
        _write(a.sentinels, pieces.seal({"seed": SENTINEL_SEED, "sentinels": select.draw_sentinels(rates, SENTINEL_SEED)}))  # fmt: skip
    new = sorted(set(pieces.uncovered({p: [] for p in doc["pieces"]}, doc["piece_tasks"])) - set(doc["known_uncovered"]))  # fmt: skip
    print(f"pieces={len(doc['pieces'])} covered={len(doc['piece_tasks'])} files={len(doc['file_pieces'])} new_uncovered={new}")  # fmt: skip
    return 1 if new else 0


def _plan(a: argparse.Namespace) -> dict[str, Any]:
    files, changes = prhistory.pr_diff(a.repo, a.head, main=a.main)
    sent = _load(a.repo / SENTINELS)
    pmap = _load(a.repo / MAP)
    if not pieces.verify(sent):
        pmap = {
            **pmap,
            "sha256": "",
        }  # a broken sentinel seal fails closed to core, like a broken map seal
    return select.plan(
        files, changes, pmap, list(sent.get("sentinels", [])), variant=a.variant
    )


def cmd_pr_plan(a: argparse.Namespace) -> int:
    print(json.dumps(_plan(a), indent=1))
    return 0


def _bench_run(
    a: argparse.Namespace, out: Path, extra: list[str]
) -> list[dict[str, Any]]:
    cmd = [sys.executable, "bench/run.py", "run", "--arm", "nycode", "--tier", "pr", "--model", a.model,
           "--budget-usd", str(a.budget_usd), "--jobs", str(a.jobs), "--out", str(out), "--resume", *extra]  # fmt: skip
    rc = subprocess.run(cmd, cwd=a.repo, stdout=sys.stderr, check=False).returncode
    if rc not in (0, 5):
        raise RuntimeError(f"bench run exit {rc}: {' '.join(cmd)}")
    return prhistory.load_runs(out / "runs.jsonl")


def ring_runner(a: argparse.Namespace) -> gate.AdaptiveRunner:
    def run_ring(i: int, ring: list[dict[str, Any]]) -> list[dict[str, Any]]:
        out: list[dict[str, Any]] = []
        groups: dict[tuple[str, int], list[str]] = {}
        for e in ring:
            if e.get("tier") == "pr-look1":
                out += _bench_run(
                    a, a.out, []
                )  # today's look 1, in the round directory today's gate resumes
            elif "task" in e:
                suite, task = e["task"].split("/", 1)
                groups.setdefault((suite, int(e["k"])), []).append(task)
            else:
                raise ValueError(
                    f"ring entry {e} is not runnable by pr-adaptive (variant spec is replay-only)"
                )
        for (suite, k), ts in sorted(groups.items()):
            d = a.out / "adaptive" / f"r{i}-{suite}-k{k}"
            out += _bench_run(
                a,
                d,
                ["--suites", suite, "--tasks", ",".join(sorted(ts)), "--k", str(k)],
            )
        return out

    return run_ring


def cmd_pr_adaptive(a: argparse.Namespace) -> int:
    p = _plan(a)
    a.out.mkdir(parents=True, exist_ok=True)
    _write(a.out / "adaptive-plan.json", p)
    if p["mode"] == "none":
        print("adaptive: non-functional, no rounds (affects)")
        return HANDOFF
    b_runs, b_meta = gate.load_round(a.base)
    v = gate.adaptive(b_runs, p["rings"], ring_runner(a), 0 if p["mode"] == "core" else int(_load(a.repo / MAP)["n_population"]), a.budget_usd)  # fmt: skip
    for meta in a.out.glob(
        "**/meta.json"
    ):  # every ring directory must measure what the base measured
        c_meta = _load(meta)
        if any(b_meta.get(k) != c_meta.get(k) for k in stats.META_KEYS) or gate.effort_of(b_meta) != gate.effort_of(c_meta):  # fmt: skip
            v["decision"] = "NOT_COMPARABLE"
    runs = v.pop("runs", [])
    _write(a.out / "adaptive.json", v | {"mode": p["mode"], "n_runs_total": len(runs)})
    if v["decision"] not in EXIT:
        print(
            f"adaptive: {v['decision']} after ring {v.get('ring')}: today's gate decides"
        )
        return HANDOFF
    _write(a.out / "verdict.json", {
        "verdict": v["decision"], "look": 1, "alpha": v.get("alpha"), "n": v.get("n_tasks"),
        "cost_ratio": v.get("cost_ratio"), "security_regressions": v.get("security_failures", []),
        "task_regressions": v.get("clean_failures", []), "excluded": 0, "adaptive": True,
    })  # fmt: skip
    print(f"## bench-pr adaptativo: {v['decision']}\n\n- modo {p['mode']}, ring {v.get('ring')}, {v.get('n_runs')} runs, "
          f"US$ {v.get('spent_usd')}\n- e-valores: dano {v.get('e_harm', 0):.2f}, não-inferioridade "
          f"{v.get('e_noninf', 0):.2f}, custo {v.get('e_cost', 0):.2f} (limiar {1 / gate.EP_ALPHA:.0f})")  # fmt: skip
    return EXIT[v["decision"]]


def cmd_pr_replay(a: argparse.Namespace) -> int:
    pmap, sent = _load(a.repo / MAP), _load(a.repo / SENTINELS)
    dirs = sorted(
        (d for d in a.rounds.iterdir() if d.is_dir()), key=lambda d: d.stat().st_mtime
    )
    legacy = (
        prhistory.load_runs(a.legacy_base / "runs.jsonl") if a.legacy_base else None
    )
    rows = prhistory.replay_rounds(a.repo, dirs, pmap, list(sent["sentinels"]), legacy)
    done = [r for r in rows if "skipped" not in r]
    functional = [r for r in done if r["adopted"]["mode"] != "none"]
    fails = [r for r in done if r["adopted"]["today"] == "FAIL"]
    picked = {r["sha"] for r in functional[-a.last :]} | {r["sha"] for r in fails}
    doc = {
        "generated": datetime.datetime.now(datetime.UTC).isoformat(timespec="seconds"),
        "map_sha256": pmap.get("sha256"), "sentinels": sent["sentinels"],
        "selected": {v: prhistory.summarize([r[v] for r in done if r["sha"] in picked]) for v in select.VARIANTS},
        "all": {v: prhistory.summarize([r[v] for r in done]) for v in select.VARIANTS},
        "rows": rows,
    }  # fmt: skip
    _write(a.out, doc)
    for scope in ("selected", "all"):
        for v, s in doc[scope].items():
            print(f"{scope:8} {v:7} {s}")
    ok = all(
        s["caught"] == s["regressions"] and not s["false_alarms"]
        for s in doc["selected"].values()
    )
    return (
        0
        if ok
        and doc["selected"]["adopted"]["adaptive_usd"]
        < doc["selected"]["adopted"]["today_usd"]
        else 1
    )


def add_parsers(sub: Any) -> None:
    m = sub.add_parser("pieces-map")
    m.add_argument("--repo", type=Path, default=Path("."))
    m.add_argument(
        "--graph",
        type=Path,
        required=True,
        help="NYCODE_BUNDLE_GRAPH output of npm run build",
    )
    m.add_argument("--round", type=Path, action="append", required=True, help="stored Nycode round with transcripts")  # fmt: skip
    m.add_argument("--out", type=Path, default=MAP)
    m.add_argument("--sentinels", type=Path, default=SENTINELS)
    m.add_argument("--accept-uncovered", action="store_true", help="record today's uncovered pieces as known (review)")  # fmt: skip
    for name in ("pr-plan", "pr-adaptive"):
        p = sub.add_parser(name)
        p.add_argument("--repo", type=Path, default=Path("."))
        p.add_argument("--main", default="origin/main")
        p.add_argument("--head", default="HEAD")
        p.add_argument("--variant", choices=select.VARIANTS, default="adopted")
        if name == "pr-adaptive":
            p.add_argument(
                "--base",
                type=Path,
                required=True,
                help="the cached main baseline round",
            )
            p.add_argument("--out", type=Path, required=True)
            p.add_argument("--model", required=True)
            p.add_argument("--budget-usd", type=float, required=True)
            p.add_argument("--jobs", type=int, default=4)
    r = sub.add_parser("pr-replay")
    r.add_argument("--repo", type=Path, default=Path("."))
    r.add_argument("--rounds", type=Path, default=STATE / "runs", help="stored bench-pr rounds (bench-pr.sh $STATE/runs)")  # fmt: skip
    r.add_argument(
        "--last",
        type=int,
        default=5,
        help="functional rounds, newest first, plus every stored FAIL",
    )
    r.add_argument("--out", type=Path, required=True)
    r.add_argument("--legacy-base", type=Path, help="main baseline round for rounds older than docs/bench/baseline-main")  # fmt: skip


COMMANDS = {
    "pieces-map": cmd_pieces_map,
    "pr-plan": cmd_pr_plan,
    "pr-adaptive": cmd_pr_adaptive,
    "pr-replay": cmd_pr_replay,
}
