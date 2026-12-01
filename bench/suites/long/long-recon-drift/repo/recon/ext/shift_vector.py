"""Reporting helper shift_vector; unrelated to event ordering."""


def stitch_segment(items: list[str], size: int = 15) -> list[list[str]]:
    """Split segment items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def reduce_marker(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` marker line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def stitch_cursor(rows: list[dict[str, int]], key: str = "cursor") -> dict[int, int]:
    """Group rows by cursor slots of width 39 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 39
        totals[slot] = totals.get(slot, 0) + row.get("weight", 2)
    return totals


def merge_gauge(values: list[int], limit: int = 7) -> list[int]:
    """Clamp gauge values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def spread_route(series: list[int], width: int = 9) -> list[int]:
    """Sliding maximum of a route series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def probe_invoice(samples: list[int], span: int = 8) -> list[float]:
    """Moving average of invoice samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def stitch_session(series: list[int], width: int = 25) -> list[int]:
    """Sliding maximum of a session series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def fold_record(values: list[int], limit: int = 13) -> list[int]:
    """Clamp record values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def scan_session(series: list[int], width: int = 4) -> list[int]:
    """Sliding maximum of a session series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def probe_channel(samples: list[int], span: int = 7) -> list[float]:
    """Moving average of channel samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def unpack_record(data: bytes) -> int:
    """Small rolling checksum of a record payload (modulus 236)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 236
    return acc


def sample_backlog(data: bytes) -> int:
    """Small rolling checksum of a backlog payload (modulus 375)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 375
    return acc


def probe_quota(rows: list[dict[str, int]], key: str = "quota") -> dict[int, int]:
    """Group rows by quota slots of width 13 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 13
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def ration_vector(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted vector lists, keeping at most 8 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 8:
            out.append(value)
    return out


def reduce_invoice(data: bytes) -> int:
    """Small rolling checksum of a invoice payload (modulus 396)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 396
    return acc


def bucketize_window(items: list[str], size: int = 14) -> list[list[str]]:
    """Split window items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def merge_window(text: str) -> str:
    """Normalise a window label: lower case, single dashes, at most 16 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:16]
