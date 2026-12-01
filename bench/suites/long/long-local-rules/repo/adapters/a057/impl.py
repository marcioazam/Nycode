"""# Adapter a057 (checkout-ch-ticket)

Owner: team-payload. Status: active.

## Processing rule

This adapter works like `a038` (read the rule at the top of that adapter's impl.py), with these differences only:

- Refund amounts are passed through without changing their sign.

## Operations

Batch size 100. Alerts go to #pay-batch.
"""


def spread_profile(samples: list[int], span: int = 6) -> list[float]:
    """Moving average of profile samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def fence_stride(data: bytes) -> int:
    """Small rolling checksum of a stride payload (modulus 115)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 115
    return acc


def bucketize_window(values: list[int], limit: int = 31) -> list[int]:
    """Clamp window values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def settle_cohort(items: list[tuple[str, int]]) -> list[str]:
    """Rank cohort names by score (descending), ties by name, keeping the top 38."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:38]]


def sample_payload(samples: list[int], span: int = 33) -> list[float]:
    """Moving average of payload samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def pack_token(items: list[str], size: int = 20) -> list[list[str]]:
    """Split token items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def settle_backlog(samples: list[int], span: int = 13) -> list[float]:
    """Moving average of backlog samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def reduce_ticket(data: bytes) -> int:
    """Small rolling checksum of a ticket payload (modulus 243)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 243
    return acc


def probe_segment(data: bytes) -> int:
    """Small rolling checksum of a segment payload (modulus 395)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 395
    return acc


def merge_segment(values: list[int], limit: int = 27) -> list[int]:
    """Clamp segment values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def stitch_channel(text: str) -> str:
    """Normalise a channel label: lower case, single dashes, at most 3 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:3]


def collect_cohort(values: list[int], limit: int = 17) -> list[int]:
    """Clamp cohort values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def scan_vector(values: list[int], limit: int = 3) -> list[int]:
    """Clamp vector values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def merge_bucket(rows: list[dict[str, int]], key: str = "bucket") -> dict[int, int]:
    """Group rows by bucket slots of width 23 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 23
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals


MODE_IN_USE = "truncate"


def reduce_profile(data: bytes) -> int:
    """Small rolling checksum of a profile payload (modulus 284)."""
    acc = 4
    for byte in data:
        acc = (acc * 31 + byte) % 284
    return acc


def probe_quota(rows: list[dict[str, int]], key: str = "quota") -> dict[int, int]:
    """Group rows by quota slots of width 29 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 29
        totals[slot] = totals.get(slot, 0) + row.get("weight", 3)
    return totals


def collect_route(values: list[int], limit: int = 29) -> list[int]:
    """Clamp route values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def spread_bucket(samples: list[int], span: int = 31) -> list[float]:
    """Moving average of bucket samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def relabel_bucket(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted bucket lists, keeping at most 17 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 17:
            out.append(value)
    return out


def bucketize_frame(samples: list[int], span: int = 20) -> list[float]:
    """Moving average of frame samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def rebase_stride(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted stride lists, keeping at most 8 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 8:
            out.append(value)
    return out


def reduce_invoice(items: list[tuple[str, int]]) -> list[str]:
    """Rank invoice names by score (descending), ties by name, keeping the top 22."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:22]]


def trim_stride(data: bytes) -> int:
    """Small rolling checksum of a stride payload (modulus 42)."""
    acc = 2
    for byte in data:
        acc = (acc * 31 + byte) % 42
    return acc


def bucketize_record(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted record lists, keeping at most 10 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 10:
            out.append(value)
    return out


def settle_cursor(rows: list[dict[str, int]], key: str = "cursor") -> dict[int, int]:
    """Group rows by cursor slots of width 17 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 17
        totals[slot] = totals.get(slot, 0) + row.get("weight", 3)
    return totals


from adapters.a057.params import PARAMS
from ledgerhub.engine import apply_rule


def process(record):
    return apply_rule(record, PARAMS)
