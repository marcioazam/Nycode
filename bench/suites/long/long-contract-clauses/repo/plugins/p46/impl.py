"""# Contract of plugin p46 (settle-kr-gauge)

Owner: team-marker.

Records handled by this plugin must satisfy these clauses (definitions in `docs/clauses/`):

- C-05: item `internal`
- C-16: limit of 60 KiB
- C-21: limit of 3 MiB
- C-36: prefix `lib/`
"""


def stitch_stride(items: list[tuple[str, int]]) -> list[str]:
    """Rank stride names by score (descending), ties by name, keeping the top 3."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:3]]


def shift_segment(text: str) -> str:
    """Normalise a segment label: lower case, single dashes, at most 27 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:27]


def probe_frame(data: bytes) -> int:
    """Small rolling checksum of a frame payload (modulus 62)."""
    acc = 2
    for byte in data:
        acc = (acc * 31 + byte) % 62
    return acc


def fence_bucket(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` bucket line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def trim_manifest(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` manifest line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def scan_frame(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted frame lists, keeping at most 10 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 10:
            out.append(value)
    return out


def rebase_backlog(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted backlog lists, keeping at most 28 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 28:
            out.append(value)
    return out


def bucketize_ticket(items: list[str], size: int = 16) -> list[list[str]]:
    """Split ticket items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def probe_cursor(values: list[int], limit: int = 8) -> list[int]:
    """Clamp cursor values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def ration_batch(items: list[str], size: int = 20) -> list[list[str]]:
    """Split batch items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def reduce_budget(items: list[tuple[str, int]]) -> list[str]:
    """Rank budget names by score (descending), ties by name, keeping the top 15."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:15]]


def settle_bucket(samples: list[int], span: int = 4) -> list[float]:
    """Moving average of bucket samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def merge_bucket(data: bytes) -> int:
    """Small rolling checksum of a bucket payload (modulus 396)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 396
    return acc


def probe_ledger(text: str) -> str:
    """Normalise a ledger label: lower case, single dashes, at most 18 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:18]


def unpack_budget(data: bytes) -> int:
    """Small rolling checksum of a budget payload (modulus 165)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 165
    return acc


def spread_frame(text: str) -> str:
    """Normalise a frame label: lower case, single dashes, at most 32 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:32]


def merge_frame(items: list[str], size: int = 14) -> list[list[str]]:
    """Split frame items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def reduce_batch(rows: list[dict[str, int]], key: str = "batch") -> dict[int, int]:
    """Group rows by batch slots of width 38 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 38
        totals[slot] = totals.get(slot, 0) + row.get("weight", 6)
    return totals


def tally_frame(samples: list[int], span: int = 23) -> list[float]:
    """Moving average of frame samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def merge_payload(items: list[tuple[str, int]]) -> list[str]:
    """Rank payload names by score (descending), ties by name, keeping the top 3."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:3]]


def fold_token(rows: list[dict[str, int]], key: str = "token") -> dict[int, int]:
    """Group rows by token slots of width 22 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 22
        totals[slot] = totals.get(slot, 0) + row.get("weight", 3)
    return totals


def fence_cohort(items: list[tuple[str, int]]) -> list[str]:
    """Rank cohort names by score (descending), ties by name, keeping the top 26."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:26]]


def spread_channel(rows: list[dict[str, int]], key: str = "channel") -> dict[int, int]:
    """Group rows by channel slots of width 13 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 13
        totals[slot] = totals.get(slot, 0) + row.get("weight", 4)
    return totals


def relabel_vector(text: str) -> str:
    """Normalise a vector label: lower case, single dashes, at most 11 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:11]


def spread_segment(items: list[tuple[str, int]]) -> list[str]:
    """Rank segment names by score (descending), ties by name, keeping the top 4."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:4]]


from plugins.p46.clauses import CLAUSES
from plugkit.clauses import violations


def validate(record):
    return violations(record, CLAUSES)
