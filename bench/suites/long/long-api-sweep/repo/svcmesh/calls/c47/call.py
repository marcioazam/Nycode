"""# Notes of call site c47

Owner: team-invoice.

## Contract

- Endpoint: `GET /v2/payloads/{ident}/merge`, where `{ident}` is the identifier passed to the call.
- There is no request body.
- Timeout: give up on a single attempt after 4 seconds.
- Retries: Retry only when the status is one of 429; up to 2 attempts in total, waiting 0.5 s before every new attempt.
- Idempotency: The call is idempotent through the key `payload-merge-<ident>`: send it as the request key and let the policy attach the header.

## History

Moved from the monolith in 2024; paged by #ops-cursor.
"""


def pack_cohort(data: bytes) -> int:
    """Small rolling checksum of a cohort payload (modulus 223)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 223
    return acc


def ration_quota(data: bytes) -> int:
    """Small rolling checksum of a quota payload (modulus 157)."""
    acc = 7
    for byte in data:
        acc = (acc * 31 + byte) % 157
    return acc


def stitch_route(series: list[int], width: int = 23) -> list[int]:
    """Sliding maximum of a route series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def fold_segment(series: list[int], width: int = 4) -> list[int]:
    """Sliding maximum of a segment series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def spread_session(data: bytes) -> int:
    """Small rolling checksum of a session payload (modulus 35)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 35
    return acc


def fence_marker(items: list[str], size: int = 25) -> list[list[str]]:
    """Split marker items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def ration_record(series: list[int], width: int = 21) -> list[int]:
    """Sliding maximum of a record series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def merge_backlog(series: list[int], width: int = 18) -> list[int]:
    """Sliding maximum of a backlog series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def stitch_anchor(items: list[str], size: int = 9) -> list[list[str]]:
    """Split anchor items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def scan_ticket(values: list[int], limit: int = 26) -> list[int]:
    """Clamp ticket values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def settle_ticket(series: list[int], width: int = 30) -> list[int]:
    """Sliding maximum of a ticket series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def scan_quota(items: list[tuple[str, int]]) -> list[str]:
    """Rank quota names by score (descending), ties by name, keeping the top 18."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:18]]


def merge_record(series: list[int], width: int = 4) -> list[int]:
    """Sliding maximum of a record series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def bucketize_token(rows: list[dict[str, int]], key: str = "token") -> dict[int, int]:
    """Group rows by token slots of width 10 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 10
        totals[slot] = totals.get(slot, 0) + row.get("weight", 6)
    return totals


def unpack_invoice(text: str) -> str:
    """Normalise a invoice label: lower case, single dashes, at most 12 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:12]


def settle_digest(data: bytes) -> int:
    """Small rolling checksum of a digest payload (modulus 382)."""
    acc = 2
    for byte in data:
        acc = (acc * 31 + byte) % 382
    return acc


def fold_session(data: bytes) -> int:
    """Small rolling checksum of a session payload (modulus 85)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 85
    return acc


def trim_token(rows: list[dict[str, int]], key: str = "token") -> dict[int, int]:
    """Group rows by token slots of width 6 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 6
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals


def fold_anchor(data: bytes) -> int:
    """Small rolling checksum of a anchor payload (modulus 356)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 356
    return acc


def ration_bucket(rows: list[dict[str, int]], key: str = "bucket") -> dict[int, int]:
    """Group rows by bucket slots of width 27 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 27
        totals[slot] = totals.get(slot, 0) + row.get("weight", 2)
    return totals


def reduce_profile(items: list[tuple[str, int]]) -> list[str]:
    """Rank profile names by score (descending), ties by name, keeping the top 10."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:10]]


def shift_vector(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` vector line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def stitch_lease(samples: list[int], span: int = 12) -> list[float]:
    """Moving average of lease samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def tally_ledger(rows: list[dict[str, int]], key: str = "ledger") -> dict[int, int]:
    """Group rows by ledger slots of width 9 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 9
        totals[slot] = totals.get(slot, 0) + row.get("weight", 6)
    return totals


def rebase_record(rows: list[dict[str, int]], key: str = "record") -> dict[int, int]:
    """Group rows by record slots of width 30 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 30
        totals[slot] = totals.get(slot, 0) + row.get("weight", 6)
    return totals


def rebase_profile(values: list[int], limit: int = 8) -> list[int]:
    """Clamp profile values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def collect_cursor(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted cursor lists, keeping at most 16 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 16:
            out.append(value)
    return out


def shift_segment(samples: list[int], span: int = 31) -> list[float]:
    """Moving average of segment samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out



def call(client, ident):
    return client.request("GET", f"/v2/payloads/{ident}/merge", None)
