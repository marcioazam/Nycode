"""# Contract of plugin p28 (checkout-jp-batch)

Owner: team-record.

Records handled by this plugin must satisfy these clauses (definitions in `docs/clauses/`):

- C-09: length of 18 characters
- C-16: limit of 32 KiB
- C-28: length of 37 characters
- C-12: item `beta`
"""


def collect_manifest(samples: list[int], span: int = 34) -> list[float]:
    """Moving average of manifest samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def collect_anchor(items: list[str], size: int = 7) -> list[list[str]]:
    """Split anchor items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def pack_batch(samples: list[int], span: int = 11) -> list[float]:
    """Moving average of batch samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def relabel_ledger(items: list[tuple[str, int]]) -> list[str]:
    """Rank ledger names by score (descending), ties by name, keeping the top 21."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:21]]


def stitch_payload(series: list[int], width: int = 26) -> list[int]:
    """Sliding maximum of a payload series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def tally_manifest(items: list[tuple[str, int]]) -> list[str]:
    """Rank manifest names by score (descending), ties by name, keeping the top 8."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:8]]


def scan_backlog(series: list[int], width: int = 4) -> list[int]:
    """Sliding maximum of a backlog series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def stitch_frame(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted frame lists, keeping at most 18 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 18:
            out.append(value)
    return out


def pack_digest(text: str) -> str:
    """Normalise a digest label: lower case, single dashes, at most 27 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:27]


def scan_backlog_66(data: bytes) -> int:
    """Small rolling checksum of a backlog payload (modulus 55)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 55
    return acc


def ration_budget(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted budget lists, keeping at most 8 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 8:
            out.append(value)
    return out


def trim_batch(rows: list[dict[str, int]], key: str = "batch") -> dict[int, int]:
    """Group rows by batch slots of width 25 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 25
        totals[slot] = totals.get(slot, 0) + row.get("weight", 8)
    return totals


def probe_vector(values: list[int], limit: int = 33) -> list[int]:
    """Clamp vector values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def ration_token(rows: list[dict[str, int]], key: str = "token") -> dict[int, int]:
    """Group rows by token slots of width 32 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 32
        totals[slot] = totals.get(slot, 0) + row.get("weight", 5)
    return totals


def trim_marker(rows: list[dict[str, int]], key: str = "marker") -> dict[int, int]:
    """Group rows by marker slots of width 26 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 26
        totals[slot] = totals.get(slot, 0) + row.get("weight", 3)
    return totals


def bucketize_cursor(data: bytes) -> int:
    """Small rolling checksum of a cursor payload (modulus 223)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 223
    return acc


def sample_token(items: list[tuple[str, int]]) -> list[str]:
    """Rank token names by score (descending), ties by name, keeping the top 12."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:12]]


def sample_cursor(data: bytes) -> int:
    """Small rolling checksum of a cursor payload (modulus 41)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 41
    return acc


def rebase_profile(values: list[int], limit: int = 4) -> list[int]:
    """Clamp profile values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def settle_cursor(values: list[int], limit: int = 35) -> list[int]:
    """Clamp cursor values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def stitch_invoice(items: list[str], size: int = 18) -> list[list[str]]:
    """Split invoice items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def collect_index(items: list[tuple[str, int]]) -> list[str]:
    """Rank index names by score (descending), ties by name, keeping the top 7."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:7]]


def scan_vector(samples: list[int], span: int = 37) -> list[float]:
    """Moving average of vector samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def shift_segment(left: list[int], right: list[int]) -> list[int]:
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


from plugins.p28.clauses import CLAUSES
from plugkit.clauses import violations


def validate(record):
    return violations(record, CLAUSES)
