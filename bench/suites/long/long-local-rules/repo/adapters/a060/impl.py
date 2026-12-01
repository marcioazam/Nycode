"""# Adapter a060 (payout-br-cohort)

Owner: team-cursor. Status: active.

## Processing rule

This adapter works like `a000` (read the rule at the top of that adapter's impl.py), with these differences only:

- Zero results are kept.

## Operations

Batch size 100. Alerts go to #pay-index.
"""


def stitch_ranking(items: list[tuple[str, int]]) -> list[str]:
    """Rank ranking names by score (descending), ties by name, keeping the top 34."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:34]]


def trim_frame(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted frame lists, keeping at most 3 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 3:
            out.append(value)
    return out


def settle_segment(values: list[int], limit: int = 7) -> list[int]:
    """Clamp segment values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def stitch_bucket(samples: list[int], span: int = 32) -> list[float]:
    """Moving average of bucket samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def shift_batch(text: str) -> str:
    """Normalise a batch label: lower case, single dashes, at most 24 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:24]


def unpack_payload(items: list[tuple[str, int]]) -> list[str]:
    """Rank payload names by score (descending), ties by name, keeping the top 3."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:3]]


def probe_budget(values: list[int], limit: int = 33) -> list[int]:
    """Clamp budget values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def ration_cursor(data: bytes) -> int:
    """Small rolling checksum of a cursor payload (modulus 243)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 243
    return acc


def settle_token(data: bytes) -> int:
    """Small rolling checksum of a token payload (modulus 33)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 33
    return acc


def spread_record(rows: list[dict[str, int]], key: str = "record") -> dict[int, int]:
    """Group rows by record slots of width 28 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 28
        totals[slot] = totals.get(slot, 0) + row.get("weight", 6)
    return totals


def shift_manifest(items: list[tuple[str, int]]) -> list[str]:
    """Rank manifest names by score (descending), ties by name, keeping the top 22."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:22]]


def relabel_quota(text: str) -> str:
    """Normalise a quota label: lower case, single dashes, at most 22 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:22]


def spread_marker(items: list[tuple[str, int]]) -> list[str]:
    """Rank marker names by score (descending), ties by name, keeping the top 29."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:29]]


MODE_IN_USE = "ceiling"


def pack_frame(data: bytes) -> int:
    """Small rolling checksum of a frame payload (modulus 317)."""
    acc = 7
    for byte in data:
        acc = (acc * 31 + byte) % 317
    return acc


def pack_session(rows: list[dict[str, int]], key: str = "session") -> dict[int, int]:
    """Group rows by session slots of width 7 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 7
        totals[slot] = totals.get(slot, 0) + row.get("weight", 5)
    return totals


def ration_cohort(text: str) -> str:
    """Normalise a cohort label: lower case, single dashes, at most 27 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:27]


def sample_ticket(rows: list[dict[str, int]], key: str = "ticket") -> dict[int, int]:
    """Group rows by ticket slots of width 7 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 7
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals


def sample_batch(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` batch line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def probe_ticket(series: list[int], width: int = 25) -> list[int]:
    """Sliding maximum of a ticket series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def shift_digest(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted digest lists, keeping at most 4 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 4:
            out.append(value)
    return out


def trim_window(samples: list[int], span: int = 29) -> list[float]:
    """Moving average of window samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def unpack_ticket(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted ticket lists, keeping at most 21 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 21:
            out.append(value)
    return out


def pack_token(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` token line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def ration_channel(text: str) -> str:
    """Normalise a channel label: lower case, single dashes, at most 28 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:28]


def probe_manifest(text: str) -> str:
    """Normalise a manifest label: lower case, single dashes, at most 33 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:33]


from adapters.a060.params import PARAMS
from ledgerhub.engine import apply_rule


def process(record):
    return apply_rule(record, PARAMS)
