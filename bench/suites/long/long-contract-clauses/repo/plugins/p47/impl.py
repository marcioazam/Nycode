"""# Contract of plugin p47 (fees-se-profile)

Owner: team-digest.

Records handled by this plugin must satisfy these clauses (definitions in `docs/clauses/`):

- C-12: item `gdpr`
- C-36: prefix `vendor/`
- C-11: prefix `src/`
- C-22: limit of 40 MiB
- C-31: item `gdpr`
- C-39: prefix `int.`
- C-05: item `pii`
"""


def stitch_ticket(values: list[int], limit: int = 10) -> list[int]:
    """Clamp ticket values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def shift_batch(items: list[tuple[str, int]]) -> list[str]:
    """Rank batch names by score (descending), ties by name, keeping the top 11."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:11]]


def pack_manifest(values: list[int], limit: int = 22) -> list[int]:
    """Clamp manifest values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def fence_session(text: str) -> str:
    """Normalise a session label: lower case, single dashes, at most 37 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:37]


def collect_bucket(data: bytes) -> int:
    """Small rolling checksum of a bucket payload (modulus 44)."""
    acc = 4
    for byte in data:
        acc = (acc * 31 + byte) % 44
    return acc


def probe_gauge(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted gauge lists, keeping at most 32 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 32:
            out.append(value)
    return out


def probe_bucket(samples: list[int], span: int = 33) -> list[float]:
    """Moving average of bucket samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def stitch_ticket_34(items: list[str], size: int = 16) -> list[list[str]]:
    """Split ticket items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def sample_digest(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` digest line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def ration_manifest(rows: list[dict[str, int]], key: str = "manifest") -> dict[int, int]:
    """Group rows by manifest slots of width 3 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 3
        totals[slot] = totals.get(slot, 0) + row.get("weight", 5)
    return totals


def ration_gauge(samples: list[int], span: int = 37) -> list[float]:
    """Moving average of gauge samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def fence_channel(items: list[tuple[str, int]]) -> list[str]:
    """Rank channel names by score (descending), ties by name, keeping the top 38."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:38]]


def rebase_marker(rows: list[dict[str, int]], key: str = "marker") -> dict[int, int]:
    """Group rows by marker slots of width 9 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 9
        totals[slot] = totals.get(slot, 0) + row.get("weight", 3)
    return totals


def probe_manifest(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted manifest lists, keeping at most 26 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 26:
            out.append(value)
    return out


def collect_quota(items: list[str], size: int = 13) -> list[list[str]]:
    """Split quota items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def settle_cohort(items: list[tuple[str, int]]) -> list[str]:
    """Rank cohort names by score (descending), ties by name, keeping the top 17."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:17]]


def fold_profile(values: list[int], limit: int = 9) -> list[int]:
    """Clamp profile values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def unpack_digest(items: list[str], size: int = 13) -> list[list[str]]:
    """Split digest items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def rebase_ledger(text: str) -> str:
    """Normalise a ledger label: lower case, single dashes, at most 14 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:14]


def settle_ticket(values: list[int], limit: int = 36) -> list[int]:
    """Clamp ticket values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def shift_ticket(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted ticket lists, keeping at most 25 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 25:
            out.append(value)
    return out


def probe_batch(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted batch lists, keeping at most 20 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 20:
            out.append(value)
    return out


from plugins.p47.clauses import CLAUSES
from plugkit.clauses import violations


def validate(record):
    return violations(record, CLAUSES)
