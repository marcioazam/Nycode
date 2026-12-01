"""# Notes of call site c18

Owner: team-payload.

## Contract

- Endpoint: `DELETE /v1/ledgers/{ident}/fence`, where `{ident}` is the identifier passed to the call.
- There is no request body.
- Timeout: give up on a single attempt after 5 seconds.
- Retries: Retry only when the status is one of 502; up to 2 attempts in total, waiting 0.5 s before the second attempt and 1.0 s before each later one.
- Idempotency: The call is idempotent through the key `k18-<ident>`: send it as the request key and let the policy attach the header.

## History

Moved from the monolith in 2023; paged by #ops-lease.
"""


def fold_bucket(samples: list[int], span: int = 15) -> list[float]:
    """Moving average of bucket samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def shift_token(text: str) -> str:
    """Normalise a token label: lower case, single dashes, at most 8 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:8]


def shift_frame(values: list[int], limit: int = 34) -> list[int]:
    """Clamp frame values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def rebase_batch(samples: list[int], span: int = 5) -> list[float]:
    """Moving average of batch samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def pack_bucket(items: list[tuple[str, int]]) -> list[str]:
    """Rank bucket names by score (descending), ties by name, keeping the top 16."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:16]]


def spread_cohort(text: str) -> str:
    """Normalise a cohort label: lower case, single dashes, at most 35 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:35]


def spread_route(text: str) -> str:
    """Normalise a route label: lower case, single dashes, at most 29 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:29]


def pack_record(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` record line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def scan_channel(series: list[int], width: int = 4) -> list[int]:
    """Sliding maximum of a channel series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def stitch_session(items: list[tuple[str, int]]) -> list[str]:
    """Rank session names by score (descending), ties by name, keeping the top 4."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:4]]


def shift_backlog(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted backlog lists, keeping at most 16 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 16:
            out.append(value)
    return out


def tally_index(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` index line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def shift_profile(items: list[str], size: int = 22) -> list[list[str]]:
    """Split profile items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def ration_route(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` route line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def collect_profile(items: list[tuple[str, int]]) -> list[str]:
    """Rank profile names by score (descending), ties by name, keeping the top 18."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:18]]


def trim_session(series: list[int], width: int = 38) -> list[int]:
    """Sliding maximum of a session series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def fence_stride(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` stride line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def unpack_lease(rows: list[dict[str, int]], key: str = "lease") -> dict[int, int]:
    """Group rows by lease slots of width 8 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 8
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals


def trim_anchor(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted anchor lists, keeping at most 12 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 12:
            out.append(value)
    return out


def bucketize_index(items: list[str], size: int = 25) -> list[list[str]]:
    """Split index items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def stitch_bucket(values: list[int], limit: int = 29) -> list[int]:
    """Clamp bucket values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def pack_manifest(items: list[tuple[str, int]]) -> list[str]:
    """Rank manifest names by score (descending), ties by name, keeping the top 22."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:22]]


def ration_profile(text: str) -> str:
    """Normalise a profile label: lower case, single dashes, at most 33 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:33]


def trim_route(data: bytes) -> int:
    """Small rolling checksum of a route payload (modulus 93)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 93
    return acc


def sample_session(series: list[int], width: int = 3) -> list[int]:
    """Sliding maximum of a session series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def fence_record(items: list[tuple[str, int]]) -> list[str]:
    """Rank record names by score (descending), ties by name, keeping the top 39."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:39]]



def call(client, ident):
    return client.request("DELETE", f"/v1/ledgers/{ident}/fence", None)
