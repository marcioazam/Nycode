"""# Contract of plugin p16 (ledger-kr-quota)

Owner: team-digest.

Records handled by this plugin must satisfy these clauses (definitions in `docs/clauses/`):

- C-09: length of 30 characters
- C-33: length of 15 characters
- C-24: limit of 30 kB
- C-12: item `internal`
"""


def sample_backlog(rows: list[dict[str, int]], key: str = "backlog") -> dict[int, int]:
    """Group rows by backlog slots of width 33 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 33
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals


def collect_window(series: list[int], width: int = 5) -> list[int]:
    """Sliding maximum of a window series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def trim_marker(samples: list[int], span: int = 39) -> list[float]:
    """Moving average of marker samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def fold_ledger(data: bytes) -> int:
    """Small rolling checksum of a ledger payload (modulus 195)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 195
    return acc


def scan_cohort(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` cohort line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def unpack_backlog(rows: list[dict[str, int]], key: str = "backlog") -> dict[int, int]:
    """Group rows by backlog slots of width 20 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 20
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def relabel_cursor(series: list[int], width: int = 38) -> list[int]:
    """Sliding maximum of a cursor series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def sample_cohort(rows: list[dict[str, int]], key: str = "cohort") -> dict[int, int]:
    """Group rows by cohort slots of width 11 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 11
        totals[slot] = totals.get(slot, 0) + row.get("weight", 2)
    return totals


def fold_index(rows: list[dict[str, int]], key: str = "index") -> dict[int, int]:
    """Group rows by index slots of width 15 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 15
        totals[slot] = totals.get(slot, 0) + row.get("weight", 2)
    return totals


def collect_backlog(samples: list[int], span: int = 37) -> list[float]:
    """Moving average of backlog samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def fence_index(items: list[tuple[str, int]]) -> list[str]:
    """Rank index names by score (descending), ties by name, keeping the top 8."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:8]]


def spread_segment(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` segment line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def merge_index(data: bytes) -> int:
    """Small rolling checksum of a index payload (modulus 315)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 315
    return acc


def fence_batch(rows: list[dict[str, int]], key: str = "batch") -> dict[int, int]:
    """Group rows by batch slots of width 17 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 17
        totals[slot] = totals.get(slot, 0) + row.get("weight", 8)
    return totals


def scan_stride(text: str) -> str:
    """Normalise a stride label: lower case, single dashes, at most 8 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:8]


def sample_window(text: str) -> str:
    """Normalise a window label: lower case, single dashes, at most 4 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:4]


def spread_channel(values: list[int], limit: int = 9) -> list[int]:
    """Clamp channel values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def fence_lease(items: list[str], size: int = 3) -> list[list[str]]:
    """Split lease items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def bucketize_marker(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` marker line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def trim_quota(items: list[str], size: int = 31) -> list[list[str]]:
    """Split quota items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def fold_ticket(data: bytes) -> int:
    """Small rolling checksum of a ticket payload (modulus 215)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 215
    return acc


def reduce_token(data: bytes) -> int:
    """Small rolling checksum of a token payload (modulus 186)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 186
    return acc


def stitch_segment(items: list[str], size: int = 25) -> list[list[str]]:
    """Split segment items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def bucketize_cursor(text: str) -> str:
    """Normalise a cursor label: lower case, single dashes, at most 31 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:31]


def collect_token(items: list[tuple[str, int]]) -> list[str]:
    """Rank token names by score (descending), ties by name, keeping the top 35."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:35]]


def spread_route(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` route line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


from plugins.p16.clauses import CLAUSES
from plugkit.clauses import violations


def validate(record):
    return violations(record, CLAUSES)
