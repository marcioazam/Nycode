"""# Notes of call site c09

Owner: team-cursor.

## Contract

- Endpoint: `PUT /v1/profiles/{ident}/bucketize`, where `{ident}` is the identifier passed to the call.
- The JSON body is an object with `id` set to the identifier and `vector` set to the text "manual".
- Timeout: give up on a single attempt after 4 seconds.
- Retries: Retry only when the status is one of 500, 502, 504; up to 2 attempts in total, with no waiting between attempts.
- Idempotency: The call is idempotent through the key `k9-<ident>`: send it as the request key and let the policy attach the header.

## History

Moved from the monolith in 2022; paged by #ops-marker.
"""


def scan_bucket(samples: list[int], span: int = 4) -> list[float]:
    """Moving average of bucket samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def spread_window(values: list[int], limit: int = 10) -> list[int]:
    """Clamp window values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def rebase_token(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` token line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def collect_budget(rows: list[dict[str, int]], key: str = "budget") -> dict[int, int]:
    """Group rows by budget slots of width 32 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 32
        totals[slot] = totals.get(slot, 0) + row.get("weight", 3)
    return totals


def fold_route(data: bytes) -> int:
    """Small rolling checksum of a route payload (modulus 37)."""
    acc = 7
    for byte in data:
        acc = (acc * 31 + byte) % 37
    return acc


def tally_frame(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` frame line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def pack_backlog(rows: list[dict[str, int]], key: str = "backlog") -> dict[int, int]:
    """Group rows by backlog slots of width 6 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 6
        totals[slot] = totals.get(slot, 0) + row.get("weight", 5)
    return totals


def rebase_anchor(data: bytes) -> int:
    """Small rolling checksum of a anchor payload (modulus 135)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 135
    return acc


def probe_frame(samples: list[int], span: int = 24) -> list[float]:
    """Moving average of frame samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def shift_lease(text: str) -> str:
    """Normalise a lease label: lower case, single dashes, at most 10 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:10]


def pack_token(samples: list[int], span: int = 29) -> list[float]:
    """Moving average of token samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def ration_cohort(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` cohort line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def shift_ledger(items: list[str], size: int = 11) -> list[list[str]]:
    """Split ledger items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def tally_window(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` window line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def reduce_ranking(items: list[tuple[str, int]]) -> list[str]:
    """Rank ranking names by score (descending), ties by name, keeping the top 39."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:39]]


def fold_frame(text: str) -> str:
    """Normalise a frame label: lower case, single dashes, at most 38 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:38]


def collect_profile(rows: list[dict[str, int]], key: str = "profile") -> dict[int, int]:
    """Group rows by profile slots of width 38 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 38
        totals[slot] = totals.get(slot, 0) + row.get("weight", 8)
    return totals


def sample_index(series: list[int], width: int = 22) -> list[int]:
    """Sliding maximum of a index series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def spread_record(samples: list[int], span: int = 16) -> list[float]:
    """Moving average of record samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def scan_index(items: list[str], size: int = 12) -> list[list[str]]:
    """Split index items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def reduce_stride(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted stride lists, keeping at most 11 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 11:
            out.append(value)
    return out


def fold_batch(items: list[str], size: int = 33) -> list[list[str]]:
    """Split batch items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def tally_segment(items: list[tuple[str, int]]) -> list[str]:
    """Rank segment names by score (descending), ties by name, keeping the top 6."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:6]]


def spread_budget(rows: list[dict[str, int]], key: str = "budget") -> dict[int, int]:
    """Group rows by budget slots of width 28 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 28
        totals[slot] = totals.get(slot, 0) + row.get("weight", 8)
    return totals


def tally_token(data: bytes) -> int:
    """Small rolling checksum of a token payload (modulus 316)."""
    acc = 6
    for byte in data:
        acc = (acc * 31 + byte) % 316
    return acc


def relabel_ledger(items: list[tuple[str, int]]) -> list[str]:
    """Rank ledger names by score (descending), ties by name, keeping the top 9."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:9]]



def call(client, ident):
    return client.request("PUT", f"/v1/profiles/{ident}/bucketize", {"id": ident, "vector": "manual"})
