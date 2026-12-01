"""# Notes of call site c21

Owner: team-stride.

## Contract

- Endpoint: `DELETE /v3/frames/{ident}/bucketize`, where `{ident}` is the identifier passed to the call.
- There is no request body.
- Timeout: give up on a single attempt after 2 seconds.
- Retries: Retry only when the status is one of 429, 500, 502; up to 2 attempts in total, waiting 0.5 s before the second attempt and 1.0 s before each later one.
- Idempotency: The call is idempotent through the key `k21-<ident>`: send it as the request key and let the policy attach the header.

## History

Moved from the monolith in 2024; paged by #ops-digest.
"""


def tally_payload(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` payload line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def pack_ledger(data: bytes) -> int:
    """Small rolling checksum of a ledger payload (modulus 323)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 323
    return acc


def merge_batch(data: bytes) -> int:
    """Small rolling checksum of a batch payload (modulus 324)."""
    acc = 4
    for byte in data:
        acc = (acc * 31 + byte) % 324
    return acc


def collect_bucket(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` bucket line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def ration_budget(rows: list[dict[str, int]], key: str = "budget") -> dict[int, int]:
    """Group rows by budget slots of width 15 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 15
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals


def fold_frame(text: str) -> str:
    """Normalise a frame label: lower case, single dashes, at most 27 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:27]


def probe_invoice(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted invoice lists, keeping at most 38 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 38:
            out.append(value)
    return out


def ration_token(items: list[str], size: int = 30) -> list[list[str]]:
    """Split token items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def settle_budget(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` budget line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def shift_cohort(text: str) -> str:
    """Normalise a cohort label: lower case, single dashes, at most 4 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:4]


def fence_channel(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted channel lists, keeping at most 35 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 35:
            out.append(value)
    return out


def unpack_profile(items: list[str], size: int = 38) -> list[list[str]]:
    """Split profile items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def relabel_ticket(values: list[int], limit: int = 28) -> list[int]:
    """Clamp ticket values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def unpack_token(data: bytes) -> int:
    """Small rolling checksum of a token payload (modulus 125)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 125
    return acc


def pack_route(rows: list[dict[str, int]], key: str = "route") -> dict[int, int]:
    """Group rows by route slots of width 33 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 33
        totals[slot] = totals.get(slot, 0) + row.get("weight", 8)
    return totals


def probe_anchor(rows: list[dict[str, int]], key: str = "anchor") -> dict[int, int]:
    """Group rows by anchor slots of width 3 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 3
        totals[slot] = totals.get(slot, 0) + row.get("weight", 6)
    return totals


def ration_stride(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` stride line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def fence_route(items: list[str], size: int = 18) -> list[list[str]]:
    """Split route items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def pack_ranking(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` ranking line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def trim_frame(text: str) -> str:
    """Normalise a frame label: lower case, single dashes, at most 30 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:30]


def unpack_lease(items: list[tuple[str, int]]) -> list[str]:
    """Rank lease names by score (descending), ties by name, keeping the top 22."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:22]]


def sample_token(text: str) -> str:
    """Normalise a token label: lower case, single dashes, at most 32 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:32]


def tally_invoice(data: bytes) -> int:
    """Small rolling checksum of a invoice payload (modulus 216)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 216
    return acc


def tally_cursor(data: bytes) -> int:
    """Small rolling checksum of a cursor payload (modulus 371)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 371
    return acc


def probe_gauge(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` gauge line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def fence_backlog(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` backlog line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs



def call(client, ident):
    return client.request("DELETE", f"/v3/frames/{ident}/bucketize", None)
