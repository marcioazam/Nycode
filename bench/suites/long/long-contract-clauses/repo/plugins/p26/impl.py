"""# Contract of plugin p26 (fees-br-token)

Owner: team-bucket.

Records handled by this plugin must satisfy these clauses (definitions in `docs/clauses/`):

- C-24: limit of 55 kB
- C-16: limit of 47 KiB
- C-14: length of 38 characters
- C-22: limit of 40 MiB
- C-08: prefix `src/`
- C-36: prefix `int.`
- C-31: item `audit`
"""


def trim_record(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted record lists, keeping at most 29 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 29:
            out.append(value)
    return out


def merge_frame(series: list[int], width: int = 6) -> list[int]:
    """Sliding maximum of a frame series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def collect_stride(samples: list[int], span: int = 34) -> list[float]:
    """Moving average of stride samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def trim_ledger(items: list[tuple[str, int]]) -> list[str]:
    """Rank ledger names by score (descending), ties by name, keeping the top 36."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:36]]


def rebase_profile(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` profile line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def fold_route(data: bytes) -> int:
    """Small rolling checksum of a route payload (modulus 198)."""
    acc = 8
    for byte in data:
        acc = (acc * 31 + byte) % 198
    return acc


def ration_cursor(data: bytes) -> int:
    """Small rolling checksum of a cursor payload (modulus 206)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 206
    return acc


def relabel_index(text: str) -> str:
    """Normalise a index label: lower case, single dashes, at most 20 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:20]


def fold_gauge(values: list[int], limit: int = 6) -> list[int]:
    """Clamp gauge values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def spread_cursor(data: bytes) -> int:
    """Small rolling checksum of a cursor payload (modulus 203)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 203
    return acc


def shift_quota(items: list[str], size: int = 5) -> list[list[str]]:
    """Split quota items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def relabel_ledger(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` ledger line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def scan_cohort(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` cohort line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def bucketize_cursor(series: list[int], width: int = 24) -> list[int]:
    """Sliding maximum of a cursor series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def unpack_quota(values: list[int], limit: int = 22) -> list[int]:
    """Clamp quota values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def bucketize_token(rows: list[dict[str, int]], key: str = "token") -> dict[int, int]:
    """Group rows by token slots of width 24 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 24
        totals[slot] = totals.get(slot, 0) + row.get("weight", 3)
    return totals


def fold_channel(values: list[int], limit: int = 24) -> list[int]:
    """Clamp channel values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def fold_route_30(series: list[int], width: int = 33) -> list[int]:
    """Sliding maximum of a route series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def settle_manifest(values: list[int], limit: int = 18) -> list[int]:
    """Clamp manifest values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def probe_channel(samples: list[int], span: int = 12) -> list[float]:
    """Moving average of channel samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def fence_budget(series: list[int], width: int = 7) -> list[int]:
    """Sliding maximum of a budget series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def spread_token(items: list[tuple[str, int]]) -> list[str]:
    """Rank token names by score (descending), ties by name, keeping the top 15."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:15]]


def fold_backlog(rows: list[dict[str, int]], key: str = "backlog") -> dict[int, int]:
    """Group rows by backlog slots of width 12 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 12
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def collect_cursor(values: list[int], limit: int = 22) -> list[int]:
    """Clamp cursor values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def shift_backlog(rows: list[dict[str, int]], key: str = "backlog") -> dict[int, int]:
    """Group rows by backlog slots of width 30 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 30
        totals[slot] = totals.get(slot, 0) + row.get("weight", 6)
    return totals


from plugins.p26.clauses import CLAUSES
from plugkit.clauses import violations


def validate(record):
    return violations(record, CLAUSES)
