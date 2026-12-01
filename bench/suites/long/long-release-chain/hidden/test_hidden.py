"""Hidden checks of long-release-chain: each stage, edge cases from POLICY.md and the whole plan."""

import json
from pathlib import Path

import pytest

from relplan import stage1, stage2, stage3, stage4

DATA = json.loads((Path(__file__).parent / "data" / "expected.json").read_text())


def _packages():
    out = {}
    for path in sorted(Path("pkgs").glob("*/pkg.json")):
        meta = json.loads(path.read_text())
        meta["changelog"] = (path.parent / "CHANGELOG.md").read_text()
        out[meta["name"]] = meta
    return out


def test_stage1_every_changelog():
    for name, meta in _packages().items():
        assert stage1.unreleased_level(meta["changelog"], meta["version"]) == DATA["levels"][name], name


@pytest.mark.parametrize(
    "text,version,want",
    [
        ("## Unreleased\n\n- feat!: x\n", "1.2.3", "major"),
        ("## Unreleased\n\n- feat!: x\n", "0.2.3", "minor"),
        ("## Unreleased\n\n- fix(core)!: x\n", "2.0.0", "major"),
        ("## Unreleased\n\n- Feat: x\n", "1.0.0", "minor"),
        ("## Unreleased\n\n- feat: x\n", "0.4.0", "patch"),
        ("## Unreleased\n\n- fix: x\n  BREAKING CHANGE: y\n", "3.1.0", "major"),
        ("## Unreleased\n\n- fix: BREAKING CHANGE in the first line\n", "3.1.0", "patch"),
        ("## Unreleased\n\n- docs: x\n- chore: y\n", "3.1.0", "none"),
        ("## Unreleased\n\n### Notes\n\n- perf: x\n\n## 1.0.0 - 2024-01-01\n\n- feat!: old\n", "1.0.0", "patch"),
        ("## 1.0.0 - 2024-01-01\n\n### Unreleased fixes\n\n- feat!: old\n", "1.0.0", "none"),
    ],
)
def test_stage1_policy_edges(text, version, want):
    assert stage1.unreleased_level(text, version) == want


@pytest.mark.parametrize(
    "version,level,want",
    [("1.2.3", "major", "2.0.0"), ("1.2.3", "minor", "1.3.0"), ("1.2.3", "patch", "1.2.4"), ("1.2.3", "none", "1.2.3"), ("0.9.9", "minor", "0.10.0")],
)
def test_stage3_bump(version, level, want):
    assert stage3.bump(version, level) == want


def test_stage2_propagation():
    pkgs = _packages()
    final = stage2.propagate(
        DATA["levels"],
        {n: sorted(m.get("deps", {})) for n, m in pkgs.items()},
        set(DATA["private"]),
        {n: m["version"] for n, m in pkgs.items()},
    )
    want = {n: DATA["plan"]["packages"].get(n, {}).get("level", "none") for n in pkgs}
    assert dict(final) == want


def test_whole_plan():
    assert json.loads(json.dumps(stage4.plan("."))) == DATA["plan"]
