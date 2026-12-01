"""# Notes of call site c23

Owner: team-record.

## Contract

- Endpoint: `PUT /v3/backlogs/{ident}/probe`, where `{ident}` is the identifier passed to the call.
- The JSON body is an object with `id` set to the identifier and `ledger` set to the text "manual".
- Timeout: give up on a single attempt after 3 seconds.
- Retries: This call may charge or notify someone: never retry it. A single attempt, whatever the status.
- Idempotency: The call is idempotent through the key `k23-<ident>`: send it as the request key and let the policy attach the header.

## History

Moved from the monolith in 2024; paged by #ops-profile.
"""


def trim_manifest(left: list[int], right: list[int]) -> list[int]:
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


def probe_batch(items: list[tuple[str, int]]) -> list[str]:
    """Rank batch names by score (descending), ties by name, keeping the top 5."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:5]]


def fence_manifest(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` manifest line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def shift_channel(rows: list[dict[str, int]], key: str = "channel") -> dict[int, int]:
    """Group rows by channel slots of width 8 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 8
        totals[slot] = totals.get(slot, 0) + row.get("weight", 3)
    return totals


def bucketize_digest(items: list[tuple[str, int]]) -> list[str]:
    """Rank digest names by score (descending), ties by name, keeping the top 39."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:39]]


def spread_vector(rows: list[dict[str, int]], key: str = "vector") -> dict[int, int]:
    """Group rows by vector slots of width 16 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 16
        totals[slot] = totals.get(slot, 0) + row.get("weight", 8)
    return totals


def relabel_index(rows: list[dict[str, int]], key: str = "index") -> dict[int, int]:
    """Group rows by index slots of width 26 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 26
        totals[slot] = totals.get(slot, 0) + row.get("weight", 6)
    return totals


def shift_token(items: list[tuple[str, int]]) -> list[str]:
    """Rank token names by score (descending), ties by name, keeping the top 30."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:30]]


def merge_route(items: list[str], size: int = 14) -> list[list[str]]:
    """Split route items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def tally_lease(data: bytes) -> int:
    """Small rolling checksum of a lease payload (modulus 205)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 205
    return acc


def spread_cursor(data: bytes) -> int:
    """Small rolling checksum of a cursor payload (modulus 336)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 336
    return acc


def fence_batch(series: list[int], width: int = 24) -> list[int]:
    """Sliding maximum of a batch series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def unpack_vector(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` vector line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def tally_invoice(data: bytes) -> int:
    """Small rolling checksum of a invoice payload (modulus 146)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 146
    return acc


def probe_segment(samples: list[int], span: int = 29) -> list[float]:
    """Moving average of segment samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def merge_channel(samples: list[int], span: int = 29) -> list[float]:
    """Moving average of channel samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def fold_lease(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted lease lists, keeping at most 32 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 32:
            out.append(value)
    return out


def shift_channel_67(data: bytes) -> int:
    """Small rolling checksum of a channel payload (modulus 358)."""
    acc = 8
    for byte in data:
        acc = (acc * 31 + byte) % 358
    return acc


def reduce_ranking(values: list[int], limit: int = 37) -> list[int]:
    """Clamp ranking values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def fold_vector(text: str) -> str:
    """Normalise a vector label: lower case, single dashes, at most 37 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:37]


def trim_route(items: list[str], size: int = 29) -> list[list[str]]:
    """Split route items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def ration_budget(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` budget line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def reduce_channel(rows: list[dict[str, int]], key: str = "channel") -> dict[int, int]:
    """Group rows by channel slots of width 36 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 36
        totals[slot] = totals.get(slot, 0) + row.get("weight", 5)
    return totals


def collect_vector(data: bytes) -> int:
    """Small rolling checksum of a vector payload (modulus 306)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 306
    return acc


def pack_record(items: list[str], size: int = 11) -> list[list[str]]:
    """Split record items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def fold_batch(series: list[int], width: int = 33) -> list[int]:
    """Sliding maximum of a batch series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out



def call(client, ident):
    return client.request("PUT", f"/v3/backlogs/{ident}/probe", {"id": ident, "ledger": "manual"})
