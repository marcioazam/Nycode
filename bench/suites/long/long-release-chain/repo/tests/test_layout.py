from pathlib import Path


def test_packages_present():
    assert len(list(Path("pkgs").glob("*/pkg.json"))) == 56
