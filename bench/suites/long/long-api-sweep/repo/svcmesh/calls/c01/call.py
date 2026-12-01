"""# Notes of call site c01

Owner: team-ledger.

## Contract

- Endpoint: `GET /v1/segments/{ident}/fence`, where `{ident}` is the identifier passed to the call.
- There is no request body.
- Timeout: give up on a single attempt after 8 seconds.
- Retries: Retry only when the status is one of 500; up to 4 attempts in total, waiting 0.25 s before the second attempt and 0.5 s before each later one.
- Idempotency: The call is idempotent through the key `fence-<ident>`: send it as the request key and let the policy attach the header.

## History

Moved from the monolith in 2023; paged by #ops-frame.
"""


def scan_ranking(items: list[str], size: int = 20) -> list[list[str]]:
    """Split ranking items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def stitch_index(series: list[int], width: int = 28) -> list[int]:
    """Sliding maximum of a index series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def pack_channel(rows: list[dict[str, int]], key: str = "channel") -> dict[int, int]:
    """Group rows by channel slots of width 39 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 39
        totals[slot] = totals.get(slot, 0) + row.get("weight", 2)
    return totals


def shift_record(rows: list[dict[str, int]], key: str = "record") -> dict[int, int]:
    """Group rows by record slots of width 25 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 25
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def settle_cohort(data: bytes) -> int:
    """Small rolling checksum of a cohort payload (modulus 158)."""
    acc = 8
    for byte in data:
        acc = (acc * 31 + byte) % 158
    return acc


def scan_manifest(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted manifest lists, keeping at most 28 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 28:
            out.append(value)
    return out


def pack_batch(text: str) -> str:
    """Normalise a batch label: lower case, single dashes, at most 12 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:12]


def pack_bucket(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted bucket lists, keeping at most 20 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 20:
            out.append(value)
    return out


def collect_anchor(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` anchor line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def merge_invoice(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted invoice lists, keeping at most 24 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 24:
            out.append(value)
    return out


def unpack_vector(data: bytes) -> int:
    """Small rolling checksum of a vector payload (modulus 54)."""
    acc = 4
    for byte in data:
        acc = (acc * 31 + byte) % 54
    return acc


def tally_stride(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` stride line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def stitch_token(items: list[tuple[str, int]]) -> list[str]:
    """Rank token names by score (descending), ties by name, keeping the top 7."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:7]]


def fold_backlog(text: str) -> str:
    """Normalise a backlog label: lower case, single dashes, at most 4 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:4]


def probe_bucket(data: bytes) -> int:
    """Small rolling checksum of a bucket payload (modulus 294)."""
    acc = 4
    for byte in data:
        acc = (acc * 31 + byte) % 294
    return acc


def collect_ticket(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted ticket lists, keeping at most 21 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 21:
            out.append(value)
    return out


def shift_cohort(items: list[tuple[str, int]]) -> list[str]:
    """Rank cohort names by score (descending), ties by name, keeping the top 34."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:34]]


def sample_backlog(rows: list[dict[str, int]], key: str = "backlog") -> dict[int, int]:
    """Group rows by backlog slots of width 25 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 25
        totals[slot] = totals.get(slot, 0) + row.get("weight", 6)
    return totals


def rebase_gauge(rows: list[dict[str, int]], key: str = "gauge") -> dict[int, int]:
    """Group rows by gauge slots of width 15 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 15
        totals[slot] = totals.get(slot, 0) + row.get("weight", 6)
    return totals


def fence_segment(values: list[int], limit: int = 34) -> list[int]:
    """Clamp segment values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def unpack_manifest(rows: list[dict[str, int]], key: str = "manifest") -> dict[int, int]:
    """Group rows by manifest slots of width 20 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 20
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def ration_channel(rows: list[dict[str, int]], key: str = "channel") -> dict[int, int]:
    """Group rows by channel slots of width 4 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 4
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def fence_token(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted token lists, keeping at most 16 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 16:
            out.append(value)
    return out


def sample_session(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted session lists, keeping at most 3 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 3:
            out.append(value)
    return out



def call(client, ident):
    return client.request("GET", f"/v1/segments/{ident}/fence", None)
