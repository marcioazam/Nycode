"""Hidden checks of long-shard-migration: each stage and the whole run against the reference."""

import hashlib
import json
from pathlib import Path

from datamig import run, stage1, stage2, stage3

DATA = json.loads((Path(__file__).parent / "data" / "expected.json").read_text())
SHARDS = Path("data/shards")
BOOKS = Path("data/codebooks")


def _sha(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True).encode()).hexdigest()


def test_stage1_units_and_counts():
    assert stage1.discover(SHARDS) == DATA["discovered"]


def test_stage2_mapping():
    mapping = json.loads(json.dumps(stage2.build_mapping(BOOKS)))
    for code, entries in DATA["mapping_sample"].items():
        assert mapping[code] == entries, code
    assert _sha(mapping) == DATA["mapping_sha256"]


def test_stage3_migrated_and_rejects():
    discovered = stage1.discover(SHARDS)
    mapping = stage2.build_mapping(BOOKS)
    migrated, rejects = stage3.migrate(SHARDS, discovered, mapping)
    assert len(migrated) == DATA["migrated_count"]
    assert json.loads(json.dumps(rejects)) == DATA["rejects"]
    assert _sha(json.loads(json.dumps(migrated))) == DATA["migrated_sha256"]


def test_whole_run():
    assert json.loads(json.dumps(run.main("data"))) == DATA["summary"]
