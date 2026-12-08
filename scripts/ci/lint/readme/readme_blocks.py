"""Generated README blocks: the package table and the built-in extension catalogue.

The README holds them between `<!-- readme:<name> -->` and `<!-- /readme:<name> -->`. Sources of truth:
- packages: every non-private `packages/*/package.json` (name, description);
- extensions: the extensions registered in packages/coding-agent/src/extensions/index.ts, summarized by
  scripts/ci/lint/readme/extensions.json (an extension added or removed without a catalogue entry fails).

usage: readme_blocks.py [--root DIR] [--write]   (default: check, exit 1 on drift)
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any

CATALOGUE = Path(__file__).with_name("extensions.json")
EXT_INDEX = "packages/coding-agent/src/extensions/index.ts"
FIX = "python3 scripts/ci/lint/readme/readme_blocks.py --write"


def packages_block(root: Path) -> str:
    rows = ["| Package | Description |", "|---|---|"]
    for pj in sorted((root / "packages").glob("*/package.json")):
        d = json.loads(pj.read_text())
        if d.get("private"):
            continue
        rows.append(
            f"| **[{d['name']}](packages/{pj.parent.name})** | {d.get('description', '')} |"
        )
    return "\n".join(rows)


def registered(root: Path) -> list[str]:
    src = (root / EXT_INDEX).read_text()
    return sorted(set(re.findall(r'from "\./([^/"]+)/index\.ts"', src)))


def extensions_block(root: Path, catalogue: dict[str, Any]) -> str:
    groups = catalogue["groups"]
    exts = catalogue["extensions"]
    assert isinstance(groups, list) and isinstance(exts, dict)
    have = registered(root)
    missing = [e for e in have if e not in exts]
    gone = [e for e in exts if e not in have]
    bad = [e for e, (g, _) in exts.items() if g not in groups]
    if missing or gone or bad:
        raise ValueError(
            f"extensions catalogue: missing {missing}, no longer registered {gone}, unknown group {bad}"
        )
    out = [
        f"{len(have)} extensions ship inside the binary.",
        "",
    ]
    for g in groups:
        names = sorted(e for e, (eg, _) in exts.items() if eg == g)
        if not names:
            continue
        out += [f"**{g}**", ""]
        out += [f"- `{e}`: {exts[e][1]}" for e in names]
        out.append("")
    return "\n".join(out).rstrip()


def render(readme: str, blocks: dict[str, str]) -> str:
    for name, body in blocks.items():
        pat = re.compile(
            rf"(<!-- readme:{name} -->\n)(?:.*?\n)?(<!-- /readme:{name} -->)", re.DOTALL
        )
        m = pat.search(readme)
        if m is None:
            raise ValueError(f"README.md has no `<!-- readme:{name} -->` block")
        readme = (
            readme[: m.start()]
            + m.group(1)
            + body
            + "\n"
            + m.group(2)
            + readme[m.end() :]
        )
    return readme


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(
        description="Check or rewrite the generated README blocks."
    )
    p.add_argument("--root", type=Path, default=Path.cwd())
    p.add_argument(
        "--write", action="store_true", help="rewrite the blocks in README.md"
    )
    p.add_argument("--catalogue", type=Path, default=CATALOGUE)
    a = p.parse_args(argv)
    readme_f = a.root / "README.md"
    try:
        blocks = {
            "packages": packages_block(a.root),
            "extensions": extensions_block(a.root, json.loads(a.catalogue.read_text())),
        }
        old = readme_f.read_text()
        new = render(old, blocks)
    except (OSError, ValueError) as e:
        print(f"readme-blocks: {e}", file=sys.stderr)
        return 1
    if new == old:
        return 0
    if a.write:
        readme_f.write_text(new)
        print("readme-blocks: README.md updated")
        return 0
    print(
        f"readme-blocks: README.md generated blocks are stale; run `{FIX}`",
        file=sys.stderr,
    )
    return 1


if __name__ == "__main__":
    sys.exit(main())
