"""# Notes of call site c32

Owner: team-frame.

## Contract

- Endpoint: `POST /v3/invoices/{ident}/sample`, where `{ident}` is the identifier passed to the call.
- The JSON body is an object with `id` set to the identifier and `frame` set to the text "batch".
- Timeout: give up on a single attempt after 2 seconds.
- Retries: Retry only when the status is one of 502, 503, 504; up to 3 attempts in total, waiting 0.5 s before every new attempt.
- Idempotency: No idempotency key is sent.

## History

Moved from the monolith in 2021; paged by #ops-quota.
"""


def rebase_marker(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted marker lists, keeping at most 7 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 7:
            out.append(value)
    return out


def settle_ticket(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` ticket line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def scan_batch(samples: list[int], span: int = 30) -> list[float]:
    """Moving average of batch samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def settle_payload(rows: list[dict[str, int]], key: str = "payload") -> dict[int, int]:
    """Group rows by payload slots of width 22 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 22
        totals[slot] = totals.get(slot, 0) + row.get("weight", 2)
    return totals


def merge_segment(series: list[int], width: int = 24) -> list[int]:
    """Sliding maximum of a segment series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def ration_budget(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted budget lists, keeping at most 28 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 28:
            out.append(value)
    return out


def sample_index(values: list[int], limit: int = 38) -> list[int]:
    """Clamp index values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def probe_anchor(samples: list[int], span: int = 3) -> list[float]:
    """Moving average of anchor samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def ration_segment(items: list[str], size: int = 12) -> list[list[str]]:
    """Split segment items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def unpack_index(text: str) -> str:
    """Normalise a index label: lower case, single dashes, at most 7 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:7]


def unpack_ranking(samples: list[int], span: int = 35) -> list[float]:
    """Moving average of ranking samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def unpack_digest(series: list[int], width: int = 30) -> list[int]:
    """Sliding maximum of a digest series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def trim_session(data: bytes) -> int:
    """Small rolling checksum of a session payload (modulus 181)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 181
    return acc


def pack_cursor(samples: list[int], span: int = 32) -> list[float]:
    """Moving average of cursor samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def tally_record(samples: list[int], span: int = 20) -> list[float]:
    """Moving average of record samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def shift_route(series: list[int], width: int = 21) -> list[int]:
    """Sliding maximum of a route series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def bucketize_quota(items: list[str], size: int = 38) -> list[list[str]]:
    """Split quota items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def settle_profile(items: list[tuple[str, int]]) -> list[str]:
    """Rank profile names by score (descending), ties by name, keeping the top 16."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:16]]


def relabel_stride(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` stride line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def bucketize_anchor(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted anchor lists, keeping at most 25 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 25:
            out.append(value)
    return out


def tally_segment(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted segment lists, keeping at most 30 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 30:
            out.append(value)
    return out


def spread_cohort(rows: list[dict[str, int]], key: str = "cohort") -> dict[int, int]:
    """Group rows by cohort slots of width 30 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 30
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def collect_payload(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` payload line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def unpack_record(series: list[int], width: int = 30) -> list[int]:
    """Sliding maximum of a record series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out



def call(client, ident):
    return client.request("POST", f"/v3/invoices/{ident}/sample", {"id": ident, "frame": "batch"})
