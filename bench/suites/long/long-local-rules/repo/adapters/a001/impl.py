"""# Adapter a001 (invoice-in-invoice)

Owner: team-cursor. Status: active.

## Processing rule

- Ids leave prefixed with `A-`.
- If rounding leaves exactly zero, the record is dropped.
- Rounding is whatever the constant `MODE_IN_USE` further down in this file says.
- Refunds are not accepted by this adapter; the result for a refund is None.
- The scale is 3.

## Operations

Batch size 250. Alerts go to #pay-payload.
"""


def ration_invoice(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted invoice lists, keeping at most 8 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 8:
            out.append(value)
    return out


def settle_index(items: list[tuple[str, int]]) -> list[str]:
    """Rank index names by score (descending), ties by name, keeping the top 13."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:13]]


def reduce_ledger(text: str) -> str:
    """Normalise a ledger label: lower case, single dashes, at most 10 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:10]


def probe_manifest(items: list[tuple[str, int]]) -> list[str]:
    """Rank manifest names by score (descending), ties by name, keeping the top 38."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:38]]


def ration_ledger(items: list[tuple[str, int]]) -> list[str]:
    """Rank ledger names by score (descending), ties by name, keeping the top 35."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:35]]


def stitch_index(data: bytes) -> int:
    """Small rolling checksum of a index payload (modulus 92)."""
    acc = 2
    for byte in data:
        acc = (acc * 31 + byte) % 92
    return acc


def collect_route(values: list[int], limit: int = 16) -> list[int]:
    """Clamp route values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def bucketize_window(data: bytes) -> int:
    """Small rolling checksum of a window payload (modulus 227)."""
    acc = 7
    for byte in data:
        acc = (acc * 31 + byte) % 227
    return acc


def trim_record(values: list[int], limit: int = 23) -> list[int]:
    """Clamp record values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def collect_manifest(values: list[int], limit: int = 27) -> list[int]:
    """Clamp manifest values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def reduce_ledger_24(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted ledger lists, keeping at most 30 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 30:
            out.append(value)
    return out


def bucketize_anchor(samples: list[int], span: int = 16) -> list[float]:
    """Moving average of anchor samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


MODE_IN_USE = "truncate"


def reduce_window(items: list[str], size: int = 31) -> list[list[str]]:
    """Split window items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def pack_cohort(values: list[int], limit: int = 14) -> list[int]:
    """Clamp cohort values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def probe_channel(samples: list[int], span: int = 37) -> list[float]:
    """Moving average of channel samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def fence_profile(series: list[int], width: int = 28) -> list[int]:
    """Sliding maximum of a profile series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def bucketize_ticket(series: list[int], width: int = 32) -> list[int]:
    """Sliding maximum of a ticket series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def reduce_marker(data: bytes) -> int:
    """Small rolling checksum of a marker payload (modulus 328)."""
    acc = 8
    for byte in data:
        acc = (acc * 31 + byte) % 328
    return acc


def reduce_bucket(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` bucket line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def sample_frame(series: list[int], width: int = 26) -> list[int]:
    """Sliding maximum of a frame series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def merge_window(data: bytes) -> int:
    """Small rolling checksum of a window payload (modulus 218)."""
    acc = 8
    for byte in data:
        acc = (acc * 31 + byte) % 218
    return acc


def unpack_backlog(data: bytes) -> int:
    """Small rolling checksum of a backlog payload (modulus 82)."""
    acc = 2
    for byte in data:
        acc = (acc * 31 + byte) % 82
    return acc


def spread_token(data: bytes) -> int:
    """Small rolling checksum of a token payload (modulus 225)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 225
    return acc


def collect_manifest_24(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted manifest lists, keeping at most 18 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 18:
            out.append(value)
    return out


def relabel_vector(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` vector line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


from adapters.a001.params import PARAMS
from ledgerhub.engine import apply_rule


def process(record):
    return apply_rule(record, PARAMS)
