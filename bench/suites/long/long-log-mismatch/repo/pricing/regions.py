"""Region configuration loader."""

import json
from pathlib import Path


def load_regions(path):
    """Map region code -> {"tax_bp", "included", "scope", "currency"}."""
    regions = {}
    for file in sorted(Path(path).glob("*.json")):
        raw = json.loads(file.read_text(encoding="utf-8"))
        regions[raw["code"]] = {
            "tax_bp": int(raw.get("tax_rate_bp", 0)),
            "included": bool(raw.get("tax_included", False)),
            "scope": raw.get("rounding_scope", "order"),
            "currency": raw["currency"],
        }
    return regions
