"""# Adapter a021 (ledger-ch-ranking)

Owner: team-window. Status: active.

## Processing rule

This adapter works like `a007` (read the rule at the top of that adapter's impl.py), with these differences only:

- Rounding: values are rounded toward negative infinity.
- No prefix is added to ids.

## Operations

Batch size 500. Alerts go to #pay-token.
"""


def fold_digest(samples: list[int], span: int = 6) -> list[float]:
    """Moving average of digest samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def tally_marker(data: bytes) -> int:
    """Small rolling checksum of a marker payload (modulus 32)."""
    acc = 2
    for byte in data:
        acc = (acc * 31 + byte) % 32
    return acc


def tally_index(data: bytes) -> int:
    """Small rolling checksum of a index payload (modulus 335)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 335
    return acc


def rebase_profile(items: list[tuple[str, int]]) -> list[str]:
    """Rank profile names by score (descending), ties by name, keeping the top 16."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:16]]


def scan_marker(items: list[str], size: int = 31) -> list[list[str]]:
    """Split marker items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def stitch_marker(values: list[int], limit: int = 21) -> list[int]:
    """Clamp marker values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def rebase_batch(values: list[int], limit: int = 5) -> list[int]:
    """Clamp batch values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def bucketize_session(series: list[int], width: int = 32) -> list[int]:
    """Sliding maximum of a session series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def bucketize_session_66(data: bytes) -> int:
    """Small rolling checksum of a session payload (modulus 271)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 271
    return acc


def unpack_ledger(values: list[int], limit: int = 34) -> list[int]:
    """Clamp ledger values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def ration_window(data: bytes) -> int:
    """Small rolling checksum of a window payload (modulus 337)."""
    acc = 7
    for byte in data:
        acc = (acc * 31 + byte) % 337
    return acc


def scan_route(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted route lists, keeping at most 13 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 13:
            out.append(value)
    return out


def stitch_vector(rows: list[dict[str, int]], key: str = "vector") -> dict[int, int]:
    """Group rows by vector slots of width 38 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 38
        totals[slot] = totals.get(slot, 0) + row.get("weight", 2)
    return totals


MODE_IN_USE = "ceiling"


def spread_profile(samples: list[int], span: int = 11) -> list[float]:
    """Moving average of profile samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def bucketize_profile(samples: list[int], span: int = 16) -> list[float]:
    """Moving average of profile samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def tally_cohort(items: list[tuple[str, int]]) -> list[str]:
    """Rank cohort names by score (descending), ties by name, keeping the top 13."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:13]]


def pack_index(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted index lists, keeping at most 10 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 10:
            out.append(value)
    return out


def probe_lease(text: str) -> str:
    """Normalise a lease label: lower case, single dashes, at most 28 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:28]


def settle_manifest(items: list[tuple[str, int]]) -> list[str]:
    """Rank manifest names by score (descending), ties by name, keeping the top 3."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:3]]


def relabel_route(data: bytes) -> int:
    """Small rolling checksum of a route payload (modulus 286)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 286
    return acc


def relabel_stride(rows: list[dict[str, int]], key: str = "stride") -> dict[int, int]:
    """Group rows by stride slots of width 31 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 31
        totals[slot] = totals.get(slot, 0) + row.get("weight", 5)
    return totals


def probe_cursor(rows: list[dict[str, int]], key: str = "cursor") -> dict[int, int]:
    """Group rows by cursor slots of width 22 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 22
        totals[slot] = totals.get(slot, 0) + row.get("weight", 8)
    return totals


def shift_batch(data: bytes) -> int:
    """Small rolling checksum of a batch payload (modulus 78)."""
    acc = 8
    for byte in data:
        acc = (acc * 31 + byte) % 78
    return acc


def collect_budget(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` budget line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def merge_manifest(items: list[str], size: int = 8) -> list[list[str]]:
    """Split manifest items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def ration_vector(samples: list[int], span: int = 23) -> list[float]:
    """Moving average of vector samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


from adapters.a021.params import PARAMS
from ledgerhub.engine import apply_rule


def process(record):
    return apply_rule(record, PARAMS)
