"""When a replay `same` verdict may skip a task, and the audit that measures how often that is wrong.

Modes (BENCH_REPLAY): off, shadow (default) and on. In shadow every task still runs live; each `same` task is an
audit. In on, skipping is enabled only after MIN_AUDITS informative audits with zero errors: with 0 errors in N
audits the one-sided 90% upper bound of the error rate is ln(10)/N = 2.3/N, under 5% from N = 46. Even then a
random AUDIT_FRAC of the `same` tasks (at least one) still runs live and keeps feeding the ledger.

An audit is informative when the base passed every rep of the task; it is an error when the live round then fails
a rep. A task whose base already fails sometimes cannot tell a skip error from noise and is left out.
The ledger is $BENCH_STATE/replay/audits.jsonl (0600); one error turns skipping off until the owner reviews it.
"""

import json
import math
import os
import random
from pathlib import Path
from typing import Any

from bench import stats
from bench.select import plan, replay

MODES = ("off", "shadow", "on")
MIN_AUDITS = 46
AUDIT_FRAC = 0.25
Run = dict[str, Any]


def load(f: Path | None = None) -> list[dict[str, Any]]:
    f = f or replay.state() / "audits.jsonl"
    return (
        [json.loads(x) for x in f.read_text().splitlines() if x.strip()]
        if f.exists()
        else []
    )


def enabled(rows: list[dict[str, Any]]) -> tuple[bool, str]:
    # ln(10)/N holds only for N independent audits. Rows are per (gate key, task): audits of one task across rounds
    # repeat the same case, so before mode `on` this must count distinct tasks (see RUNBOOK, Replay).
    n, bad = len(rows), sum(1 for r in rows if r["error"])
    if bad:
        return False, f"{bad} audit error(s) in {n}: skipping stays off until reviewed"
    if n < MIN_AUDITS:
        return False, f"{n} of {MIN_AUDITS} audits with zero errors"
    return True, f"{n} audits, 0 errors: error rate < {math.log(10) / n:.1%} (90%)"


def mode() -> str:
    m = os.environ.get("BENCH_REPLAY", "shadow")
    return m if m in MODES else "shadow"


def apply(
    sel: dict[str, Any], verdicts: dict[str, str], base_runs: list[Run], m: str, rows: list[dict[str, Any]],
    seed: str,
) -> dict[str, Any]:  # fmt: skip
    """Record the replay result in the selection and, when skipping is on, turn unaudited `same` tasks into base."""
    by: dict[str, list[Run]] = {}
    for r in base_runs:
        by.setdefault(plan.tid(r["suite"], r["task_id"]), []).append(r)
    same = sorted(
        i for i, v in verdicts.items()
        if v == "same" and sel["tasks"].get(i, {}).get("source") != "base" and by.get(i)
    )  # fmt: skip
    on, why = enabled(rows) if m == "on" else (False, f"mode {m}")
    audit = same
    if on and same:
        k = max(1, math.ceil(AUDIT_FRAC * len(same)))
        audit = sorted(random.Random(seed).sample(same, k))
        for i in same:
            if i not in audit:
                sel["tasks"][i].update(source="base", reused=len(by[i]))
    for i in audit:
        sel["tasks"][i]["audit"] = all(r["passed"] for r in by[i])
    sel["replay"] = {
        "mode": m,
        "skipping": on,
        "why": why,
        "verdicts": verdicts,
        "audit": audit,
    }
    return sel


def outcomes(cand: Path, sel: dict[str, Any]) -> list[dict[str, Any]]:
    """Audit rows of a finished round: one per informative audited task (base all-pass)."""
    rows: list[Run] = []
    for name in ("runs.jsonl", "runs.ext.jsonl"):
        f = cand / name
        if f.exists():
            rows += [json.loads(x) for x in f.read_text().splitlines() if x.strip()]
    out = []
    for i, t in sorted(sel["tasks"].items()):
        if not t.get("audit"):
            continue
        rs = [
            r
            for r in rows
            if plan.tid(r["suite"], r["task_id"]) == i and not r.get("source")
        ]
        valid = [r for r in rs if not stats.excluded_run(r)]
        if valid:
            out.append(
                {
                    "task": i,
                    "key": t["key"],
                    "reps": len(valid),
                    "error": not all(r["passed"] for r in valid),
                }
            )
    return out


def record(cand: Path, f: Path | None = None) -> int:
    """Append the audits of a gated round to the ledger, once per round (keyed by the gate key)."""
    s = cand / "selection.json"
    k = cand / "gate-key"
    if not s.exists() or not k.exists():
        return 0
    sel, gk = json.loads(s.read_text()), k.read_text().strip()
    f = f or replay.state() / "audits.jsonl"
    if any(r.get("round") == gk for r in load(f)):
        return 0
    new = [r | {"round": gk} for r in outcomes(cand, sel)]
    if new:
        f.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
        fd = os.open(f, os.O_WRONLY | os.O_CREAT | os.O_APPEND, 0o600)
        with os.fdopen(fd, "a") as fh:
            fh.write("".join(json.dumps(r) + "\n" for r in new))
    return len(new)
