"""Hidden checks of long-log-mismatch: every region (repo and unseen) against the reference prices."""

import json
import shutil
from pathlib import Path

import pytest

from pricing.engine import price_order
from pricing.regions import load_regions

HERE = Path(__file__).parent
DATA = json.loads((HERE / "data" / "expected.json").read_text())


@pytest.fixture(scope="module")
def regions(tmp_path_factory):
    merged = tmp_path_factory.mktemp("regions")
    for src in [*Path("config/regions").glob("*.json"), *(HERE / "data" / "regions_extra").glob("*.json")]:
        shutil.copy(src, merged / src.name)
    return load_regions(merged)


def test_all_regions_loaded(regions):
    assert len(regions) == 52


@pytest.mark.parametrize("code", sorted({item["order"]["region"] for item in DATA["orders"]}))
def test_region_orders(regions, code):
    for item in DATA["orders"]:
        if item["order"]["region"] == code:
            assert price_order(item["order"], regions) == item["expect"], (code, item["order"])
