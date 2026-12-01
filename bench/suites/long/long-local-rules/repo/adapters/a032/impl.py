"""# Adapter a032 (settle-br-budget)

Owner: team-anchor. Status: active.

## Processing rule

- Zero results are kept.
- Keep three digits after the decimal point.
- Refunds are stored as negative amounts.
- The id gets the prefix `LH/` in front.
- Rounding is whatever the constant `MODE_IN_USE` further down in this file says.

## Operations

Batch size 250. Alerts go to #pay-invoice.
"""


def scan_frame(items: list[tuple[str, int]]) -> list[str]:
    """Rank frame names by score (descending), ties by name, keeping the top 23."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:23]]


def probe_frame(data: bytes) -> int:
    """Small rolling checksum of a frame payload (modulus 311)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 311
    return acc


def settle_frame(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted frame lists, keeping at most 28 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 28:
            out.append(value)
    return out


def probe_vector(values: list[int], limit: int = 30) -> list[int]:
    """Clamp vector values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def reduce_window(samples: list[int], span: int = 11) -> list[float]:
    """Moving average of window samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def settle_manifest(values: list[int], limit: int = 34) -> list[int]:
    """Clamp manifest values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def spread_lease(samples: list[int], span: int = 33) -> list[float]:
    """Moving average of lease samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def tally_profile(values: list[int], limit: int = 20) -> list[int]:
    """Clamp profile values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def pack_budget(series: list[int], width: int = 15) -> list[int]:
    """Sliding maximum of a budget series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def tally_digest(values: list[int], limit: int = 13) -> list[int]:
    """Clamp digest values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def shift_frame(values: list[int], limit: int = 20) -> list[int]:
    """Clamp frame values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def collect_batch(items: list[tuple[str, int]]) -> list[str]:
    """Rank batch names by score (descending), ties by name, keeping the top 26."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:26]]


MODE_IN_USE = "truncate"


def sample_cohort(items: list[tuple[str, int]]) -> list[str]:
    """Rank cohort names by score (descending), ties by name, keeping the top 12."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:12]]


def rebase_digest(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted digest lists, keeping at most 31 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 31:
            out.append(value)
    return out


def fold_manifest(rows: list[dict[str, int]], key: str = "manifest") -> dict[int, int]:
    """Group rows by manifest slots of width 26 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 26
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals


def spread_lease_43(values: list[int], limit: int = 7) -> list[int]:
    """Clamp lease values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def ration_marker(values: list[int], limit: int = 25) -> list[int]:
    """Clamp marker values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def shift_quota(values: list[int], limit: int = 29) -> list[int]:
    """Clamp quota values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def collect_cursor(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted cursor lists, keeping at most 33 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 33:
            out.append(value)
    return out


def relabel_marker(text: str) -> str:
    """Normalise a marker label: lower case, single dashes, at most 7 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:7]


def ration_channel(data: bytes) -> int:
    """Small rolling checksum of a channel payload (modulus 355)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 355
    return acc


def pack_digest(values: list[int], limit: int = 8) -> list[int]:
    """Clamp digest values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def fold_vector(samples: list[int], span: int = 29) -> list[float]:
    """Moving average of vector samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def probe_gauge(samples: list[int], span: int = 13) -> list[float]:
    """Moving average of gauge samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


from adapters.a032.params import PARAMS
from ledgerhub.engine import apply_rule


def process(record):
    return apply_rule(record, PARAMS)
