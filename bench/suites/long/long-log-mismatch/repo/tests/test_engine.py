from pricing.engine import price_order


def test_plain_order():
    regions = {"R": {"tax_bp": 1000, "included": False, "scope": "order", "currency": "EUR"}}
    order = {"id": "o", "region": "R", "lines": [{"qty": 2, "unit_minor": 500}]}
    assert price_order(order, regions) == {"net": 1000, "tax": 100, "total": 1100}
