"""Clause engine. `check` says whether a record satisfies a clause. Do not edit."""

# clause id -> (record field, kind)
CLAUSES = {
    1: ("dir", "no_prefix"),
    2: ("name", "max_len"),
    3: ("owner", "min_len"),
    4: ("slug", "no_prefix"),
    5: ("tags", "has_item"),
    6: ("path", "no_prefix"),
    7: ("path", "max_len"),
    8: ("owner", "no_prefix"),
    9: ("owner", "max_len"),
    10: ("title", "no_prefix"),
    11: ("name", "no_prefix"),
    12: ("labels", "has_item"),
    13: ("labels", "max_count"),
    14: ("slug", "min_len"),
    15: ("tags", "max_count"),
    16: ("size", "max_val"),
    17: ("dir", "min_len"),
    18: ("slug", "max_len"),
    19: ("name", "min_len"),
    20: ("version", "major_min"),
    21: ("payload_size", "min_val"),
    22: ("payload_size", "max_val"),
    23: ("path", "min_len"),
    24: ("quota", "min_val"),
    25: ("size", "min_val"),
    26: ("owner", "has_prefix"),
    27: ("title", "has_prefix"),
    28: ("title", "max_len"),
    29: ("path", "has_prefix"),
    30: ("slug", "has_prefix"),
    31: ("tags", "no_item"),
    32: ("headroom", "min_val"),
    33: ("title", "min_len"),
    34: ("headroom", "max_val"),
    35: ("labels", "no_item"),
    36: ("dir", "has_prefix"),
    37: ("dir", "max_len"),
    38: ("api_version", "major_min"),
    39: ("name", "has_prefix"),
    40: ("quota", "max_val"),
}


def check(clause_id, record, arg):
    field, kind = CLAUSES[clause_id]
    value = record[field]
    if kind == "max_len":
        return len(value) <= arg
    if kind == "min_len":
        return len(value) >= arg
    if kind == "has_prefix":
        return value.startswith(arg)
    if kind == "no_prefix":
        return not value.startswith(arg)
    if kind in ("max_val", "min_val"):
        return value <= arg if kind == "max_val" else value >= arg
    if kind == "max_count":
        return len(value) <= arg
    if kind == "has_item":
        return arg in value
    if kind == "no_item":
        return arg not in value
    if kind == "major_min":
        return int(value.split(".")[0]) >= arg
    raise KeyError(kind)


def violations(record, clauses):
    """Sorted ids of the clauses (id, engine argument) that the record breaks."""
    return sorted(cid for cid, arg in clauses if not check(cid, record, arg))
