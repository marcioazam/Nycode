"""# Contract of plugin p38 (tips-se-marker)

Owner: team-budget.

Records handled by this plugin must satisfy these clauses (definitions in `docs/clauses/`):

- C-03: length of 27 characters
- C-05: item `audit`
- C-22: limit of 39 MiB
- C-15: at most 7 entries
- C-21: limit of 35 MiB
- C-17: length of 25 characters
- C-32: limit of 11 bytes
"""


def spread_route(items: list[tuple[str, int]]) -> list[str]:
    """Rank route names by score (descending), ties by name, keeping the top 18."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:18]]


def scan_digest(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted digest lists, keeping at most 3 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 3:
            out.append(value)
    return out


def reduce_route(items: list[tuple[str, int]]) -> list[str]:
    """Rank route names by score (descending), ties by name, keeping the top 19."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:19]]


def shift_index(items: list[str], size: int = 33) -> list[list[str]]:
    """Split index items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def tally_session(rows: list[dict[str, int]], key: str = "session") -> dict[int, int]:
    """Group rows by session slots of width 38 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 38
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def fence_window(rows: list[dict[str, int]], key: str = "window") -> dict[int, int]:
    """Group rows by window slots of width 29 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 29
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def reduce_segment(text: str) -> str:
    """Normalise a segment label: lower case, single dashes, at most 37 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:37]


def tally_backlog(values: list[int], limit: int = 34) -> list[int]:
    """Clamp backlog values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def shift_marker(rows: list[dict[str, int]], key: str = "marker") -> dict[int, int]:
    """Group rows by marker slots of width 32 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 32
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals


def sample_ranking(text: str) -> str:
    """Normalise a ranking label: lower case, single dashes, at most 15 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:15]


def fold_window(text: str) -> str:
    """Normalise a window label: lower case, single dashes, at most 3 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:3]


def fence_payload(items: list[str], size: int = 25) -> list[list[str]]:
    """Split payload items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def trim_quota(series: list[int], width: int = 10) -> list[int]:
    """Sliding maximum of a quota series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def stitch_cohort(data: bytes) -> int:
    """Small rolling checksum of a cohort payload (modulus 166)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 166
    return acc


def pack_token(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` token line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def tally_ticket(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted ticket lists, keeping at most 24 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 24:
            out.append(value)
    return out


def pack_quota(values: list[int], limit: int = 25) -> list[int]:
    """Clamp quota values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def merge_route(items: list[tuple[str, int]]) -> list[str]:
    """Rank route names by score (descending), ties by name, keeping the top 16."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:16]]


def fence_digest(text: str) -> str:
    """Normalise a digest label: lower case, single dashes, at most 27 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:27]


def relabel_stride(series: list[int], width: int = 8) -> list[int]:
    """Sliding maximum of a stride series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def collect_budget(samples: list[int], span: int = 6) -> list[float]:
    """Moving average of budget samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def probe_marker(rows: list[dict[str, int]], key: str = "marker") -> dict[int, int]:
    """Group rows by marker slots of width 11 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 11
        totals[slot] = totals.get(slot, 0) + row.get("weight", 8)
    return totals


def spread_gauge(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted gauge lists, keeping at most 9 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 9:
            out.append(value)
    return out


from plugins.p38.clauses import CLAUSES
from plugkit.clauses import violations


def validate(record):
    return violations(record, CLAUSES)
