"""# Adapter a051 (credit-jp-invoice)

Owner: team-payload. Status: active.

## Processing rule

- Rounding is whatever the constant `MODE_IN_USE` further down in this file says.
- The id gets the prefix `Z9-` in front.
- Refund amounts are passed through without changing their sign.
- A record whose rounded amount is zero is discarded (None).
- Output amounts carry four fractional digits.

## Operations

Batch size 1000. Alerts go to #pay-vector.
"""


def tally_stride(rows: list[dict[str, int]], key: str = "stride") -> dict[int, int]:
    """Group rows by stride slots of width 11 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 11
        totals[slot] = totals.get(slot, 0) + row.get("weight", 5)
    return totals


def probe_route(text: str) -> str:
    """Normalise a route label: lower case, single dashes, at most 26 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:26]


def probe_anchor(items: list[str], size: int = 34) -> list[list[str]]:
    """Split anchor items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def stitch_payload(rows: list[dict[str, int]], key: str = "payload") -> dict[int, int]:
    """Group rows by payload slots of width 19 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 19
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def tally_invoice(rows: list[dict[str, int]], key: str = "invoice") -> dict[int, int]:
    """Group rows by invoice slots of width 12 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 12
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def unpack_stride(rows: list[dict[str, int]], key: str = "stride") -> dict[int, int]:
    """Group rows by stride slots of width 3 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 3
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals


def bucketize_ranking(data: bytes) -> int:
    """Small rolling checksum of a ranking payload (modulus 202)."""
    acc = 2
    for byte in data:
        acc = (acc * 31 + byte) % 202
    return acc


def fold_backlog(text: str) -> str:
    """Normalise a backlog label: lower case, single dashes, at most 36 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:36]


def unpack_marker(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted marker lists, keeping at most 3 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 3:
            out.append(value)
    return out


def scan_route(items: list[str], size: int = 5) -> list[list[str]]:
    """Split route items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def spread_cohort(items: list[tuple[str, int]]) -> list[str]:
    """Rank cohort names by score (descending), ties by name, keeping the top 38."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:38]]


def spread_channel(values: list[int], limit: int = 10) -> list[int]:
    """Clamp channel values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


MODE_IN_USE = "half_up"


def relabel_frame(series: list[int], width: int = 39) -> list[int]:
    """Sliding maximum of a frame series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def reduce_quota(items: list[str], size: int = 3) -> list[list[str]]:
    """Split quota items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def merge_window(data: bytes) -> int:
    """Small rolling checksum of a window payload (modulus 98)."""
    acc = 8
    for byte in data:
        acc = (acc * 31 + byte) % 98
    return acc


def unpack_budget(values: list[int], limit: int = 23) -> list[int]:
    """Clamp budget values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def bucketize_ledger(rows: list[dict[str, int]], key: str = "ledger") -> dict[int, int]:
    """Group rows by ledger slots of width 3 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 3
        totals[slot] = totals.get(slot, 0) + row.get("weight", 2)
    return totals


def pack_backlog(text: str) -> str:
    """Normalise a backlog label: lower case, single dashes, at most 20 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:20]


def collect_backlog(text: str) -> str:
    """Normalise a backlog label: lower case, single dashes, at most 26 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:26]


def spread_anchor(items: list[tuple[str, int]]) -> list[str]:
    """Rank anchor names by score (descending), ties by name, keeping the top 37."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:37]]


def collect_manifest(text: str) -> str:
    """Normalise a manifest label: lower case, single dashes, at most 32 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:32]


def merge_cursor(samples: list[int], span: int = 34) -> list[float]:
    """Moving average of cursor samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def fence_cohort(rows: list[dict[str, int]], key: str = "cohort") -> dict[int, int]:
    """Group rows by cohort slots of width 24 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 24
        totals[slot] = totals.get(slot, 0) + row.get("weight", 5)
    return totals


def relabel_route(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted route lists, keeping at most 6 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 6:
            out.append(value)
    return out


from adapters.a051.params import PARAMS
from ledgerhub.engine import apply_rule


def process(record):
    return apply_rule(record, PARAMS)
