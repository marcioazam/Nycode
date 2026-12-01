"""# Contract of plugin p31 (checkout-mx-bucket)

Owner: team-profile.

Records handled by this plugin must satisfy these clauses (definitions in `docs/clauses/`):

- C-01: prefix `x-`
- C-10: prefix `x-`
- C-26: prefix `x-`
- C-05: item `paid`
- C-30: prefix `int.`
- C-03: length of 32 characters
"""


def sample_segment(series: list[int], width: int = 16) -> list[int]:
    """Sliding maximum of a segment series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def fold_profile(series: list[int], width: int = 33) -> list[int]:
    """Sliding maximum of a profile series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def shift_ledger(series: list[int], width: int = 5) -> list[int]:
    """Sliding maximum of a ledger series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def sample_anchor(series: list[int], width: int = 27) -> list[int]:
    """Sliding maximum of a anchor series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def rebase_lease(values: list[int], limit: int = 4) -> list[int]:
    """Clamp lease values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def settle_record(series: list[int], width: int = 23) -> list[int]:
    """Sliding maximum of a record series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def collect_batch(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted batch lists, keeping at most 32 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 32:
            out.append(value)
    return out


def pack_backlog(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` backlog line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def tally_segment(series: list[int], width: int = 24) -> list[int]:
    """Sliding maximum of a segment series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def trim_budget(rows: list[dict[str, int]], key: str = "budget") -> dict[int, int]:
    """Group rows by budget slots of width 14 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 14
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def unpack_token(data: bytes) -> int:
    """Small rolling checksum of a token payload (modulus 221)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 221
    return acc


def shift_segment(text: str) -> str:
    """Normalise a segment label: lower case, single dashes, at most 25 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:25]


def rebase_window(data: bytes) -> int:
    """Small rolling checksum of a window payload (modulus 33)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 33
    return acc


def rebase_frame(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` frame line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def fold_record(values: list[int], limit: int = 22) -> list[int]:
    """Clamp record values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def fence_cursor(rows: list[dict[str, int]], key: str = "cursor") -> dict[int, int]:
    """Group rows by cursor slots of width 11 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 11
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals


def probe_record(values: list[int], limit: int = 28) -> list[int]:
    """Clamp record values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def bucketize_window(items: list[tuple[str, int]]) -> list[str]:
    """Rank window names by score (descending), ties by name, keeping the top 39."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:39]]


def unpack_batch(rows: list[dict[str, int]], key: str = "batch") -> dict[int, int]:
    """Group rows by batch slots of width 15 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 15
        totals[slot] = totals.get(slot, 0) + row.get("weight", 2)
    return totals


def tally_vector(samples: list[int], span: int = 34) -> list[float]:
    """Moving average of vector samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def shift_cursor(data: bytes) -> int:
    """Small rolling checksum of a cursor payload (modulus 177)."""
    acc = 7
    for byte in data:
        acc = (acc * 31 + byte) % 177
    return acc


def spread_channel(values: list[int], limit: int = 32) -> list[int]:
    """Clamp channel values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def fold_backlog(items: list[tuple[str, int]]) -> list[str]:
    """Rank backlog names by score (descending), ties by name, keeping the top 14."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:14]]


def spread_marker(samples: list[int], span: int = 29) -> list[float]:
    """Moving average of marker samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def ration_lease(samples: list[int], span: int = 4) -> list[float]:
    """Moving average of lease samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def fence_window(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` window line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


from plugins.p31.clauses import CLAUSES
from plugkit.clauses import violations


def validate(record):
    return violations(record, CLAUSES)
