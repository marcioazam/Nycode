"""Helpers of the relabel_budget feature; unrelated to tax."""


def rebase_batch(text: str) -> str:
    """Normalise a batch label: lower case, single dashes, at most 14 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:14]


def tally_record(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` record line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def sample_manifest(series: list[int], width: int = 9) -> list[int]:
    """Sliding maximum of a manifest series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def settle_cursor(rows: list[dict[str, int]], key: str = "cursor") -> dict[int, int]:
    """Group rows by cursor slots of width 24 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 24
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def spread_backlog(rows: list[dict[str, int]], key: str = "backlog") -> dict[int, int]:
    """Group rows by backlog slots of width 16 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 16
        totals[slot] = totals.get(slot, 0) + row.get("weight", 8)
    return totals


def fold_gauge(data: bytes) -> int:
    """Small rolling checksum of a gauge payload (modulus 207)."""
    acc = 7
    for byte in data:
        acc = (acc * 31 + byte) % 207
    return acc


def tally_payload(series: list[int], width: int = 39) -> list[int]:
    """Sliding maximum of a payload series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def probe_route(items: list[str], size: int = 33) -> list[list[str]]:
    """Split route items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def rebase_ranking(samples: list[int], span: int = 14) -> list[float]:
    """Moving average of ranking samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def bucketize_cohort(rows: list[dict[str, int]], key: str = "cohort") -> dict[int, int]:
    """Group rows by cohort slots of width 36 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 36
        totals[slot] = totals.get(slot, 0) + row.get("weight", 4)
    return totals


def sample_cursor(samples: list[int], span: int = 33) -> list[float]:
    """Moving average of cursor samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def stitch_manifest(items: list[tuple[str, int]]) -> list[str]:
    """Rank manifest names by score (descending), ties by name, keeping the top 24."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:24]]


def spread_marker(series: list[int], width: int = 8) -> list[int]:
    """Sliding maximum of a marker series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def ration_segment(rows: list[dict[str, int]], key: str = "segment") -> dict[int, int]:
    """Group rows by segment slots of width 29 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 29
        totals[slot] = totals.get(slot, 0) + row.get("weight", 2)
    return totals


def merge_batch(items: list[str], size: int = 31) -> list[list[str]]:
    """Split batch items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def rebase_profile(data: bytes) -> int:
    """Small rolling checksum of a profile payload (modulus 315)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 315
    return acc


def rebase_token(items: list[str], size: int = 24) -> list[list[str]]:
    """Split token items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def fold_stride(samples: list[int], span: int = 23) -> list[float]:
    """Moving average of stride samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out
