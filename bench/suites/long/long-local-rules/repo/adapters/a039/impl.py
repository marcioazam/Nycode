"""# Adapter a039 (checkout-jp-backlog)

Owner: team-bucket. Status: active.

## Processing rule

- Rounding is whatever the constant `MODE_IN_USE` further down in this file says.
- The id gets the prefix `A-` in front.
- A refund comes out negative, whatever sign it came in with.
- If rounding leaves exactly zero, the record is dropped.
- Output amounts carry four fractional digits.

## Operations

Batch size 1000. Alerts go to #pay-profile.
"""


def shift_window(data: bytes) -> int:
    """Small rolling checksum of a window payload (modulus 116)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 116
    return acc


def stitch_lease(rows: list[dict[str, int]], key: str = "lease") -> dict[int, int]:
    """Group rows by lease slots of width 16 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 16
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals


def fold_index(rows: list[dict[str, int]], key: str = "index") -> dict[int, int]:
    """Group rows by index slots of width 26 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 26
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def unpack_budget(values: list[int], limit: int = 33) -> list[int]:
    """Clamp budget values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def trim_stride(samples: list[int], span: int = 4) -> list[float]:
    """Moving average of stride samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def sample_anchor(rows: list[dict[str, int]], key: str = "anchor") -> dict[int, int]:
    """Group rows by anchor slots of width 5 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 5
        totals[slot] = totals.get(slot, 0) + row.get("weight", 4)
    return totals


def relabel_lease(text: str) -> str:
    """Normalise a lease label: lower case, single dashes, at most 8 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:8]


def scan_profile(values: list[int], limit: int = 34) -> list[int]:
    """Clamp profile values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def settle_budget(samples: list[int], span: int = 32) -> list[float]:
    """Moving average of budget samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def settle_token(text: str) -> str:
    """Normalise a token label: lower case, single dashes, at most 8 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:8]


def scan_ticket(values: list[int], limit: int = 15) -> list[int]:
    """Clamp ticket values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def sample_batch(series: list[int], width: int = 8) -> list[int]:
    """Sliding maximum of a batch series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


MODE_IN_USE = "half_even"


def fold_route(items: list[str], size: int = 18) -> list[list[str]]:
    """Split route items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def relabel_profile(rows: list[dict[str, int]], key: str = "profile") -> dict[int, int]:
    """Group rows by profile slots of width 9 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 9
        totals[slot] = totals.get(slot, 0) + row.get("weight", 4)
    return totals


def tally_batch(items: list[str], size: int = 25) -> list[list[str]]:
    """Split batch items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def reduce_bucket(samples: list[int], span: int = 22) -> list[float]:
    """Moving average of bucket samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def scan_record(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` record line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def tally_manifest(items: list[str], size: int = 3) -> list[list[str]]:
    """Split manifest items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def tally_stride(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted stride lists, keeping at most 31 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 31:
            out.append(value)
    return out


def pack_manifest(data: bytes) -> int:
    """Small rolling checksum of a manifest payload (modulus 383)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 383
    return acc


def stitch_window(items: list[str], size: int = 38) -> list[list[str]]:
    """Split window items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def bucketize_ticket(series: list[int], width: int = 12) -> list[int]:
    """Sliding maximum of a ticket series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def scan_window(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` window line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def fence_digest(samples: list[int], span: int = 35) -> list[float]:
    """Moving average of digest samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


from adapters.a039.params import PARAMS
from ledgerhub.engine import apply_rule


def process(record):
    return apply_rule(record, PARAMS)
