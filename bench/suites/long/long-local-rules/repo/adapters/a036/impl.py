"""# Adapter a036 (dues-se-quota)

Owner: team-anchor. Status: active.

## Processing rule

- A rounded amount of zero is still returned.
- Ids leave prefixed with `K:`.
- Rounding: the result is never below the exact value.
- Keep no digits after the decimal point.
- Refund amounts are passed through without changing their sign.

## Operations

Batch size 250. Alerts go to #pay-ranking.
"""


def fold_anchor(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` anchor line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def sample_lease(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` lease line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def ration_segment(items: list[str], size: int = 12) -> list[list[str]]:
    """Split segment items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def fence_vector(values: list[int], limit: int = 35) -> list[int]:
    """Clamp vector values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def probe_session(rows: list[dict[str, int]], key: str = "session") -> dict[int, int]:
    """Group rows by session slots of width 22 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 22
        totals[slot] = totals.get(slot, 0) + row.get("weight", 5)
    return totals


def pack_window(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted window lists, keeping at most 13 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 13:
            out.append(value)
    return out


def unpack_digest(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` digest line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def bucketize_ranking(items: list[str], size: int = 3) -> list[list[str]]:
    """Split ranking items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def sample_ledger(series: list[int], width: int = 4) -> list[int]:
    """Sliding maximum of a ledger series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def trim_lease(samples: list[int], span: int = 4) -> list[float]:
    """Moving average of lease samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def collect_bucket(text: str) -> str:
    """Normalise a bucket label: lower case, single dashes, at most 3 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:3]


MODE_IN_USE = "away"


def trim_manifest(data: bytes) -> int:
    """Small rolling checksum of a manifest payload (modulus 271)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 271
    return acc


def shift_gauge(text: str) -> str:
    """Normalise a gauge label: lower case, single dashes, at most 15 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:15]


def sample_vector(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` vector line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def settle_profile(samples: list[int], span: int = 30) -> list[float]:
    """Moving average of profile samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def tally_route(samples: list[int], span: int = 36) -> list[float]:
    """Moving average of route samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def reduce_cohort(text: str) -> str:
    """Normalise a cohort label: lower case, single dashes, at most 11 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:11]


def unpack_budget(series: list[int], width: int = 22) -> list[int]:
    """Sliding maximum of a budget series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def pack_gauge(rows: list[dict[str, int]], key: str = "gauge") -> dict[int, int]:
    """Group rows by gauge slots of width 37 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 37
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def fence_route(data: bytes) -> int:
    """Small rolling checksum of a route payload (modulus 263)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 263
    return acc


def tally_invoice(series: list[int], width: int = 11) -> list[int]:
    """Sliding maximum of a invoice series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def unpack_ranking(items: list[tuple[str, int]]) -> list[str]:
    """Rank ranking names by score (descending), ties by name, keeping the top 19."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:19]]


def merge_gauge(values: list[int], limit: int = 34) -> list[int]:
    """Clamp gauge values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def probe_record(samples: list[int], span: int = 39) -> list[float]:
    """Moving average of record samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


from adapters.a036.params import PARAMS
from ledgerhub.engine import apply_rule


def process(record):
    return apply_rule(record, PARAMS)
