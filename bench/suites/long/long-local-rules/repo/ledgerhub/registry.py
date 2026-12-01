"""Loads the `process` function of every adapter by name."""

import importlib

ADAPTER_COUNT = 64


def adapter_names():
    return [f"a{i:03d}" for i in range(ADAPTER_COUNT)]


def load_all():
    """Map adapter name -> process function."""
    return {name: importlib.import_module(f"adapters.{name}.impl").process for name in adapter_names()}
