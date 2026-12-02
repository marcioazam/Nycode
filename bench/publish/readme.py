"""Generated blocks of README.md, between `<!-- bench:NAME -->` and `<!-- /bench:NAME -->`.

`render` rewrites them from docs/bench (baseline-main and the latest round in rounds/); `check` reports a README that drifted from the
data, like `generate-coding-agent-install-lock.mjs --check`. Every number says what it estimates and carries a 90%
interval: accuracy on this fixed task set, not general accuracy (NIST AI 800-3).
"""

import random
import re
import statistics
from pathlib import Path
from typing import Any

from bench import gate, stats
from bench.publish import rounds

README = Path("README.md")
BASE = Path("docs/bench/baseline-main")
BOOT, SEED = 2000, 0


def task_ci(runs: list[dict[str, Any]], conf: float = 0.90) -> tuple[float, float, float, int]:  # fmt: skip
    """Mean per-task pass rate and its percentile interval over a task bootstrap (fixed seed: the output is stable)."""
    rates = [t["rate"] for t in stats._per_task(runs).values()]
    rng = random.Random(SEED)
    boot = sorted(
        statistics.fmean(rng.choices(rates, k=len(rates))) for _ in range(BOOT)
    )
    lo, hi = boot[int(BOOT * (1 - conf) / 2)], boot[int(BOOT * (1 + conf) / 2) - 1]
    return statistics.fmean(rates), lo, hi, len(rates)


def base_block(repo: Path) -> str:
    runs, meta = gate.load_round(repo / BASE)
    mean, lo, hi, n = task_ci(runs)
    ok = sum(r["passed"] for r in runs)
    cost = sum(r.get("cost_usd") or 0.0 for r in runs)
    upd = len(meta.get("tasks_updated", {}))
    return (
        f"- **Current `main` baseline ({meta['started'][:10]}, nycode {meta.get('arm_version')}, "
        f"`{meta['git_sha'][:7]}`):** {ok} of {len(runs)} runs pass; mean per-task pass rate "
        f"{mean * 100:.1f}% (90% interval {lo * 100:.1f}% to {hi * 100:.1f}%, task bootstrap) on {n} tasks, "
        f"US$ {cost:.2f} in total. It estimates accuracy on this fixed task set, not general accuracy. "
        + (f"{upd} tasks were re-measured by later pull requests. " if upd else "")
        + "The `bench-pr` gate compares every pull request against it."
    )


def _ci(r: dict[str, Any]) -> str:
    ci, a = r.get("ci"), r.get("alpha")
    if not ci or a is None:
        return "n/a"
    return f"{ci[0] * 100:+.1f} to {ci[1] * 100:+.1f} pp ({round((1 - a) * 100, 1):g}%)"


def _x(v: float | None, nd: int) -> str:
    return "n/a" if v is None else f"{v:.{nd}f}x"


def rounds_block(repo: Path) -> str:
    """The latest round only: the README shows the current state of main, the history stays in docs/bench/rounds."""
    recs = rounds.load(repo)[:1]
    if not recs:
        return "No round recorded by `bench-pr` yet."
    rows = [
        "| PR | Head | Date | Verdict | Accuracy vs base (interval) | Cost vs base | Turns vs base | Look | Runs live / reused | Spend |",
        "|---|---|---|---|---|---|---|---|---|---|",
    ]  # fmt: skip
    for r in recs:
        reused = sum(r["runs_reused"].values())
        rows.append(
            f"| #{r['pr']} | `{r['sha'][:7]}` | {r['date']} | {r['verdict']} | {_ci(r)} | {_x(r['cost_ratio'], 3)} "
            f"| {_x(r['turns_ratio'], 2)} | {r.get('look') or '-'} | {r['runs_live']} / {reused} | US$ {r['spend_usd']:.2f} |"
        )  # fmt: skip
    return "\n".join(rows)


BLOCKS = {"base": base_block, "rounds": rounds_block}


def _span(name: str) -> re.Pattern[str]:
    return re.compile(
        rf"(<!-- bench:{name} -->\n).*?(\n<!-- /bench:{name} -->)", re.DOTALL
    )


def render(text: str, repo: Path) -> str:
    for name, fn in BLOCKS.items():
        m = _span(name).search(text)
        if m is None:
            raise ValueError(f"README.md has no <!-- bench:{name} --> block")
        text = text[: m.end(1)] + fn(repo) + text[m.start(2) :]
    return text


def write(repo: Path) -> bool:
    f = repo / README
    old = f.read_text()
    new = render(old, repo)
    if new != old:
        f.write_text(new)
    return new != old


def check(repo: Path) -> list[str]:
    """Names of the blocks whose text differs from the data."""
    text = (repo / README).read_text()
    new = render(text, repo)

    def body(t: str, n: str) -> str:
        m = _span(n).search(t)
        return m.group(0) if m else ""

    return [n for n in BLOCKS if body(text, n) != body(new, n)]
