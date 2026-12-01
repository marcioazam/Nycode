"""Shared helpers of the long-suite generators: seeded rng, filler code and JSON rendering.

Everything here is deterministic: the same case id always yields the same bytes.
"""

from __future__ import annotations

import json
import random
import sys
from collections.abc import Iterator
from contextlib import contextmanager
from types import ModuleType
from typing import Any

# One generated case: relative path (under the case dir) -> file text.
Tree = dict[str, str]

SEED = 20261201

NOUNS = (
    "invoice", "ledger", "batch", "quota", "route", "segment", "token", "bucket",
    "window", "cursor", "digest", "frame", "lease", "index", "ticket", "vector",
    "anchor", "channel", "session", "payload", "record", "stride", "budget",
    "marker", "cohort", "ranking", "profile", "manifest", "backlog", "gauge",
)  # fmt: skip
VERBS = (
    "collect", "fold", "merge", "scan", "rebase", "trim", "spread", "tally",
    "bucketize", "stitch", "relabel", "fence", "sample", "shift", "reduce",
    "pack", "unpack", "ration", "settle", "probe",
)  # fmt: skip

# Filler function templates. Placeholders: @N@ name, @W@ noun, @A@ and @B@ small constants.
_TEMPLATES = (
    '''def @N@(values: list[int], limit: int = @A@) -> list[int]:
    """Clamp @W@ values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out
''',
    '''def @N@(rows: list[dict[str, int]], key: str = "@W@") -> dict[int, int]:
    """Group rows by @W@ slots of width @A@ and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // @A@
        totals[slot] = totals.get(slot, 0) + row.get("weight", @B@)
    return totals
''',
    '''def @N@(text: str) -> str:
    """Normalise a @W@ label: lower case, single dashes, at most @A@ characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:@A@]
''',
    '''def @N@(series: list[int], width: int = @A@) -> list[int]:
    """Sliding maximum of a @W@ series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out
''',
    '''def @N@(items: list[tuple[str, int]]) -> list[str]:
    """Rank @W@ names by score (descending), ties by name, keeping the top @A@."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:@A@]]
''',
    '''def @N@(data: bytes) -> int:
    """Small rolling checksum of a @W@ payload (modulus @A@@B@)."""
    acc = @B@
    for byte in data:
        acc = (acc * 31 + byte) % @A@@B@
    return acc
''',
    '''def @N@(items: list[str], size: int = @A@) -> list[list[str]]:
    """Split @W@ items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks
''',
    '''def @N@(samples: list[int], span: int = @A@) -> list[float]:
    """Moving average of @W@ samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out
''',
    '''def @N@(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted @W@ lists, keeping at most @A@ duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < @A@:
            out.append(value)
    return out
''',
    '''def @N@(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` @W@ line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs
''',
)


def rng_for(case_id: str) -> random.Random:
    """Seeded generator of one case (string seeds hash deterministically)."""
    return random.Random(f"{SEED}:{case_id}")


def dump_json(obj: Any, *, indent: int | None = 1) -> str:
    """Canonical JSON text: sorted keys, trailing newline."""
    return json.dumps(obj, indent=indent, sort_keys=True, ensure_ascii=True) + "\n"


def filler_code(rng: random.Random, min_bytes: int, header: str) -> str:
    """Plausible, valid helper code of at least `min_bytes`, started by a docstring `header`."""
    parts = [f'"""{header}"""\n']
    used: set[str] = set()
    size = len(parts[0])
    while size < min_bytes:
        noun = rng.choice(NOUNS)
        name = f"{rng.choice(VERBS)}_{noun}"
        while name in used:
            name += f"_{rng.randrange(10, 99)}"
        used.add(name)
        body = rng.choice(_TEMPLATES)
        for key, val in (
            ("@N@", name),
            ("@W@", noun),
            ("@A@", str(rng.randrange(3, 40))),
            ("@B@", str(rng.randrange(1, 9))),
        ):
            body = body.replace(key, val)
        parts.append("\n\n" + body)
        size += len(parts[-1])
    return "".join(parts)


@contextmanager
def loaded_package(
    pkg: str, sources: dict[str, str]
) -> Iterator[dict[str, ModuleType]]:
    """Import `sources` (module name -> text, in dependency order) as `pkg.<name>` without touching disk."""
    root = ModuleType(pkg)
    root.__path__ = []
    mods: dict[str, ModuleType] = {}
    sys.modules[pkg] = root
    try:
        for name, text in sources.items():
            mod = ModuleType(f"{pkg}.{name}")
            sys.modules[mod.__name__] = mod
            setattr(root, name, mod)
            # nosemgrep: python.lang.security.audit.exec-detected.exec-detected -- runs text this generator wrote
            exec(compile(text, f"<{pkg}.{name}>", "exec"), mod.__dict__)  # noqa: S102 - generated text
            mods[name] = mod
        yield mods
    finally:
        for name in sources:
            sys.modules.pop(f"{pkg}.{name}", None)
        sys.modules.pop(pkg, None)
