"""# Notes of call site c34

Owner: team-segment.

## Contract

- Endpoint: `DELETE /v2/leases/{ident}/bucketize`, where `{ident}` is the identifier passed to the call.
- There is no request body.
- Timeout: give up on a single attempt after 4 seconds.
- Retries: Keep the legacy behaviour of the old client here: up to 3 attempts in total on any 5xx status, without waiting.
- Idempotency: The call is idempotent through the key `k34-<ident>`: send it as the request key and let the policy attach the header.

## History

Moved from the monolith in 2023; paged by #ops-digest.
"""


def probe_batch(items: list[str], size: int = 22) -> list[list[str]]:
    """Split batch items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def rebase_cohort(items: list[str], size: int = 17) -> list[list[str]]:
    """Split cohort items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def probe_ticket(rows: list[dict[str, int]], key: str = "ticket") -> dict[int, int]:
    """Group rows by ticket slots of width 7 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 7
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def pack_gauge(items: list[str], size: int = 15) -> list[list[str]]:
    """Split gauge items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def fence_profile(items: list[tuple[str, int]]) -> list[str]:
    """Rank profile names by score (descending), ties by name, keeping the top 18."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:18]]


def stitch_frame(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` frame line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def bucketize_lease(rows: list[dict[str, int]], key: str = "lease") -> dict[int, int]:
    """Group rows by lease slots of width 14 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 14
        totals[slot] = totals.get(slot, 0) + row.get("weight", 3)
    return totals


def fence_batch(items: list[str], size: int = 4) -> list[list[str]]:
    """Split batch items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def unpack_channel(rows: list[dict[str, int]], key: str = "channel") -> dict[int, int]:
    """Group rows by channel slots of width 28 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 28
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def spread_ledger(items: list[tuple[str, int]]) -> list[str]:
    """Rank ledger names by score (descending), ties by name, keeping the top 17."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:17]]


def fold_ledger(items: list[str], size: int = 25) -> list[list[str]]:
    """Split ledger items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def stitch_cohort(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` cohort line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def settle_token(series: list[int], width: int = 13) -> list[int]:
    """Sliding maximum of a token series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def rebase_invoice(items: list[str], size: int = 21) -> list[list[str]]:
    """Split invoice items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def fold_record(series: list[int], width: int = 20) -> list[int]:
    """Sliding maximum of a record series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def unpack_stride(text: str) -> str:
    """Normalise a stride label: lower case, single dashes, at most 20 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:20]


def pack_backlog(items: list[tuple[str, int]]) -> list[str]:
    """Rank backlog names by score (descending), ties by name, keeping the top 26."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:26]]


def settle_ranking(text: str) -> str:
    """Normalise a ranking label: lower case, single dashes, at most 32 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:32]


def relabel_marker(data: bytes) -> int:
    """Small rolling checksum of a marker payload (modulus 163)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 163
    return acc


def reduce_lease(items: list[tuple[str, int]]) -> list[str]:
    """Rank lease names by score (descending), ties by name, keeping the top 4."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:4]]


def spread_index(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted index lists, keeping at most 19 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 19:
            out.append(value)
    return out


def rebase_batch(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` batch line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def tally_payload(series: list[int], width: int = 15) -> list[int]:
    """Sliding maximum of a payload series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def rebase_cursor(items: list[str], size: int = 10) -> list[list[str]]:
    """Split cursor items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def stitch_record(items: list[str], size: int = 23) -> list[list[str]]:
    """Split record items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks



def call(client, ident):
    return client.request("DELETE", f"/v2/leases/{ident}/bucketize", None)
