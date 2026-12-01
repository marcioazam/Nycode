"""Helpers of the fence_vector feature; unrelated to tax."""


def unpack_record(items: list[str], size: int = 35) -> list[list[str]]:
    """Split record items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def reduce_record(text: str) -> str:
    """Normalise a record label: lower case, single dashes, at most 29 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:29]


def scan_window(items: list[str], size: int = 38) -> list[list[str]]:
    """Split window items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def merge_backlog(items: list[str], size: int = 22) -> list[list[str]]:
    """Split backlog items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def scan_invoice(text: str) -> str:
    """Normalise a invoice label: lower case, single dashes, at most 16 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:16]


def rebase_cohort(values: list[int], limit: int = 28) -> list[int]:
    """Clamp cohort values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def fence_route(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted route lists, keeping at most 8 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 8:
            out.append(value)
    return out


def collect_segment(text: str) -> str:
    """Normalise a segment label: lower case, single dashes, at most 19 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:19]


def pack_profile(values: list[int], limit: int = 33) -> list[int]:
    """Clamp profile values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def ration_segment(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` segment line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def fence_bucket(text: str) -> str:
    """Normalise a bucket label: lower case, single dashes, at most 24 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:24]


def merge_frame(text: str) -> str:
    """Normalise a frame label: lower case, single dashes, at most 34 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:34]


def ration_cohort(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` cohort line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def tally_index(rows: list[dict[str, int]], key: str = "index") -> dict[int, int]:
    """Group rows by index slots of width 3 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 3
        totals[slot] = totals.get(slot, 0) + row.get("weight", 4)
    return totals


def reduce_session(items: list[tuple[str, int]]) -> list[str]:
    """Rank session names by score (descending), ties by name, keeping the top 15."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:15]]


def rebase_window(series: list[int], width: int = 39) -> list[int]:
    """Sliding maximum of a window series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def probe_session(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` session line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs
