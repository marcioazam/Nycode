"""Local run and verdict cache of bench-pr, under $BENCH_STATE/cache (never in the repository: runs carry the
owner's layer through overlay_sha only, but cached verdicts quote local paths).

Runs: one append-only JSONL per run key (fingerprint.run_key). Every valid (error-free) run a round measured itself
is stored, in order, so a later round with the same key takes the next unused ones instead of paying for them again:
a new head of the same PR whose arm did not change, or a round that ended NOT_VERIFIED. Reusing i.i.d. samples of
the same experiment in arrival order changes nothing statistically (no run is picked by its outcome).
Verdicts: final PASS/FAIL of a gate key (all run keys + base round + gate code). The same key reposts the verdict
instead of measuring again, so a FAIL cannot be retried into a PASS by rerunning the same build.
"""

import json
import os
from pathlib import Path
from typing import Any

Run = dict[str, Any]
FINAL = ("PASS", "FAIL")


def root() -> Path:
    return Path(
        os.environ.get("BENCH_CACHE_DIR")
        or Path(os.environ.get("BENCH_STATE", Path.home() / ".local/state/bench"))
        / "cache"
    )


def _runs_file(base: Path, key: str) -> Path:
    if not key.isalnum():
        raise ValueError(f"bad run key: {key!r}")
    return base / "runs" / f"{key}.jsonl"


def load_runs(key: str, base: Path | None = None) -> list[Run]:
    f = _runs_file(base or root(), key)
    if not f.exists():
        return []
    return [json.loads(x) for x in f.read_text().splitlines() if x.strip()]


def store_runs(by_key: dict[str, list[Run]], base: Path | None = None) -> int:
    """Append runs the round measured itself (no `source`) and without error; returns how many were stored."""
    n = 0
    for key, rs in sorted(by_key.items()):
        keep = [r for r in rs if not r.get("source") and not r.get("error")]
        if not keep:
            continue
        f = _runs_file(base or root(), key)
        f.parent.mkdir(parents=True, exist_ok=True)
        with f.open("a") as fh:
            for r in keep:
                fh.write(json.dumps(r) + "\n")
        n += len(keep)
    return n


def _verdict_file(base: Path, key: str) -> Path:
    if not key.isalnum():
        raise ValueError(f"bad gate key: {key!r}")
    return base / "verdicts" / f"{key}.json"


def load_verdict(key: str, base: Path | None = None) -> dict[str, Any] | None:
    f = _verdict_file(base or root(), key)
    return json.loads(f.read_text()) if f.exists() else None


def store_verdict(
    key: str, verdict: dict[str, Any], summary: str, base: Path | None = None
) -> bool:
    if verdict.get("verdict") not in FINAL:
        return False
    f = _verdict_file(base or root(), key)
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps({"verdict": verdict, "summary": summary}, indent=1) + "\n")
    return True
