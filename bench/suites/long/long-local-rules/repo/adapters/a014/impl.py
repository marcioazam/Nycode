"""# Adapter a014 (refund-se-record)

Owner: team-profile. Status: active.

## Processing rule

This adapter works like `a010` (read the rule at the top of that adapter's impl.py), with these differences only:

- Zero results are kept.

## Operations

Batch size 250. Alerts go to #pay-bucket.
"""


def fold_backlog(samples: list[int], span: int = 27) -> list[float]:
    """Moving average of backlog samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def relabel_profile(data: bytes) -> int:
    """Small rolling checksum of a profile payload (modulus 76)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 76
    return acc


def stitch_batch(series: list[int], width: int = 13) -> list[int]:
    """Sliding maximum of a batch series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def pack_backlog(data: bytes) -> int:
    """Small rolling checksum of a backlog payload (modulus 134)."""
    acc = 4
    for byte in data:
        acc = (acc * 31 + byte) % 134
    return acc


def merge_segment(text: str) -> str:
    """Normalise a segment label: lower case, single dashes, at most 23 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:23]


def shift_ranking(series: list[int], width: int = 25) -> list[int]:
    """Sliding maximum of a ranking series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def spread_cohort(text: str) -> str:
    """Normalise a cohort label: lower case, single dashes, at most 15 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:15]


def tally_lease(data: bytes) -> int:
    """Small rolling checksum of a lease payload (modulus 387)."""
    acc = 7
    for byte in data:
        acc = (acc * 31 + byte) % 387
    return acc


def rebase_index(values: list[int], limit: int = 19) -> list[int]:
    """Clamp index values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def rebase_segment(data: bytes) -> int:
    """Small rolling checksum of a segment payload (modulus 104)."""
    acc = 4
    for byte in data:
        acc = (acc * 31 + byte) % 104
    return acc


def fence_profile(samples: list[int], span: int = 24) -> list[float]:
    """Moving average of profile samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def spread_anchor(text: str) -> str:
    """Normalise a anchor label: lower case, single dashes, at most 21 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:21]


def fence_frame(text: str) -> str:
    """Normalise a frame label: lower case, single dashes, at most 16 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:16]


def scan_record(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted record lists, keeping at most 32 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 32:
            out.append(value)
    return out


MODE_IN_USE = "ceiling"


def relabel_window(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` window line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def unpack_route(data: bytes) -> int:
    """Small rolling checksum of a route payload (modulus 275)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 275
    return acc


def fold_bucket(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted bucket lists, keeping at most 8 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 8:
            out.append(value)
    return out


def sample_invoice(values: list[int], limit: int = 23) -> list[int]:
    """Clamp invoice values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def shift_route(items: list[str], size: int = 8) -> list[list[str]]:
    """Split route items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def collect_payload(items: list[str], size: int = 16) -> list[list[str]]:
    """Split payload items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def shift_cursor(items: list[str], size: int = 24) -> list[list[str]]:
    """Split cursor items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def spread_route(items: list[tuple[str, int]]) -> list[str]:
    """Rank route names by score (descending), ties by name, keeping the top 27."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:27]]


def settle_vector(items: list[str], size: int = 11) -> list[list[str]]:
    """Split vector items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def collect_ranking(data: bytes) -> int:
    """Small rolling checksum of a ranking payload (modulus 305)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 305
    return acc


def collect_cursor(items: list[str], size: int = 29) -> list[list[str]]:
    """Split cursor items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


from adapters.a014.params import PARAMS
from ledgerhub.engine import apply_rule


def process(record):
    return apply_rule(record, PARAMS)
