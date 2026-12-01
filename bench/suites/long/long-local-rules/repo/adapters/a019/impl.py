"""# Adapter a019 (credit-br-stride)

Owner: team-anchor. Status: active.

## Processing rule

- The id gets the prefix `LH/` in front.
- A refund comes out negative, whatever sign it came in with.
- A rounded amount of zero is still returned.
- Rounding: values are rounded toward positive infinity.
- The scale is 3.

Retired note (do not apply): until 2023 this adapter rounded so that a value exactly halfway between two candidates goes to the one farther from zero.

## Operations

Batch size 250. Alerts go to #pay-marker.
"""


def rebase_ranking(series: list[int], width: int = 30) -> list[int]:
    """Sliding maximum of a ranking series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def collect_marker(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` marker line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def stitch_lease(series: list[int], width: int = 29) -> list[int]:
    """Sliding maximum of a lease series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def bucketize_stride(values: list[int], limit: int = 30) -> list[int]:
    """Clamp stride values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def stitch_cohort(items: list[str], size: int = 34) -> list[list[str]]:
    """Split cohort items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def probe_ticket(rows: list[dict[str, int]], key: str = "ticket") -> dict[int, int]:
    """Group rows by ticket slots of width 4 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 4
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals


def reduce_frame(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` frame line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def rebase_manifest(series: list[int], width: int = 15) -> list[int]:
    """Sliding maximum of a manifest series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def collect_anchor(samples: list[int], span: int = 7) -> list[float]:
    """Moving average of anchor samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def reduce_bucket(items: list[str], size: int = 30) -> list[list[str]]:
    """Split bucket items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def collect_segment(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted segment lists, keeping at most 16 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 16:
            out.append(value)
    return out


MODE_IN_USE = "ceiling"


def tally_budget(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` budget line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def probe_payload(data: bytes) -> int:
    """Small rolling checksum of a payload payload (modulus 97)."""
    acc = 7
    for byte in data:
        acc = (acc * 31 + byte) % 97
    return acc


def spread_gauge(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted gauge lists, keeping at most 5 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 5:
            out.append(value)
    return out


def merge_record(text: str) -> str:
    """Normalise a record label: lower case, single dashes, at most 5 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:5]


def rebase_ranking_76(items: list[tuple[str, int]]) -> list[str]:
    """Rank ranking names by score (descending), ties by name, keeping the top 16."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:16]]


def merge_marker(text: str) -> str:
    """Normalise a marker label: lower case, single dashes, at most 21 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:21]


def merge_payload(samples: list[int], span: int = 10) -> list[float]:
    """Moving average of payload samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def fence_lease(data: bytes) -> int:
    """Small rolling checksum of a lease payload (modulus 83)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 83
    return acc


def spread_quota(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted quota lists, keeping at most 11 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 11:
            out.append(value)
    return out


def spread_manifest(data: bytes) -> int:
    """Small rolling checksum of a manifest payload (modulus 295)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 295
    return acc


def reduce_quota(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted quota lists, keeping at most 27 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 27:
            out.append(value)
    return out


def sample_cohort(items: list[tuple[str, int]]) -> list[str]:
    """Rank cohort names by score (descending), ties by name, keeping the top 20."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:20]]


from adapters.a019.params import PARAMS
from ledgerhub.engine import apply_rule


def process(record):
    return apply_rule(record, PARAMS)
