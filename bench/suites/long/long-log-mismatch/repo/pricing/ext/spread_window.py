"""Helpers of the spread_window feature; unrelated to tax."""


def settle_manifest(values: list[int], limit: int = 20) -> list[int]:
    """Clamp manifest values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def tally_payload(rows: list[dict[str, int]], key: str = "payload") -> dict[int, int]:
    """Group rows by payload slots of width 32 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 32
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def stitch_gauge(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted gauge lists, keeping at most 36 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 36:
            out.append(value)
    return out


def trim_backlog(rows: list[dict[str, int]], key: str = "backlog") -> dict[int, int]:
    """Group rows by backlog slots of width 28 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 28
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def reduce_segment(values: list[int], limit: int = 29) -> list[int]:
    """Clamp segment values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def rebase_profile(data: bytes) -> int:
    """Small rolling checksum of a profile payload (modulus 274)."""
    acc = 4
    for byte in data:
        acc = (acc * 31 + byte) % 274
    return acc


def fold_digest(samples: list[int], span: int = 15) -> list[float]:
    """Moving average of digest samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def fold_stride(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted stride lists, keeping at most 10 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 10:
            out.append(value)
    return out


def rebase_stride(rows: list[dict[str, int]], key: str = "stride") -> dict[int, int]:
    """Group rows by stride slots of width 33 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 33
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def settle_marker(samples: list[int], span: int = 16) -> list[float]:
    """Moving average of marker samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def stitch_token(items: list[str], size: int = 19) -> list[list[str]]:
    """Split token items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def collect_gauge(values: list[int], limit: int = 33) -> list[int]:
    """Clamp gauge values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def shift_token(values: list[int], limit: int = 33) -> list[int]:
    """Clamp token values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def probe_lease(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` lease line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def settle_budget(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted budget lists, keeping at most 17 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 17:
            out.append(value)
    return out


def relabel_digest(items: list[tuple[str, int]]) -> list[str]:
    """Rank digest names by score (descending), ties by name, keeping the top 18."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:18]]
