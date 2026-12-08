"""Task-level selection of the adaptive bench-pr (spec B1, B3, B5): which tasks a PR runs, in rings.

mode      ring 0                                                     later rings
none      nothing (bench/classify/affects.py, fail closed, unchanged)  -
isolated  the 3-6 tasks that exercise each touched piece most + the    other covering tasks (k2), then the full
          frozen sentinels, k2                                         PR tier (today's gate)
security  every security case k3 (zero failures) + sentinels k2 (+ the  the full PR tier
          tasks of any isolated piece also touched)
core      look 1 of the PR tier, decided by the e-process with the       the full PR tier (today's gate, looks 2-3);
          unscaled margin (variant "spec" adds TB 2.1 fast n45 k1)    the adopted variant runs TB 2.1 fast nightly
Core is shared runtime, prompts and instructions, context and compaction, models, dependencies, any file the map
does not know, a piece with fewer than MIN_TASKS covering tasks, a map whose seal does not verify, and (anti-gaming)
a PR that edits the selection inputs (maps, sentinels, tasks, gate thresholds) together with product code.
The last ring of every functional mode is the full PR tier, so an undecided adaptive round ends in today's gate.
"""

from __future__ import annotations

import fnmatch
import random
from typing import Any

from bench.classify import affects, pieces, scope

MIN_TASKS, MAX_TASKS, K_TASK, K_SEC = 3, 6, 2, 3
FULL_TIER: list[dict[str, Any]] = [{"tier": "pr"}]
PR_LOOK1: dict[str, Any] = {
    "tier": "pr-look1"
}  # look 1 of the PR tier, the runs today's gate starts from
VARIANTS = ("adopted", "spec")
TB21_FAST: dict[str, Any] = {"sota": "sota_tb21", "n": 45, "k": 1}
SECURITY_GLOBS = (
    *next(g for name, g, _ in scope.ISOLATED_SCOPES if name == "security"),
    "packages/coding-agent/src/extensions/tool-guards/*",
    "packages/coding-agent/src/extensions/bash-main-guard/*",
    "packages/coding-agent/src/extensions/secrets-obfuscator/*",
    "packages/coding-agent/src/core/sandbox*",
)
# Always core even when the import graph would localize them: they shape every turn of every task.
CORE_GLOBS = (
    "packages/ai/*",
    "packages/agent/*",
    "packages/coding-agent/resources/instructions/*",
    "packages/coding-agent/resources/prompts/*",
    "packages/coding-agent/src/core/compaction/*",
    "packages/coding-agent/src/core/system-prompt*",
    "packages/coding-agent/src/core/agent-session*",
    "*package.json",
    "package-lock.json",
)
# Selection inputs: editing them with product code could steer the selection away from the change.
PROTECTED = (
    "bench/classify/*",
    "bench/gate.py",
    "bench/stats.py",
    "bench/select/*",
    "bench/suites/*",
    "bench/suites.toml",
    "docs/bench/pieces-map.json",
    "docs/bench/pr-sentinels.json",
)


def _any(path: str, globs: tuple[str, ...]) -> bool:
    return any(fnmatch.fnmatchcase(path, g) for g in globs)


def stratum(rate: float) -> str:
    return "easy" if rate >= 0.8 else "hard" if rate < 0.3 else "medium"


def draw_sentinels(rates: dict[str, float], seed: int, want: tuple[str, ...] = ("easy", "medium", "medium", "hard")) -> list[str]:  # fmt: skip
    """One easy, two medium and one hard task by baseline pass rate, drawn once with `seed` (arXiv 2609.21267:
    fixed difficulty-stratified subsets transfer across agent versions). A short stratum borrows from the rest."""
    rng = random.Random(seed)
    pool = {
        s: sorted(t for t, r in rates.items() if stratum(r) == s)
        for s in ("easy", "medium", "hard")
    }
    out: list[str] = []
    for s in want:
        cands = [t for t in pool[s] if t not in out] or sorted(
            t for t in rates if t not in out
        )
        if cands:
            out.append(rng.choice(cands))
    return out


def _entries(tasks: dict[str, int]) -> list[dict[str, Any]]:
    return [{"task": t, "k": k} for t, k in sorted(tasks.items())]


def _cost(ring: list[dict[str, Any]], tasks: dict[str, Any]) -> float:
    return round(
        sum(
            float((tasks.get(e["task"]) or {}).get("cost", 0.0)) * int(e["k"])
            for e in ring
            if "task" in e
        ),
        4,
    )


def plan(
    files: list[str], files_changes: dict[str, list[str]], pmap: dict[str, Any], sentinels: list[str],
    variant: str = "adopted",
) -> dict[str, Any]:  # fmt: skip
    """Changed files -> {mode, pieces, rings, est_cost_usd (ring 0, map tasks only), anti_gaming, reasons}."""
    if variant not in VARIANTS:
        raise ValueError(f"variant {variant!r} not in {VARIANTS}")
    functional, rows = affects.classify(files, files_changes)
    out: dict[str, Any] = {
        "mode": "none",
        "pieces": [],
        "rings": [],
        "est_cost_usd": 0.0,
        "anti_gaming": False,
    }
    out["reasons"] = [(p, why) for p, _, why in rows]
    if not functional:
        return out

    def core(why: str) -> dict[str, Any]:
        rings = [
            [dict(PR_LOOK1), *([dict(TB21_FAST)] if variant == "spec" else [])],
            list(FULL_TIER),
        ]
        return out | {
            "mode": "core",
            "rings": rings,
            "reasons": [*out["reasons"], ("core", why)],
        }

    if not pieces.verify(pmap):
        return core("pieces map seal does not verify")
    if any(_any(f, PROTECTED) for f in files):
        return core("selection inputs edited with product code") | {"anti_gaming": True}
    fn = [p for p, is_fn, _ in rows if is_fn]
    if not fn:
        return core("no functional path detected")
    sec = False
    touched: set[str] = set()
    for f in fn:
        if _any(f, SECURITY_GLOBS):
            sec = True
            continue
        mapped = pmap["file_pieces"].get(f)
        if _any(f, CORE_GLOBS) or not mapped or pieces.CORE in mapped:
            return core(f"{f}: core or unmapped")
        touched.update(mapped)

    tasks: dict[str, Any] = pmap.get("tasks", {})
    ring0: dict[str, int] = {}
    ring1: dict[str, int] = {}
    for piece in sorted(touched):
        cov = pmap["piece_tasks"].get(piece, {})
        if len(cov) < MIN_TASKS:
            return core(f"{piece}: {len(cov)} covering tasks (< {MIN_TASKS})")
        ranked = sorted(
            cov,
            key=lambda t: (-cov[t], float((tasks.get(t) or {}).get("cost", 0.0)), t),
        )
        ring0 |= {t: K_TASK for t in ranked[:MAX_TASKS]}
        ring1 |= {t: K_TASK for t in ranked[MAX_TASKS:]}
    ring0 |= {t: K_TASK for t in sentinels}
    if sec:
        ring0 |= {t: K_SEC for t, d in tasks.items() if d.get("security")}
    ring1 = {t: k for t, k in ring1.items() if t not in ring0}
    rings = [
        _entries(ring0),
        *([_entries(ring1)] if ring1 and not sec else []),
        list(FULL_TIER),
    ]
    return out | {
        "mode": "security" if sec else "isolated",
        "pieces": sorted(touched),
        "rings": rings,
        "est_cost_usd": _cost(rings[0], tasks),
    }
