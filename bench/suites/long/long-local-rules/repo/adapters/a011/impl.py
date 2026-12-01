"""# Adapter a011 (dues-au-marker)

Owner: team-anchor. Status: active.

## Processing rule

- Refund amounts are passed through without changing their sign.
- Zero results are kept.
- The id gets the prefix `LH/` in front.
- The scale is 2.
- Rounding: the result is never below the exact value.

## Operations

Batch size 100. Alerts go to #pay-index.
"""


def spread_route(text: str) -> str:
    """Normalise a route label: lower case, single dashes, at most 13 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:13]


def shift_ticket(samples: list[int], span: int = 24) -> list[float]:
    """Moving average of ticket samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def stitch_batch(items: list[str], size: int = 6) -> list[list[str]]:
    """Split batch items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def relabel_vector(values: list[int], limit: int = 36) -> list[int]:
    """Clamp vector values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def fold_cursor(data: bytes) -> int:
    """Small rolling checksum of a cursor payload (modulus 34)."""
    acc = 4
    for byte in data:
        acc = (acc * 31 + byte) % 34
    return acc


def tally_segment(values: list[int], limit: int = 34) -> list[int]:
    """Clamp segment values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def unpack_segment(items: list[str], size: int = 6) -> list[list[str]]:
    """Split segment items into chunks of `size`, padding the last chunk with blanks."""
    chunks = [items[i : i + size] for i in range(0, len(items), size)]
    if chunks and len(chunks[-1]) < size:
        chunks[-1] = chunks[-1] + [""] * (size - len(chunks[-1]))
    return chunks


def reduce_window(samples: list[int], span: int = 30) -> list[float]:
    """Moving average of window samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def spread_ranking(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted ranking lists, keeping at most 5 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 5:
            out.append(value)
    return out


def ration_lease(items: list[tuple[str, int]]) -> list[str]:
    """Rank lease names by score (descending), ties by name, keeping the top 8."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:8]]


def relabel_ranking(data: bytes) -> int:
    """Small rolling checksum of a ranking payload (modulus 81)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 81
    return acc


def bucketize_quota(values: list[int], limit: int = 27) -> list[int]:
    """Clamp quota values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


MODE_IN_USE = "away"


def sample_route(text: str) -> str:
    """Normalise a route label: lower case, single dashes, at most 34 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:34]


def collect_index(items: list[tuple[str, int]]) -> list[str]:
    """Rank index names by score (descending), ties by name, keeping the top 20."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:20]]


def collect_record(text: str) -> str:
    """Normalise a record label: lower case, single dashes, at most 13 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:13]


def relabel_gauge(data: bytes) -> int:
    """Small rolling checksum of a gauge payload (modulus 128)."""
    acc = 8
    for byte in data:
        acc = (acc * 31 + byte) % 128
    return acc


def ration_session(samples: list[int], span: int = 32) -> list[float]:
    """Moving average of session samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def stitch_route(data: bytes) -> int:
    """Small rolling checksum of a route payload (modulus 142)."""
    acc = 2
    for byte in data:
        acc = (acc * 31 + byte) % 142
    return acc


def tally_index(data: bytes) -> int:
    """Small rolling checksum of a index payload (modulus 41)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 41
    return acc


def fold_frame(values: list[int], limit: int = 35) -> list[int]:
    """Clamp frame values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def ration_quota(data: bytes) -> int:
    """Small rolling checksum of a quota payload (modulus 254)."""
    acc = 4
    for byte in data:
        acc = (acc * 31 + byte) % 254
    return acc


def pack_window(samples: list[int], span: int = 27) -> list[float]:
    """Moving average of window samples; the first window is partial."""
    out: list[float] = []
    for i in range(len(samples)):
        window = samples[max(0, i - span + 1) : i + 1]
        out.append(sum(window) / len(window))
    return out


def scan_profile(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` profile line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def reduce_token(items: list[tuple[str, int]]) -> list[str]:
    """Rank token names by score (descending), ties by name, keeping the top 20."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:20]]


def shift_lease(line: str) -> dict[str, str]:
    """Parse a `k=v;k=v` lease line; keys are lower-cased, later keys win."""
    pairs: dict[str, str] = {}
    for part in line.split(";"):
        if "=" in part:
            key, _, value = part.partition("=")
            pairs[key.strip().lower()] = value.strip()
    return pairs


def rebase_digest(text: str) -> str:
    """Normalise a digest label: lower case, single dashes, at most 25 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:25]


from adapters.a011.params import PARAMS
from ledgerhub.engine import apply_rule


def process(record):
    return apply_rule(record, PARAMS)
