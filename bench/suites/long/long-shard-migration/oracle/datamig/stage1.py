"""Stage 1: read every shard header."""

import json
from pathlib import Path


def discover(shards_dir):
    """Map shard name -> {"unit": "units" | "cents", "count": number of data records}."""
    out = {}
    for path in sorted(Path(shards_dir).glob("s*.jsonl")):
        with path.open(encoding="utf-8") as fh:
            header = json.loads(fh.readline())
            count = sum(1 for line in fh if line.strip())
        out[path.stem] = {"unit": header["_unit"], "count": count}
    return out
