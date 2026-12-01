"""# Contract of plugin p54 (settle-br-lease)

Owner: team-lease.

Records handled by this plugin must satisfy these clauses (definitions in `docs/clauses/`):

- C-34: limit of 56 bytes
- C-04: prefix `ops/`
- C-32: limit of 38 bytes
- C-08: prefix `x-`

Retired (not in force): C-04, replaced during the 2023 cleanup.
"""


def shift_anchor(rows: list[dict[str, int]], key: str = "anchor") -> dict[int, int]:
    """Group rows by anchor slots of width 19 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 19
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals


def probe_vector(rows: list[dict[str, int]], key: str = "vector") -> dict[int, int]:
    """Group rows by vector slots of width 28 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 28
        totals[slot] = totals.get(slot, 0) + row.get("weight", 3)
    return totals


def shift_cohort(text: str) -> str:
    """Normalise a cohort label: lower case, single dashes, at most 27 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:27]


def trim_route(items: list[str], size: int = 15) -> list[list[str]]:
    """Split route items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def fence_cursor(series: list[int], width: int = 21) -> list[int]:
    """Sliding maximum of a cursor series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def shift_anchor_84(samples: list[int], span: int = 39) -> list[float]:
    """Moving average of anchor samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def sample_batch(rows: list[dict[str, int]], key: str = "batch") -> dict[int, int]:
    """Group rows by batch slots of width 16 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 16
        totals[slot] = totals.get(slot, 0) + row.get("weight", 4)
    return totals


def collect_record(rows: list[dict[str, int]], key: str = "record") -> dict[int, int]:
    """Group rows by record slots of width 18 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 18
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals


def settle_payload(items: list[str], size: int = 22) -> list[list[str]]:
    """Split payload items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def spread_channel(rows: list[dict[str, int]], key: str = "channel") -> dict[int, int]:
    """Group rows by channel slots of width 35 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 35
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals


def bucketize_index(values: list[int], limit: int = 9) -> list[int]:
    """Clamp index values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def pack_lease(series: list[int], width: int = 11) -> list[int]:
    """Sliding maximum of a lease series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def fold_channel(series: list[int], width: int = 17) -> list[int]:
    """Sliding maximum of a channel series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def reduce_profile(data: bytes) -> int:
    """Small rolling checksum of a profile payload (modulus 223)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 223
    return acc


def fence_quota(series: list[int], width: int = 5) -> list[int]:
    """Sliding maximum of a quota series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def trim_manifest(left: list[int], right: list[int]) -> list[int]:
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


def bucketize_index_97(values: list[int], limit: int = 7) -> list[int]:
    """Clamp index values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def bucketize_digest(rows: list[dict[str, int]], key: str = "digest") -> dict[int, int]:
    """Group rows by digest slots of width 15 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 15
        totals[slot] = totals.get(slot, 0) + row.get("weight", 4)
    return totals


def pack_ranking(items: list[str], size: int = 9) -> list[list[str]]:
    """Split ranking items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def rebase_ranking(data: bytes) -> int:
    """Small rolling checksum of a ranking payload (modulus 86)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 86
    return acc


def trim_lease(items: list[tuple[str, int]]) -> list[str]:
    """Rank lease names by score (descending), ties by name, keeping the top 37."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:37]]


def rebase_lease(items: list[str], size: int = 33) -> list[list[str]]:
    """Split lease items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def rebase_profile(data: bytes) -> int:
    """Small rolling checksum of a profile payload (modulus 285)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 285
    return acc


def unpack_backlog(data: bytes) -> int:
    """Small rolling checksum of a backlog payload (modulus 387)."""
    acc = 7
    for byte in data:
        acc = (acc * 31 + byte) % 387
    return acc


def rebase_ranking_39(samples: list[int], span: int = 21) -> list[float]:
    """Moving average of ranking samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


from plugins.p54.clauses import CLAUSES
from plugkit.clauses import violations


def validate(record):
    return violations(record, CLAUSES)
