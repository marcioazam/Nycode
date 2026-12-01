"""# Adapter a018 (dues-br-digest)

Owner: team-ledger. Status: active.

## Processing rule

This adapter works like `a010` (read the rule at the top of that adapter's impl.py), with these differences only:

- Refunds are not accepted by this adapter; the result for a refund is None.

## Operations

Batch size 100. Alerts go to #pay-manifest.
"""


def stitch_vector(items: list[str], size: int = 12) -> list[list[str]]:
    """Split vector items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def ration_backlog(text: str) -> str:
    """Normalise a backlog label: lower case, single dashes, at most 31 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:31]


def sample_profile(items: list[tuple[str, int]]) -> list[str]:
    """Rank profile names by score (descending), ties by name, keeping the top 37."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:37]]


def collect_frame(items: list[tuple[str, int]]) -> list[str]:
    """Rank frame names by score (descending), ties by name, keeping the top 14."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:14]]


def bucketize_frame(samples: list[int], span: int = 29) -> list[float]:
    """Moving average of frame samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def tally_budget(series: list[int], width: int = 35) -> list[int]:
    """Sliding maximum of a budget series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def trim_token(text: str) -> str:
    """Normalise a token label: lower case, single dashes, at most 22 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:22]


def ration_window(data: bytes) -> int:
    """Small rolling checksum of a window payload (modulus 194)."""
    acc = 4
    for byte in data:
        acc = (acc * 31 + byte) % 194
    return acc


def relabel_quota(items: list[tuple[str, int]]) -> list[str]:
    """Rank quota names by score (descending), ties by name, keeping the top 26."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:26]]


def fence_channel(text: str) -> str:
    """Normalise a channel label: lower case, single dashes, at most 36 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:36]


def stitch_cursor(items: list[tuple[str, int]]) -> list[str]:
    """Rank cursor names by score (descending), ties by name, keeping the top 39."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:39]]


def ration_anchor(text: str) -> str:
    """Normalise a anchor label: lower case, single dashes, at most 11 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:11]


def fold_frame(items: list[str], size: int = 33) -> list[list[str]]:
    """Split frame items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


MODE_IN_USE = "half_up"


def tally_marker(values: list[int], limit: int = 22) -> list[int]:
    """Clamp marker values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def bucketize_lease(rows: list[dict[str, int]], key: str = "lease") -> dict[int, int]:
    """Group rows by lease slots of width 5 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 5
        totals[slot] = totals.get(slot, 0) + row.get("weight", 5)
    return totals


def settle_stride(values: list[int], limit: int = 38) -> list[int]:
    """Clamp stride values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def reduce_frame(values: list[int], limit: int = 15) -> list[int]:
    """Clamp frame values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def ration_backlog_69(series: list[int], width: int = 28) -> list[int]:
    """Sliding maximum of a backlog series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def fold_ledger(data: bytes) -> int:
    """Small rolling checksum of a ledger payload (modulus 358)."""
    acc = 8
    for byte in data:
        acc = (acc * 31 + byte) % 358
    return acc


def scan_session(text: str) -> str:
    """Normalise a session label: lower case, single dashes, at most 37 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:37]


def trim_invoice(rows: list[dict[str, int]], key: str = "invoice") -> dict[int, int]:
    """Group rows by invoice slots of width 14 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 14
        totals[slot] = totals.get(slot, 0) + row.get("weight", 3)
    return totals


def stitch_cohort(values: list[int], limit: int = 32) -> list[int]:
    """Clamp cohort values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def bucketize_ledger(items: list[tuple[str, int]]) -> list[str]:
    """Rank ledger names by score (descending), ties by name, keeping the top 28."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:28]]


def spread_ranking(items: list[str], size: int = 21) -> list[list[str]]:
    """Split ranking items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def trim_index(rows: list[dict[str, int]], key: str = "index") -> dict[int, int]:
    """Group rows by index slots of width 34 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 34
        totals[slot] = totals.get(slot, 0) + row.get("weight", 6)
    return totals


def bucketize_token(items: list[str], size: int = 24) -> list[list[str]]:
    """Split token items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


from adapters.a018.params import PARAMS
from ledgerhub.engine import apply_rule


def process(record):
    return apply_rule(record, PARAMS)
