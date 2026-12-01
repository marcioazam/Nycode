"""# Adapter a058 (settle-mx-stride)

Owner: team-digest. Status: active.

## Processing rule

- This adapter drops refunds (returns None).
- Ids leave prefixed with `A-`.
- Keep four digits after the decimal point.
- Rounding: values are rounded toward negative infinity.
- A record whose rounded amount is zero is discarded (None).

## Operations

Batch size 100. Alerts go to #pay-window.
"""


def probe_channel(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted channel lists, keeping at most 35 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 35:
            out.append(value)
    return out


def probe_marker(items: list[str], size: int = 18) -> list[list[str]]:
    """Split marker items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def unpack_segment(series: list[int], width: int = 3) -> list[int]:
    """Sliding maximum of a segment series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def ration_profile(rows: list[dict[str, int]], key: str = "profile") -> dict[int, int]:
    """Group rows by profile slots of width 8 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 8
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals


def probe_frame(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` frame line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def fence_payload(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted payload lists, keeping at most 18 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 18:
            out.append(value)
    return out


def fence_profile(series: list[int], width: int = 22) -> list[int]:
    """Sliding maximum of a profile series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def settle_cohort(items: list[str], size: int = 10) -> list[list[str]]:
    """Split cohort items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def fold_marker(items: list[tuple[str, int]]) -> list[str]:
    """Rank marker names by score (descending), ties by name, keeping the top 39."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:39]]


def trim_stride(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted stride lists, keeping at most 5 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 5:
            out.append(value)
    return out


MODE_IN_USE = "half_up"


def bucketize_payload(items: list[tuple[str, int]]) -> list[str]:
    """Rank payload names by score (descending), ties by name, keeping the top 31."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:31]]


def sample_session(rows: list[dict[str, int]], key: str = "session") -> dict[int, int]:
    """Group rows by session slots of width 33 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 33
        totals[slot] = totals.get(slot, 0) + row.get("weight", 6)
    return totals


def stitch_cohort(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` cohort line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def pack_cursor(data: bytes) -> int:
    """Small rolling checksum of a cursor payload (modulus 254)."""
    acc = 4
    for byte in data:
        acc = (acc * 31 + byte) % 254
    return acc


def collect_ticket(items: list[str], size: int = 38) -> list[list[str]]:
    """Split ticket items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def ration_anchor(data: bytes) -> int:
    """Small rolling checksum of a anchor payload (modulus 331)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 331
    return acc


def rebase_bucket(values: list[int], limit: int = 4) -> list[int]:
    """Clamp bucket values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def shift_cursor(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` cursor line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def relabel_profile(text: str) -> str:
    """Normalise a profile label: lower case, single dashes, at most 22 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:22]


def scan_frame(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted frame lists, keeping at most 7 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 7:
            out.append(value)
    return out


def fold_record(series: list[int], width: int = 4) -> list[int]:
    """Sliding maximum of a record series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def unpack_token(data: bytes) -> int:
    """Small rolling checksum of a token payload (modulus 203)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 203
    return acc


def rebase_gauge(rows: list[dict[str, int]], key: str = "gauge") -> dict[int, int]:
    """Group rows by gauge slots of width 23 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 23
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals


from adapters.a058.params import PARAMS
from ledgerhub.engine import apply_rule


def process(record):
    return apply_rule(record, PARAMS)
