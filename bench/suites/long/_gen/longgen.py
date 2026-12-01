"""Builds, writes and checks the committed fixtures of the long suite (s10).

    python3 bench/suites/long/_gen/longgen.py --write [--case ID]   regenerate repo/, oracle/ and hidden/data/
    python3 bench/suites/long/_gen/longgen.py --check [--case ID]   fail when the committed files differ

A case directory holds generated parts (repo/, oracle/, hidden/data/) and hand-written parts (case.json,
hidden/test_*.py). Only the generated parts are written or compared here.
"""

from __future__ import annotations

import argparse
import sys
from collections.abc import Callable
from pathlib import Path

from gen_bugs import build_log_mismatch, build_recon_drift
from gen_migrate import build_release_chain, build_shard_migration
from gen_rules import build_contract_clauses, build_local_rules
from gen_sweep import build_api_sweep
from gencommon import Tree

SUITE_DIR = Path(__file__).resolve().parent.parent
GENERATED_ROOTS = ("repo", "oracle", "hidden/data")

BUILDERS: dict[str, Callable[[], Tree]] = {
    "long-local-rules": build_local_rules,
    "long-contract-clauses": build_contract_clauses,
    "long-shard-migration": build_shard_migration,
    "long-release-chain": build_release_chain,
    "long-log-mismatch": build_log_mismatch,
    "long-recon-drift": build_recon_drift,
    "long-api-sweep": build_api_sweep,
}


def committed_tree(case_dir: Path) -> Tree:
    """The generated parts of a case as they are on disk."""
    tree: Tree = {}
    for root in GENERATED_ROOTS:
        base = case_dir / root
        if base.is_dir():
            for path in sorted(base.rglob("*")):
                if path.is_file() and "__pycache__" not in path.parts:
                    tree[path.relative_to(case_dir).as_posix()] = path.read_text(
                        encoding="utf-8"
                    )
    return tree


def diff(case_id: str, suite_dir: Path = SUITE_DIR) -> list[str]:
    """Differences between the generator output and the committed files of one case."""
    want = BUILDERS[case_id]()
    have = committed_tree(suite_dir / case_id)
    problems = [f"{case_id}: missing {p}" for p in sorted(want.keys() - have.keys())]
    problems += [
        f"{case_id}: unexpected {p}" for p in sorted(have.keys() - want.keys())
    ]
    problems += [
        f"{case_id}: differs {p}"
        for p in sorted(want.keys() & have.keys())
        if want[p] != have[p]
    ]
    return problems


def write(case_id: str, suite_dir: Path = SUITE_DIR) -> int:
    """Rewrite the generated parts of one case; returns the number of files written."""
    case_dir = suite_dir / case_id
    for stale in sorted(committed_tree(case_dir)):
        (case_dir / stale).unlink()
    tree = BUILDERS[case_id]()
    for rel, text in tree.items():
        path = case_dir / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")
    return len(tree)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    mode = ap.add_mutually_exclusive_group(required=True)
    mode.add_argument("--write", action="store_true")
    mode.add_argument("--check", action="store_true")
    ap.add_argument("--case", choices=sorted(BUILDERS))
    args = ap.parse_args(argv)
    ids = [args.case] if args.case else sorted(BUILDERS)
    if args.write:
        for case_id in ids:
            print(f"{case_id}: wrote {write(case_id)} files")
        return 0
    problems = [p for case_id in ids for p in diff(case_id)]
    for p in problems:
        print(f"PROBLEM: {p}", file=sys.stderr)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
