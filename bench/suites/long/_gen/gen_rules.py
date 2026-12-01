"""Generators of the per-module-rule cases: long-local-rules and long-contract-clauses.

Both build a package of 64 small units. Each unit keeps its rule in its own prose file, next to a bulky
bulk code in the same file, so a solver has to open every unit to learn what it must write. The expected results come
from the reference engine, executed from the very source text that is written into the repo.
"""

from __future__ import annotations

import hashlib
import random
from typing import Any

from gencommon import NOUNS, Tree, dump_json, filler_code, rng_for

UNITS = 64
POOL_B = ("eu", "us", "br", "jp", "in", "ca", "mx", "au", "za", "kr", "ch", "se")
POOL_A = (
    "checkout",
    "payout",
    "refund",
    "invoice",
    "ledger",
    "settle",
    "fees",
    "tips",
    "dues",
    "credit",
)


def _unit_title(rng: random.Random, taken: set[str]) -> str:
    while True:
        title = f"{rng.choice(POOL_A)}-{rng.choice(POOL_B)}-{rng.choice(NOUNS)}"
        if title not in taken:
            taken.add(title)
            return title


# ---------------------------------------------------------------------------------- long-local-rules

ENGINE_SRC = '''"""Rule engine shared by every adapter. Do not edit: adapters only choose parameters."""

from decimal import (
    ROUND_CEILING,
    ROUND_DOWN,
    ROUND_FLOOR,
    ROUND_HALF_EVEN,
    ROUND_HALF_UP,
    ROUND_UP,
    Decimal,
)

MODES = {
    "half_up": ROUND_HALF_UP,
    "half_even": ROUND_HALF_EVEN,
    "truncate": ROUND_DOWN,
    "away": ROUND_UP,
    "floor": ROUND_FLOOR,
    "ceiling": ROUND_CEILING,
}
REFUND_POLICIES = ("negate", "keep", "reject")
ZERO_POLICIES = ("keep", "drop")


def apply_rule(record, params):
    """Apply one adapter's parameters to a record; None means the record is dropped."""
    amount = Decimal(record["amount"])
    if record["kind"] == "refund":
        policy = params["refunds"]
        if policy == "reject":
            return None
        if policy == "negate":
            amount = -abs(amount)
    quantum = Decimal(1).scaleb(-params["scale"])
    out = amount.quantize(quantum, rounding=MODES[params["mode"]])
    if out == 0:
        if params["zero"] == "drop":
            return None
        out = abs(out)
    return {
        "id": params["prefix"] + record["id"],
        "amount": format(out, "f"),
        "kind": record["kind"],
    }
'''

REGISTRY_SRC = '''"""Loads the `process` function of every adapter by name."""

import pkgutil

ADAPTER_COUNT = 64


def adapter_names():
    return [f"a{i:03d}" for i in range(ADAPTER_COUNT)]


def load_all():
    """Map adapter name -> process function."""
    return {name: pkgutil.resolve_name(f"adapters.{name}.impl:process") for name in adapter_names()}
'''

MODE_NAMES = ("half_up", "half_even", "truncate", "away", "floor", "ceiling")
PREFIXES = ("", "K:", "A-", "px_", "LH/", "eu.", "#", "Z9-")
# glossary phrase pairs: the first is the glossary wording, the second a close paraphrase
MODE_PHRASES = {
    "half_up": (
        "a value exactly halfway between two candidates goes to the one farther from zero",
        "ties are resolved away from zero",
    ),
    "half_even": (
        "a value exactly halfway between two candidates goes to the even one",
        "ties are resolved to the even neighbouring digit",
    ),
    "truncate": (
        "surplus digits are simply cut off, moving toward zero",
        "excess digits are discarded without rounding",
    ),
    "away": (
        "any surplus digit, however small, pushes the magnitude up to the next step",
        "the magnitude is always rounded up when anything is discarded",
    ),
    "floor": (
        "values are rounded toward negative infinity",
        "the result is never above the exact value",
    ),
    "ceiling": (
        "values are rounded toward positive infinity",
        "the result is never below the exact value",
    ),
}
DIGIT_WORDS = ("no", "one", "two", "three", "four")
SAMPLE_RECORDS = [
    ("t-01", "2.5", "charge"),
    ("t-02", "3.5", "charge"),
    ("t-03", "2.5", "refund"),
    ("t-04", "0.125", "charge"),
    ("t-05", "0.0005", "refund"),
    ("t-06", "1.23456", "charge"),
    ("t-07", "10", "charge"),
    ("t-08", "0.00001", "charge"),
    ("t-09", "-0.5", "charge"),
    ("t-10", "7.8765", "refund"),
]
Params = dict[str, Any]


def _random_params(rng: random.Random) -> Params:
    return {
        "scale": rng.randrange(0, 5),
        "mode": rng.choice(MODE_NAMES),
        "prefix": rng.choice(PREFIXES),
        "refunds": rng.choice(("negate", "keep", "reject")),
        "zero": rng.choice(("keep", "drop")),
    }


def _key_sentence(
    rng: random.Random, key: str, params: Params, legacy_mode: bool
) -> str:
    value = params[key]
    if key == "scale":
        digits = DIGIT_WORDS[value]
        unit = "digit" if value == 1 else "digits"
        return rng.choice(
            (
                f"Output amounts carry {digits} fractional {unit}.",
                f"Keep {digits} {unit} after the decimal point.",
                f"The scale is {value}.",
            )
        )
    if key == "mode":
        if legacy_mode:
            return "Rounding is whatever the constant `MODE_IN_USE` further down in this file says."
        return f"Rounding: {rng.choice(MODE_PHRASES[value])}."
    if key == "refunds":
        texts = {
            "negate": ("Refunds are stored as negative amounts.", "A refund comes out negative, whatever sign it came in with."),
            "keep": ("Refunds keep the sign they arrive with (they arrive positive).", "Refund amounts are passed through without changing their sign."),
            "reject": ("Refunds are not accepted by this adapter; the result for a refund is None.", "This adapter drops refunds (returns None)."),
        }  # fmt: skip
        return rng.choice(texts[value])
    if key == "zero":
        texts = {
            "drop": ("A record whose rounded amount is zero is discarded (None).", "If rounding leaves exactly zero, the record is dropped."),
            "keep": ("Zero results are kept.", "A rounded amount of zero is still returned."),
        }  # fmt: skip
        return rng.choice(texts[value])
    if value == "":
        return rng.choice(("Ids pass through unchanged.", "No prefix is added to ids."))
    return rng.choice(
        (
            f"Ids leave prefixed with `{value}`.",
            f"The id gets the prefix `{value}` in front.",
        )
    )


def _rule_text(
    rng: random.Random,
    name: str,
    title: str,
    params: Params,
    parent: str | None,
    changed: list[str],
    legacy_mode: bool,
) -> str:
    keys = changed if parent else ["scale", "mode", "prefix", "refunds", "zero"]
    sentences = [
        _key_sentence(rng, k, params, legacy_mode and k == "mode") for k in keys
    ]
    rng.shuffle(sentences)
    lines = [
        f"# Adapter {name} ({title})",
        "",
        f"Owner: team-{rng.choice(NOUNS)}. Status: active.",
        "",
        "## Processing rule",
        "",
    ]
    if parent:
        lines.append(
            f"This adapter works like `{parent}` (read the rule at the top of that adapter's impl.py), with these differences only:"
        )
        lines.append("")
    lines += [f"- {s}" for s in sentences]
    if rng.random() < 0.15:
        other = rng.choice(MODE_NAMES)
        lines += [
            "",
            f"Retired note (do not apply): until 2023 this adapter rounded so that {MODE_PHRASES[other][0]}.",
        ]
    lines += [
        "",
        "## Operations",
        "",
        f"Batch size {rng.choice((100, 250, 500, 1000))}. Alerts go to #pay-{rng.choice(NOUNS)}.",
        "",
    ]
    return "\n".join(lines)


def _unit_module(rng: random.Random, rule: str, mode: str | None, tail: str) -> str:
    """Unit file: the rule as module docstring, bulk code, optionally a `MODE_IN_USE` constant mid-file, then `tail`."""
    body = filler_code(rng, 7800, rule)
    if mode is not None:
        cut = body.index("\n\ndef ", len(body) // 2)
        body = body[:cut] + f'\n\nMODE_IN_USE = "{mode}"\n' + body[cut:]
    return body + "\n\n" + tail


ADAPTER_TAIL = """from adapters.{name}.params import PARAMS
from ledgerhub.engine import apply_rule


def process(record):
    return apply_rule(record, PARAMS)
"""


CONVENTIONS = """# Conventions

Shared vocabulary of the adapters. The rule at the top of each `adapters/aNNN/impl.py` is written with these phrases; the engine
(`ledgerhub/engine.py`) takes the parameter names given here.

## Parameters

- `scale`: number of fractional digits of the output amount (0 to 4).
- `mode`: how surplus digits are removed. Names and the phrases that mean them:
{modes}
- `prefix`: text put in front of the record id (empty string for none).
- `refunds`: `negate`, `keep` or `reject`. Refund records arrive with a positive amount.
- `zero`: `keep` or `drop`, applied to the amount after rounding.

## Inheritance

A rule that says it "works like `aNNN`" starts from every parameter of that adapter (resolved, including
whatever that adapter itself inherits) and replaces only the ones it lists.

## Legacy

A rule that points to `MODE_IN_USE` for the rounding means that constant of the same file, not the
behaviour of the code around it. Sections marked "Retired" are history and never apply.
"""


def _resolve_params(
    rng: random.Random,
) -> tuple[list[Params], list[tuple[str | None, list[str], bool]]]:
    resolved: list[Params] = []
    meta: list[tuple[str | None, list[str], bool]] = []
    for i in range(UNITS):
        if i >= 4 and rng.random() < 0.3:
            parent = rng.randrange(0, i)
            params = dict(resolved[parent])
            changed = rng.sample(
                ["scale", "mode", "prefix", "refunds", "zero"], rng.choice((1, 2))
            )
            fresh = _random_params(rng)
            for key in changed:
                while fresh[key] == params[key]:
                    fresh = _random_params(rng)
                params[key] = fresh[key]
            meta.append(
                (f"a{parent:03d}", changed, rng.random() < 0.25 and "mode" in changed)
            )
        else:
            params = _random_params(rng)
            meta.append((None, [], rng.random() < 0.25))
        resolved.append(params)
    return resolved, meta


def _run_reference(src: str, name: str) -> Any:
    ns: dict[str, Any] = {}
    # nosemgrep: python.lang.security.audit.exec-detected.exec-detected -- runs source this generator wrote
    exec(compile(src, f"<{name}>", "exec"), ns)  # noqa: S102 - source generated above
    return ns


def build_local_rules() -> Tree:
    """Tree of the long-local-rules case (repo/, oracle/, hidden/data/)."""
    rng = rng_for("long-local-rules")
    resolved, meta = _resolve_params(rng)
    taken: set[str] = set()
    tree: Tree = {
        "repo/README.md": "# ledgerhub\n\nRecord processing for 64 payment adapters. Each adapter keeps its rule at the top of `adapters/aNNN/impl.py`; its parameters go in `adapters/aNNN/params.py`.\n",
        "repo/docs/CONVENTIONS.md": CONVENTIONS.format(
            modes="\n".join(
                f"  - `{m}`: {MODE_PHRASES[m][0]} / {MODE_PHRASES[m][1]}"
                for m in MODE_NAMES
            )
        ),
        "repo/ledgerhub/__init__.py": "",
        "repo/ledgerhub/engine.py": ENGINE_SRC,
        "repo/ledgerhub/registry.py": REGISTRY_SRC,
        "repo/adapters/__init__.py": "",
        "repo/tests/test_engine.py": (
            "from ledgerhub.engine import apply_rule\nfrom ledgerhub.registry import adapter_names\n\n\n"
            "def test_engine_rounds_half_even():\n"
            '    params = {"scale": 0, "mode": "half_even", "prefix": "", "refunds": "keep", "zero": "keep"}\n'
            '    out = apply_rule({"id": "x", "amount": "2.5", "kind": "charge"}, params)\n'
            '    assert out == {"id": "x", "amount": "2", "kind": "charge"}\n\n\n'
            "def test_adapter_names():\n"
            '    assert len(adapter_names()) == 64 and adapter_names()[0] == "a000"\n'
        ),
    }
    engine = _run_reference(ENGINE_SRC, "engine")["apply_rule"]
    records = [{"id": i, "amount": a, "kind": k} for i, a, k in SAMPLE_RECORDS]
    expected: dict[str, list[Any]] = {}
    for i, params in enumerate(resolved):
        name = f"a{i:03d}"
        parent, changed, legacy_mode = meta[i]
        title = _unit_title(rng, taken)
        base = f"adapters/{name}"
        tree[f"repo/{base}/__init__.py"] = ""
        rule = _rule_text(rng, name, title, params, parent, changed, legacy_mode)
        mode = params["mode"] if legacy_mode else rng.choice(MODE_NAMES)
        tree[f"repo/{base}/impl.py"] = _unit_module(
            rng, rule, mode, ADAPTER_TAIL.format(name=name)
        )
        tree[f"oracle/{base}/params.py"] = (
            f"PARAMS = {dict(sorted(params.items()))!r}\n"
        )
        expected[name] = [engine(r, params) for r in records]
    tree["hidden/data/expected.json"] = dump_json(
        {
            "engine_sha256": hashlib.sha256(ENGINE_SRC.encode()).hexdigest(),
            "records": records,
            "adapters": expected,
        },
        indent=None,
    )
    return tree


# ------------------------------------------------------------------------- long-contract-clauses

_STR_FIELDS = ("name", "title", "path", "dir", "slug", "owner")
_INT_FIELDS = {
    "size": (1024, "KiB"),
    "payload_size": (1048576, "MiB"),
    "quota": (1000, "kB"),
    "headroom": (1, "bytes"),
}
_LIST_FIELDS = ("tags", "labels")
_VER_FIELDS = ("version", "api_version")
_UNIT_NOTE = {
    "KiB": "Contracts write the limit in KiB (1 KiB = 1024 bytes); the engine takes bytes.",
    "MiB": "Contracts write the limit in MiB (1 MiB = 1048576 bytes); the engine takes bytes.",
    "kB": "Contracts write `kB` for decimal kilobytes (1 kB = 1000 bytes, not 1024); the engine takes bytes.",
    "bytes": "Contracts and the engine both use bytes.",
}
_KIND_TEXT = {
    "max_len": "The `{f}` text must not be longer than the limit (counted in characters). Argument: an integer.",
    "min_len": "The `{f}` text must be at least as long as the limit (counted in characters). Argument: an integer.",
    "has_prefix": "The `{f}` text must start with the given prefix. Argument: the prefix string.",
    "no_prefix": "The `{f}` text must not start with the given prefix. Argument: the prefix string.",
    "max_val": "The `{f}` number must not exceed the limit. Argument: an integer in bytes.",
    "min_val": "The `{f}` number must be at least the limit. Argument: an integer in bytes.",
    "max_count": "The `{f}` list must not hold more entries than the limit. Argument: an integer.",
    "has_item": "The `{f}` list must contain the given item. Argument: the item string.",
    "no_item": "The `{f}` list must not contain the given item. Argument: the item string.",
    "major_min": "The major component of `{f}` (text before the first dot) must be at least the limit. Argument: an integer.",
}
_CONTRACT_PREFIXES = (
    "lib/",
    "tmp/",
    "vendor/",
    "src/",
    "x-",
    "int.",
    "pub_",
    "~",
    "ops/",
    "data/",
)
_ITEMS = (
    "stable",
    "beta",
    "pii",
    "legacy",
    "internal",
    "gdpr",
    "paid",
    "demo",
    "cache",
    "audit",
)

PLUGIN_TAIL = """from plugins.{name}.clauses import CLAUSES
from plugkit.clauses import violations


def validate(record):
    return violations(record, CLAUSES)
"""

CLAUSES_SRC_HEAD = '''"""Clause engine. `check` says whether a record satisfies a clause. Do not edit."""

# clause id -> (record field, kind)
CLAUSES = {
%s}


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
'''


def _clause_defs(rng: random.Random) -> list[tuple[str, str, int, str]]:
    """Forty (field, kind, factor, unit) clause definitions in a seeded order."""
    defs: list[tuple[str, str, int, str]] = []
    for f in _STR_FIELDS:
        defs += [
            (f, k, 1, "") for k in ("max_len", "min_len", "has_prefix", "no_prefix")
        ]
    for f, (factor, unit) in _INT_FIELDS.items():
        defs += [(f, k, factor, unit) for k in ("max_val", "min_val")]
    for f in _LIST_FIELDS:
        defs += [(f, k, 1, "") for k in ("max_count", "has_item", "no_item")]
    defs += [(f, "major_min", 1, "") for f in _VER_FIELDS]
    rng.shuffle(defs)
    return defs


def _contract_arg(rng: random.Random, kind: str, factor: int) -> tuple[Any, Any]:
    """(contract value, engine argument)."""
    if kind in ("has_prefix", "no_prefix"):
        text = rng.choice(_CONTRACT_PREFIXES)
        return text, text
    if kind in ("has_item", "no_item"):
        text = rng.choice(_ITEMS)
        return text, text
    if kind == "major_min":
        n = rng.randrange(1, 6)
    elif kind in ("max_len", "min_len"):
        n = rng.randrange(3, 40)
    elif kind == "max_count":
        n = rng.randrange(2, 9)
    else:
        n = rng.randrange(2, 64)
        return n, n * factor
    return n, n


def _contract_phrase(kind: str, unit: str, value: Any) -> str:
    if kind in ("has_prefix", "no_prefix"):
        return f"prefix `{value}`"
    if kind in ("has_item", "no_item"):
        return f"item `{value}`"
    if kind == "major_min":
        return f"major version at least {value}"
    if kind in ("max_len", "min_len"):
        return f"length of {value} characters"
    if kind == "max_count":
        return f"at most {value} entries"
    return f"limit of {value} {unit}"


def _clause_doc(rng: random.Random, cid: int, field: str, kind: str, unit: str) -> str:
    unit_line = (
        _UNIT_NOTE[unit]
        if unit
        else "The contract number or text is passed to the engine unchanged."
    )
    why = rng.choice(
        (
            "Added after an incident review; downstream stores reject records that break it.",
            "Required by the data-retention policy of the platform team.",
            "Keeps the nightly export within its window.",
            "Mirrors a limit of the partner API.",
        )
    )
    return "\n".join(
        [
            f"# Clause C-{cid:02d}",
            "",
            _KIND_TEXT[kind].format(f=field),
            "",
            f"Unit: {unit_line}",
            "",
            f"Rationale: {why}",
            "",
            "Edge: a value exactly equal to the limit satisfies a `max`/`min`/`at most`/`at least` clause;",
            "a prefix is case-sensitive. The engine function is `check` in `plugkit/clauses.py`.",
            f"Last reviewed: 202{rng.randrange(2, 6)}-{rng.randrange(1, 13):02d}-{rng.randrange(1, 28):02d}.",
            "",
        ]
    )


def _boundary_values(kind: str, arg: Any, rng: random.Random) -> tuple[Any, Any]:
    if kind == "max_len":
        return "a" * arg, "a" * (arg + 1)
    if kind == "min_len":
        return "a" * arg, "a" * max(arg - 1, 0)
    if kind in ("has_prefix", "no_prefix"):
        return arg + "z", "q" + arg
    if kind == "max_val":
        return arg, arg + 1
    if kind == "min_val":
        return arg, arg - 1
    if kind == "max_count":
        return [f"t{i}" for i in range(arg)], [f"t{i}" for i in range(arg + 1)]
    if kind in ("has_item", "no_item"):
        return [rng.choice(_ITEMS), arg], [x for x in _ITEMS if x != arg][:2]
    return f"{arg}.0.0", f"{arg - 1}.9.9"


def _base_value(field: str, rng: random.Random) -> Any:
    if field in _STR_FIELDS:
        return rng.choice(NOUNS) + "-" + rng.choice(NOUNS)
    if field in _INT_FIELDS:
        return rng.randrange(0, 9_000_000)
    if field in _LIST_FIELDS:
        return rng.sample(_ITEMS, 2)
    return f"{rng.randrange(1, 6)}.{rng.randrange(0, 9)}.0"


def _plugin_contract_text(
    rng: random.Random,
    name: str,
    title: str,
    parent: str | None,
    own: list[str],
    waived: list[int],
) -> str:
    lines = [
        f"# Contract of plugin {name} ({title})",
        "",
        f"Owner: team-{rng.choice(NOUNS)}.",
        "",
        "Records handled by this plugin must satisfy these clauses (definitions in `docs/clauses/`):",
        "",
    ]
    if parent:
        lines += [
            f"- Inherits every clause of `{parent}` (resolved, with its own inheritance; read the contract at the top of that plugin's impl.py), except where restated below.",
            "",
        ]
    lines += [f"- {text}" for text in own]
    if waived:
        lines += [
            "",
            "Waived for this plugin: " + ", ".join(f"C-{c:02d}" for c in waived) + ".",
        ]
    if rng.random() < 0.2:
        lines += [
            "",
            f"Retired (not in force): C-{rng.randrange(1, 41):02d}, replaced during the 2023 cleanup.",
        ]
    return "\n".join(lines) + "\n"


def build_contract_clauses() -> Tree:
    """Tree of the long-contract-clauses case (repo/, oracle/, hidden/data/)."""
    rng = rng_for("long-contract-clauses")
    defs = _clause_defs(rng)
    head = "".join(
        f'    {i + 1}: ("{f}", "{k}"),\n' for i, (f, k, _, _) in enumerate(defs)
    )
    clauses_src = CLAUSES_SRC_HEAD % head
    ns = _run_reference(clauses_src, "clauses")
    violations = ns["violations"]
    tree: Tree = {
        "repo/README.md": "# plugkit\n\nRecord validation for 64 plugins. Each plugin keeps its contract at the top of `plugins/pNN/impl.py`; its clauses go in `plugins/pNN/clauses.py`.\n",
        "repo/plugkit/__init__.py": "",
        "repo/plugkit/clauses.py": clauses_src,
        "repo/plugins/__init__.py": "",
        "repo/tests/test_clauses.py": (
            "from plugkit.clauses import violations\n\n\n"
            "def test_violations_sorted():\n"
            '    rec = {f: "x" for f in ("name",)}\n'
            "    assert violations(rec, []) == []\n"
        ),
    }
    for i, (field, kind, factor, unit) in enumerate(defs):
        tree[f"repo/docs/clauses/C-{i + 1:02d}.md"] = _clause_doc(
            rng, i + 1, field, kind, unit
        )
    taken: set[str] = set()
    resolved: list[dict[int, Any]] = []
    expected: dict[str, list[Any]] = {}
    for p in range(UNITS):
        name = f"p{p:02d}"
        parent_ix = rng.randrange(0, p) if p >= 4 and rng.random() < 0.35 else None
        engine_args: dict[int, Any] = (
            dict(resolved[parent_ix]) if parent_ix is not None else {}
        )
        count = rng.randrange(1, 4) if parent_ix is not None else rng.randrange(4, 8)
        own: list[str] = []
        for cid in rng.sample(range(1, len(defs) + 1), count):
            _, kind, factor, unit = defs[cid - 1]
            shown, engine = _contract_arg(rng, kind, factor)
            engine_args[cid] = engine
            own.append(f"C-{cid:02d}: {_contract_phrase(kind, unit, shown)}")
        waived: list[int] = []
        if parent_ix is not None and rng.random() < 0.5:
            inherited = sorted(set(engine_args) - {int(t[2:4]) for t in own})
            if inherited:
                waived = [rng.choice(inherited)]
                del engine_args[waived[0]]
        resolved.append(engine_args)
        clauses = sorted(engine_args.items())
        title = _unit_title(rng, taken)
        base = f"plugins/{name}"
        tree[f"repo/{base}/__init__.py"] = ""
        contract = _plugin_contract_text(
            rng,
            name,
            title,
            f"p{parent_ix:02d}" if parent_ix is not None else None,
            own,
            waived,
        )
        tree[f"repo/{base}/impl.py"] = _unit_module(
            rng, contract, None, PLUGIN_TAIL.format(name=name)
        )
        tree[f"oracle/{base}/clauses.py"] = f"CLAUSES = {clauses!r}\n"
        cases: list[dict[str, Any]] = []
        fields = sorted({defs[cid - 1][0] for cid, _ in clauses})
        for cid, arg in clauses:
            field, kind, _, _ = defs[cid - 1]
            for value in _boundary_values(kind, arg, rng):
                record = {f: _base_value(f, rng) for f in fields}
                record[field] = value
                cases.append(
                    {"record": record, "violations": violations(record, clauses)}
                )
        expected[name] = cases
    tree["hidden/data/expected.json"] = dump_json(
        {
            "clauses_sha256": hashlib.sha256(clauses_src.encode()).hexdigest(),
            "plugins": expected,
        },
        indent=None,
    )
    return tree
