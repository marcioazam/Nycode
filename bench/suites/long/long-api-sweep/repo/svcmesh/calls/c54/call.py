"""# Notes of call site c54

Owner: team-backlog.

## Contract

- Endpoint: `PUT /v2/tickets/{ident}/rebase`, where `{ident}` is the identifier passed to the call.
- The JSON body is an object with `id` set to the identifier and `index` set to the text "auto".
- Timeout: give up on a single attempt after 3 seconds.
- Retries: Retry only when the status is one of 429, 502, 504; up to 2 attempts in total, waiting 0.5 s before every new attempt.
- Idempotency: The call is idempotent through the key `k54-<ident>`: send it as the request key and let the policy attach the header.

## History

Moved from the monolith in 2024; paged by #ops-ledger.
"""


def scan_payload(series: list[int], width: int = 38) -> list[int]:
    """Sliding maximum of a payload series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def fold_profile(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted profile lists, keeping at most 34 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 34:
            out.append(value)
    return out


def settle_segment(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` segment line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def rebase_index(values: list[int], limit: int = 25) -> list[int]:
    """Clamp index values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def trim_backlog(values: list[int], limit: int = 26) -> list[int]:
    """Clamp backlog values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def shift_digest(series: list[int], width: int = 28) -> list[int]:
    """Sliding maximum of a digest series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def sample_profile(items: list[str], size: int = 11) -> list[list[str]]:
    """Split profile items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def pack_manifest(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted manifest lists, keeping at most 16 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 16:
            out.append(value)
    return out


def scan_token(items: list[tuple[str, int]]) -> list[str]:
    """Rank token names by score (descending), ties by name, keeping the top 28."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:28]]


def spread_payload(series: list[int], width: int = 34) -> list[int]:
    """Sliding maximum of a payload series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def fold_token(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted token lists, keeping at most 27 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 27:
            out.append(value)
    return out


def probe_payload(data: bytes) -> int:
    """Small rolling checksum of a payload payload (modulus 88)."""
    acc = 8
    for byte in data:
        acc = (acc * 31 + byte) % 88
    return acc


def merge_profile(data: bytes) -> int:
    """Small rolling checksum of a profile payload (modulus 154)."""
    acc = 4
    for byte in data:
        acc = (acc * 31 + byte) % 154
    return acc


def unpack_bucket(rows: list[dict[str, int]], key: str = "bucket") -> dict[int, int]:
    """Group rows by bucket slots of width 11 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 11
        totals[slot] = totals.get(slot, 0) + row.get("weight", 6)
    return totals


def sample_invoice(series: list[int], width: int = 4) -> list[int]:
    """Sliding maximum of a invoice series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def stitch_payload(series: list[int], width: int = 3) -> list[int]:
    """Sliding maximum of a payload series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def rebase_manifest(samples: list[int], span: int = 24) -> list[float]:
    """Moving average of manifest samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def probe_route(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted route lists, keeping at most 4 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 4:
            out.append(value)
    return out


def shift_index(items: list[tuple[str, int]]) -> list[str]:
    """Rank index names by score (descending), ties by name, keeping the top 20."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:20]]


def pack_ticket(samples: list[int], span: int = 10) -> list[float]:
    """Moving average of ticket samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def fold_marker(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted marker lists, keeping at most 13 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 13:
            out.append(value)
    return out


def settle_manifest(rows: list[dict[str, int]], key: str = "manifest") -> dict[int, int]:
    """Group rows by manifest slots of width 27 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 27
        totals[slot] = totals.get(slot, 0) + row.get("weight", 2)
    return totals


def collect_payload(data: bytes) -> int:
    """Small rolling checksum of a payload payload (modulus 316)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 316
    return acc


def ration_anchor(items: list[tuple[str, int]]) -> list[str]:
    """Rank anchor names by score (descending), ties by name, keeping the top 7."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:7]]


def settle_invoice(rows: list[dict[str, int]], key: str = "invoice") -> dict[int, int]:
    """Group rows by invoice slots of width 18 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 18
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals



def call(client, ident):
    return client.request("PUT", f"/v2/tickets/{ident}/rebase", {"id": ident, "index": "auto"})
