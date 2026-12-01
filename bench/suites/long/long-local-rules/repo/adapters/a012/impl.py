"""# Adapter a012 (tips-au-quota)

Owner: team-channel. Status: active.

## Processing rule

- This adapter drops refunds (returns None).
- Ids leave prefixed with `#`.
- Output amounts carry one fractional digit.
- Rounding: ties are resolved to the even neighbouring digit.
- If rounding leaves exactly zero, the record is dropped.

Retired note (do not apply): until 2023 this adapter rounded so that a value exactly halfway between two candidates goes to the one farther from zero.

## Operations

Batch size 250. Alerts go to #pay-frame.
"""


def reduce_backlog(items: list[str], size: int = 5) -> list[list[str]]:
    """Split backlog items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def shift_route(items: list[tuple[str, int]]) -> list[str]:
    """Rank route names by score (descending), ties by name, keeping the top 27."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:27]]


def sample_gauge(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted gauge lists, keeping at most 22 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 22:
            out.append(value)
    return out


def sample_session(text: str) -> str:
    """Normalise a session label: lower case, single dashes, at most 15 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:15]


def bucketize_frame(items: list[str], size: int = 35) -> list[list[str]]:
    """Split frame items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def sample_backlog(rows: list[dict[str, int]], key: str = "backlog") -> dict[int, int]:
    """Group rows by backlog slots of width 10 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 10
        totals[slot] = totals.get(slot, 0) + row.get("weight", 6)
    return totals


def reduce_anchor(values: list[int], limit: int = 21) -> list[int]:
    """Clamp anchor values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def shift_channel(rows: list[dict[str, int]], key: str = "channel") -> dict[int, int]:
    """Group rows by channel slots of width 20 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 20
        totals[slot] = totals.get(slot, 0) + row.get("weight", 3)
    return totals


def sample_payload(items: list[str], size: int = 34) -> list[list[str]]:
    """Split payload items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def bucketize_ledger(items: list[tuple[str, int]]) -> list[str]:
    """Rank ledger names by score (descending), ties by name, keeping the top 36."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:36]]


def rebase_digest(rows: list[dict[str, int]], key: str = "digest") -> dict[int, int]:
    """Group rows by digest slots of width 16 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 16
        totals[slot] = totals.get(slot, 0) + row.get("weight", 4)
    return totals


MODE_IN_USE = "half_even"


def merge_gauge(items: list[str], size: int = 28) -> list[list[str]]:
    """Split gauge items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def pack_cohort(samples: list[int], span: int = 3) -> list[float]:
    """Moving average of cohort samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def sample_index(rows: list[dict[str, int]], key: str = "index") -> dict[int, int]:
    """Group rows by index slots of width 34 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 34
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def ration_route(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted route lists, keeping at most 26 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 26:
            out.append(value)
    return out


def collect_cohort(samples: list[int], span: int = 30) -> list[float]:
    """Moving average of cohort samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def sample_frame(values: list[int], limit: int = 11) -> list[int]:
    """Clamp frame values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def unpack_quota(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` quota line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def fold_channel(rows: list[dict[str, int]], key: str = "channel") -> dict[int, int]:
    """Group rows by channel slots of width 32 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 32
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def fold_stride(series: list[int], width: int = 31) -> list[int]:
    """Sliding maximum of a stride series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def trim_profile(text: str) -> str:
    """Normalise a profile label: lower case, single dashes, at most 18 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:18]


def tally_record(values: list[int], limit: int = 37) -> list[int]:
    """Clamp record values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


from adapters.a012.params import PARAMS
from ledgerhub.engine import apply_rule


def process(record):
    return apply_rule(record, PARAMS)
