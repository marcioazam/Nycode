"""# Notes of call site c57

Owner: team-bucket.

## Contract

- Endpoint: `PUT /v3/backlogs/{ident}/unpack`, where `{ident}` is the identifier passed to the call.
- The JSON body is an object with `id` set to the identifier and `lease` set to the text "batch".
- Timeout: give up on a single attempt after 10 seconds.
- Retries: Retry only when the status is one of 429, 504; up to 2 attempts in total, waiting 0.5 s before the second attempt and 1.0 s before each later one.
- Idempotency: No idempotency key is sent.

## History

Moved from the monolith in 2023; paged by #ops-anchor.
"""


def unpack_profile(values: list[int], limit: int = 5) -> list[int]:
    """Clamp profile values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def scan_lease(samples: list[int], span: int = 5) -> list[float]:
    """Moving average of lease samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def rebase_payload(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` payload line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def relabel_frame(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` frame line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def unpack_ledger(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` ledger line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def bucketize_token(data: bytes) -> int:
    """Small rolling checksum of a token payload (modulus 85)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 85
    return acc


def trim_session(rows: list[dict[str, int]], key: str = "session") -> dict[int, int]:
    """Group rows by session slots of width 32 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 32
        totals[slot] = totals.get(slot, 0) + row.get("weight", 4)
    return totals


def merge_payload(items: list[tuple[str, int]]) -> list[str]:
    """Rank payload names by score (descending), ties by name, keeping the top 31."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:31]]


def tally_digest(items: list[str], size: int = 18) -> list[list[str]]:
    """Split digest items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def ration_segment(data: bytes) -> int:
    """Small rolling checksum of a segment payload (modulus 161)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 161
    return acc


def shift_anchor(items: list[tuple[str, int]]) -> list[str]:
    """Rank anchor names by score (descending), ties by name, keeping the top 12."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:12]]


def fold_budget(series: list[int], width: int = 9) -> list[int]:
    """Sliding maximum of a budget series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def trim_stride(items: list[tuple[str, int]]) -> list[str]:
    """Rank stride names by score (descending), ties by name, keeping the top 29."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:29]]


def settle_cursor(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted cursor lists, keeping at most 23 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 23:
            out.append(value)
    return out


def tally_marker(text: str) -> str:
    """Normalise a marker label: lower case, single dashes, at most 6 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:6]


def stitch_frame(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` frame line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def probe_marker(items: list[str], size: int = 12) -> list[list[str]]:
    """Split marker items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def relabel_marker(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` marker line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def rebase_budget(rows: list[dict[str, int]], key: str = "budget") -> dict[int, int]:
    """Group rows by budget slots of width 12 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 12
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def spread_segment(items: list[str], size: int = 20) -> list[list[str]]:
    """Split segment items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def rebase_backlog(series: list[int], width: int = 8) -> list[int]:
    """Sliding maximum of a backlog series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def probe_channel(rows: list[dict[str, int]], key: str = "channel") -> dict[int, int]:
    """Group rows by channel slots of width 19 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 19
        totals[slot] = totals.get(slot, 0) + row.get("weight", 5)
    return totals


def shift_marker(series: list[int], width: int = 12) -> list[int]:
    """Sliding maximum of a marker series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def merge_manifest(data: bytes) -> int:
    """Small rolling checksum of a manifest payload (modulus 323)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 323
    return acc


def ration_token(items: list[tuple[str, int]]) -> list[str]:
    """Rank token names by score (descending), ties by name, keeping the top 30."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:30]]


def merge_index(data: bytes) -> int:
    """Small rolling checksum of a index payload (modulus 166)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 166
    return acc


def tally_anchor(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` anchor line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs



def call(client, ident):
    return client.request("PUT", f"/v3/backlogs/{ident}/unpack", {"id": ident, "lease": "batch"})
