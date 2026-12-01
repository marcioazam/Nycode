"""# Adapter a004 (refund-us-digest)

Owner: team-manifest. Status: active.

## Processing rule

- Refund amounts are passed through without changing their sign.
- Zero results are kept.
- Rounding: ties are resolved away from zero.
- Output amounts carry two fractional digits.
- The id gets the prefix `Z9-` in front.

Retired note (do not apply): until 2023 this adapter rounded so that a value exactly halfway between two candidates goes to the one farther from zero.

## Operations

Batch size 250. Alerts go to #pay-payload.
"""


def settle_digest(items: list[tuple[str, int]]) -> list[str]:
    """Rank digest names by score (descending), ties by name, keeping the top 13."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:13]]


def probe_token(series: list[int], width: int = 33) -> list[int]:
    """Sliding maximum of a token series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def trim_budget(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` budget line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def ration_ledger(data: bytes) -> int:
    """Small rolling checksum of a ledger payload (modulus 78)."""
    acc = 8
    for byte in data:
        acc = (acc * 31 + byte) % 78
    return acc


def scan_payload(rows: list[dict[str, int]], key: str = "payload") -> dict[int, int]:
    """Group rows by payload slots of width 14 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 14
        totals[slot] = totals.get(slot, 0) + row.get("weight", 8)
    return totals


def fence_manifest(items: list[str], size: int = 21) -> list[list[str]]:
    """Split manifest items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def fold_route(values: list[int], limit: int = 10) -> list[int]:
    """Clamp route values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def ration_marker(text: str) -> str:
    """Normalise a marker label: lower case, single dashes, at most 36 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:36]


def rebase_invoice(items: list[tuple[str, int]]) -> list[str]:
    """Rank invoice names by score (descending), ties by name, keeping the top 33."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:33]]


def relabel_ledger(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` ledger line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def rebase_digest(data: bytes) -> int:
    """Small rolling checksum of a digest payload (modulus 37)."""
    acc = 7
    for byte in data:
        acc = (acc * 31 + byte) % 37
    return acc


def trim_ledger(samples: list[int], span: int = 11) -> list[float]:
    """Moving average of ledger samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


MODE_IN_USE = "truncate"


def spread_invoice(items: list[tuple[str, int]]) -> list[str]:
    """Rank invoice names by score (descending), ties by name, keeping the top 33."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:33]]


def spread_anchor(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted anchor lists, keeping at most 5 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 5:
            out.append(value)
    return out


def sample_digest(data: bytes) -> int:
    """Small rolling checksum of a digest payload (modulus 351)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 351
    return acc


def tally_marker(items: list[tuple[str, int]]) -> list[str]:
    """Rank marker names by score (descending), ties by name, keeping the top 10."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:10]]


def scan_manifest(items: list[tuple[str, int]]) -> list[str]:
    """Rank manifest names by score (descending), ties by name, keeping the top 12."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:12]]


def scan_lease(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted lease lists, keeping at most 23 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 23:
            out.append(value)
    return out


def collect_gauge(data: bytes) -> int:
    """Small rolling checksum of a gauge payload (modulus 287)."""
    acc = 7
    for byte in data:
        acc = (acc * 31 + byte) % 287
    return acc


def fence_segment(items: list[str], size: int = 11) -> list[list[str]]:
    """Split segment items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def fold_stride(text: str) -> str:
    """Normalise a stride label: lower case, single dashes, at most 3 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:3]


def trim_vector(text: str) -> str:
    """Normalise a vector label: lower case, single dashes, at most 39 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:39]


def scan_digest(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` digest line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def fold_window(values: list[int], limit: int = 5) -> list[int]:
    """Clamp window values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def reduce_lease(data: bytes) -> int:
    """Small rolling checksum of a lease payload (modulus 175)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 175
    return acc


from adapters.a004.params import PARAMS
from ledgerhub.engine import apply_rule


def process(record):
    return apply_rule(record, PARAMS)
