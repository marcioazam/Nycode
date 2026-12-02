"""One file per gated round in docs/bench/rounds/ (a new file per round: two PRs never edit the same one).

The record holds what the README and a reviewer need, and nothing local: no paths, no transcripts, no credentials.
"""

import json
from pathlib import Path
from typing import Any

from bench import gate
from bench.ledger import base as ledger

ROUNDS = Path("docs/bench/rounds")
VERDICT_KEYS = (
    "verdict", "look", "alpha", "n", "ci", "cost_ratio", "turns_ratio", "wall_ratio", "score",
    "task_regressions", "security_regressions", "excluded",
)  # fmt: skip
META_KEYS = ("arm", "arm_version", "model", "overlay_sha", "tier")


def record(cand: Path, pr: int, sha: str, date: str, base_sha: str | None) -> dict[str, Any]:  # fmt: skip
    v = json.loads((cand / "verdict.json").read_text())
    runs, meta = gate.load_round(cand)
    live = [r for r in runs if not r.get("source")]
    src = [r["source"] for r in runs if r.get("source")]
    return {
        "pr": pr, "sha": sha, "date": date, "base_git_sha": base_sha,
        **{k: v.get(k) for k in VERDICT_KEYS},
        **{k: meta.get(k) for k in META_KEYS},
        "runs_live": len(live),
        "runs_reused": {"base": src.count("base"), "cache": src.count("cache")},
        "spend_usd": round(sum(r.get("cost_usd") or 0.0 for r in live), 4),
        "tasks_live": sorted(ledger.measured(cand)),
    }  # fmt: skip


def write(repo: Path, rec: dict[str, Any]) -> Path:
    d = repo / ROUNDS
    d.mkdir(parents=True, exist_ok=True)
    f = d / f"{rec['date']}-pr{rec['pr']}-{rec['sha'][:12]}.json"
    f.write_text(json.dumps(rec, indent=1) + "\n")
    return f


def load(repo: Path) -> list[dict[str, Any]]:
    """Every round file, newest first (date, then PR number)."""
    d = repo / ROUNDS
    recs = (
        [json.loads(f.read_text()) for f in sorted(d.glob("*.json"))]
        if d.exists()
        else []
    )
    return sorted(recs, key=lambda r: (r["date"], r["pr"]), reverse=True)
