"""Helpers of the merge_ranking feature; unrelated to tax."""


def tally_cursor(values: list[int], limit: int = 34) -> list[int]:
    """Clamp cursor values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def unpack_route(rows: list[dict[str, int]], key: str = "route") -> dict[int, int]:
    """Group rows by route slots of width 27 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 27
        totals[slot] = totals.get(slot, 0) + row.get("weight", 5)
    return totals


def shift_route(text: str) -> str:
    """Normalise a route label: lower case, single dashes, at most 9 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:9]


def tally_segment(text: str) -> str:
    """Normalise a segment label: lower case, single dashes, at most 20 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:20]


def tally_segment_84(values: list[int], limit: int = 39) -> list[int]:
    """Clamp segment values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def shift_ticket(items: list[str], size: int = 9) -> list[list[str]]:
    """Split ticket items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def sample_cursor(samples: list[int], span: int = 14) -> list[float]:
    """Moving average of cursor samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def tally_backlog(series: list[int], width: int = 11) -> list[int]:
    """Sliding maximum of a backlog series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def pack_budget(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted budget lists, keeping at most 11 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 11:
            out.append(value)
    return out


def ration_gauge(data: bytes) -> int:
    """Small rolling checksum of a gauge payload (modulus 68)."""
    acc = 8
    for byte in data:
        acc = (acc * 31 + byte) % 68
    return acc


def spread_stride(values: list[int], limit: int = 16) -> list[int]:
    """Clamp stride values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def pack_digest(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` digest line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def trim_batch(items: list[tuple[str, int]]) -> list[str]:
    """Rank batch names by score (descending), ties by name, keeping the top 33."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:33]]


def tally_vector(rows: list[dict[str, int]], key: str = "vector") -> dict[int, int]:
    """Group rows by vector slots of width 5 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 5
        totals[slot] = totals.get(slot, 0) + row.get("weight", 6)
    return totals


def shift_payload(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted payload lists, keeping at most 20 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 20:
            out.append(value)
    return out


def fold_lease(text: str) -> str:
    """Normalise a lease label: lower case, single dashes, at most 17 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:17]


def merge_segment(samples: list[int], span: int = 11) -> list[float]:
    """Moving average of segment samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out
