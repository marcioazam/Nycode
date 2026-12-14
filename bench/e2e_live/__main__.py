"""CLI: NYCODE_E2E_LIVE=1 python3 -m bench.e2e_live --budget-usd 2 [--model M] [--out DIR] [--dry-run]."""

from __future__ import annotations

import argparse
import math
import os
import sys
from pathlib import Path

from bench.e2e_live.runner import DEFAULT_OUT, MAX_BUDGET_USD, run_all, write_report
from bench.e2e_live.smokes import PINNED_MODEL, SMOKES


def _budget(text: str) -> float:
    try:
        value = float(text)
    except ValueError as exc:
        raise argparse.ArgumentTypeError(f"not a number: {text!r}") from exc
    if not math.isfinite(value) or value <= 0 or value > MAX_BUDGET_USD:
        raise argparse.ArgumentTypeError(
            f"must be > 0 and <= {MAX_BUDGET_USD:g} USD, got {text}"
        )
    return value


def main(argv: list[str] | None = None) -> int:
    if os.environ.get("NYCODE_E2E_LIVE") != "1":
        print(
            "bench.e2e_live spends real tokens: set NYCODE_E2E_LIVE=1 to run it (opt-in, never in CI)",
            file=sys.stderr,
        )
        return 2
    parser = argparse.ArgumentParser(
        prog="python3 -m bench.e2e_live", description=__doc__
    )
    parser.add_argument(
        "--budget-usd",
        type=_budget,
        required=True,
        help=f"hard cap, max {MAX_BUDGET_USD:g} USD",
    )
    parser.add_argument(
        "--model",
        default=PINNED_MODEL,
        help="overrides the pinned model; the report records it",
    )
    parser.add_argument(
        "--out", type=Path, default=DEFAULT_OUT, help="directory of the JSON report"
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="list the smokes and the budget, call nothing",
    )
    try:
        args = parser.parse_args(argv)
    except (
        SystemExit
    ) as exc:  # argparse already printed the reason; its code for a bad argument is 2
        return int(exc.code) if isinstance(exc.code, int) else 2
    budget: float = args.budget_usd
    model: str = args.model
    print(
        f"model {model}{'' if model == PINNED_MODEL else ' (OVERRIDE of ' + PINNED_MODEL + ')'}, budget {budget:g} USD"
    )
    if args.dry_run:
        for smoke in SMOKES:
            print(f"  would run {smoke.name} ({len(smoke.steps)} step(s))")
        print(f"dry run: {len(SMOKES)} smokes, nothing called, nothing spent")
        return 0
    results = run_all(model, budget)
    path = write_report(args.out, model, model != PINNED_MODEL, budget, results)
    for r in results:
        cost = "n/a" if r.cost_usd is None else f"{r.cost_usd:.4f}"
        print(
            f"  {r.status:7} {r.name:17} {r.seconds:6.1f}s  ${cost}  {r.reason}".rstrip()
        )
    total = sum(r.cost_usd or 0.0 for r in results)
    print(f"total ${total:.4f} of ${budget:g}; report {path}")
    return 0 if all(r.ok for r in results) else 1


if __name__ == "__main__":
    raise SystemExit(main())
