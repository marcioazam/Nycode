"""Repository harness pointers: a rule in `.nycode/rules/` reaches the model only through a link in AGENTS.md.

Nycode attaches path-scoped rules only from `.claude/rules/`, which this repository does not have (ADR-0021), so a rule
that AGENTS.md does not link is never read; a link to a moved or deleted file sends the agent to nothing.
"""

import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
# Markdown link targets without the anchor: `[x](path#anchor)` -> `path`; `(#anchor)` alone does not match.
LINK_RE = re.compile(r"\]\(([^)\s#]+)(?:#[^)\s]*)?\)")


def links(text: str) -> set[str]:
    return {m.group(1) for m in LINK_RE.finditer(text)}


class HarnessPointers(unittest.TestCase):
    def setUp(self) -> None:
        self.links = links((ROOT / "AGENTS.md").read_text(encoding="utf-8"))

    def test_link_parser_drops_anchors_and_bare_anchors(self) -> None:
        self.assertEqual(
            links(
                "[a](CONTRIBUTING.md#deps) [b](#top) [c](docs/x.md) [d](https://e.invalid/f)"
            ),
            {"CONTRIBUTING.md", "docs/x.md", "https://e.invalid/f"},
        )

    def test_every_repo_rule_is_linked_from_agents_md(self) -> None:
        rules = sorted(
            p.relative_to(ROOT).as_posix()
            for p in (ROOT / ".nycode" / "rules").glob("*.md")
        )
        self.assertEqual(
            [r for r in rules if r not in self.links],
            [],
            "link each rule from AGENTS.md (Area guides): Nycode never loads .nycode/rules/ on its own",
        )

    def test_relative_links_in_agents_md_resolve(self) -> None:
        local = [link for link in self.links if "://" not in link]
        self.assertTrue(local)
        self.assertEqual(
            sorted(link for link in local if not (ROOT / link).exists()),
            [],
            "AGENTS.md links to missing files: point them at the new path or drop the line",
        )


if __name__ == "__main__":
    unittest.main()
