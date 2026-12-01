"""# Contract of plugin p41 (dues-us-ledger)

Owner: team-frame.

Records handled by this plugin must satisfy these clauses (definitions in `docs/clauses/`):

- Inherits every clause of `p04` (resolved, with its own inheritance; read the contract at the top of that plugin's impl.py), except where restated below.

- C-34: limit of 60 bytes
- C-39: prefix `data/`
"""


def stitch_segment(samples: list[int], span: int = 20) -> list[float]:
    """Moving average of segment samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def fold_anchor(data: bytes) -> int:
    """Small rolling checksum of a anchor payload (modulus 334)."""
    acc = 4
    for byte in data:
        acc = (acc * 31 + byte) % 334
    return acc


def bucketize_marker(items: list[str], size: int = 16) -> list[list[str]]:
    """Split marker items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def tally_cohort(data: bytes) -> int:
    """Small rolling checksum of a cohort payload (modulus 144)."""
    acc = 4
    for byte in data:
        acc = (acc * 31 + byte) % 144
    return acc


def stitch_channel(items: list[str], size: int = 34) -> list[list[str]]:
    """Split channel items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def fold_vector(text: str) -> str:
    """Normalise a vector label: lower case, single dashes, at most 3 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:3]


def fold_record(text: str) -> str:
    """Normalise a record label: lower case, single dashes, at most 25 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:25]


def sample_index(series: list[int], width: int = 21) -> list[int]:
    """Sliding maximum of a index series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def fold_route(rows: list[dict[str, int]], key: str = "route") -> dict[int, int]:
    """Group rows by route slots of width 11 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 11
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def spread_channel(values: list[int], limit: int = 9) -> list[int]:
    """Clamp channel values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def shift_payload(values: list[int], limit: int = 16) -> list[int]:
    """Clamp payload values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def stitch_anchor(samples: list[int], span: int = 32) -> list[float]:
    """Moving average of anchor samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def scan_stride(items: list[tuple[str, int]]) -> list[str]:
    """Rank stride names by score (descending), ties by name, keeping the top 26."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:26]]


def collect_digest(values: list[int], limit: int = 29) -> list[int]:
    """Clamp digest values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def tally_invoice(items: list[str], size: int = 17) -> list[list[str]]:
    """Split invoice items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def scan_budget(items: list[tuple[str, int]]) -> list[str]:
    """Rank budget names by score (descending), ties by name, keeping the top 37."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:37]]


def probe_session(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted session lists, keeping at most 39 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 39:
            out.append(value)
    return out


def spread_ranking(data: bytes) -> int:
    """Small rolling checksum of a ranking payload (modulus 267)."""
    acc = 7
    for byte in data:
        acc = (acc * 31 + byte) % 267
    return acc


def trim_quota(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` quota line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def shift_anchor(values: list[int], limit: int = 39) -> list[int]:
    """Clamp anchor values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def rebase_anchor(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted anchor lists, keeping at most 7 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 7:
            out.append(value)
    return out


def probe_stride(values: list[int], limit: int = 15) -> list[int]:
    """Clamp stride values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def ration_record(rows: list[dict[str, int]], key: str = "record") -> dict[int, int]:
    """Group rows by record slots of width 28 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 28
        totals[slot] = totals.get(slot, 0) + row.get("weight", 3)
    return totals


def sample_quota(text: str) -> str:
    """Normalise a quota label: lower case, single dashes, at most 9 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:9]


from plugins.p41.clauses import CLAUSES
from plugkit.clauses import violations


def validate(record):
    return violations(record, CLAUSES)
