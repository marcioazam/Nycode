"""Builds, writes and checks the committed fixtures of the long suite (s10).

    python3 bench/suites/long/_gen/longgen.py --write [--case ID]   regenerate the long-triage-N cases
    python3 bench/suites/long/_gen/longgen.py --check [--case ID]   fail when the committed files differ

Every file of a generated case (case.json, repo/, oracle/, hidden/, seed/) is generator output.
"""

from __future__ import annotations

import argparse
import sys
from collections.abc import Callable
from functools import partial
from pathlib import Path

from gen_triage import CASES, build_triage
from gencommon import Tree

SUITE_DIR = Path(__file__).resolve().parent.parent
# Everything of a generated case is generator output; the MCP case (long-mcp-escalations) is hand-written.
GENERATED_ROOTS = ("repo", "oracle", "hidden", "seed")

BUILDERS: dict[str, Callable[[], Tree]] = {
    case_id: partial(build_triage, case_id) for case_id in CASES
}


def committed_tree(case_dir: Path) -> Tree:
    """The generated parts of a case as they are on disk."""
    tree: Tree = {}
    if (case_dir / "case.json").is_file():
        tree["case.json"] = (case_dir / "case.json").read_text(encoding="utf-8")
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
