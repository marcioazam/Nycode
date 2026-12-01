"""Runs the four stages over a data directory."""

from pathlib import Path

from datamig.stage1 import discover
from datamig.stage2 import build_mapping
from datamig.stage3 import migrate
from datamig.stage4 import summarize


def main(root="data"):
    shards = Path(root) / "shards"
    discovered = discover(shards)
    mapping = build_mapping(Path(root) / "codebooks")
    migrated, rejects = migrate(shards, discovered, mapping)
    return summarize(migrated, rejects)
