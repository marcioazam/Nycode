"""# Notes of call site c00

Owner: team-bucket.

## Contract

- Endpoint: `PUT /v2/vectors/{ident}/shift`, where `{ident}` is the identifier passed to the call.
- The JSON body is an object with `id` set to the identifier and `digest` set to the text "retry".
- Timeout: give up on a single attempt after 4 seconds.
- Retries: Retry only when the status is one of 500, 502; up to 3 attempts in total, waiting 0.5 s before every new attempt.
- Idempotency: The call is idempotent through the key `shift-<ident>`: send it as the request key and let the policy attach the header.

## History

Moved from the monolith in 2024; paged by #ops-ticket.
"""


def scan_segment(text: str) -> str:
    """Normalise a segment label: lower case, single dashes, at most 16 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:16]


def ration_window(data: bytes) -> int:
    """Small rolling checksum of a window payload (modulus 324)."""
    acc = 4
    for byte in data:
        acc = (acc * 31 + byte) % 324
    return acc


def sample_record(rows: list[dict[str, int]], key: str = "record") -> dict[int, int]:
    """Group rows by record slots of width 18 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 18
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def probe_record(items: list[str], size: int = 31) -> list[list[str]]:
    """Split record items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def sample_anchor(series: list[int], width: int = 24) -> list[int]:
    """Sliding maximum of a anchor series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def shift_marker(series: list[int], width: int = 10) -> list[int]:
    """Sliding maximum of a marker series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def fence_invoice(data: bytes) -> int:
    """Small rolling checksum of a invoice payload (modulus 293)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 293
    return acc


def ration_digest(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted digest lists, keeping at most 21 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 21:
            out.append(value)
    return out


def stitch_segment(values: list[int], limit: int = 12) -> list[int]:
    """Clamp segment values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def pack_gauge(text: str) -> str:
    """Normalise a gauge label: lower case, single dashes, at most 23 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:23]


def fold_token(data: bytes) -> int:
    """Small rolling checksum of a token payload (modulus 112)."""
    acc = 2
    for byte in data:
        acc = (acc * 31 + byte) % 112
    return acc


def shift_index(values: list[int], limit: int = 16) -> list[int]:
    """Clamp index values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def probe_cursor(series: list[int], width: int = 28) -> list[int]:
    """Sliding maximum of a cursor series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def stitch_batch(text: str) -> str:
    """Normalise a batch label: lower case, single dashes, at most 22 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:22]


def sample_anchor_98(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted anchor lists, keeping at most 18 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 18:
            out.append(value)
    return out


def stitch_digest(rows: list[dict[str, int]], key: str = "digest") -> dict[int, int]:
    """Group rows by digest slots of width 20 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 20
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def pack_invoice(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` invoice line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def trim_route(text: str) -> str:
    """Normalise a route label: lower case, single dashes, at most 31 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:31]


def shift_index_24(series: list[int], width: int = 35) -> list[int]:
    """Sliding maximum of a index series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def sample_digest(series: list[int], width: int = 16) -> list[int]:
    """Sliding maximum of a digest series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def merge_token(text: str) -> str:
    """Normalise a token label: lower case, single dashes, at most 8 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:8]


def unpack_digest(data: bytes) -> int:
    """Small rolling checksum of a digest payload (modulus 144)."""
    acc = 4
    for byte in data:
        acc = (acc * 31 + byte) % 144
    return acc


def fold_quota(items: list[tuple[str, int]]) -> list[str]:
    """Rank quota names by score (descending), ties by name, keeping the top 33."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:33]]


def fold_cursor(samples: list[int], span: int = 32) -> list[float]:
    """Moving average of cursor samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def pack_ranking(values: list[int], limit: int = 7) -> list[int]:
    """Clamp ranking values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def fence_segment(series: list[int], width: int = 30) -> list[int]:
    """Sliding maximum of a segment series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def rebase_lease(rows: list[dict[str, int]], key: str = "lease") -> dict[int, int]:
    """Group rows by lease slots of width 7 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 7
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals



def call(client, ident):
    return client.request("PUT", f"/v2/vectors/{ident}/shift", {"id": ident, "digest": "retry"})
