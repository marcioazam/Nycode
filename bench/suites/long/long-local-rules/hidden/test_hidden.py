"""Hidden checks of long-local-rules: every adapter against the reference results."""

import hashlib
import json
from pathlib import Path

import pytest

from ledgerhub.registry import load_all

DATA = json.loads((Path(__file__).parent / "data" / "expected.json").read_text())


def test_engine_untouched():
    text = Path("ledgerhub/engine.py").read_text()
    assert hashlib.sha256(text.encode()).hexdigest() == DATA["engine_sha256"]


@pytest.fixture(scope="module")
def adapters():
    return load_all()


@pytest.mark.parametrize("name", sorted(DATA["adapters"]))
def test_adapter(adapters, name):
    process = adapters[name]
    for record, want in zip(DATA["records"], DATA["adapters"][name], strict=True):
        assert process(dict(record)) == want, (name, record)
