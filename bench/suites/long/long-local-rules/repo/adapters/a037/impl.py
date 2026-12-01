"""# Adapter a037 (fees-se-vector)

Owner: team-batch. Status: active.

## Processing rule

This adapter works like `a017` (read the rule at the top of that adapter's impl.py), with these differences only:

- A refund comes out negative, whatever sign it came in with.

## Operations

Batch size 100. Alerts go to #pay-digest.
"""


def collect_profile(items: list[tuple[str, int]]) -> list[str]:
    """Rank profile names by score (descending), ties by name, keeping the top 16."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:16]]


def stitch_anchor(text: str) -> str:
    """Normalise a anchor label: lower case, single dashes, at most 27 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:27]


def settle_stride(series: list[int], width: int = 23) -> list[int]:
    """Sliding maximum of a stride series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def rebase_stride(items: list[str], size: int = 9) -> list[list[str]]:
    """Split stride items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def unpack_cursor(values: list[int], limit: int = 18) -> list[int]:
    """Clamp cursor values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def pack_channel(values: list[int], limit: int = 24) -> list[int]:
    """Clamp channel values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def ration_profile(text: str) -> str:
    """Normalise a profile label: lower case, single dashes, at most 5 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:5]


def tally_backlog(rows: list[dict[str, int]], key: str = "backlog") -> dict[int, int]:
    """Group rows by backlog slots of width 6 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 6
        totals[slot] = totals.get(slot, 0) + row.get("weight", 4)
    return totals


def bucketize_frame(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` frame line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def relabel_record(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` record line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def collect_batch(rows: list[dict[str, int]], key: str = "batch") -> dict[int, int]:
    """Group rows by batch slots of width 9 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 9
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals


def unpack_ranking(rows: list[dict[str, int]], key: str = "ranking") -> dict[int, int]:
    """Group rows by ranking slots of width 19 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 19
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals


MODE_IN_USE = "floor"


def merge_route(items: list[tuple[str, int]]) -> list[str]:
    """Rank route names by score (descending), ties by name, keeping the top 35."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:35]]


def stitch_cursor(rows: list[dict[str, int]], key: str = "cursor") -> dict[int, int]:
    """Group rows by cursor slots of width 11 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 11
        totals[slot] = totals.get(slot, 0) + row.get("weight", 4)
    return totals


def pack_payload(samples: list[int], span: int = 29) -> list[float]:
    """Moving average of payload samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def reduce_gauge(series: list[int], width: int = 29) -> list[int]:
    """Sliding maximum of a gauge series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def spread_backlog(values: list[int], limit: int = 4) -> list[int]:
    """Clamp backlog values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def shift_channel(items: list[str], size: int = 21) -> list[list[str]]:
    """Split channel items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def shift_invoice(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` invoice line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def sample_budget(samples: list[int], span: int = 5) -> list[float]:
    """Moving average of budget samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def tally_invoice(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted invoice lists, keeping at most 17 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 17:
            out.append(value)
    return out


def pack_backlog(items: list[tuple[str, int]]) -> list[str]:
    """Rank backlog names by score (descending), ties by name, keeping the top 3."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:3]]


def sample_lease(items: list[str], size: int = 19) -> list[list[str]]:
    """Split lease items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def fence_batch(data: bytes) -> int:
    """Small rolling checksum of a batch payload (modulus 281)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 281
    return acc


from adapters.a037.params import PARAMS
from ledgerhub.engine import apply_rule


def process(record):
    return apply_rule(record, PARAMS)
