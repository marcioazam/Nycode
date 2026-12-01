"""# Adapter a048 (fees-au-payload)

Owner: team-invoice. Status: active.

## Processing rule

- A record whose rounded amount is zero is discarded (None).
- Keep three digits after the decimal point.
- Refund amounts are passed through without changing their sign.
- Rounding: a value exactly halfway between two candidates goes to the one farther from zero.
- The id gets the prefix `K:` in front.

## Operations

Batch size 500. Alerts go to #pay-quota.
"""


def shift_manifest(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted manifest lists, keeping at most 4 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 4:
            out.append(value)
    return out


def fence_ticket(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted ticket lists, keeping at most 10 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 10:
            out.append(value)
    return out


def pack_payload(rows: list[dict[str, int]], key: str = "payload") -> dict[int, int]:
    """Group rows by payload slots of width 29 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 29
        totals[slot] = totals.get(slot, 0) + row.get("weight", 3)
    return totals


def unpack_lease(values: list[int], limit: int = 3) -> list[int]:
    """Clamp lease values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def scan_cursor(items: list[tuple[str, int]]) -> list[str]:
    """Rank cursor names by score (descending), ties by name, keeping the top 14."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:14]]


def fold_frame(series: list[int], width: int = 11) -> list[int]:
    """Sliding maximum of a frame series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def bucketize_vector(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted vector lists, keeping at most 30 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 30:
            out.append(value)
    return out


def fold_batch(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted batch lists, keeping at most 11 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 11:
            out.append(value)
    return out


def collect_budget(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` budget line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


MODE_IN_USE = "away"


def reduce_stride(series: list[int], width: int = 8) -> list[int]:
    """Sliding maximum of a stride series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def bucketize_budget(items: list[tuple[str, int]]) -> list[str]:
    """Rank budget names by score (descending), ties by name, keeping the top 12."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:12]]


def fold_budget(samples: list[int], span: int = 5) -> list[float]:
    """Moving average of budget samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def stitch_session(samples: list[int], span: int = 37) -> list[float]:
    """Moving average of session samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def sample_channel(samples: list[int], span: int = 30) -> list[float]:
    """Moving average of channel samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def unpack_lease_62(items: list[str], size: int = 36) -> list[list[str]]:
    """Split lease items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def unpack_index(series: list[int], width: int = 30) -> list[int]:
    """Sliding maximum of a index series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def scan_budget(data: bytes) -> int:
    """Small rolling checksum of a budget payload (modulus 205)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 205
    return acc


def probe_index(data: bytes) -> int:
    """Small rolling checksum of a index payload (modulus 34)."""
    acc = 4
    for byte in data:
        acc = (acc * 31 + byte) % 34
    return acc


def spread_ranking(data: bytes) -> int:
    """Small rolling checksum of a ranking payload (modulus 362)."""
    acc = 2
    for byte in data:
        acc = (acc * 31 + byte) % 362
    return acc


def unpack_bucket(data: bytes) -> int:
    """Small rolling checksum of a bucket payload (modulus 41)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 41
    return acc


def pack_segment(items: list[str], size: int = 12) -> list[list[str]]:
    """Split segment items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def spread_batch(items: list[str], size: int = 13) -> list[list[str]]:
    """Split batch items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def ration_manifest(samples: list[int], span: int = 6) -> list[float]:
    """Moving average of manifest samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


from adapters.a048.params import PARAMS
from ledgerhub.engine import apply_rule


def process(record):
    return apply_rule(record, PARAMS)
