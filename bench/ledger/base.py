"""Per-task base (docs/bench/baseline-main).

runs.jsonl holds the runs that stand for each task, keys.json the run key that measured them (bench/select). After a
PASS, a task the round measured itself replaces its base entry only when the round has at least as many valid reps as
the base: the per-task rule (stats.TASK_BASE_MIN) and the paired interval keep the strength of a k12 base, and a task
with an infrastructure error keeps its old entry. meta.json records which tasks came from which PR head.
"""

import json
from pathlib import Path
from typing import Any

from bench import stats

Run = dict[str, Any]


def tid(r: Run) -> str:
    return f"{r['suite']}/{r['task_id']}"


def _rows(f: Path) -> list[Run]:
    return (
        [json.loads(x) for x in f.read_text().splitlines() if x.strip()]
        if f.exists()
        else []
    )


def load_keys(base: Path) -> dict[str, str]:
    """keys.json, else the selection.json of a base recorded with `select --fresh` (RUNBOOK), else none."""
    f, s = base / "keys.json", base / "selection.json"
    if f.exists():
        return dict(json.loads(f.read_text()))
    if s.exists():
        return {i: t["key"] for i, t in json.loads(s.read_text())["tasks"].items()}
    return {}


def measured(cand: Path) -> dict[str, list[Run]]:
    """task id -> the runs the round measured itself (main round and extensions), without reused ones."""
    out: dict[str, list[Run]] = {}
    for r in _rows(cand / "runs.jsonl") + _rows(cand / "runs.ext.jsonl"):
        if not r.get("source"):
            out.setdefault(tid(r), []).append(r)
    return out


def update(base: Path, cand: Path, pr: int, sha: str) -> list[str]:
    """Replace the base entry of every task the round measured with enough valid reps; returns the task ids."""
    b_rows = _rows(base / "runs.jsonl")
    order = list(dict.fromkeys(tid(r) for r in b_rows))
    by: dict[str, list[Run]] = {}
    for r in b_rows:
        by.setdefault(tid(r), []).append(r)
    sel = json.loads((cand / "selection.json").read_text())["tasks"]
    keys = load_keys(base)
    done: list[str] = []
    for i, rows in sorted(measured(cand).items()):
        if (
            i not in sel
            or any(stats.excluded_run(r) for r in rows)
            or len(rows) < len(by.get(i, []))
        ):
            continue
        by[i] = [
            {k: v for k, v in r.items() if k != "source"} | {"rep": n}
            for n, r in enumerate(rows)
        ]
        keys[i] = sel[i]["key"]
        done.append(i)
    if not done:
        return []
    order += [i for i in sorted(by) if i not in order]
    (base / "runs.jsonl").write_text(
        "".join(json.dumps(r) + "\n" for i in order for r in by[i])
    )
    (base / "keys.json").write_text(
        json.dumps(dict(sorted(keys.items())), indent=1) + "\n"
    )
    meta = json.loads((base / "meta.json").read_text())
    meta["tasks_updated"] = dict(
        sorted({**meta.get("tasks_updated", {}), **{i: {"pr": pr, "git_sha": sha} for i in done}}.items())
    )  # fmt: skip
    (base / "meta.json").write_text(json.dumps(meta, indent=2) + "\n")
    return done
