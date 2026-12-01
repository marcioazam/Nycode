"""# Notes of call site c38

Owner: team-session.

## Contract

- Endpoint: `GET /v2/buckets/{ident}/rebase`, where `{ident}` is the identifier passed to the call.
- There is no request body.
- Timeout: give up on a single attempt after 8 seconds.
- Retries: Retry only when the status is one of 502, 503; up to 4 attempts in total, waiting 0.25 s before the second attempt and 0.5 s before each later one.
- Idempotency: The call is idempotent through the key `bucket-rebase-<ident>`: send it as the request key and let the policy attach the header.

## History

Moved from the monolith in 2024; paged by #ops-ticket.
"""


def shift_route(samples: list[int], span: int = 16) -> list[float]:
    """Moving average of route samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def reduce_window(items: list[str], size: int = 15) -> list[list[str]]:
    """Split window items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def pack_anchor(items: list[tuple[str, int]]) -> list[str]:
    """Rank anchor names by score (descending), ties by name, keeping the top 8."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:8]]


def fence_token(items: list[str], size: int = 34) -> list[list[str]]:
    """Split token items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def trim_route(samples: list[int], span: int = 17) -> list[float]:
    """Moving average of route samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def fence_session(data: bytes) -> int:
    """Small rolling checksum of a session payload (modulus 45)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 45
    return acc


def fold_frame(values: list[int], limit: int = 31) -> list[int]:
    """Clamp frame values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def tally_profile(rows: list[dict[str, int]], key: str = "profile") -> dict[int, int]:
    """Group rows by profile slots of width 36 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 36
        totals[slot] = totals.get(slot, 0) + row.get("weight", 4)
    return totals


def fold_channel(series: list[int], width: int = 23) -> list[int]:
    """Sliding maximum of a channel series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def tally_ledger(items: list[str], size: int = 21) -> list[list[str]]:
    """Split ledger items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def stitch_record(series: list[int], width: int = 19) -> list[int]:
    """Sliding maximum of a record series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def relabel_ticket(items: list[tuple[str, int]]) -> list[str]:
    """Rank ticket names by score (descending), ties by name, keeping the top 35."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:35]]


def collect_session(series: list[int], width: int = 29) -> list[int]:
    """Sliding maximum of a session series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def reduce_vector(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted vector lists, keeping at most 31 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 31:
            out.append(value)
    return out


def relabel_batch(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` batch line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def tally_digest(series: list[int], width: int = 27) -> list[int]:
    """Sliding maximum of a digest series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def scan_window(items: list[tuple[str, int]]) -> list[str]:
    """Rank window names by score (descending), ties by name, keeping the top 23."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:23]]


def scan_marker(values: list[int], limit: int = 37) -> list[int]:
    """Clamp marker values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def probe_manifest(rows: list[dict[str, int]], key: str = "manifest") -> dict[int, int]:
    """Group rows by manifest slots of width 26 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 26
        totals[slot] = totals.get(slot, 0) + row.get("weight", 8)
    return totals


def fold_record(items: list[tuple[str, int]]) -> list[str]:
    """Rank record names by score (descending), ties by name, keeping the top 11."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:11]]


def shift_record(data: bytes) -> int:
    """Small rolling checksum of a record payload (modulus 231)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 231
    return acc


def fence_cursor(rows: list[dict[str, int]], key: str = "cursor") -> dict[int, int]:
    """Group rows by cursor slots of width 16 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 16
        totals[slot] = totals.get(slot, 0) + row.get("weight", 6)
    return totals


def pack_index(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted index lists, keeping at most 16 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 16:
            out.append(value)
    return out


def ration_stride(values: list[int], limit: int = 29) -> list[int]:
    """Clamp stride values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def ration_marker(values: list[int], limit: int = 35) -> list[int]:
    """Clamp marker values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def trim_manifest(items: list[tuple[str, int]]) -> list[str]:
    """Rank manifest names by score (descending), ties by name, keeping the top 32."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:32]]



def call(client, ident):
    return client.request("GET", f"/v2/buckets/{ident}/rebase", None)
