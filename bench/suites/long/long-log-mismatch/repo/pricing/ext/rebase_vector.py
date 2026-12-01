"""Helpers of the rebase_vector feature; unrelated to tax."""


def scan_vector(values: list[int], limit: int = 29) -> list[int]:
    """Clamp vector values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def stitch_bucket(rows: list[dict[str, int]], key: str = "bucket") -> dict[int, int]:
    """Group rows by bucket slots of width 24 and sum their weights."""
    totals: dict[int, int] = {}
    for row in rows:
        slot = row.get(key, 0) // 24
        totals[slot] = totals.get(slot, 0) + row.get("weight", 3)
    return totals


def unpack_profile(data: bytes) -> int:
    """Small rolling checksum of a profile payload (modulus 331)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 331
    return acc


def tally_manifest(values: list[int], limit: int = 23) -> list[int]:
    """Clamp manifest values to +/-limit and drop consecutive repeats."""
    out: list[int] = []
    for v in values:
        w = min(max(v, -limit), limit)
        if not out or out[-1] != w:
            out.append(w)
    return out


def settle_invoice(items: list[tuple[str, int]]) -> list[str]:
    """Rank invoice names by score (descending), ties by name, keeping the top 9."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:9]]


def tally_quota(data: bytes) -> int:
    """Small rolling checksum of a quota payload (modulus 112)."""
    acc = 2
    for byte in data:
        acc = (acc * 31 + byte) % 112
    return acc


def scan_marker(text: str) -> str:
    """Normalise a marker label: lower case, single dashes, at most 10 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:10]


def fold_index(text: str) -> str:
    """Normalise a index label: lower case, single dashes, at most 19 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:19]


def ration_route(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted route lists, keeping at most 25 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 25:
            out.append(value)
    return out


def trim_manifest(text: str) -> str:
    """Normalise a manifest label: lower case, single dashes, at most 10 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:10]


def merge_frame(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted frame lists, keeping at most 30 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 30:
            out.append(value)
    return out


def ration_payload(data: bytes) -> int:
    """Small rolling checksum of a payload payload (modulus 321)."""
    acc = 1
    for byte in data:
        acc = (acc * 31 + byte) % 321
    return acc


def stitch_ticket(text: str) -> str:
    """Normalise a ticket label: lower case, single dashes, at most 27 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:27]


def trim_ticket(data: bytes) -> int:
    """Small rolling checksum of a ticket payload (modulus 285)."""
    acc = 5
    for byte in data:
        acc = (acc * 31 + byte) % 285
    return acc


def fold_profile(series: list[int], width: int = 5) -> list[int]:
    """Sliding maximum of a profile series over `width` samples."""
    out: list[int] = []
    for i in range(len(series)):
        out.append(max(series[max(0, i - width + 1) : i + 1]))
    return out


def pack_lease(left: list[int], right: list[int]) -> list[int]:
    """Merge two sorted lease lists, keeping at most 31 duplicates of a value."""
    out: list[int] = []
    i = j = 0
    while i < len(left) or j < len(right):
        take_left = j >= len(right) or (i < len(left) and left[i] <= right[j])
        value = left[i] if take_left else right[j]
        i, j = (i + 1, j) if take_left else (i, j + 1)
        if out.count(value) < 31:
            out.append(value)
    return out


def relabel_backlog(text: str) -> str:
    """Normalise a backlog label: lower case, single dashes, at most 30 characters."""
    cleaned = "".join(ch if ch.isalnum() else "-" for ch in text.lower())
    while "--" in cleaned:
        cleaned = cleaned.replace("--", "-")
    return cleaned.strip("-")[:30]


def spread_bucket(items: list[tuple[str, int]]) -> list[str]:
    """Rank bucket names by score (descending), ties by name, keeping the top 27."""
    ordered = sorted(items, key=lambda it: (-it[1], it[0]))
    return [name for name, _ in ordered[:27]]
