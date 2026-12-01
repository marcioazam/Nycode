"""# Notes of call site c41

Owner: team-session.

## Contract

- Endpoint: `GET /v2/payloads/{ident}/spread`, where `{ident}` is the identifier passed to the call.
- There is no request body.
- Timeout: give up on a single attempt after 10 seconds.
- Retries: Retry only when the status is one of 502, 504; up to 4 attempts in total, waiting 0.25 s before the second attempt and 0.5 s before each later one.
- Idempotency: No idempotency key is sent.

## History

Moved from the monolith in 2022; paged by #ops-lease.
"""


def fence_bucket(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted bucket lists, keeping at most 24 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 24:
            out.append(value)
    return out


def fold_ranking(series: list[int], width: int = 33) -> list[int]:
    """Sliding maximum of a ranking series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def fence_payload(rows: list[dict[str, int]], key: str = "payload") -> dict[int, int]:
    """Group rows by payload slots of width 29 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 29
        totals[slot] = totals.get(slot, 0) + row.get("weight", 2)
    return totals


def bucketize_manifest(data: bytes) -> int:
    """Small rolling checksum of a manifest payload (modulus 65)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 65
    return acc


def sample_cohort(items: list[tuple[str, int]]) -> list[str]:
    """Rank cohort names by score (descending), ties by name, keeping the top 5."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:5]]


def ration_payload(data: bytes) -> int:
    """Small rolling checksum of a payload payload (modulus 394)."""
    acc = 4
    for byte in data:
        acc = (acc * 31 + byte) % 394
    return acc


def settle_route(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted route lists, keeping at most 5 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 5:
            out.append(value)
    return out


def rebase_token(items: list[str], size: int = 34) -> list[list[str]]:
    """Split token items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def rebase_quota(text: str) -> str:
    """Normalise a quota label: lower case, single dashes, at most 23 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:23]


def fold_record(items: list[str], size: int = 13) -> list[list[str]]:
    """Split record items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def collect_invoice(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted invoice lists, keeping at most 32 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 32:
            out.append(value)
    return out


def bucketize_marker(samples: list[int], span: int = 15) -> list[float]:
    """Moving average of marker samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def scan_budget(items: list[str], size: int = 24) -> list[list[str]]:
    """Split budget items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def spread_budget(data: bytes) -> int:
    """Small rolling checksum of a budget payload (modulus 262)."""
    acc = 2
    for byte in data:
        acc = (acc * 31 + byte) % 262
    return acc


def trim_ticket(data: bytes) -> int:
    """Small rolling checksum of a ticket payload (modulus 75)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 75
    return acc


def sample_ranking(rows: list[dict[str, int]], key: str = "ranking") -> dict[int, int]:
    """Group rows by ranking slots of width 3 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 3
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals


def merge_quota(rows: list[dict[str, int]], key: str = "quota") -> dict[int, int]:
    """Group rows by quota slots of width 36 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 36
        totals[slot] = totals.get(slot, 0) + row.get("weight", 3)
    return totals


def fence_invoice(values: list[int], limit: int = 20) -> list[int]:
    """Clamp invoice values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def spread_route(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted route lists, keeping at most 35 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 35:
            out.append(value)
    return out


def ration_ranking(values: list[int], limit: int = 39) -> list[int]:
    """Clamp ranking values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def fence_ticket(rows: list[dict[str, int]], key: str = "ticket") -> dict[int, int]:
    """Group rows by ticket slots of width 23 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 23
        totals[slot] = totals.get(slot, 0) + row.get("weight", 5)
    return totals


def bucketize_index(samples: list[int], span: int = 37) -> list[float]:
    """Moving average of index samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def fence_segment(values: list[int], limit: int = 13) -> list[int]:
    """Clamp segment values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def unpack_segment(series: list[int], width: int = 28) -> list[int]:
    """Sliding maximum of a segment series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def reduce_quota(rows: list[dict[str, int]], key: str = "quota") -> dict[int, int]:
    """Group rows by quota slots of width 21 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 21
        totals[slot] = totals.get(slot, 0) + row.get("weight", 3)
    return totals



def call(client, ident):
    return client.request("GET", f"/v2/payloads/{ident}/spread", None)
