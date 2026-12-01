"""Helpers of the reduce_ledger feature; unrelated to tax."""


def spread_lease(data: bytes) -> int:
    """Small rolling checksum of a lease payload (modulus 218)."""
    acc = 8
    for byte in data:
        acc = (acc * 31 + byte) % 218
    return acc


def rebase_frame(samples: list[int], span: int = 23) -> list[float]:
    """Moving average of frame samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def probe_gauge(items: list[tuple[str, int]]) -> list[str]:
    """Rank gauge names by score (descending), ties by name, keeping the top 35."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:35]]


def ration_route(rows: list[dict[str, int]], key: str = "route") -> dict[int, int]:
    """Group rows by route slots of width 32 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 32
        totals[slot] = totals.get(slot, 0) + row.get("weight", 2)
    return totals


def merge_token(items: list[str], size: int = 15) -> list[list[str]]:
    """Split token items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def spread_record(samples: list[int], span: int = 21) -> list[float]:
    """Moving average of record samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def stitch_bucket(series: list[int], width: int = 38) -> list[int]:
    """Sliding maximum of a bucket series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def relabel_segment(items: list[str], size: int = 37) -> list[list[str]]:
    """Split segment items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def settle_segment(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted segment lists, keeping at most 18 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 18:
            out.append(value)
    return out


def fence_frame(data: bytes) -> int:
    """Small rolling checksum of a frame payload (modulus 208)."""
    acc = 8
    for byte in data:
        acc = (acc * 31 + byte) % 208
    return acc


def merge_digest(samples: list[int], span: int = 9) -> list[float]:
    """Moving average of digest samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def tally_profile(rows: list[dict[str, int]], key: str = "profile") -> dict[int, int]:
    """Group rows by profile slots of width 23 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 23
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def stitch_segment(rows: list[dict[str, int]], key: str = "segment") -> dict[int, int]:
    """Group rows by segment slots of width 32 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 32
        totals[slot] = totals.get(slot, 0) + row.get("weight", 5)
    return totals


def fold_ranking(series: list[int], width: int = 34) -> list[int]:
    """Sliding maximum of a ranking series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def reduce_batch(text: str) -> str:
    """Normalise a batch label: lower case, single dashes, at most 22 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:22]


def reduce_vector(data: bytes) -> int:
    """Small rolling checksum of a vector payload (modulus 31)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 31
    return acc


def scan_session(items: list[tuple[str, int]]) -> list[str]:
    """Rank session names by score (descending), ties by name, keeping the top 23."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:23]]


def relabel_invoice(items: list[tuple[str, int]]) -> list[str]:
    """Rank invoice names by score (descending), ties by name, keeping the top 24."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:24]]
