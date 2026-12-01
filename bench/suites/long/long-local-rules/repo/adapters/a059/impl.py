"""# Adapter a059 (refund-br-quota)

Owner: team-cohort. Status: active.

## Processing rule

- Refunds are not accepted by this adapter; the result for a refund is None.
- A record whose rounded amount is zero is discarded (None).
- The scale is 4.
- Rounding: surplus digits are simply cut off, moving toward zero.
- Ids leave prefixed with `#`.

Retired note (do not apply): until 2023 this adapter rounded so that values are rounded toward positive infinity.

## Operations

Batch size 250. Alerts go to #pay-ledger.
"""


def shift_token(data: bytes) -> int:
    """Small rolling checksum of a token payload (modulus 366)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 366
    return acc


def relabel_invoice(values: list[int], limit: int = 22) -> list[int]:
    """Clamp invoice values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def spread_route(items: list[tuple[str, int]]) -> list[str]:
    """Rank route names by score (descending), ties by name, keeping the top 15."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:15]]


def fence_batch(data: bytes) -> int:
    """Small rolling checksum of a batch payload (modulus 174)."""
    acc = 4
    for byte in data:
        acc = (acc * 31 + byte) % 174
    return acc


def sample_bucket(rows: list[dict[str, int]], key: str = "bucket") -> dict[int, int]:
    """Group rows by bucket slots of width 39 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 39
        totals[slot] = totals.get(slot, 0) + row.get("weight", 4)
    return totals


def fence_window(items: list[tuple[str, int]]) -> list[str]:
    """Rank window names by score (descending), ties by name, keeping the top 36."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:36]]


def spread_budget(text: str) -> str:
    """Normalise a budget label: lower case, single dashes, at most 25 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:25]


def probe_anchor(data: bytes) -> int:
    """Small rolling checksum of a anchor payload (modulus 66)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 66
    return acc


def reduce_budget(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted budget lists, keeping at most 24 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 24:
            out.append(value)
    return out


def relabel_ticket(samples: list[int], span: int = 31) -> list[float]:
    """Moving average of ticket samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def scan_batch(data: bytes) -> int:
    """Small rolling checksum of a batch payload (modulus 203)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 203
    return acc


def shift_marker(samples: list[int], span: int = 37) -> list[float]:
    """Moving average of marker samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def probe_ranking(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted ranking lists, keeping at most 39 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 39:
            out.append(value)
    return out


MODE_IN_USE = "half_up"


def stitch_frame(rows: list[dict[str, int]], key: str = "frame") -> dict[int, int]:
    """Group rows by frame slots of width 23 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 23
        totals[slot] = totals.get(slot, 0) + row.get("weight", 3)
    return totals


def sample_route(rows: list[dict[str, int]], key: str = "route") -> dict[int, int]:
    """Group rows by route slots of width 31 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 31
        totals[slot] = totals.get(slot, 0) + row.get("weight", 3)
    return totals


def pack_cohort(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted cohort lists, keeping at most 18 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 18:
            out.append(value)
    return out


def scan_ticket(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted ticket lists, keeping at most 7 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 7:
            out.append(value)
    return out


def fold_route(data: bytes) -> int:
    """Small rolling checksum of a route payload (modulus 205)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 205
    return acc


def probe_ranking_56(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` ranking line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def collect_quota(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` quota line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def tally_quota(items: list[str], size: int = 28) -> list[list[str]]:
    """Split quota items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def tally_ticket(data: bytes) -> int:
    """Small rolling checksum of a ticket payload (modulus 122)."""
    acc = 2
    for byte in data:
        acc = (acc * 31 + byte) % 122
    return acc


def trim_frame(data: bytes) -> int:
    """Small rolling checksum of a frame payload (modulus 365)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 365
    return acc


def rebase_manifest(values: list[int], limit: int = 16) -> list[int]:
    """Clamp manifest values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


from adapters.a059.params import PARAMS
from ledgerhub.engine import apply_rule


def process(record):
    return apply_rule(record, PARAMS)
