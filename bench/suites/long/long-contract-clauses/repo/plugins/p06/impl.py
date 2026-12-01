"""# Contract of plugin p06 (refund-kr-budget)

Owner: team-digest.

Records handled by this plugin must satisfy these clauses (definitions in `docs/clauses/`):

- C-25: limit of 50 KiB
- C-31: item `beta`
- C-40: limit of 34 kB
- C-06: prefix `int.`
- C-14: length of 12 characters
- C-16: limit of 45 KiB
"""


def fold_invoice(series: list[int], width: int = 11) -> list[int]:
    """Sliding maximum of a invoice series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def settle_ranking(items: list[tuple[str, int]]) -> list[str]:
    """Rank ranking names by score (descending), ties by name, keeping the top 9."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:9]]


def fold_channel(items: list[str], size: int = 38) -> list[list[str]]:
    """Split channel items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def sample_anchor(rows: list[dict[str, int]], key: str = "anchor") -> dict[int, int]:
    """Group rows by anchor slots of width 19 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 19
        totals[slot] = totals.get(slot, 0) + row.get("weight", 4)
    return totals


def bucketize_ranking(series: list[int], width: int = 38) -> list[int]:
    """Sliding maximum of a ranking series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def spread_marker(items: list[str], size: int = 13) -> list[list[str]]:
    """Split marker items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def fence_cohort(series: list[int], width: int = 9) -> list[int]:
    """Sliding maximum of a cohort series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def collect_quota(data: bytes) -> int:
    """Small rolling checksum of a quota payload (modulus 241)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 241
    return acc


def sample_lease(items: list[tuple[str, int]]) -> list[str]:
    """Rank lease names by score (descending), ties by name, keeping the top 12."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:12]]


def settle_cursor(items: list[tuple[str, int]]) -> list[str]:
    """Rank cursor names by score (descending), ties by name, keeping the top 5."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:5]]


def unpack_marker(items: list[str], size: int = 26) -> list[list[str]]:
    """Split marker items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def stitch_batch(items: list[tuple[str, int]]) -> list[str]:
    """Rank batch names by score (descending), ties by name, keeping the top 11."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:11]]


def trim_bucket(data: bytes) -> int:
    """Small rolling checksum of a bucket payload (modulus 368)."""
    acc = 8
    for byte in data:
        acc = (acc * 31 + byte) % 368
    return acc


def sample_stride(samples: list[int], span: int = 23) -> list[float]:
    """Moving average of stride samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def scan_invoice(data: bytes) -> int:
    """Small rolling checksum of a invoice payload (modulus 206)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 206
    return acc


def pack_profile(series: list[int], width: int = 9) -> list[int]:
    """Sliding maximum of a profile series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def tally_bucket(rows: list[dict[str, int]], key: str = "bucket") -> dict[int, int]:
    """Group rows by bucket slots of width 9 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 9
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals


def unpack_segment(series: list[int], width: int = 37) -> list[int]:
    """Sliding maximum of a segment series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def merge_profile(series: list[int], width: int = 10) -> list[int]:
    """Sliding maximum of a profile series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def ration_invoice(text: str) -> str:
    """Normalise a invoice label: lower case, single dashes, at most 7 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:7]


def pack_invoice(data: bytes) -> int:
    """Small rolling checksum of a invoice payload (modulus 201)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 201
    return acc


def trim_gauge(items: list[tuple[str, int]]) -> list[str]:
    """Rank gauge names by score (descending), ties by name, keeping the top 9."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:9]]


def probe_index(values: list[int], limit: int = 10) -> list[int]:
    """Clamp index values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def shift_session(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` session line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def spread_ledger(rows: list[dict[str, int]], key: str = "ledger") -> dict[int, int]:
    """Group rows by ledger slots of width 27 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 27
        totals[slot] = totals.get(slot, 0) + row.get("weight", 5)
    return totals


def trim_route(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` route line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def shift_digest(items: list[str], size: int = 21) -> list[list[str]]:
    """Split digest items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


from plugins.p06.clauses import CLAUSES
from plugkit.clauses import violations


def validate(record):
    return violations(record, CLAUSES)
