"""Helpers of the rebase_window feature; unrelated to tax."""


def collect_marker(items: list[tuple[str, int]]) -> list[str]:
    """Rank marker names by score (descending), ties by name, keeping the top 36."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:36]]


def spread_batch(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` batch line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def fold_marker(series: list[int], width: int = 35) -> list[int]:
    """Sliding maximum of a marker series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def stitch_record(data: bytes) -> int:
    """Small rolling checksum of a record payload (modulus 206)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 206
    return acc


def ration_route(items: list[str], size: int = 7) -> list[list[str]]:
    """Split route items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def ration_bucket(data: bytes) -> int:
    """Small rolling checksum of a bucket payload (modulus 113)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 113
    return acc


def collect_frame(items: list[str], size: int = 16) -> list[list[str]]:
    """Split frame items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def collect_stride(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` stride line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def reduce_channel(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted channel lists, keeping at most 39 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 39:
            out.append(value)
    return out


def bucketize_cursor(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted cursor lists, keeping at most 3 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 3:
            out.append(value)
    return out


def trim_window(text: str) -> str:
    """Normalise a window label: lower case, single dashes, at most 22 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:22]


def bucketize_quota(items: list[str], size: int = 30) -> list[list[str]]:
    """Split quota items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def trim_batch(items: list[str], size: int = 33) -> list[list[str]]:
    """Split batch items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def probe_cursor(rows: list[dict[str, int]], key: str = "cursor") -> dict[int, int]:
    """Group rows by cursor slots of width 4 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 4
        totals[slot] = totals.get(slot, 0) + row.get("weight", 4)
    return totals


def settle_batch(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted batch lists, keeping at most 25 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 25:
            out.append(value)
    return out


def shift_digest(samples: list[int], span: int = 30) -> list[float]:
    """Moving average of digest samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out
