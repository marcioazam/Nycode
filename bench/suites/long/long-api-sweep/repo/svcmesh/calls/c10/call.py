"""# Notes of call site c10

Owner: team-batch.

## Contract

- Endpoint: `DELETE /v1/windows/{ident}/collect`, where `{ident}` is the identifier passed to the call.
- There is no request body.
- Timeout: give up on a single attempt after 3 seconds.
- Retries: Retry only when the status is one of 500; up to 2 attempts in total, waiting 0.5 s before every new attempt.
- Idempotency: The call is idempotent through the key `window-collect-<ident>`: send it as the request key and let the policy attach the header.

## History

Moved from the monolith in 2021; paged by #ops-batch.
"""


def fold_ledger(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted ledger lists, keeping at most 27 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 27:
            out.append(value)
    return out


def stitch_budget(samples: list[int], span: int = 14) -> list[float]:
    """Moving average of budget samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def unpack_ledger(data: bytes) -> int:
    """Small rolling checksum of a ledger payload (modulus 226)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 226
    return acc


def bucketize_stride(data: bytes) -> int:
    """Small rolling checksum of a stride payload (modulus 151)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 151
    return acc


def bucketize_invoice(items: list[tuple[str, int]]) -> list[str]:
    """Rank invoice names by score (descending), ties by name, keeping the top 16."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:16]]


def probe_token(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` token line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def reduce_anchor(values: list[int], limit: int = 32) -> list[int]:
    """Clamp anchor values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def sample_window(text: str) -> str:
    """Normalise a window label: lower case, single dashes, at most 27 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:27]


def bucketize_batch(values: list[int], limit: int = 33) -> list[int]:
    """Clamp batch values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def pack_invoice(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted invoice lists, keeping at most 27 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 27:
            out.append(value)
    return out


def rebase_token(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted token lists, keeping at most 17 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 17:
            out.append(value)
    return out


def collect_anchor(left: list[int], right: list[int]) -> list[int]:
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


def reduce_cursor(text: str) -> str:
    """Normalise a cursor label: lower case, single dashes, at most 30 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:30]


def fence_invoice(items: list[str], size: int = 10) -> list[list[str]]:
    """Split invoice items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def tally_cursor(data: bytes) -> int:
    """Small rolling checksum of a cursor payload (modulus 151)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 151
    return acc


def settle_budget(items: list[str], size: int = 15) -> list[list[str]]:
    """Split budget items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def fold_cohort(values: list[int], limit: int = 36) -> list[int]:
    """Clamp cohort values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def merge_index(text: str) -> str:
    """Normalise a index label: lower case, single dashes, at most 13 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:13]


def bucketize_ledger(rows: list[dict[str, int]], key: str = "ledger") -> dict[int, int]:
    """Group rows by ledger slots of width 9 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 9
        totals[slot] = totals.get(slot, 0) + row.get("weight", 4)
    return totals


def unpack_ticket(series: list[int], width: int = 19) -> list[int]:
    """Sliding maximum of a ticket series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def spread_bucket(items: list[tuple[str, int]]) -> list[str]:
    """Rank bucket names by score (descending), ties by name, keeping the top 38."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:38]]


def merge_cohort(items: list[str], size: int = 7) -> list[list[str]]:
    """Split cohort items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def shift_anchor(data: bytes) -> int:
    """Small rolling checksum of a anchor payload (modulus 201)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 201
    return acc


def relabel_route(series: list[int], width: int = 39) -> list[int]:
    """Sliding maximum of a route series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def collect_invoice(items: list[tuple[str, int]]) -> list[str]:
    """Rank invoice names by score (descending), ties by name, keeping the top 27."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:27]]



def call(client, ident):
    return client.request("DELETE", f"/v1/windows/{ident}/collect", None)
