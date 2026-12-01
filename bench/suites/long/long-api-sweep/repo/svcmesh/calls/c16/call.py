"""# Notes of call site c16

Owner: team-record.

## Contract

- Endpoint: `POST /v3/gauges/{ident}/bucketize`, where `{ident}` is the identifier passed to the call.
- The JSON body is an object with `id` set to the identifier and `channel` set to the text "retry".
- Timeout: give up on a single attempt after 10 seconds.
- Retries: Retry only when the status is one of 504; up to 5 attempts in total, waiting 0.25 s before the second attempt and 0.5 s before each later one.
- Idempotency: The call is idempotent through the key `gauge-bucketize-<ident>`: send it as the request key and let the policy attach the header.

## History

Moved from the monolith in 2021; paged by #ops-ledger.
"""


def settle_invoice(rows: list[dict[str, int]], key: str = "invoice") -> dict[int, int]:
    """Group rows by invoice slots of width 13 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 13
        totals[slot] = totals.get(slot, 0) + row.get("weight", 4)
    return totals


def rebase_profile(values: list[int], limit: int = 38) -> list[int]:
    """Clamp profile values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def bucketize_profile(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` profile line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def stitch_bucket(items: list[tuple[str, int]]) -> list[str]:
    """Rank bucket names by score (descending), ties by name, keeping the top 24."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:24]]


def scan_index(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` index line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def fold_ledger(rows: list[dict[str, int]], key: str = "ledger") -> dict[int, int]:
    """Group rows by ledger slots of width 11 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 11
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def sample_ranking(items: list[tuple[str, int]]) -> list[str]:
    """Rank ranking names by score (descending), ties by name, keeping the top 15."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:15]]


def reduce_payload(rows: list[dict[str, int]], key: str = "payload") -> dict[int, int]:
    """Group rows by payload slots of width 27 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 27
        totals[slot] = totals.get(slot, 0) + row.get("weight", 4)
    return totals


def trim_backlog(values: list[int], limit: int = 29) -> list[int]:
    """Clamp backlog values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def stitch_cursor(text: str) -> str:
    """Normalise a cursor label: lower case, single dashes, at most 34 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:34]


def trim_invoice(text: str) -> str:
    """Normalise a invoice label: lower case, single dashes, at most 39 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:39]


def trim_invoice_91(data: bytes) -> int:
    """Small rolling checksum of a invoice payload (modulus 113)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 113
    return acc


def trim_frame(samples: list[int], span: int = 33) -> list[float]:
    """Moving average of frame samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def collect_vector(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted vector lists, keeping at most 20 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 20:
            out.append(value)
    return out


def relabel_ledger(series: list[int], width: int = 19) -> list[int]:
    """Sliding maximum of a ledger series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def probe_index(series: list[int], width: int = 16) -> list[int]:
    """Sliding maximum of a index series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def probe_record(items: list[tuple[str, int]]) -> list[str]:
    """Rank record names by score (descending), ties by name, keeping the top 20."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:20]]


def merge_cursor(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted cursor lists, keeping at most 26 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 26:
            out.append(value)
    return out


def relabel_route(data: bytes) -> int:
    """Small rolling checksum of a route payload (modulus 373)."""
    acc = 3
    for byte in data:
        acc = (acc * 31 + byte) % 373
    return acc


def stitch_payload(values: list[int], limit: int = 3) -> list[int]:
    """Clamp payload values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def relabel_lease(rows: list[dict[str, int]], key: str = "lease") -> dict[int, int]:
    """Group rows by lease slots of width 5 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 5
        totals[slot] = totals.get(slot, 0) + row.get("weight", 1)
    return totals


def tally_manifest(series: list[int], width: int = 30) -> list[int]:
    """Sliding maximum of a manifest series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def tally_window(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` window line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def shift_marker(values: list[int], limit: int = 28) -> list[int]:
    """Clamp marker values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def shift_ledger(samples: list[int], span: int = 3) -> list[float]:
    """Moving average of ledger samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def spread_route(samples: list[int], span: int = 34) -> list[float]:
    """Moving average of route samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out



def call(client, ident):
    return client.request("POST", f"/v3/gauges/{ident}/bucketize", {"id": ident, "channel": "retry"})
