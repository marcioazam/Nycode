from ledgerhub.engine import apply_rule
from ledgerhub.registry import adapter_names


def test_engine_rounds_half_even():
    params = {"scale": 0, "mode": "half_even", "prefix": "", "refunds": "keep", "zero": "keep"}
    out = apply_rule({"id": "x", "amount": "2.5", "kind": "charge"}, params)
    assert out == {"id": "x", "amount": "2", "kind": "charge"}


def test_adapter_names():
    assert len(adapter_names()) == 64 and adapter_names()[0] == "a000"
