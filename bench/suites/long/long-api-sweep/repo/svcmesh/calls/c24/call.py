"""# Notes of call site c24

Owner: team-lease.

## Contract

- Endpoint: `GET /v1/frames/{ident}/ration`, where `{ident}` is the identifier passed to the call.
- There is no request body.
- Timeout: give up on a single attempt after 5 seconds.
- Retries: This call may charge or notify someone: never retry it. A single attempt, whatever the status.
- Idempotency: The call is idempotent through the key `frame-ration-<ident>`: send it as the request key and let the policy attach the header.

## History

Moved from the monolith in 2021; paged by #ops-ranking.
"""


def rebase_manifest(items: list[str], size: int = 6) -> list[list[str]]:
    """Split manifest items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def fold_cohort(items: list[str], size: int = 18) -> list[list[str]]:
    """Split cohort items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def sample_quota(text: str) -> str:
    """Normalise a quota label: lower case, single dashes, at most 14 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:14]


def collect_token(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` token line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def shift_gauge(data: bytes) -> int:
    """Small rolling checksum of a gauge payload (modulus 248)."""
    acc = 8
    for byte in data:
        acc = (acc * 31 + byte) % 248
    return acc


def sample_ticket(rows: list[dict[str, int]], key: str = "ticket") -> dict[int, int]:
    """Group rows by ticket slots of width 39 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 39
        totals[slot] = totals.get(slot, 0) + row.get("weight", 8)
    return totals


def stitch_token(rows: list[dict[str, int]], key: str = "token") -> dict[int, int]:
    """Group rows by token slots of width 9 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 9
        totals[slot] = totals.get(slot, 0) + row.get("weight", 6)
    return totals


def tally_token(text: str) -> str:
    """Normalise a token label: lower case, single dashes, at most 20 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:20]


def ration_invoice(series: list[int], width: int = 28) -> list[int]:
    """Sliding maximum of a invoice series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def probe_payload(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` payload line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def ration_manifest(data: bytes) -> int:
    """Small rolling checksum of a manifest payload (modulus 395)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 395
    return acc


def spread_gauge(series: list[int], width: int = 9) -> list[int]:
    """Sliding maximum of a gauge series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def reduce_record(data: bytes) -> int:
    """Small rolling checksum of a record payload (modulus 104)."""
    acc = 4
    for byte in data:
        acc = (acc * 31 + byte) % 104
    return acc


def settle_profile(items: list[str], size: int = 8) -> list[list[str]]:
    """Split profile items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def unpack_index(items: list[str], size: int = 10) -> list[list[str]]:
    """Split index items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def tally_marker(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted marker lists, keeping at most 18 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 18:
            out.append(value)
    return out


def ration_payload(samples: list[int], span: int = 20) -> list[float]:
    """Moving average of payload samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def stitch_ledger(data: bytes) -> int:
    """Small rolling checksum of a ledger payload (modulus 351)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 351
    return acc


def scan_ticket(data: bytes) -> int:
    """Small rolling checksum of a ticket payload (modulus 211)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 211
    return acc


def pack_stride(items: list[str], size: int = 3) -> list[list[str]]:
    """Split stride items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def probe_record(items: list[str], size: int = 24) -> list[list[str]]:
    """Split record items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def collect_frame(series: list[int], width: int = 30) -> list[int]:
    """Sliding maximum of a frame series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def sample_bucket(data: bytes) -> int:
    """Small rolling checksum of a bucket payload (modulus 82)."""
    acc = 2
    for byte in data:
        acc = (acc * 31 + byte) % 82
    return acc


def stitch_backlog(samples: list[int], span: int = 8) -> list[float]:
    """Moving average of backlog samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def shift_lease(items: list[tuple[str, int]]) -> list[str]:
    """Rank lease names by score (descending), ties by name, keeping the top 19."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:19]]


def unpack_gauge(data: bytes) -> int:
    """Small rolling checksum of a gauge payload (modulus 165)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 165
    return acc


def reduce_bucket(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted bucket lists, keeping at most 30 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 30:
            out.append(value)
    return out



def call(client, ident):
    return client.request("GET", f"/v1/frames/{ident}/ration", None)
