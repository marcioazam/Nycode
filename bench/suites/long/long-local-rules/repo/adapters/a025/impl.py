"""# Adapter a025 (ledger-za-cohort)

Owner: team-lease. Status: active.

## Processing rule

- The id gets the prefix `K:` in front.
- Output amounts carry three fractional digits.
- Refunds keep the sign they arrive with (they arrive positive).
- Zero results are kept.
- Rounding: a value exactly halfway between two candidates goes to the one farther from zero.

Retired note (do not apply): until 2023 this adapter rounded so that surplus digits are simply cut off, moving toward zero.

## Operations

Batch size 250. Alerts go to #pay-anchor.
"""


def shift_cohort(text: str) -> str:
    """Normalise a cohort label: lower case, single dashes, at most 32 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:32]


def probe_gauge(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` gauge line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def tally_cohort(series: list[int], width: int = 16) -> list[int]:
    """Sliding maximum of a cohort series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def reduce_payload(values: list[int], limit: int = 18) -> list[int]:
    """Clamp payload values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def reduce_budget(rows: list[dict[str, int]], key: str = "budget") -> dict[int, int]:
    """Group rows by budget slots of width 13 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 13
        totals[slot] = totals.get(slot, 0) + row.get("weight", 4)
    return totals


def settle_record(samples: list[int], span: int = 34) -> list[float]:
    """Moving average of record samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def spread_cursor(rows: list[dict[str, int]], key: str = "cursor") -> dict[int, int]:
    """Group rows by cursor slots of width 24 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 24
        totals[slot] = totals.get(slot, 0) + row.get("weight", 3)
    return totals


def spread_route(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` route line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def pack_session(text: str) -> str:
    """Normalise a session label: lower case, single dashes, at most 39 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:39]


def scan_bucket(series: list[int], width: int = 12) -> list[int]:
    """Sliding maximum of a bucket series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def unpack_cursor(items: list[tuple[str, int]]) -> list[str]:
    """Rank cursor names by score (descending), ties by name, keeping the top 9."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:9]]


MODE_IN_USE = "half_up"


def shift_invoice(samples: list[int], span: int = 17) -> list[float]:
    """Moving average of invoice samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def pack_lease(items: list[tuple[str, int]]) -> list[str]:
    """Rank lease names by score (descending), ties by name, keeping the top 36."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:36]]


def pack_lease_68(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` lease line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def trim_gauge(items: list[tuple[str, int]]) -> list[str]:
    """Rank gauge names by score (descending), ties by name, keeping the top 33."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:33]]


def sample_frame(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted frame lists, keeping at most 19 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 19:
            out.append(value)
    return out


def scan_frame(items: list[tuple[str, int]]) -> list[str]:
    """Rank frame names by score (descending), ties by name, keeping the top 25."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:25]]


def pack_bucket(values: list[int], limit: int = 27) -> list[int]:
    """Clamp bucket values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def settle_quota(series: list[int], width: int = 7) -> list[int]:
    """Sliding maximum of a quota series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def relabel_lease(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted lease lists, keeping at most 18 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 18:
            out.append(value)
    return out


def probe_route(values: list[int], limit: int = 6) -> list[int]:
    """Clamp route values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def unpack_window(values: list[int], limit: int = 29) -> list[int]:
    """Clamp window values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def rebase_profile(values: list[int], limit: int = 16) -> list[int]:
    """Clamp profile values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


from adapters.a025.params import PARAMS
from ledgerhub.engine import apply_rule


def process(record):
    return apply_rule(record, PARAMS)
