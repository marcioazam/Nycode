"""Per-task replay of S4 and S5 (runners.run_case) against the base's recorded answers, without a model.

Verdict per task:
  same            every replay run followed a recorded trajectory (no miss, at least one hit) and left a workspace
                  diff some recorded run of the base left: the candidate behaves like the base on what was recorded;
  diverged        a miss, a new diff, or a request the proxy could not attribute;
  unreproducible  the base does not replay against its own recording (A/A), so equality there proves nothing;
  absent          nothing recorded for the task;
  deps            the dependency lockfile changed since the base: replay of the bundle alone is not trusted.
S1 (external runner) and S2 (Harbor) do not go through the proxy: they keep running whenever their key changes.
"""

import hashlib
import os
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any

from bench import runners
from bench.select import plan
from bench.select.proxy import Proxy, Store

Step = dict[str, Any]
DEPS = ("package-lock.json",)
MAX_TRAJECTORIES = 12


def state() -> Path:
    d = os.environ.get("BENCH_REPLAY_DIR")
    return (
        Path(d)
        if d
        else Path(os.environ.get("BENCH_STATE", Path.home() / ".local/state/bench"))
        / "replay"
    )


def root(base_sha: str) -> Path:
    """Recording of one base, by its git sha (a new base gets a new recording)."""
    return state() / base_sha[:12]


def cases(
    steps: list[Step], tasks: set[str] | None = None
) -> list[tuple[str, dict[str, Any]]]:
    """(task id, case) of every run_case suite in the plan, optionally only the named task ids."""
    out = []
    for s in steps:
        for c in s.get("cases", []):
            i = plan.tid(s["suite"], c["id"])
            if tasks is None or i in tasks:
                out.append((i, c))
    return out


def deps_changed(repo: Path, base_sha: str) -> bool:
    """True when a lockfile differs between the base commit and HEAD, or the base commit is unknown here."""
    r = subprocess.run(
        ["git", "-C", str(repo), "diff", "--quiet", base_sha, "HEAD", "--", *DEPS],
        capture_output=True,
        check=False,
    )
    return r.returncode != 0


def diff_hash(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest()


def round_diffs(rnd: Path, runs: list[dict[str, Any]]) -> dict[str, list[str]]:
    """case id -> hashes of the workspace diffs a recorded round left (runners.run_case saves `<stem>.diff`)."""
    out: dict[str, list[str]] = {}
    for r in runs:
        f = rnd / "artifacts" / f"{r['suite']}-{r['task_id']}-{r['rep']}.diff"
        if f.exists():
            out.setdefault(r["task_id"], []).append(diff_hash(f.read_text()))
    return out


def run(
    store: Store, todo: list[tuple[str, dict[str, Any]]], kind: str, bin_: Path, model: str, out: Path,
    jobs: int = 1,
) -> dict[str, dict[str, Any]]:  # fmt: skip
    """Replay every recorded trajectory of each task; task id -> {runs, misses, hits, diffs (hashes)}."""
    arts = out / "replay-artifacts"
    res: dict[str, dict[str, Any]] = {}
    units = []
    for i, c in todo:
        n = min(MAX_TRAJECTORIES, store.trajectories(c["id"]))
        res[i] = {"runs": n, "diffs": []}
        units += [(i, c, rep) for rep in range(n)]
    with Proxy(store, "replay") as px:
        env = {"BENCH_API_BASE_URL": px.url}

        def one(u: tuple[str, dict[str, Any], int]) -> tuple[str, str]:
            i, c, rep = u
            r = runners.run_case(
                c, i.split("/", 1)[0], rep, kind, bin_, model, env, None, arts
            )
            f = arts / f"{r['suite']}-{c['id']}-{rep}.diff"
            return i, diff_hash(f.read_text()) if f.exists() else ""

        with ThreadPoolExecutor(max(1, jobs)) as ex:
            for i, h in ex.map(one, units):
                res[i]["diffs"].append(h)
        for i, c in todo:
            res[i] |= {
                "misses": px.misses.get(c["id"], 0),
                "hits": px.hits.get(c["id"], 0),
            }
        unrouted = px.unrouted
    for v in res.values():
        v["unrouted"] = unrouted
    return res


def verdicts(
    store: Store, todo: list[tuple[str, dict[str, Any]]], res: dict[str, dict[str, Any]], deps: bool,
    aa: bool = False,
) -> dict[str, str]:  # fmt: skip
    """Task id -> verdict. aa=True judges the base against its own recording (the A/A unreproducible check is off)."""
    rec, ok = store.diffs(), store.aa()
    out = {}
    for i, c in todo:
        r = res.get(i)
        if deps:
            out[i] = "deps"
        elif not r or not r["runs"]:
            out[i] = "absent"
        elif not aa and not ok.get(c["id"], False):
            out[i] = "unreproducible"
        elif (
            r["misses"] or r["unrouted"] or not r["hits"]
            or any(h not in rec.get(c["id"], []) for h in r["diffs"])
        ):  # fmt: skip
            out[i] = "diverged"
        else:
            out[i] = "same"
    return out
