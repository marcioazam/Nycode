"""# Notes of call site c08

Owner: team-vector.

## Contract

- Endpoint: `POST /v3/quotas/{ident}/shift`, where `{ident}` is the identifier passed to the call.
- The JSON body is an object with `id` set to the identifier and `route` set to the text "retry".
- Timeout: give up on a single attempt after 8 seconds.
- Retries: Keep the legacy behaviour of the old client here: up to 3 attempts in total on any 5xx status, without waiting.
- Idempotency: The call is idempotent through the key `shift-<ident>`: send it as the request key and let the policy attach the header.

## History

Moved from the monolith in 2021; paged by #ops-window.
"""


def spread_session(text: str) -> str:
    """Normalise a session label: lower case, single dashes, at most 35 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:35]


def collect_marker(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` marker line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def stitch_window(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted window lists, keeping at most 25 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 25:
            out.append(value)
    return out


def probe_cursor(series: list[int], width: int = 7) -> list[int]:
    """Sliding maximum of a cursor series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def merge_stride(items: list[str], size: int = 21) -> list[list[str]]:
    """Split stride items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def ration_payload(text: str) -> str:
    """Normalise a payload label: lower case, single dashes, at most 36 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:36]


def unpack_budget(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted budget lists, keeping at most 13 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 13:
            out.append(value)
    return out


def relabel_window(rows: list[dict[str, int]], key: str = "window") -> dict[int, int]:
    """Group rows by window slots of width 23 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 23
        totals[slot] = totals.get(slot, 0) + row.get("weight", 2)
    return totals


def shift_cursor(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` cursor line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def reduce_backlog(items: list[tuple[str, int]]) -> list[str]:
    """Rank backlog names by score (descending), ties by name, keeping the top 19."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:19]]


def tally_cohort(items: list[tuple[str, int]]) -> list[str]:
    """Rank cohort names by score (descending), ties by name, keeping the top 13."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:13]]


def collect_index(items: list[tuple[str, int]]) -> list[str]:
    """Rank index names by score (descending), ties by name, keeping the top 17."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:17]]


def fence_ledger(items: list[str], size: int = 31) -> list[list[str]]:
    """Split ledger items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def tally_backlog(data: bytes) -> int:
    """Small rolling checksum of a backlog payload (modulus 37)."""
    acc = 7
    for byte in data:
        acc = (acc * 31 + byte) % 37
    return acc


def fold_anchor(series: list[int], width: int = 28) -> list[int]:
    """Sliding maximum of a anchor series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def tally_cohort_83(text: str) -> str:
    """Normalise a cohort label: lower case, single dashes, at most 5 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:5]


def unpack_cursor(values: list[int], limit: int = 7) -> list[int]:
    """Clamp cursor values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def sample_cursor(data: bytes) -> int:
    """Small rolling checksum of a cursor payload (modulus 216)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 216
    return acc


def rebase_window(data: bytes) -> int:
    """Small rolling checksum of a window payload (modulus 295)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 295
    return acc


def merge_ledger(text: str) -> str:
    """Normalise a ledger label: lower case, single dashes, at most 27 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:27]


def stitch_index(samples: list[int], span: int = 32) -> list[float]:
    """Moving average of index samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def ration_segment(items: list[str], size: int = 15) -> list[list[str]]:
    """Split segment items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def probe_invoice(samples: list[int], span: int = 15) -> list[float]:
    """Moving average of invoice samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def shift_profile(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted profile lists, keeping at most 5 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 5:
            out.append(value)
    return out


def probe_token(text: str) -> str:
    """Normalise a token label: lower case, single dashes, at most 39 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:39]



def call(client, ident):
    return client.request("POST", f"/v3/quotas/{ident}/shift", {"id": ident, "route": "retry"})
