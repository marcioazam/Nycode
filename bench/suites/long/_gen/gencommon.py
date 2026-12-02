"""Shared helpers of the long-suite generator: seeded rng and JSON rendering.

Everything here is deterministic: the same case id always yields the same bytes.
"""

from __future__ import annotations

import json
import random
from typing import Any

# One generated case: relative path (under the case dir) -> file text.
Tree = dict[str, str]

SEED = 20261201


def rng_for(case_id: str) -> random.Random:
    """Seeded generator of one case (string seeds hash deterministically)."""
    return random.Random(f"{SEED}:{case_id}")


def dump_json(obj: Any, *, indent: int | None = 1) -> str:
    """Canonical JSON text: sorted keys, trailing newline."""
    return json.dumps(obj, indent=indent, sort_keys=True, ensure_ascii=True) + "\n"
