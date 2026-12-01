"""Stage 1: the release level one CHANGELOG asks for."""

import re

ENTRY = re.compile(r"^- (?P<type>[A-Za-z]+)(?:\([^)]*\))?(?P<bang>!)?:")
LEVELS = ("none", "patch", "minor", "major")


def _unreleased(text):
    out = []
    inside = False
    for line in text.splitlines():
        if line.startswith("## "):
            inside = line.strip() == "## Unreleased"
            continue
        if inside:
            out.append(line)
    return "\n".join(out)


def unreleased_level(changelog_text, version):
    """Level (none, patch, minor or major) that the Unreleased section asks for, given the current version."""
    zero = version.startswith("0.")
    entries = []
    for line in _unreleased(changelog_text).splitlines():
        match = ENTRY.match(line)
        if match:
            entries.append([match["type"].lower(), bool(match["bang"])])
        elif line.startswith("  ") and "BREAKING CHANGE" in line and entries:
            entries[-1][1] = True
    level = 0
    for kind, breaking in entries:
        if breaking:
            asked = 2 if zero else 3
        elif kind == "feat":
            asked = 1 if zero else 2
        elif kind in ("fix", "perf", "revert"):
            asked = 1
        else:
            asked = 0
        level = max(level, asked)
    return LEVELS[level]
