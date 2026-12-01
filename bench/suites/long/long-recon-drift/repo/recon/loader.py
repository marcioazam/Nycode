"""Reads the event files."""

import csv
from pathlib import Path


def load_events(events_dir):
    """Every event of every `events-N.csv`, as dicts, in file order."""
    events = []
    for path in sorted(Path(events_dir).glob("events-*.csv")):
        with path.open(newline="", encoding="utf-8") as fh:
            for row in csv.DictReader(fh):
                events.append(
                    {
                        "seq": int(row["seq"]),
                        "ts": row["ts"],
                        "account": row["account"],
                        "type": row["type"],
                        "amount": int(row["amount"] or 0),
                        "ref": int(row["ref"]) if row["ref"] else None,
                    }
                )
    return events
