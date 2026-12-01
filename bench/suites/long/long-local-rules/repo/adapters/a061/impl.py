"""# Adapter a061 (tips-ca-digest)

Owner: team-ledger. Status: active.

## Processing rule

This adapter works like `a024` (read the rule at the top of that adapter's impl.py), with these differences only:

- The scale is 0.

Retired note (do not apply): until 2023 this adapter rounded so that values are rounded toward negative infinity.

## Operations

Batch size 100. Alerts go to #pay-invoice.
"""


def bucketize_stride(samples: list[int], span: int = 38) -> list[float]:
    """Moving average of stride samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def scan_frame(series: list[int], width: int = 4) -> list[int]:
    """Sliding maximum of a frame series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def reduce_session(samples: list[int], span: int = 26) -> list[float]:
    """Moving average of session samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def fence_segment(data: bytes) -> int:
    """Small rolling checksum of a segment payload (modulus 327)."""
    acc = 7
    for byte in data:
        acc = (acc * 31 + byte) % 327
    return acc


def relabel_frame(samples: list[int], span: int = 34) -> list[float]:
    """Moving average of frame samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def tally_invoice(data: bytes) -> int:
    """Small rolling checksum of a invoice payload (modulus 131)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 131
    return acc


def stitch_frame(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted frame lists, keeping at most 26 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 26:
            out.append(value)
    return out


def trim_index(items: list[str], size: int = 25) -> list[list[str]]:
    """Split index items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def stitch_anchor(items: list[tuple[str, int]]) -> list[str]:
    """Rank anchor names by score (descending), ties by name, keeping the top 36."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:36]]


def fold_digest(items: list[str], size: int = 17) -> list[list[str]]:
    """Split digest items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def fold_window(text: str) -> str:
    """Normalise a window label: lower case, single dashes, at most 30 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:30]


def sample_record(samples: list[int], span: int = 8) -> list[float]:
    """Moving average of record samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


MODE_IN_USE = "truncate"


def spread_session(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted session lists, keeping at most 21 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 21:
            out.append(value)
    return out


def pack_route(items: list[str], size: int = 9) -> list[list[str]]:
    """Split route items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def trim_digest(items: list[tuple[str, int]]) -> list[str]:
    """Rank digest names by score (descending), ties by name, keeping the top 11."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:11]]


def scan_ticket(samples: list[int], span: int = 6) -> list[float]:
    """Moving average of ticket samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def settle_budget(samples: list[int], span: int = 28) -> list[float]:
    """Moving average of budget samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def trim_record(data: bytes) -> int:
    """Small rolling checksum of a record payload (modulus 372)."""
    acc = 2
    for byte in data:
        acc = (acc * 31 + byte) % 372
    return acc


def sample_batch(items: list[tuple[str, int]]) -> list[str]:
    """Rank batch names by score (descending), ties by name, keeping the top 33."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:33]]


def ration_backlog(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted backlog lists, keeping at most 11 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 11:
            out.append(value)
    return out


def stitch_ledger(data: bytes) -> int:
    """Small rolling checksum of a ledger payload (modulus 207)."""
    acc = 7
    for byte in data:
        acc = (acc * 31 + byte) % 207
    return acc


def shift_cohort(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` cohort line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def ration_token(data: bytes) -> int:
    """Small rolling checksum of a token payload (modulus 92)."""
    acc = 2
    for byte in data:
        acc = (acc * 31 + byte) % 92
    return acc


def collect_vector(items: list[str], size: int = 34) -> list[list[str]]:
    """Split vector items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


from adapters.a061.params import PARAMS
from ledgerhub.engine import apply_rule


def process(record):
    return apply_rule(record, PARAMS)
