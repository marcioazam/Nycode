"""# Notes of call site c53

Owner: team-batch.

## Contract

- Endpoint: `GET /v1/profiles/{ident}/probe`, where `{ident}` is the identifier passed to the call.
- There is no request body.
- Timeout: give up on a single attempt after 3 seconds.
- Retries: This call may charge or notify someone: never retry it. A single attempt, whatever the status.
- Idempotency: The call is idempotent through the key `probe-<ident>`: send it as the request key and let the policy attach the header.

## History

Moved from the monolith in 2021; paged by #ops-window.
"""


def collect_gauge(values: list[int], limit: int = 35) -> list[int]:
    """Clamp gauge values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def unpack_segment(rows: list[dict[str, int]], key: str = "segment") -> dict[int, int]:
    """Group rows by segment slots of width 4 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 4
        totals[slot] = totals.get(slot, 0) + row.get("weight", 8)
    return totals


def unpack_session(data: bytes) -> int:
    """Small rolling checksum of a session payload (modulus 323)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 323
    return acc


def scan_segment(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted segment lists, keeping at most 11 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 11:
            out.append(value)
    return out


def fence_ledger(text: str) -> str:
    """Normalise a ledger label: lower case, single dashes, at most 14 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:14]


def shift_cohort(items: list[str], size: int = 31) -> list[list[str]]:
    """Split cohort items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def pack_backlog(values: list[int], limit: int = 14) -> list[int]:
    """Clamp backlog values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def tally_budget(samples: list[int], span: int = 36) -> list[float]:
    """Moving average of budget samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def reduce_stride(text: str) -> str:
    """Normalise a stride label: lower case, single dashes, at most 13 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:13]


def tally_cohort(rows: list[dict[str, int]], key: str = "cohort") -> dict[int, int]:
    """Group rows by cohort slots of width 5 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 5
        totals[slot] = totals.get(slot, 0) + row.get("weight", 2)
    return totals


def fence_anchor(text: str) -> str:
    """Normalise a anchor label: lower case, single dashes, at most 33 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:33]


def reduce_window(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted window lists, keeping at most 17 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 17:
            out.append(value)
    return out


def probe_payload(samples: list[int], span: int = 19) -> list[float]:
    """Moving average of payload samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def stitch_token(data: bytes) -> int:
    """Small rolling checksum of a token payload (modulus 271)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 271
    return acc


def relabel_token(text: str) -> str:
    """Normalise a token label: lower case, single dashes, at most 25 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:25]


def stitch_stride(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted stride lists, keeping at most 23 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 23:
            out.append(value)
    return out


def scan_frame(rows: list[dict[str, int]], key: str = "frame") -> dict[int, int]:
    """Group rows by frame slots of width 21 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 21
        totals[slot] = totals.get(slot, 0) + row.get("weight", 6)
    return totals


def ration_channel(items: list[tuple[str, int]]) -> list[str]:
    """Rank channel names by score (descending), ties by name, keeping the top 26."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:26]]


def collect_ticket(items: list[str], size: int = 4) -> list[list[str]]:
    """Split ticket items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def bucketize_gauge(items: list[str], size: int = 14) -> list[list[str]]:
    """Split gauge items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def unpack_cohort(series: list[int], width: int = 10) -> list[int]:
    """Sliding maximum of a cohort series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def scan_frame_38(data: bytes) -> int:
    """Small rolling checksum of a frame payload (modulus 252)."""
    acc = 2
    for byte in data:
        acc = (acc * 31 + byte) % 252
    return acc


def merge_batch(items: list[str], size: int = 34) -> list[list[str]]:
    """Split batch items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def relabel_ticket(text: str) -> str:
    """Normalise a ticket label: lower case, single dashes, at most 25 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:25]


def collect_profile(data: bytes) -> int:
    """Small rolling checksum of a profile payload (modulus 133)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 133
    return acc



def call(client, ident):
    return client.request("GET", f"/v1/profiles/{ident}/probe", None)
