"""# Notes of call site c55

Owner: team-ticket.

## Contract

- Endpoint: `POST /v3/anchors/{ident}/ration`, where `{ident}` is the identifier passed to the call.
- The JSON body is an object with `id` set to the identifier and `manifest` set to the text "manual".
- Timeout: give up on a single attempt after 4 seconds.
- Retries: This call may charge or notify someone: never retry it. A single attempt, whatever the status.
- Idempotency: The call is idempotent through the key `ration-<ident>`: send it as the request key and let the policy attach the header.

## History

Moved from the monolith in 2022; paged by #ops-ticket.
"""


def spread_segment(values: list[int], limit: int = 25) -> list[int]:
    """Clamp segment values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def bucketize_backlog(items: list[str], size: int = 3) -> list[list[str]]:
    """Split backlog items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def merge_cohort(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` cohort line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def unpack_frame(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted frame lists, keeping at most 30 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 30:
            out.append(value)
    return out


def pack_ticket(values: list[int], limit: int = 14) -> list[int]:
    """Clamp ticket values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def stitch_vector(items: list[str], size: int = 17) -> list[list[str]]:
    """Split vector items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def fold_ranking(text: str) -> str:
    """Normalise a ranking label: lower case, single dashes, at most 13 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:13]


def scan_batch(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted batch lists, keeping at most 8 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 8:
            out.append(value)
    return out


def pack_backlog(text: str) -> str:
    """Normalise a backlog label: lower case, single dashes, at most 13 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:13]


def rebase_invoice(rows: list[dict[str, int]], key: str = "invoice") -> dict[int, int]:
    """Group rows by invoice slots of width 35 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 35
        totals[slot] = totals.get(slot, 0) + row.get("weight", 5)
    return totals


def pack_profile(items: list[str], size: int = 36) -> list[list[str]]:
    """Split profile items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def bucketize_token(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` token line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def settle_token(rows: list[dict[str, int]], key: str = "token") -> dict[int, int]:
    """Group rows by token slots of width 7 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 7
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def bucketize_channel(data: bytes) -> int:
    """Small rolling checksum of a channel payload (modulus 263)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 263
    return acc


def fence_profile(series: list[int], width: int = 19) -> list[int]:
    """Sliding maximum of a profile series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def probe_channel(values: list[int], limit: int = 4) -> list[int]:
    """Clamp channel values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def unpack_manifest(items: list[str], size: int = 26) -> list[list[str]]:
    """Split manifest items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def sample_cursor(data: bytes) -> int:
    """Small rolling checksum of a cursor payload (modulus 391)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 391
    return acc


def shift_quota(samples: list[int], span: int = 3) -> list[float]:
    """Moving average of quota samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def ration_segment(rows: list[dict[str, int]], key: str = "segment") -> dict[int, int]:
    """Group rows by segment slots of width 33 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 33
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals


def reduce_gauge(series: list[int], width: int = 29) -> list[int]:
    """Sliding maximum of a gauge series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def scan_anchor(items: list[tuple[str, int]]) -> list[str]:
    """Rank anchor names by score (descending), ties by name, keeping the top 25."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:25]]


def shift_backlog(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` backlog line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def pack_payload(text: str) -> str:
    """Normalise a payload label: lower case, single dashes, at most 36 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:36]


def stitch_vector_87(rows: list[dict[str, int]], key: str = "vector") -> dict[int, int]:
    """Group rows by vector slots of width 32 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 32
        totals[slot] = totals.get(slot, 0) + row.get("weight", 3)
    return totals



def call(client, ident):
    return client.request("POST", f"/v3/anchors/{ident}/ration", {"id": ident, "manifest": "manual"})
