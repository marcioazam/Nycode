"""Stage 3: convert v1 records to v2 and reject what cannot be migrated."""

import json
from decimal import Decimal
from pathlib import Path


def migrate(shards_dir, discovered, mapping):
    """Return (migrated, rejects), both sorted by id."""
    latest = {}
    rejects = []
    for path in sorted(Path(shards_dir).glob("s*.jsonl")):
        with path.open(encoding="utf-8") as fh:
            fh.readline()
            for line in fh:
                if not line.strip():
                    continue
                rec = json.loads(line)
                if rec["id"] in latest:
                    rejects.append({"id": rec["id"], "shard": latest[rec["id"]][0], "reason": "duplicate"})
                latest[rec["id"]] = (path.stem, rec)
    migrated = []
    for rid, (shard, rec) in latest.items():
        if discovered[shard]["unit"] == "cents":
            cents = int(rec["amt"])
        else:
            cents = int((Decimal(rec["amt"]) * 100).to_integral_value())
        day = rec["ts"][:10]
        applicable = [sku for start, sku in mapping.get(rec["code"], []) if start <= day]
        if not applicable:
            rejects.append({"id": rid, "shard": shard, "reason": "unknown_code"})
        elif applicable[-1] is None:
            rejects.append({"id": rid, "shard": shard, "reason": "retired"})
        else:
            migrated.append(
                {"id": rid, "ts": rec["ts"], "sku": applicable[-1], "amount_cents": cents, "qty": rec["qty"], "shard": shard}
            )
    migrated.sort(key=lambda r: r["id"])
    rejects.sort(key=lambda r: (r["id"], r["shard"], r["reason"]))
    return migrated, rejects
