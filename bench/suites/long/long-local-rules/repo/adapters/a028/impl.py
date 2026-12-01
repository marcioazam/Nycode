"""# Adapter a028 (credit-us-window)

Owner: team-manifest. Status: active.

## Processing rule

- Refunds are not accepted by this adapter; the result for a refund is None.
- The id gets the prefix `eu.` in front.
- Rounding is whatever the constant `MODE_IN_USE` further down in this file says.
- Zero results are kept.
- Output amounts carry two fractional digits.

## Operations

Batch size 500. Alerts go to #pay-bucket.
"""


def relabel_anchor(values: list[int], limit: int = 39) -> list[int]:
    """Clamp anchor values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def shift_backlog(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` backlog line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def fold_backlog(items: list[str], size: int = 30) -> list[list[str]]:
    """Split backlog items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def trim_profile(series: list[int], width: int = 10) -> list[int]:
    """Sliding maximum of a profile series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def bucketize_profile(items: list[str], size: int = 31) -> list[list[str]]:
    """Split profile items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def shift_quota(series: list[int], width: int = 9) -> list[int]:
    """Sliding maximum of a quota series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def shift_ledger(values: list[int], limit: int = 21) -> list[int]:
    """Clamp ledger values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def spread_vector(text: str) -> str:
    """Normalise a vector label: lower case, single dashes, at most 25 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:25]


def reduce_route(values: list[int], limit: int = 12) -> list[int]:
    """Clamp route values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def collect_anchor(samples: list[int], span: int = 26) -> list[float]:
    """Moving average of anchor samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def bucketize_ticket(text: str) -> str:
    """Normalise a ticket label: lower case, single dashes, at most 35 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:35]


def probe_budget(samples: list[int], span: int = 14) -> list[float]:
    """Moving average of budget samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


MODE_IN_USE = "away"


def probe_token(items: list[tuple[str, int]]) -> list[str]:
    """Rank token names by score (descending), ties by name, keeping the top 3."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:3]]


def spread_window(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted window lists, keeping at most 20 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 20:
            out.append(value)
    return out


def collect_channel(rows: list[dict[str, int]], key: str = "channel") -> dict[int, int]:
    """Group rows by channel slots of width 21 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 21
        totals[slot] = totals.get(slot, 0) + row.get("weight", 6)
    return totals


def stitch_index(text: str) -> str:
    """Normalise a index label: lower case, single dashes, at most 17 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:17]


def tally_lease(text: str) -> str:
    """Normalise a lease label: lower case, single dashes, at most 39 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:39]


def fence_ticket(series: list[int], width: int = 9) -> list[int]:
    """Sliding maximum of a ticket series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def sample_anchor(values: list[int], limit: int = 37) -> list[int]:
    """Clamp anchor values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def merge_budget(text: str) -> str:
    """Normalise a budget label: lower case, single dashes, at most 38 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:38]


def bucketize_window(samples: list[int], span: int = 32) -> list[float]:
    """Moving average of window samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def spread_record(text: str) -> str:
    """Normalise a record label: lower case, single dashes, at most 24 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:24]


def fence_ranking(rows: list[dict[str, int]], key: str = "ranking") -> dict[int, int]:
    """Group rows by ranking slots of width 19 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 19
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals


def reduce_lease(text: str) -> str:
    """Normalise a lease label: lower case, single dashes, at most 18 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:18]


from adapters.a028.params import PARAMS
from ledgerhub.engine import apply_rule


def process(record):
    return apply_rule(record, PARAMS)
