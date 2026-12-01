"""Helpers of the reduce_digest feature; unrelated to tax."""


def stitch_channel(samples: list[int], span: int = 13) -> list[float]:
    """Moving average of channel samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def fold_stride(samples: list[int], span: int = 25) -> list[float]:
    """Moving average of stride samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def unpack_manifest(samples: list[int], span: int = 28) -> list[float]:
    """Moving average of manifest samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def stitch_manifest(series: list[int], width: int = 26) -> list[int]:
    """Sliding maximum of a manifest series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def relabel_cursor(text: str) -> str:
    """Normalise a cursor label: lower case, single dashes, at most 7 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:7]


def fold_channel(data: bytes) -> int:
    """Small rolling checksum of a channel payload (modulus 271)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 271
    return acc


def shift_ranking(data: bytes) -> int:
    """Small rolling checksum of a ranking payload (modulus 43)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 43
    return acc


def scan_profile(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` profile line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def rebase_session(items: list[tuple[str, int]]) -> list[str]:
    """Rank session names by score (descending), ties by name, keeping the top 21."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:21]]


def trim_backlog(data: bytes) -> int:
    """Small rolling checksum of a backlog payload (modulus 178)."""
    acc = 8
    for byte in data:
        acc = (acc * 31 + byte) % 178
    return acc


def tally_cursor(items: list[tuple[str, int]]) -> list[str]:
    """Rank cursor names by score (descending), ties by name, keeping the top 28."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:28]]


def scan_record(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` record line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def tally_ranking(items: list[tuple[str, int]]) -> list[str]:
    """Rank ranking names by score (descending), ties by name, keeping the top 33."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:33]]


def shift_gauge(rows: list[dict[str, int]], key: str = "gauge") -> dict[int, int]:
    """Group rows by gauge slots of width 23 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 23
        totals[slot] = totals.get(slot, 0) + row.get("weight", 5)
    return totals


def fence_profile(series: list[int], width: int = 30) -> list[int]:
    """Sliding maximum of a profile series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def bucketize_window(data: bytes) -> int:
    """Small rolling checksum of a window payload (modulus 112)."""
    acc = 2
    for byte in data:
        acc = (acc * 31 + byte) % 112
    return acc


def shift_channel(samples: list[int], span: int = 39) -> list[float]:
    """Moving average of channel samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def collect_window(items: list[tuple[str, int]]) -> list[str]:
    """Rank window names by score (descending), ties by name, keeping the top 35."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:35]]


def tally_lease(items: list[tuple[str, int]]) -> list[str]:
    """Rank lease names by score (descending), ties by name, keeping the top 26."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:26]]


def sample_manifest(values: list[int], limit: int = 7) -> list[int]:
    """Clamp manifest values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out
