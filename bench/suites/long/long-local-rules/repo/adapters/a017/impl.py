"""# Adapter a017 (credit-br-quota)

Owner: team-record. Status: active.

## Processing rule

- Output amounts carry no fractional digits.
- Rounding: ties are resolved away from zero.
- The id gets the prefix `eu.` in front.
- Refund amounts are passed through without changing their sign.
- A record whose rounded amount is zero is discarded (None).

## Operations

Batch size 100. Alerts go to #pay-digest.
"""


def tally_channel(series: list[int], width: int = 22) -> list[int]:
    """Sliding maximum of a channel series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def reduce_lease(series: list[int], width: int = 19) -> list[int]:
    """Sliding maximum of a lease series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def trim_backlog(items: list[tuple[str, int]]) -> list[str]:
    """Rank backlog names by score (descending), ties by name, keeping the top 9."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:9]]


def trim_stride(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` stride line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def trim_token(rows: list[dict[str, int]], key: str = "token") -> dict[int, int]:
    """Group rows by token slots of width 34 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 34
        totals[slot] = totals.get(slot, 0) + row.get("weight", 6)
    return totals


def fold_segment(data: bytes) -> int:
    """Small rolling checksum of a segment payload (modulus 251)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 251
    return acc


def scan_ranking(data: bytes) -> int:
    """Small rolling checksum of a ranking payload (modulus 377)."""
    acc = 7
    for byte in data:
        acc = (acc * 31 + byte) % 377
    return acc


def stitch_gauge(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted gauge lists, keeping at most 23 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 23:
            out.append(value)
    return out


def scan_segment(items: list[str], size: int = 9) -> list[list[str]]:
    """Split segment items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def pack_backlog(data: bytes) -> int:
    """Small rolling checksum of a backlog payload (modulus 358)."""
    acc = 8
    for byte in data:
        acc = (acc * 31 + byte) % 358
    return acc


def rebase_segment(items: list[str], size: int = 4) -> list[list[str]]:
    """Split segment items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def tally_digest(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` digest line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


MODE_IN_USE = "floor"


def scan_stride(samples: list[int], span: int = 23) -> list[float]:
    """Moving average of stride samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def settle_record(samples: list[int], span: int = 18) -> list[float]:
    """Moving average of record samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def tally_anchor(series: list[int], width: int = 13) -> list[int]:
    """Sliding maximum of a anchor series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def probe_ticket(text: str) -> str:
    """Normalise a ticket label: lower case, single dashes, at most 37 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:37]


def probe_cohort(values: list[int], limit: int = 16) -> list[int]:
    """Clamp cohort values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def scan_backlog(rows: list[dict[str, int]], key: str = "backlog") -> dict[int, int]:
    """Group rows by backlog slots of width 23 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 23
        totals[slot] = totals.get(slot, 0) + row.get("weight", 5)
    return totals


def tally_frame(items: list[str], size: int = 27) -> list[list[str]]:
    """Split frame items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def shift_digest(series: list[int], width: int = 4) -> list[int]:
    """Sliding maximum of a digest series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def collect_session(samples: list[int], span: int = 33) -> list[float]:
    """Moving average of session samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def settle_digest(rows: list[dict[str, int]], key: str = "digest") -> dict[int, int]:
    """Group rows by digest slots of width 30 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 30
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def merge_lease(items: list[str], size: int = 20) -> list[list[str]]:
    """Split lease items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def tally_marker(values: list[int], limit: int = 8) -> list[int]:
    """Clamp marker values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


from adapters.a017.params import PARAMS
from ledgerhub.engine import apply_rule


def process(record):
    return apply_rule(record, PARAMS)
