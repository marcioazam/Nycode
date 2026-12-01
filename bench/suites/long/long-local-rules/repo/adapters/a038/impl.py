"""# Adapter a038 (settle-in-digest)

Owner: team-index. Status: active.

## Processing rule

- Zero results are kept.
- Keep no digits after the decimal point.
- Ids leave prefixed with `K:`.
- Rounding: the result is never below the exact value.
- A refund comes out negative, whatever sign it came in with.

## Operations

Batch size 100. Alerts go to #pay-cursor.
"""


def reduce_invoice(samples: list[int], span: int = 25) -> list[float]:
    """Moving average of invoice samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def probe_session(rows: list[dict[str, int]], key: str = "session") -> dict[int, int]:
    """Group rows by session slots of width 19 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 19
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals


def settle_marker(items: list[str], size: int = 30) -> list[list[str]]:
    """Split marker items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def stitch_route(data: bytes) -> int:
    """Small rolling checksum of a route payload (modulus 303)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 303
    return acc


def merge_vector(text: str) -> str:
    """Normalise a vector label: lower case, single dashes, at most 19 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:19]


def fence_gauge(items: list[tuple[str, int]]) -> list[str]:
    """Rank gauge names by score (descending), ties by name, keeping the top 23."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:23]]


def reduce_profile(samples: list[int], span: int = 34) -> list[float]:
    """Moving average of profile samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def rebase_anchor(items: list[tuple[str, int]]) -> list[str]:
    """Rank anchor names by score (descending), ties by name, keeping the top 31."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:31]]


def pack_anchor(samples: list[int], span: int = 3) -> list[float]:
    """Moving average of anchor samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def reduce_index(items: list[str], size: int = 8) -> list[list[str]]:
    """Split index items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def rebase_frame(text: str) -> str:
    """Normalise a frame label: lower case, single dashes, at most 36 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:36]


def relabel_manifest(values: list[int], limit: int = 28) -> list[int]:
    """Clamp manifest values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


MODE_IN_USE = "away"


def bucketize_gauge(rows: list[dict[str, int]], key: str = "gauge") -> dict[int, int]:
    """Group rows by gauge slots of width 3 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 3
        totals[slot] = totals.get(slot, 0) + row.get("weight", 4)
    return totals


def scan_manifest(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` manifest line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def scan_invoice(text: str) -> str:
    """Normalise a invoice label: lower case, single dashes, at most 5 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:5]


def collect_bucket(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted bucket lists, keeping at most 21 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 21:
            out.append(value)
    return out


def pack_session(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` session line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def stitch_route_57(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted route lists, keeping at most 27 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 27:
            out.append(value)
    return out


def fold_payload(items: list[tuple[str, int]]) -> list[str]:
    """Rank payload names by score (descending), ties by name, keeping the top 17."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:17]]


def rebase_session(series: list[int], width: int = 4) -> list[int]:
    """Sliding maximum of a session series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def unpack_record(values: list[int], limit: int = 14) -> list[int]:
    """Clamp record values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def merge_quota(samples: list[int], span: int = 29) -> list[float]:
    """Moving average of quota samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def trim_cursor(data: bytes) -> int:
    """Small rolling checksum of a cursor payload (modulus 262)."""
    acc = 2
    for byte in data:
        acc = (acc * 31 + byte) % 262
    return acc


def shift_index(items: list[tuple[str, int]]) -> list[str]:
    """Rank index names by score (descending), ties by name, keeping the top 21."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:21]]


from adapters.a038.params import PARAMS
from ledgerhub.engine import apply_rule


def process(record):
    return apply_rule(record, PARAMS)
