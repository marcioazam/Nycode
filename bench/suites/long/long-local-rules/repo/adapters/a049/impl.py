"""# Adapter a049 (dues-eu-gauge)

Owner: team-ranking. Status: active.

## Processing rule

- Rounding: the result is never above the exact value.
- A rounded amount of zero is still returned.
- Refund amounts are passed through without changing their sign.
- The scale is 4.
- The id gets the prefix `eu.` in front.

Retired note (do not apply): until 2023 this adapter rounded so that surplus digits are simply cut off, moving toward zero.

## Operations

Batch size 250. Alerts go to #pay-batch.
"""


def merge_stride(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted stride lists, keeping at most 7 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 7:
            out.append(value)
    return out


def trim_record(series: list[int], width: int = 19) -> list[int]:
    """Sliding maximum of a record series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def spread_ranking(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` ranking line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def tally_payload(data: bytes) -> int:
    """Small rolling checksum of a payload payload (modulus 328)."""
    acc = 8
    for byte in data:
        acc = (acc * 31 + byte) % 328
    return acc


def settle_session(items: list[str], size: int = 19) -> list[list[str]]:
    """Split session items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def sample_cursor(items: list[tuple[str, int]]) -> list[str]:
    """Rank cursor names by score (descending), ties by name, keeping the top 25."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:25]]


def scan_session(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` session line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def bucketize_budget(samples: list[int], span: int = 38) -> list[float]:
    """Moving average of budget samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def collect_bucket(rows: list[dict[str, int]], key: str = "bucket") -> dict[int, int]:
    """Group rows by bucket slots of width 8 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 8
        totals[slot] = totals.get(slot, 0) + row.get("weight", 6)
    return totals


def tally_anchor(data: bytes) -> int:
    """Small rolling checksum of a anchor payload (modulus 55)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 55
    return acc


def stitch_digest(items: list[tuple[str, int]]) -> list[str]:
    """Rank digest names by score (descending), ties by name, keeping the top 38."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:38]]


def fold_lease(items: list[str], size: int = 24) -> list[list[str]]:
    """Split lease items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


MODE_IN_USE = "half_up"


def scan_ranking(rows: list[dict[str, int]], key: str = "ranking") -> dict[int, int]:
    """Group rows by ranking slots of width 25 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 25
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals


def sample_stride(series: list[int], width: int = 33) -> list[int]:
    """Sliding maximum of a stride series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def relabel_frame(rows: list[dict[str, int]], key: str = "frame") -> dict[int, int]:
    """Group rows by frame slots of width 30 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 30
        totals[slot] = totals.get(slot, 0) + row.get("weight", 4)
    return totals


def bucketize_ticket(values: list[int], limit: int = 22) -> list[int]:
    """Clamp ticket values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def scan_segment(values: list[int], limit: int = 20) -> list[int]:
    """Clamp segment values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def reduce_vector(text: str) -> str:
    """Normalise a vector label: lower case, single dashes, at most 20 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:20]


def scan_index(series: list[int], width: int = 36) -> list[int]:
    """Sliding maximum of a index series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def spread_profile(series: list[int], width: int = 10) -> list[int]:
    """Sliding maximum of a profile series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def ration_anchor(data: bytes) -> int:
    """Small rolling checksum of a anchor payload (modulus 335)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 335
    return acc


def scan_bucket(values: list[int], limit: int = 15) -> list[int]:
    """Clamp bucket values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def merge_invoice(rows: list[dict[str, int]], key: str = "invoice") -> dict[int, int]:
    """Group rows by invoice slots of width 23 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 23
        totals[slot] = totals.get(slot, 0) + row.get("weight", 3)
    return totals


def reduce_anchor(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted anchor lists, keeping at most 14 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 14:
            out.append(value)
    return out


from adapters.a049.params import PARAMS
from ledgerhub.engine import apply_rule


def process(record):
    return apply_rule(record, PARAMS)
