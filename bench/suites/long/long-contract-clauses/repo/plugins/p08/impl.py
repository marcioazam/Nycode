"""# Contract of plugin p08 (tips-br-cursor)

Owner: team-session.

Records handled by this plugin must satisfy these clauses (definitions in `docs/clauses/`):

- Inherits every clause of `p05` (resolved, with its own inheritance; read the contract at the top of that plugin's impl.py), except where restated below.

- C-22: limit of 37 MiB
- C-39: prefix `~`

Waived for this plugin: C-19.
"""


def settle_ledger(samples: list[int], span: int = 22) -> list[float]:
    """Moving average of ledger samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def unpack_record(samples: list[int], span: int = 5) -> list[float]:
    """Moving average of record samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def fence_budget(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted budget lists, keeping at most 11 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 11:
            out.append(value)
    return out


def stitch_window(series: list[int], width: int = 26) -> list[int]:
    """Sliding maximum of a window series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def trim_backlog(rows: list[dict[str, int]], key: str = "backlog") -> dict[int, int]:
    """Group rows by backlog slots of width 14 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 14
        totals[slot] = totals.get(slot, 0) + row.get("weight", 6)
    return totals


def scan_profile(items: list[tuple[str, int]]) -> list[str]:
    """Rank profile names by score (descending), ties by name, keeping the top 32."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:32]]


def relabel_channel(rows: list[dict[str, int]], key: str = "channel") -> dict[int, int]:
    """Group rows by channel slots of width 38 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 38
        totals[slot] = totals.get(slot, 0) + row.get("weight", 3)
    return totals


def spread_gauge(text: str) -> str:
    """Normalise a gauge label: lower case, single dashes, at most 19 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:19]


def settle_vector(items: list[tuple[str, int]]) -> list[str]:
    """Rank vector names by score (descending), ties by name, keeping the top 11."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:11]]


def shift_stride(items: list[tuple[str, int]]) -> list[str]:
    """Rank stride names by score (descending), ties by name, keeping the top 23."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:23]]


def relabel_lease(rows: list[dict[str, int]], key: str = "lease") -> dict[int, int]:
    """Group rows by lease slots of width 21 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 21
        totals[slot] = totals.get(slot, 0) + row.get("weight", 2)
    return totals


def unpack_ticket(samples: list[int], span: int = 26) -> list[float]:
    """Moving average of ticket samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def tally_cohort(rows: list[dict[str, int]], key: str = "cohort") -> dict[int, int]:
    """Group rows by cohort slots of width 18 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 18
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals


def ration_manifest(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` manifest line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def fence_ledger(values: list[int], limit: int = 21) -> list[int]:
    """Clamp ledger values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def merge_lease(samples: list[int], span: int = 28) -> list[float]:
    """Moving average of lease samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def stitch_ledger(items: list[str], size: int = 17) -> list[list[str]]:
    """Split ledger items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def merge_token(items: list[tuple[str, int]]) -> list[str]:
    """Rank token names by score (descending), ties by name, keeping the top 19."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:19]]


def probe_manifest(data: bytes) -> int:
    """Small rolling checksum of a manifest payload (modulus 166)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 166
    return acc


def stitch_budget(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted budget lists, keeping at most 17 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 17:
            out.append(value)
    return out


def fold_record(values: list[int], limit: int = 34) -> list[int]:
    """Clamp record values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def sample_cohort(samples: list[int], span: int = 6) -> list[float]:
    """Moving average of cohort samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def sample_anchor(data: bytes) -> int:
    """Small rolling checksum of a anchor payload (modulus 97)."""
    acc = 7
    for byte in data:
        acc = (acc * 31 + byte) % 97
    return acc


def tally_record(items: list[tuple[str, int]]) -> list[str]:
    """Rank record names by score (descending), ties by name, keeping the top 20."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:20]]


from plugins.p08.clauses import CLAUSES
from plugkit.clauses import violations


def validate(record):
    return violations(record, CLAUSES)
