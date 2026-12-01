"""# Notes of call site c19

Owner: team-vector.

## Contract

- Endpoint: `POST /v2/cohorts/{ident}/sample`, where `{ident}` is the identifier passed to the call.
- The JSON body is an object with `id` set to the identifier and `channel` set to the text "manual".
- Timeout: give up on a single attempt after 5 seconds.
- Retries: Retry only when the status is one of 500, 503, 504; up to 4 attempts in total, waiting 0.5 s before the second attempt and 1.0 s before each later one.
- Idempotency: The call is idempotent through the key `cohort-sample-<ident>`: send it as the request key and let the policy attach the header.

## History

Moved from the monolith in 2024; paged by #ops-channel.
"""


def scan_cursor(rows: list[dict[str, int]], key: str = "cursor") -> dict[int, int]:
    """Group rows by cursor slots of width 33 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 33
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def settle_session(items: list[tuple[str, int]]) -> list[str]:
    """Rank session names by score (descending), ties by name, keeping the top 6."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:6]]


def stitch_ticket(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` ticket line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def scan_ticket(series: list[int], width: int = 13) -> list[int]:
    """Sliding maximum of a ticket series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def tally_manifest(items: list[str], size: int = 6) -> list[list[str]]:
    """Split manifest items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def fold_lease(rows: list[dict[str, int]], key: str = "lease") -> dict[int, int]:
    """Group rows by lease slots of width 36 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 36
        totals[slot] = totals.get(slot, 0) + row.get("weight", 6)
    return totals


def tally_record(rows: list[dict[str, int]], key: str = "record") -> dict[int, int]:
    """Group rows by record slots of width 35 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 35
        totals[slot] = totals.get(slot, 0) + row.get("weight", 4)
    return totals


def tally_anchor(samples: list[int], span: int = 5) -> list[float]:
    """Moving average of anchor samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def probe_record(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` record line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def shift_session(values: list[int], limit: int = 13) -> list[int]:
    """Clamp session values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def bucketize_backlog(samples: list[int], span: int = 38) -> list[float]:
    """Moving average of backlog samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def merge_frame(items: list[tuple[str, int]]) -> list[str]:
    """Rank frame names by score (descending), ties by name, keeping the top 21."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:21]]


def relabel_bucket(values: list[int], limit: int = 16) -> list[int]:
    """Clamp bucket values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def settle_gauge(rows: list[dict[str, int]], key: str = "gauge") -> dict[int, int]:
    """Group rows by gauge slots of width 36 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 36
        totals[slot] = totals.get(slot, 0) + row.get("weight", 5)
    return totals


def bucketize_manifest(items: list[str], size: int = 5) -> list[list[str]]:
    """Split manifest items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def bucketize_ticket(items: list[tuple[str, int]]) -> list[str]:
    """Rank ticket names by score (descending), ties by name, keeping the top 25."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:25]]


def sample_stride(samples: list[int], span: int = 34) -> list[float]:
    """Moving average of stride samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def relabel_record(items: list[str], size: int = 14) -> list[list[str]]:
    """Split record items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def merge_payload(items: list[str], size: int = 25) -> list[list[str]]:
    """Split payload items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def stitch_bucket(data: bytes) -> int:
    """Small rolling checksum of a bucket payload (modulus 227)."""
    acc = 7
    for byte in data:
        acc = (acc * 31 + byte) % 227
    return acc


def rebase_vector(samples: list[int], span: int = 11) -> list[float]:
    """Moving average of vector samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def bucketize_route(samples: list[int], span: int = 32) -> list[float]:
    """Moving average of route samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def shift_manifest(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted manifest lists, keeping at most 23 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 23:
            out.append(value)
    return out


def settle_payload(data: bytes) -> int:
    """Small rolling checksum of a payload payload (modulus 214)."""
    acc = 4
    for byte in data:
        acc = (acc * 31 + byte) % 214
    return acc


def tally_payload(values: list[int], limit: int = 7) -> list[int]:
    """Clamp payload values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out



def call(client, ident):
    return client.request("POST", f"/v2/cohorts/{ident}/sample", {"id": ident, "channel": "manual"})
