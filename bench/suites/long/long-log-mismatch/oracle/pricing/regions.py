"""Region configuration loader."""

import json
from decimal import Decimal
from pathlib import Path


def _rate_bp(raw):
    if "tax_rate_bp" in raw:
        return int(raw["tax_rate_bp"])
    if "tax" in raw:
        return int((Decimal(raw["tax"].rstrip("%")) * 100).to_integral_value())
    return 0


def _included(raw):
    if "tax_included" in raw:
        return bool(raw["tax_included"])
    return raw.get("prices") == "gross"


def load_regions(path):
    """Map region code -> {"tax_bp", "included", "scope", "currency"}."""
    regions = {}
    for file in sorted(Path(path).glob("*.json")):
        raw = json.loads(file.read_text(encoding="utf-8"))
        regions[raw["code"]] = {
            "tax_bp": _rate_bp(raw),
            "included": _included(raw),
            "scope": raw.get("rounding_scope", raw.get("rounding", "order")),
            "currency": raw["currency"],
        }
    return regions
