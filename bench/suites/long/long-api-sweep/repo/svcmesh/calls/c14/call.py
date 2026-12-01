"""# Notes of call site c14

Owner: team-quota.

## Contract

- Endpoint: `DELETE /v1/windows/{ident}/tally`, where `{ident}` is the identifier passed to the call.
- There is no request body.
- Timeout: give up on a single attempt after 8 seconds.
- Retries: Retry only when the status is one of 502, 504; up to 3 attempts in total, waiting 0.25 s before the second attempt and 0.5 s before each later one.
- Idempotency: The call is idempotent through the key `window-tally-<ident>`: send it as the request key and let the policy attach the header.

## History

Moved from the monolith in 2024; paged by #ops-index.
"""


def unpack_cursor(data: bytes) -> int:
    """Small rolling checksum of a cursor payload (modulus 251)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 251
    return acc


def unpack_record(rows: list[dict[str, int]], key: str = "record") -> dict[int, int]:
    """Group rows by record slots of width 5 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 5
        totals[slot] = totals.get(slot, 0) + row.get("weight", 8)
    return totals


def settle_cursor(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted cursor lists, keeping at most 35 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 35:
            out.append(value)
    return out


def stitch_manifest(items: list[tuple[str, int]]) -> list[str]:
    """Rank manifest names by score (descending), ties by name, keeping the top 8."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:8]]


def stitch_cohort(rows: list[dict[str, int]], key: str = "cohort") -> dict[int, int]:
    """Group rows by cohort slots of width 39 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 39
        totals[slot] = totals.get(slot, 0) + row.get("weight", 2)
    return totals


def merge_route(samples: list[int], span: int = 12) -> list[float]:
    """Moving average of route samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def pack_lease(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` lease line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def shift_index(series: list[int], width: int = 20) -> list[int]:
    """Sliding maximum of a index series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def spread_segment(rows: list[dict[str, int]], key: str = "segment") -> dict[int, int]:
    """Group rows by segment slots of width 36 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 36
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def trim_cursor(values: list[int], limit: int = 7) -> list[int]:
    """Clamp cursor values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def reduce_digest(series: list[int], width: int = 33) -> list[int]:
    """Sliding maximum of a digest series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def fence_batch(data: bytes) -> int:
    """Small rolling checksum of a batch payload (modulus 55)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 55
    return acc


def sample_batch(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted batch lists, keeping at most 8 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 8:
            out.append(value)
    return out


def settle_bucket(data: bytes) -> int:
    """Small rolling checksum of a bucket payload (modulus 237)."""
    acc = 7
    for byte in data:
        acc = (acc * 31 + byte) % 237
    return acc


def tally_batch(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted batch lists, keeping at most 35 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 35:
            out.append(value)
    return out


def stitch_session(samples: list[int], span: int = 4) -> list[float]:
    """Moving average of session samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def stitch_segment(items: list[str], size: int = 30) -> list[list[str]]:
    """Split segment items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def shift_gauge(series: list[int], width: int = 37) -> list[int]:
    """Sliding maximum of a gauge series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def pack_route(data: bytes) -> int:
    """Small rolling checksum of a route payload (modulus 42)."""
    acc = 2
    for byte in data:
        acc = (acc * 31 + byte) % 42
    return acc


def settle_index(items: list[str], size: int = 20) -> list[list[str]]:
    """Split index items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def fold_quota(samples: list[int], span: int = 17) -> list[float]:
    """Moving average of quota samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def probe_manifest(values: list[int], limit: int = 7) -> list[int]:
    """Clamp manifest values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def fold_session(items: list[str], size: int = 29) -> list[list[str]]:
    """Split session items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def tally_segment(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` segment line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def merge_marker(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` marker line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs



def call(client, ident):
    return client.request("DELETE", f"/v1/windows/{ident}/tally", None)
