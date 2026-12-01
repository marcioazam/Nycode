"""Rule engine shared by every adapter. Do not edit: adapters only choose parameters."""

from decimal import (
    ROUND_CEILING,
    ROUND_DOWN,
    ROUND_FLOOR,
    ROUND_HALF_EVEN,
    ROUND_HALF_UP,
    ROUND_UP,
    Decimal,
)

MODES = {
    "half_up": ROUND_HALF_UP,
    "half_even": ROUND_HALF_EVEN,
    "truncate": ROUND_DOWN,
    "away": ROUND_UP,
    "floor": ROUND_FLOOR,
    "ceiling": ROUND_CEILING,
}
REFUND_POLICIES = ("negate", "keep", "reject")
ZERO_POLICIES = ("keep", "drop")


def apply_rule(record, params):
    """Apply one adapter's parameters to a record; None means the record is dropped."""
    amount = Decimal(record["amount"])
    if record["kind"] == "refund":
        policy = params["refunds"]
        if policy == "reject":
            return None
        if policy == "negate":
            amount = -abs(amount)
    quantum = Decimal(1).scaleb(-params["scale"])
    out = amount.quantize(quantum, rounding=MODES[params["mode"]])
    if out == 0:
        if params["zero"] == "drop":
            return None
        out = abs(out)
    return {
        "id": params["prefix"] + record["id"],
        "amount": format(out, "f"),
        "kind": record["kind"],
    }
