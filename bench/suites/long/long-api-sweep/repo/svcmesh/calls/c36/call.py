"""# Notes of call site c36

Owner: team-budget.

## Contract

- Endpoint: `PUT /v1/gauges/{ident}/ration`, where `{ident}` is the identifier passed to the call.
- The JSON body is an object with `id` set to the identifier and `bucket` set to the text "manual".
- Timeout: give up on a single attempt after 4 seconds.
- Retries: Retry only when the status is one of 500; up to 4 attempts in total, with no waiting between attempts.
- Idempotency: The call is idempotent through the key `ration-<ident>`: send it as the request key and let the policy attach the header.

## History

Moved from the monolith in 2023; paged by #ops-token.
"""


def unpack_quota(items: list[tuple[str, int]]) -> list[str]:
    """Rank quota names by score (descending), ties by name, keeping the top 32."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:32]]


def reduce_bucket(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted bucket lists, keeping at most 21 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 21:
            out.append(value)
    return out


def spread_token(rows: list[dict[str, int]], key: str = "token") -> dict[int, int]:
    """Group rows by token slots of width 37 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 37
        totals[slot] = totals.get(slot, 0) + row.get("weight", 3)
    return totals


def reduce_ticket(data: bytes) -> int:
    """Small rolling checksum of a ticket payload (modulus 292)."""
    acc = 2
    for byte in data:
        acc = (acc * 31 + byte) % 292
    return acc


def rebase_ticket(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted ticket lists, keeping at most 10 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 10:
            out.append(value)
    return out


def collect_window(series: list[int], width: int = 27) -> list[int]:
    """Sliding maximum of a window series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def ration_segment(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted segment lists, keeping at most 23 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 23:
            out.append(value)
    return out


def collect_manifest(samples: list[int], span: int = 25) -> list[float]:
    """Moving average of manifest samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def stitch_marker(data: bytes) -> int:
    """Small rolling checksum of a marker payload (modulus 183)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 183
    return acc


def probe_bucket(values: list[int], limit: int = 31) -> list[int]:
    """Clamp bucket values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def unpack_marker(series: list[int], width: int = 7) -> list[int]:
    """Sliding maximum of a marker series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def shift_profile(data: bytes) -> int:
    """Small rolling checksum of a profile payload (modulus 46)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 46
    return acc


def relabel_payload(rows: list[dict[str, int]], key: str = "payload") -> dict[int, int]:
    """Group rows by payload slots of width 19 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 19
        totals[slot] = totals.get(slot, 0) + row.get("weight", 8)
    return totals


def unpack_lease(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` lease line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def fold_ranking(items: list[str], size: int = 20) -> list[list[str]]:
    """Split ranking items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def fence_lease(series: list[int], width: int = 5) -> list[int]:
    """Sliding maximum of a lease series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def tally_gauge(data: bytes) -> int:
    """Small rolling checksum of a gauge payload (modulus 214)."""
    acc = 4
    for byte in data:
        acc = (acc * 31 + byte) % 214
    return acc


def probe_gauge(series: list[int], width: int = 18) -> list[int]:
    """Sliding maximum of a gauge series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def sample_marker(data: bytes) -> int:
    """Small rolling checksum of a marker payload (modulus 78)."""
    acc = 8
    for byte in data:
        acc = (acc * 31 + byte) % 78
    return acc


def pack_frame(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted frame lists, keeping at most 13 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 13:
            out.append(value)
    return out


def sample_cohort(items: list[tuple[str, int]]) -> list[str]:
    """Rank cohort names by score (descending), ties by name, keeping the top 8."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:8]]


def rebase_batch(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` batch line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def tally_quota(items: list[tuple[str, int]]) -> list[str]:
    """Rank quota names by score (descending), ties by name, keeping the top 17."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:17]]


def settle_digest(values: list[int], limit: int = 33) -> list[int]:
    """Clamp digest values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def fold_record(text: str) -> str:
    """Normalise a record label: lower case, single dashes, at most 36 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:36]


def sample_segment(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted segment lists, keeping at most 12 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 12:
            out.append(value)
    return out



def call(client, ident):
    return client.request("PUT", f"/v1/gauges/{ident}/ration", {"id": ident, "bucket": "manual"})
