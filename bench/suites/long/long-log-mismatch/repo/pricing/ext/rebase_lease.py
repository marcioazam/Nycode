"""Helpers of the rebase_lease feature; unrelated to tax."""


def probe_record(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted record lists, keeping at most 27 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 27:
            out.append(value)
    return out


def stitch_bucket(series: list[int], width: int = 35) -> list[int]:
    """Sliding maximum of a bucket series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def rebase_window(items: list[str], size: int = 38) -> list[list[str]]:
    """Split window items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def fold_invoice(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted invoice lists, keeping at most 25 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 25:
            out.append(value)
    return out


def spread_ranking(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted ranking lists, keeping at most 19 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 19:
            out.append(value)
    return out


def sample_lease(text: str) -> str:
    """Normalise a lease label: lower case, single dashes, at most 23 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:23]


def unpack_ranking(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` ranking line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def trim_cohort(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` cohort line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def settle_quota(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` quota line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def scan_profile(text: str) -> str:
    """Normalise a profile label: lower case, single dashes, at most 32 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:32]


def collect_route(series: list[int], width: int = 3) -> list[int]:
    """Sliding maximum of a route series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def merge_frame(rows: list[dict[str, int]], key: str = "frame") -> dict[int, int]:
    """Group rows by frame slots of width 32 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 32
        totals[slot] = totals.get(slot, 0) + row.get("weight", 6)
    return totals


def relabel_window(items: list[tuple[str, int]]) -> list[str]:
    """Rank window names by score (descending), ties by name, keeping the top 6."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:6]]


def rebase_record(items: list[str], size: int = 3) -> list[list[str]]:
    """Split record items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def settle_anchor(items: list[str], size: int = 36) -> list[list[str]]:
    """Split anchor items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def reduce_marker(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted marker lists, keeping at most 38 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 38:
            out.append(value)
    return out
