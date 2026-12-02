"""Which runs a bench-pr round reuses and which it must measure.

Per planned task, in this order:
  base  the run key equals the one the base measured: the candidate runs the same experiment, so the base's own
        runs stand in for it (paired difference exactly 0) and the gate never extends it;
  cache earlier valid runs with this key (a previous head of the PR, a round that stopped NOT_VERIFIED) fill reps
        in arrival order;
  live  the rest runs against the model.
The round directory gets runs.jsonl prefilled with the reused runs (field `source`), which `bench run --resume`
keeps and does not count against the budget, and selection.json with every task's key.
"""

import hashlib
import json
from pathlib import Path
from typing import Any

from bench import runners
from bench.select import cache, fingerprint

Run = dict[str, Any]
Step = dict[str, Any]
GATE_CODE = ("bench/gate.py", "bench/stats.py", "bench/select")


def tid(suite: str, task: str) -> str:
    return f"{suite}/{task}"


def planned(steps: list[Step]) -> dict[str, tuple[int, Path | None, dict[str, Any]]]:
    """task id -> (reps the plan runs, case directory or None, suite config)."""
    out: dict[str, tuple[int, Path | None, dict[str, Any]]] = {}
    for s in steps:
        suite, cfg = s["suite"], s["cfg"]
        if "cases" in s:
            for c in s["cases"]:
                out[tid(suite, c["id"])] = (s["k"], Path(c["_dir"]), cfg)
        elif s["kind"] == "internal":
            sec = (
                runners.s1_security_cases(s["tasks"]) if s.get("k_security") else set()
            )
            for kk, ts in (
                (s["k"], [t for t in s["tasks"] if t not in sec]),
                (s.get("k_security"), sorted(sec)),
            ):
                for t, n in runners.s1_case_reps(ts, kk or s["k"]).items():
                    out[tid(suite, t)] = (n, None, cfg)
        else:
            for t in s["tasks"] or []:
                out[tid(suite, t)] = (s["k"], None, cfg)
    return out


def keys(
    steps: list[Step],
    art: str,
    model: str,
    overlay: str | None,
    jobs: int,
    harness: str,
    env: dict[str, str] | None = None,
) -> dict[str, str]:
    out = {}
    for i, (_, d, cfg) in planned(steps).items():
        suite, task = i.split("/", 1)
        out[i] = fingerprint.run_key(
            art,
            fingerprint.task(suite, task, cfg, d),
            model,
            overlay,
            jobs,
            harness,
            env,
        )
    return out


def _by_task(runs: list[Run]) -> dict[str, list[Run]]:
    g: dict[str, list[Run]] = {}
    for r in runs:
        g.setdefault(tid(r["suite"], r["task_id"]), []).append(r)
    return g


def select(
    steps: list[Step], cand_keys: dict[str, str], base_runs: list[Run], base_keys: dict[str, str],
    cache_dir: Path | None = None,
) -> dict[str, Any]:  # fmt: skip
    base = _by_task(base_runs)
    tasks: dict[str, Any] = {}
    for i, (reps, _, _) in sorted(planned(steps).items()):
        k = cand_keys[i]
        if base_keys.get(i) == k and base.get(i):
            tasks[i] = {
                "key": k,
                "reps": reps,
                "source": "base",
                "reused": len(base[i]),
            }
            continue
        got = min(reps, len(cache.load_runs(k, cache_dir)))
        tasks[i] = {
            "key": k,
            "reps": reps,
            "source": "cache" if got else "live",
            "reused": got,
        }
    return {"tasks": tasks}


def _take(key: str, start: int, n: int, cache_dir: Path | None) -> list[Run]:
    return cache.load_runs(key, cache_dir)[start : start + n]


def _used(d: Path) -> dict[str, int]:
    f = d / "cache-used.json"
    return json.loads(f.read_text()) if f.exists() else {}


def prefill(
    out: Path, sel: dict[str, Any], base_runs: list[Run], cache_dir: Path | None = None
) -> list[Run]:
    """Write the reused runs of the main round into out/runs.jsonl and record how many cached runs each key used."""
    base = _by_task(base_runs)
    rows: list[Run] = []
    used: dict[str, int] = {}
    for i, t in sorted(sel["tasks"].items()):
        if t["source"] == "base":
            rows += [dict(r, source="base") for r in base[i]]
        elif t["source"] == "cache":
            got = _take(t["key"], 0, t["reps"], cache_dir)
            rows += [dict(r, rep=n, source="cache") for n, r in enumerate(got)]
            used[t["key"]] = len(got)
    out.mkdir(parents=True, exist_ok=True)
    (out / "runs.jsonl").write_text("".join(json.dumps(r) + "\n" for r in rows))
    (out / "cache-used.json").write_text(json.dumps(used, indent=1) + "\n")
    (out / "selection.json").write_text(json.dumps(sel, indent=1) + "\n")
    return rows


def prefill_extension(
    cand: Path, out: Path, tasks: list[str], reps: int, cache_dir: Path | None = None
) -> list[Run]:  # fmt: skip
    """Gate extension (`bench run --extension`): cached runs after the ones earlier looks used fill its reps."""
    f = cand / "selection.json"
    if not f.exists():
        return []
    sel = json.loads(f.read_text())["tasks"]
    used = _used(cand)
    rows: list[Run] = []
    for i, t in sorted(sel.items()):
        if i.split("/", 1)[1] not in tasks or t["source"] == "base":
            continue
        got = _take(t["key"], used.get(t["key"], 0), reps, cache_dir)
        rows += [dict(r, rep=n, source="cache") for n, r in enumerate(got)]
        used[t["key"]] = used.get(t["key"], 0) + len(got)
    out.mkdir(parents=True, exist_ok=True)
    (out / "runs.jsonl").write_text("".join(json.dumps(r) + "\n" for r in rows))
    (cand / "cache-used.json").write_text(json.dumps(used, indent=1) + "\n")
    return rows


def measured(cand: Path) -> dict[str, list[Run]]:
    """run key -> the runs this round measured itself (main round and every extension), for cache.store_runs."""
    sel = json.loads((cand / "selection.json").read_text())["tasks"]
    rows: list[Run] = []
    for name in ("runs.jsonl", "runs.ext.jsonl"):
        f = cand / name
        if f.exists():
            rows += [json.loads(x) for x in f.read_text().splitlines() if x.strip()]
    out: dict[str, list[Run]] = {}
    for r in rows:
        i = tid(r["suite"], r["task_id"])
        if i in sel and not r.get("source"):
            out.setdefault(sel[i]["key"], []).append(r)
    return out


def gate_key(
    cand_keys: dict[str, str], base_dir: Path, repo: Path = fingerprint.REPO
) -> str:
    """Same planned keys, same base round, same gate code: the gate would judge the same evidence."""
    h = hashlib.sha256()
    h.update(json.dumps(sorted(cand_keys.items())).encode())
    h.update(fingerprint.tree(base_dir.parent, [base_dir.name]).encode())
    h.update(fingerprint.tree(repo, GATE_CODE).encode())
    return h.hexdigest()
