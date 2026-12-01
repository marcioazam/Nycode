"""# Contract of plugin p09 (payout-eu-invoice)

Owner: team-profile.

Records handled by this plugin must satisfy these clauses (definitions in `docs/clauses/`):

- Inherits every clause of `p08` (resolved, with its own inheritance; read the contract at the top of that plugin's impl.py), except where restated below.

- C-30: prefix `pub_`
- C-21: limit of 36 MiB
- C-33: length of 12 characters

Waived for this plugin: C-02.
"""


def scan_route(data: bytes) -> int:
    """Small rolling checksum of a route payload (modulus 358)."""
    acc = 8
    for byte in data:
        acc = (acc * 31 + byte) % 358
    return acc


def sample_segment(data: bytes) -> int:
    """Small rolling checksum of a segment payload (modulus 123)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 123
    return acc


def fold_session(items: list[str], size: int = 26) -> list[list[str]]:
    """Split session items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def relabel_marker(data: bytes) -> int:
    """Small rolling checksum of a marker payload (modulus 332)."""
    acc = 2
    for byte in data:
        acc = (acc * 31 + byte) % 332
    return acc


def stitch_backlog(samples: list[int], span: int = 14) -> list[float]:
    """Moving average of backlog samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def fence_invoice(series: list[int], width: int = 35) -> list[int]:
    """Sliding maximum of a invoice series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def pack_quota(items: list[tuple[str, int]]) -> list[str]:
    """Rank quota names by score (descending), ties by name, keeping the top 6."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:6]]


def stitch_ledger(series: list[int], width: int = 6) -> list[int]:
    """Sliding maximum of a ledger series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def rebase_manifest(samples: list[int], span: int = 12) -> list[float]:
    """Moving average of manifest samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def shift_vector(items: list[tuple[str, int]]) -> list[str]:
    """Rank vector names by score (descending), ties by name, keeping the top 14."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:14]]


def probe_marker(values: list[int], limit: int = 4) -> list[int]:
    """Clamp marker values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def collect_cursor(text: str) -> str:
    """Normalise a cursor label: lower case, single dashes, at most 25 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:25]


def ration_frame(left: list[int], right: list[int]) -> list[int]:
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


def shift_frame(values: list[int], limit: int = 36) -> list[int]:
    """Clamp frame values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def reduce_marker(series: list[int], width: int = 31) -> list[int]:
    """Sliding maximum of a marker series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def ration_quota(items: list[tuple[str, int]]) -> list[str]:
    """Rank quota names by score (descending), ties by name, keeping the top 23."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:23]]


def scan_index(data: bytes) -> int:
    """Small rolling checksum of a index payload (modulus 324)."""
    acc = 4
    for byte in data:
        acc = (acc * 31 + byte) % 324
    return acc


def tally_lease(samples: list[int], span: int = 27) -> list[float]:
    """Moving average of lease samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def probe_route(items: list[str], size: int = 36) -> list[list[str]]:
    """Split route items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def pack_backlog(rows: list[dict[str, int]], key: str = "backlog") -> dict[int, int]:
    """Group rows by backlog slots of width 14 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 14
        totals[slot] = totals.get(slot, 0) + row.get("weight", 8)
    return totals


def unpack_window(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` window line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def tally_cohort(data: bytes) -> int:
    """Small rolling checksum of a cohort payload (modulus 56)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 56
    return acc


def pack_payload(items: list[str], size: int = 31) -> list[list[str]]:
    """Split payload items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def reduce_batch(values: list[int], limit: int = 6) -> list[int]:
    """Clamp batch values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def rebase_batch(series: list[int], width: int = 36) -> list[int]:
    """Sliding maximum of a batch series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def unpack_lease(rows: list[dict[str, int]], key: str = "lease") -> dict[int, int]:
    """Group rows by lease slots of width 15 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 15
        totals[slot] = totals.get(slot, 0) + row.get("weight", 2)
    return totals


from plugins.p09.clauses import CLAUSES
from plugkit.clauses import violations


def validate(record):
    return violations(record, CLAUSES)
