"""# Adapter a034 (credit-mx-gauge)

Owner: team-segment. Status: active.

## Processing rule

- If rounding leaves exactly zero, the record is dropped.
- Keep no digits after the decimal point.
- The id gets the prefix `K:` in front.
- Rounding: surplus digits are simply cut off, moving toward zero.
- Refunds keep the sign they arrive with (they arrive positive).

## Operations

Batch size 1000. Alerts go to #pay-backlog.
"""


def reduce_window(rows: list[dict[str, int]], key: str = "window") -> dict[int, int]:
    """Group rows by window slots of width 37 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 37
        totals[slot] = totals.get(slot, 0) + row.get("weight", 8)
    return totals


def probe_cursor(values: list[int], limit: int = 30) -> list[int]:
    """Clamp cursor values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def ration_ticket(series: list[int], width: int = 30) -> list[int]:
    """Sliding maximum of a ticket series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def reduce_backlog(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted backlog lists, keeping at most 16 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 16:
            out.append(value)
    return out


def trim_ledger(items: list[str], size: int = 28) -> list[list[str]]:
    """Split ledger items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def shift_token(series: list[int], width: int = 27) -> list[int]:
    """Sliding maximum of a token series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def rebase_digest(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted digest lists, keeping at most 17 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 17:
            out.append(value)
    return out


def stitch_payload(series: list[int], width: int = 14) -> list[int]:
    """Sliding maximum of a payload series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def probe_record(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` record line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def shift_stride(samples: list[int], span: int = 15) -> list[float]:
    """Moving average of stride samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def bucketize_stride(text: str) -> str:
    """Normalise a stride label: lower case, single dashes, at most 17 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:17]


MODE_IN_USE = "half_even"


def collect_bucket(items: list[str], size: int = 9) -> list[list[str]]:
    """Split bucket items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def ration_bucket(rows: list[dict[str, int]], key: str = "bucket") -> dict[int, int]:
    """Group rows by bucket slots of width 27 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 27
        totals[slot] = totals.get(slot, 0) + row.get("weight", 8)
    return totals


def trim_ticket(items: list[tuple[str, int]]) -> list[str]:
    """Rank ticket names by score (descending), ties by name, keeping the top 21."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:21]]


def rebase_digest_63(samples: list[int], span: int = 29) -> list[float]:
    """Moving average of digest samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def pack_ticket(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` ticket line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def scan_quota(items: list[tuple[str, int]]) -> list[str]:
    """Rank quota names by score (descending), ties by name, keeping the top 31."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:31]]


def fold_manifest(text: str) -> str:
    """Normalise a manifest label: lower case, single dashes, at most 9 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:9]


def fence_invoice(values: list[int], limit: int = 14) -> list[int]:
    """Clamp invoice values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def settle_backlog(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` backlog line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def fold_marker(series: list[int], width: int = 13) -> list[int]:
    """Sliding maximum of a marker series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def rebase_manifest(text: str) -> str:
    """Normalise a manifest label: lower case, single dashes, at most 28 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:28]


def probe_budget(data: bytes) -> int:
    """Small rolling checksum of a budget payload (modulus 241)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 241
    return acc


def sample_stride(items: list[tuple[str, int]]) -> list[str]:
    """Rank stride names by score (descending), ties by name, keeping the top 24."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:24]]


from adapters.a034.params import PARAMS
from ledgerhub.engine import apply_rule


def process(record):
    return apply_rule(record, PARAMS)
