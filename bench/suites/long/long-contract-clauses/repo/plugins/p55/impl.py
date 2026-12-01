"""# Contract of plugin p55 (refund-br-budget)

Owner: team-marker.

Records handled by this plugin must satisfy these clauses (definitions in `docs/clauses/`):

- Inherits every clause of `p18` (resolved, with its own inheritance; read the contract at the top of that plugin's impl.py), except where restated below.

- C-12: item `audit`
- C-40: limit of 51 kB
"""


def scan_index(rows: list[dict[str, int]], key: str = "index") -> dict[int, int]:
    """Group rows by index slots of width 21 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 21
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals


def collect_lease(items: list[tuple[str, int]]) -> list[str]:
    """Rank lease names by score (descending), ties by name, keeping the top 16."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:16]]


def trim_profile(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted profile lists, keeping at most 10 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 10:
            out.append(value)
    return out


def stitch_marker(text: str) -> str:
    """Normalise a marker label: lower case, single dashes, at most 21 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:21]


def fence_segment(values: list[int], limit: int = 36) -> list[int]:
    """Clamp segment values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def relabel_vector(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` vector line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def bucketize_record(values: list[int], limit: int = 33) -> list[int]:
    """Clamp record values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def trim_ledger(items: list[tuple[str, int]]) -> list[str]:
    """Rank ledger names by score (descending), ties by name, keeping the top 28."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:28]]


def merge_session(items: list[tuple[str, int]]) -> list[str]:
    """Rank session names by score (descending), ties by name, keeping the top 17."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:17]]


def ration_profile(samples: list[int], span: int = 20) -> list[float]:
    """Moving average of profile samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def trim_ticket(text: str) -> str:
    """Normalise a ticket label: lower case, single dashes, at most 15 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:15]


def rebase_quota(items: list[tuple[str, int]]) -> list[str]:
    """Rank quota names by score (descending), ties by name, keeping the top 20."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:20]]


def sample_cohort(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` cohort line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def ration_payload(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted payload lists, keeping at most 14 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 14:
            out.append(value)
    return out


def probe_channel(items: list[str], size: int = 11) -> list[list[str]]:
    """Split channel items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def spread_record(rows: list[dict[str, int]], key: str = "record") -> dict[int, int]:
    """Group rows by record slots of width 8 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 8
        totals[slot] = totals.get(slot, 0) + row.get("weight", 5)
    return totals


def settle_marker(data: bytes) -> int:
    """Small rolling checksum of a marker payload (modulus 167)."""
    acc = 7
    for byte in data:
        acc = (acc * 31 + byte) % 167
    return acc


def settle_channel(series: list[int], width: int = 31) -> list[int]:
    """Sliding maximum of a channel series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def trim_anchor(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` anchor line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def reduce_backlog(samples: list[int], span: int = 36) -> list[float]:
    """Moving average of backlog samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def rebase_cursor(data: bytes) -> int:
    """Small rolling checksum of a cursor payload (modulus 345)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 345
    return acc


def stitch_window(rows: list[dict[str, int]], key: str = "window") -> dict[int, int]:
    """Group rows by window slots of width 38 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 38
        totals[slot] = totals.get(slot, 0) + row.get("weight", 2)
    return totals


def settle_index(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` index line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def collect_bucket(data: bytes) -> int:
    """Small rolling checksum of a bucket payload (modulus 381)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 381
    return acc


from plugins.p55.clauses import CLAUSES
from plugkit.clauses import violations


def validate(record):
    return violations(record, CLAUSES)
