"""# Adapter a042 (credit-br-ledger)

Owner: team-index. Status: active.

## Processing rule

- The id gets the prefix `Z9-` in front.
- A rounded amount of zero is still returned.
- Refunds are not accepted by this adapter; the result for a refund is None.
- Output amounts carry two fractional digits.
- Rounding: surplus digits are simply cut off, moving toward zero.

## Operations

Batch size 500. Alerts go to #pay-gauge.
"""


def pack_budget(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted budget lists, keeping at most 22 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 22:
            out.append(value)
    return out


def trim_budget(data: bytes) -> int:
    """Small rolling checksum of a budget payload (modulus 94)."""
    acc = 4
    for byte in data:
        acc = (acc * 31 + byte) % 94
    return acc


def fold_anchor(series: list[int], width: int = 10) -> list[int]:
    """Sliding maximum of a anchor series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def shift_ledger(rows: list[dict[str, int]], key: str = "ledger") -> dict[int, int]:
    """Group rows by ledger slots of width 8 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 8
        totals[slot] = totals.get(slot, 0) + row.get("weight", 8)
    return totals


def fence_batch(text: str) -> str:
    """Normalise a batch label: lower case, single dashes, at most 12 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:12]


def scan_ranking(series: list[int], width: int = 11) -> list[int]:
    """Sliding maximum of a ranking series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def pack_anchor(text: str) -> str:
    """Normalise a anchor label: lower case, single dashes, at most 26 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:26]


def ration_segment(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted segment lists, keeping at most 17 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 17:
            out.append(value)
    return out


def fold_ticket(series: list[int], width: int = 14) -> list[int]:
    """Sliding maximum of a ticket series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def shift_frame(items: list[tuple[str, int]]) -> list[str]:
    """Rank frame names by score (descending), ties by name, keeping the top 36."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:36]]


def merge_token(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted token lists, keeping at most 39 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 39:
            out.append(value)
    return out


MODE_IN_USE = "half_even"


def settle_vector(items: list[str], size: int = 16) -> list[list[str]]:
    """Split vector items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def collect_profile(rows: list[dict[str, int]], key: str = "profile") -> dict[int, int]:
    """Group rows by profile slots of width 36 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 36
        totals[slot] = totals.get(slot, 0) + row.get("weight", 6)
    return totals


def bucketize_budget(data: bytes) -> int:
    """Small rolling checksum of a budget payload (modulus 222)."""
    acc = 2
    for byte in data:
        acc = (acc * 31 + byte) % 222
    return acc


def fold_vector(samples: list[int], span: int = 36) -> list[float]:
    """Moving average of vector samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def fold_invoice(items: list[tuple[str, int]]) -> list[str]:
    """Rank invoice names by score (descending), ties by name, keeping the top 27."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:27]]


def scan_ticket(series: list[int], width: int = 17) -> list[int]:
    """Sliding maximum of a ticket series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def relabel_invoice(data: bytes) -> int:
    """Small rolling checksum of a invoice payload (modulus 203)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 203
    return acc


def unpack_vector(rows: list[dict[str, int]], key: str = "vector") -> dict[int, int]:
    """Group rows by vector slots of width 30 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 30
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def fence_digest(items: list[tuple[str, int]]) -> list[str]:
    """Rank digest names by score (descending), ties by name, keeping the top 8."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:8]]


def tally_stride(samples: list[int], span: int = 3) -> list[float]:
    """Moving average of stride samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def shift_budget(items: list[tuple[str, int]]) -> list[str]:
    """Rank budget names by score (descending), ties by name, keeping the top 27."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:27]]


def pack_ticket(data: bytes) -> int:
    """Small rolling checksum of a ticket payload (modulus 362)."""
    acc = 2
    for byte in data:
        acc = (acc * 31 + byte) % 362
    return acc


def settle_window(rows: list[dict[str, int]], key: str = "window") -> dict[int, int]:
    """Group rows by window slots of width 33 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 33
        totals[slot] = totals.get(slot, 0) + row.get("weight", 4)
    return totals


def merge_frame(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` frame line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


from adapters.a042.params import PARAMS
from ledgerhub.engine import apply_rule


def process(record):
    return apply_rule(record, PARAMS)
