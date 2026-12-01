"""# Notes of call site c02

Owner: team-ticket.

## Contract

- Endpoint: `DELETE /v1/cursors/{ident}/rebase`, where `{ident}` is the identifier passed to the call.
- There is no request body.
- Timeout: give up on a single attempt after 3 seconds.
- Retries: Retry only when the status is one of 503; up to 3 attempts in total, waiting 1.0 s before the second attempt and 2.0 s before each later one.
- Idempotency: The call is idempotent through the key `rebase-<ident>`: send it as the request key and let the policy attach the header.

## History

Moved from the monolith in 2022; paged by #ops-stride.
"""


def collect_record(series: list[int], width: int = 28) -> list[int]:
    """Sliding maximum of a record series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def sample_ticket(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted ticket lists, keeping at most 29 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 29:
            out.append(value)
    return out


def unpack_manifest(series: list[int], width: int = 26) -> list[int]:
    """Sliding maximum of a manifest series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def spread_window(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` window line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def stitch_window(text: str) -> str:
    """Normalise a window label: lower case, single dashes, at most 8 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:8]


def stitch_manifest(data: bytes) -> int:
    """Small rolling checksum of a manifest payload (modulus 56)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 56
    return acc


def reduce_route(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` route line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def scan_stride(values: list[int], limit: int = 39) -> list[int]:
    """Clamp stride values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def shift_frame(values: list[int], limit: int = 8) -> list[int]:
    """Clamp frame values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def pack_invoice(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted invoice lists, keeping at most 35 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 35:
            out.append(value)
    return out


def relabel_cursor(values: list[int], limit: int = 14) -> list[int]:
    """Clamp cursor values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def probe_channel(data: bytes) -> int:
    """Small rolling checksum of a channel payload (modulus 172)."""
    acc = 2
    for byte in data:
        acc = (acc * 31 + byte) % 172
    return acc


def unpack_marker(rows: list[dict[str, int]], key: str = "marker") -> dict[int, int]:
    """Group rows by marker slots of width 17 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 17
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def pack_channel(values: list[int], limit: int = 6) -> list[int]:
    """Clamp channel values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def probe_route(text: str) -> str:
    """Normalise a route label: lower case, single dashes, at most 12 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:12]


def relabel_segment(data: bytes) -> int:
    """Small rolling checksum of a segment payload (modulus 271)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 271
    return acc


def collect_budget(items: list[tuple[str, int]]) -> list[str]:
    """Rank budget names by score (descending), ties by name, keeping the top 17."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:17]]


def shift_record(items: list[tuple[str, int]]) -> list[str]:
    """Rank record names by score (descending), ties by name, keeping the top 21."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:21]]


def shift_frame_43(values: list[int], limit: int = 6) -> list[int]:
    """Clamp frame values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def probe_payload(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted payload lists, keeping at most 32 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 32:
            out.append(value)
    return out


def rebase_token(data: bytes) -> int:
    """Small rolling checksum of a token payload (modulus 151)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 151
    return acc


def spread_budget(series: list[int], width: int = 30) -> list[int]:
    """Sliding maximum of a budget series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def settle_channel(data: bytes) -> int:
    """Small rolling checksum of a channel payload (modulus 363)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 363
    return acc


def scan_invoice(values: list[int], limit: int = 23) -> list[int]:
    """Clamp invoice values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def probe_channel_26(items: list[tuple[str, int]]) -> list[str]:
    """Rank channel names by score (descending), ties by name, keeping the top 27."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:27]]


def fence_channel(text: str) -> str:
    """Normalise a channel label: lower case, single dashes, at most 24 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:24]


def tally_session(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted session lists, keeping at most 21 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 21:
            out.append(value)
    return out



def call(client, ident):
    return client.request("DELETE", f"/v1/cursors/{ident}/rebase", None)
