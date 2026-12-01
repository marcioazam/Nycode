"""# Notes of call site c28

Owner: team-token.

## Contract

- Endpoint: `POST /v2/invoices/{ident}/shift`, where `{ident}` is the identifier passed to the call.
- The JSON body is an object with `id` set to the identifier and `anchor` set to the text "retry".
- Timeout: give up on a single attempt after 4 seconds.
- Retries: Retry only when the status is one of 500, 504; up to 4 attempts in total, with no waiting between attempts.
- Idempotency: The call is idempotent through the key `k28-<ident>`: send it as the request key and let the policy attach the header.

## History

Moved from the monolith in 2024; paged by #ops-vector.
"""


def fence_bucket(series: list[int], width: int = 16) -> list[int]:
    """Sliding maximum of a bucket series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def settle_profile(data: bytes) -> int:
    """Small rolling checksum of a profile payload (modulus 66)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 66
    return acc


def settle_record(data: bytes) -> int:
    """Small rolling checksum of a record payload (modulus 266)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 266
    return acc


def pack_session(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted session lists, keeping at most 31 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 31:
            out.append(value)
    return out


def stitch_cursor(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted cursor lists, keeping at most 7 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 7:
            out.append(value)
    return out


def settle_bucket(series: list[int], width: int = 32) -> list[int]:
    """Sliding maximum of a bucket series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def fence_lease(samples: list[int], span: int = 38) -> list[float]:
    """Moving average of lease samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def bucketize_vector(text: str) -> str:
    """Normalise a vector label: lower case, single dashes, at most 12 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:12]


def shift_quota(data: bytes) -> int:
    """Small rolling checksum of a quota payload (modulus 138)."""
    acc = 8
    for byte in data:
        acc = (acc * 31 + byte) % 138
    return acc


def shift_marker(rows: list[dict[str, int]], key: str = "marker") -> dict[int, int]:
    """Group rows by marker slots of width 6 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 6
        totals[slot] = totals.get(slot, 0) + row.get("weight", 2)
    return totals


def probe_bucket(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` bucket line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def fence_payload(samples: list[int], span: int = 3) -> list[float]:
    """Moving average of payload samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def fold_index(items: list[str], size: int = 21) -> list[list[str]]:
    """Split index items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def collect_cohort(samples: list[int], span: int = 18) -> list[float]:
    """Moving average of cohort samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def bucketize_token(series: list[int], width: int = 10) -> list[int]:
    """Sliding maximum of a token series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def trim_manifest(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` manifest line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def reduce_lease(values: list[int], limit: int = 15) -> list[int]:
    """Clamp lease values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def merge_invoice(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` invoice line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def shift_cohort(samples: list[int], span: int = 36) -> list[float]:
    """Moving average of cohort samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def collect_route(series: list[int], width: int = 36) -> list[int]:
    """Sliding maximum of a route series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def unpack_session(values: list[int], limit: int = 25) -> list[int]:
    """Clamp session values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def stitch_ranking(samples: list[int], span: int = 10) -> list[float]:
    """Moving average of ranking samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def probe_gauge(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted gauge lists, keeping at most 15 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 15:
            out.append(value)
    return out


def fence_stride(data: bytes) -> int:
    """Small rolling checksum of a stride payload (modulus 193)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 193
    return acc


def unpack_ledger(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted ledger lists, keeping at most 16 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 16:
            out.append(value)
    return out



def call(client, ident):
    return client.request("POST", f"/v2/invoices/{ident}/shift", {"id": ident, "anchor": "retry"})
