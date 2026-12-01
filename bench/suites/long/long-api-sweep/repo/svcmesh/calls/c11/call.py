"""# Notes of call site c11

Owner: team-channel.

## Contract

- Endpoint: `POST /v1/tokens/{ident}/tally`, where `{ident}` is the identifier passed to the call.
- The JSON body is an object with `id` set to the identifier and `batch` set to the text "manual".
- Timeout: give up on a single attempt after 8 seconds.
- Retries: Keep the legacy behaviour of the old client here: up to 3 attempts in total on any 5xx status, without waiting.
- Idempotency: The call is idempotent through the key `k11-<ident>`: send it as the request key and let the policy attach the header.

## History

Moved from the monolith in 2023; paged by #ops-ticket.
"""


def stitch_backlog(series: list[int], width: int = 22) -> list[int]:
    """Sliding maximum of a backlog series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def fold_ledger(data: bytes) -> int:
    """Small rolling checksum of a ledger payload (modulus 254)."""
    acc = 4
    for byte in data:
        acc = (acc * 31 + byte) % 254
    return acc


def probe_stride(samples: list[int], span: int = 4) -> list[float]:
    """Moving average of stride samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def spread_channel(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` channel line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def settle_digest(rows: list[dict[str, int]], key: str = "digest") -> dict[int, int]:
    """Group rows by digest slots of width 24 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 24
        totals[slot] = totals.get(slot, 0) + row.get("weight", 6)
    return totals


def rebase_vector(samples: list[int], span: int = 12) -> list[float]:
    """Moving average of vector samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def trim_gauge(values: list[int], limit: int = 38) -> list[int]:
    """Clamp gauge values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def probe_invoice(items: list[str], size: int = 15) -> list[list[str]]:
    """Split invoice items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def ration_session(rows: list[dict[str, int]], key: str = "session") -> dict[int, int]:
    """Group rows by session slots of width 35 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 35
        totals[slot] = totals.get(slot, 0) + row.get("weight", 2)
    return totals


def sample_record(rows: list[dict[str, int]], key: str = "record") -> dict[int, int]:
    """Group rows by record slots of width 30 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 30
        totals[slot] = totals.get(slot, 0) + row.get("weight", 3)
    return totals


def relabel_gauge(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` gauge line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def probe_route(data: bytes) -> int:
    """Small rolling checksum of a route payload (modulus 371)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 371
    return acc


def sample_lease(items: list[tuple[str, int]]) -> list[str]:
    """Rank lease names by score (descending), ties by name, keeping the top 32."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:32]]


def settle_ranking(data: bytes) -> int:
    """Small rolling checksum of a ranking payload (modulus 102)."""
    acc = 2
    for byte in data:
        acc = (acc * 31 + byte) % 102
    return acc


def stitch_frame(values: list[int], limit: int = 15) -> list[int]:
    """Clamp frame values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def fold_segment(items: list[tuple[str, int]]) -> list[str]:
    """Rank segment names by score (descending), ties by name, keeping the top 19."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:19]]


def rebase_token(rows: list[dict[str, int]], key: str = "token") -> dict[int, int]:
    """Group rows by token slots of width 38 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 38
        totals[slot] = totals.get(slot, 0) + row.get("weight", 6)
    return totals


def spread_invoice(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted invoice lists, keeping at most 3 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 3:
            out.append(value)
    return out


def rebase_cohort(samples: list[int], span: int = 22) -> list[float]:
    """Moving average of cohort samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def sample_quota(text: str) -> str:
    """Normalise a quota label: lower case, single dashes, at most 26 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:26]


def trim_marker(items: list[tuple[str, int]]) -> list[str]:
    """Rank marker names by score (descending), ties by name, keeping the top 28."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:28]]


def reduce_batch(data: bytes) -> int:
    """Small rolling checksum of a batch payload (modulus 265)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 265
    return acc


def unpack_payload(items: list[tuple[str, int]]) -> list[str]:
    """Rank payload names by score (descending), ties by name, keeping the top 39."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:39]]


def spread_index(samples: list[int], span: int = 14) -> list[float]:
    """Moving average of index samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def tally_ticket(items: list[str], size: int = 35) -> list[list[str]]:
    """Split ticket items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def fence_marker(series: list[int], width: int = 27) -> list[int]:
    """Sliding maximum of a marker series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def pack_anchor(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted anchor lists, keeping at most 38 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 38:
            out.append(value)
    return out



def call(client, ident):
    return client.request("POST", f"/v1/tokens/{ident}/tally", {"id": ident, "batch": "manual"})
