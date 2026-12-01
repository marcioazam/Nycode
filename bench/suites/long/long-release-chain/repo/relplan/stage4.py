"""Stage 4: the release plan of the whole repository."""

import json
from pathlib import Path

from relplan.stage1 import unreleased_level
from relplan.stage2 import propagate
from relplan.stage3 import bump


def plan(root="."):
    pkgs = {}
    for path in sorted(Path(root, "pkgs").glob("*/pkg.json")):
        meta = json.loads(path.read_text(encoding="utf-8"))
        meta["changelog"] = (path.parent / "CHANGELOG.md").read_text(encoding="utf-8")
        pkgs[meta["name"]] = meta
    versions = {n: m["version"] for n, m in pkgs.items()}
    levels = {n: unreleased_level(m["changelog"], m["version"]) for n, m in pkgs.items()}
    deps = {n: sorted(m.get("deps", {})) for n, m in pkgs.items()}
    private = {n for n, m in pkgs.items() if m.get("private")}
    final = propagate(levels, deps, private, versions)
    packages = {
        n: {"from": versions[n], "to": bump(versions[n], lvl), "level": lvl}
        for n, lvl in sorted(final.items())
        if lvl != "none"
    }
    pins = {}
    for name in packages:
        row = {d: "^" + packages[d]["to"] for d in deps[name] if d in packages}
        if row:
            pins[name] = dict(sorted(row.items()))
    return {"packages": packages, "pins": pins}
