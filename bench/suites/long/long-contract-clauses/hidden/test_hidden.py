"""Hidden checks of long-contract-clauses: every plugin against the reference violations."""

import hashlib
import importlib
import json
from pathlib import Path

import pytest

DATA = json.loads((Path(__file__).parent / "data" / "expected.json").read_text())


def test_engine_untouched():
    text = Path("plugkit/clauses.py").read_text()
    assert hashlib.sha256(text.encode()).hexdigest() == DATA["clauses_sha256"]


@pytest.mark.parametrize("name", sorted(DATA["plugins"]))
def test_plugin(name):
    validate = importlib.import_module(f"plugins.{name}.impl").validate  # nosemgrep
    for case in DATA["plugins"][name]:
        assert validate(dict(case["record"])) == case["violations"], (name, case["record"])
