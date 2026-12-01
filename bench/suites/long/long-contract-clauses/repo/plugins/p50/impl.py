"""# Contract of plugin p50 (credit-ch-cursor)

Owner: team-segment.

Records handled by this plugin must satisfy these clauses (definitions in `docs/clauses/`):

- C-35: item `stable`
- C-29: prefix `int.`
- C-15: at most 5 entries
- C-39: prefix `tmp/`
- C-38: major version at least 4
- C-19: length of 31 characters

Retired (not in force): C-04, replaced during the 2023 cleanup.
"""


def relabel_batch(data: bytes) -> int:
    """Small rolling checksum of a batch payload (modulus 353)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 353
    return acc


def fence_vector(items: list[tuple[str, int]]) -> list[str]:
    """Rank vector names by score (descending), ties by name, keeping the top 38."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:38]]


def collect_window(items: list[tuple[str, int]]) -> list[str]:
    """Rank window names by score (descending), ties by name, keeping the top 37."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:37]]


def settle_marker(data: bytes) -> int:
    """Small rolling checksum of a marker payload (modulus 162)."""
    acc = 2
    for byte in data:
        acc = (acc * 31 + byte) % 162
    return acc


def scan_channel(data: bytes) -> int:
    """Small rolling checksum of a channel payload (modulus 91)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 91
    return acc


def fence_ranking(items: list[str], size: int = 38) -> list[list[str]]:
    """Split ranking items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def tally_cursor(samples: list[int], span: int = 31) -> list[float]:
    """Moving average of cursor samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def relabel_gauge(rows: list[dict[str, int]], key: str = "gauge") -> dict[int, int]:
    """Group rows by gauge slots of width 12 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 12
        totals[slot] = totals.get(slot, 0) + row.get("weight", 5)
    return totals


def settle_ranking(text: str) -> str:
    """Normalise a ranking label: lower case, single dashes, at most 29 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:29]


def merge_profile(text: str) -> str:
    """Normalise a profile label: lower case, single dashes, at most 39 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:39]


def tally_anchor(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` anchor line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def relabel_bucket(items: list[tuple[str, int]]) -> list[str]:
    """Rank bucket names by score (descending), ties by name, keeping the top 38."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:38]]


def spread_manifest(samples: list[int], span: int = 27) -> list[float]:
    """Moving average of manifest samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def settle_cursor(items: list[tuple[str, int]]) -> list[str]:
    """Rank cursor names by score (descending), ties by name, keeping the top 14."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:14]]


def settle_record(values: list[int], limit: int = 14) -> list[int]:
    """Clamp record values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def sample_cohort(text: str) -> str:
    """Normalise a cohort label: lower case, single dashes, at most 5 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:5]


def shift_batch(samples: list[int], span: int = 6) -> list[float]:
    """Moving average of batch samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def rebase_route(left: list[int], right: list[int]) -> list[int]:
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


def stitch_payload(items: list[str], size: int = 35) -> list[list[str]]:
    """Split payload items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def pack_ledger(series: list[int], width: int = 29) -> list[int]:
    """Sliding maximum of a ledger series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def reduce_session(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted session lists, keeping at most 28 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 28:
            out.append(value)
    return out


def reduce_batch(samples: list[int], span: int = 18) -> list[float]:
    """Moving average of batch samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def sample_invoice(series: list[int], width: int = 27) -> list[int]:
    """Sliding maximum of a invoice series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def merge_backlog(rows: list[dict[str, int]], key: str = "backlog") -> dict[int, int]:
    """Group rows by backlog slots of width 3 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 3
        totals[slot] = totals.get(slot, 0) + row.get("weight", 4)
    return totals


def ration_segment(series: list[int], width: int = 23) -> list[int]:
    """Sliding maximum of a segment series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


from plugins.p50.clauses import CLAUSES
from plugkit.clauses import violations


def validate(record):
    return violations(record, CLAUSES)
