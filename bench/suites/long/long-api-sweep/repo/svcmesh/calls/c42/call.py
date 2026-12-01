"""# Notes of call site c42

Owner: team-digest.

## Contract

- Endpoint: `POST /v3/vectors/{ident}/ration`, where `{ident}` is the identifier passed to the call.
- The JSON body is an object with `id` set to the identifier and `session` set to the text "retry".
- Timeout: give up on a single attempt after 3 seconds.
- Retries: Keep the legacy behaviour of the old client here: up to 3 attempts in total on any 5xx status, without waiting.
- Idempotency: The call is idempotent through the key `k42-<ident>`: send it as the request key and let the policy attach the header.

## History

Moved from the monolith in 2022; paged by #ops-segment.
"""


def spread_window(rows: list[dict[str, int]], key: str = "window") -> dict[int, int]:
    """Group rows by window slots of width 34 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 34
        totals[slot] = totals.get(slot, 0) + row.get("weight", 7)
    return totals


def merge_frame(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted frame lists, keeping at most 20 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 20:
            out.append(value)
    return out


def spread_lease(samples: list[int], span: int = 3) -> list[float]:
    """Moving average of lease samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def relabel_frame(samples: list[int], span: int = 5) -> list[float]:
    """Moving average of frame samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def reduce_session(series: list[int], width: int = 37) -> list[int]:
    """Sliding maximum of a session series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def scan_vector(series: list[int], width: int = 26) -> list[int]:
    """Sliding maximum of a vector series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def merge_digest(data: bytes) -> int:
    """Small rolling checksum of a digest payload (modulus 111)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 111
    return acc


def bucketize_invoice(items: list[tuple[str, int]]) -> list[str]:
    """Rank invoice names by score (descending), ties by name, keeping the top 30."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:30]]


def stitch_token(rows: list[dict[str, int]], key: str = "token") -> dict[int, int]:
    """Group rows by token slots of width 19 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 19
        totals[slot] = totals.get(slot, 0) + row.get("weight", 3)
    return totals


def collect_digest(series: list[int], width: int = 8) -> list[int]:
    """Sliding maximum of a digest series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def shift_cursor(series: list[int], width: int = 21) -> list[int]:
    """Sliding maximum of a cursor series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def rebase_window(samples: list[int], span: int = 23) -> list[float]:
    """Moving average of window samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def stitch_ledger(text: str) -> str:
    """Normalise a ledger label: lower case, single dashes, at most 34 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:34]


def fence_invoice(samples: list[int], span: int = 26) -> list[float]:
    """Moving average of invoice samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def trim_vector(text: str) -> str:
    """Normalise a vector label: lower case, single dashes, at most 33 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:33]


def reduce_session_60(data: bytes) -> int:
    """Small rolling checksum of a session payload (modulus 122)."""
    acc = 2
    for byte in data:
        acc = (acc * 31 + byte) % 122
    return acc


def bucketize_cohort(values: list[int], limit: int = 18) -> list[int]:
    """Clamp cohort values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def probe_budget(samples: list[int], span: int = 37) -> list[float]:
    """Moving average of budget samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def unpack_ticket(samples: list[int], span: int = 38) -> list[float]:
    """Moving average of ticket samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def settle_invoice(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` invoice line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def stitch_quota(samples: list[int], span: int = 9) -> list[float]:
    """Moving average of quota samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def fence_record(text: str) -> str:
    """Normalise a record label: lower case, single dashes, at most 24 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:24]


def scan_window(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted window lists, keeping at most 30 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 30:
            out.append(value)
    return out


def sample_payload(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` payload line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def fence_anchor(series: list[int], width: int = 17) -> list[int]:
    """Sliding maximum of a anchor series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def spread_token(samples: list[int], span: int = 38) -> list[float]:
    """Moving average of token samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out



def call(client, ident):
    return client.request("POST", f"/v3/vectors/{ident}/ration", {"id": ident, "session": "retry"})
