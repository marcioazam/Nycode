"""Order pricing."""


def _div_half_up(num, den):
    return (2 * num + den) // (2 * den)


def _tax_inside(total, bp):
    return _div_half_up(total * bp, 10000 + bp)


def price_order(order, regions):
    """Return {"net", "tax", "total"} in minor units of the region currency."""
    region = regions[order["region"]]
    bp = region["tax_bp"]
    totals = [line["qty"] * line["unit_minor"] for line in order["lines"]]
    whole = sum(totals)
    if region["included"]:
        tax = sum(_tax_inside(t, bp) for t in totals) if region["scope"] == "line" else _tax_inside(whole, bp)
        return {"net": whole - tax, "tax": tax, "total": whole}
    if region["scope"] == "line":
        tax = sum(_div_half_up(t * bp, 10000) for t in totals)
    else:
        tax = _div_half_up(whole * bp, 10000)
    return {"net": whole, "tax": tax, "total": whole + tax}
