"""Generators of the log-correlation cases: long-log-mismatch and long-recon-drift.

Each repo ships large audit logs or event files plus code with two planted defects. The logs are produced by
running the buggy and the fixed reference sources on the same data, so every log line is true to the repo.
"""

from __future__ import annotations

import csv
import hashlib
import io
import json
import random
import tempfile
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

from gencommon import (
    NOUNS,
    VERBS,
    Tree,
    dump_json,
    filler_code,
    loaded_package,
    rng_for,
)

# --------------------------------------------------------------------------------- long-log-mismatch

REGIONS = 40
EXTRA_REGIONS = 12
LOG_FILES = 3
ORDERS_PER_LOG = 900
CURRENCIES = ("EUR", "USD", "BRL", "JPY", "GBP", "CAD", "MXN", "KWD", "CHF", "SEK")

PRICE_ENGINE_BUGGY = '''"""Order pricing."""


def _div_half_up(num, den):
    return (2 * num + den) // (2 * den)


def _tax_inside(total, bp):
    return total * bp // (10000 + bp)


def price_order(order, regions):
    """Return {"net", "tax", "total"} in minor units of the region currency."""
    region = regions[order["region"]]
    bp = region["tax_bp"]
    totals = [line["qty"] * line["unit_minor"] for line in order["lines"]]
    whole = sum(totals)
    if region["included"]:
        tax = sum(_tax_inside(t, bp) for t in totals) if region["scope"] == "line" else _tax_inside(whole, bp)
        return {"net": whole - tax, "tax": tax, "total": whole}
    if region["scope"] == "line":
        tax = sum(_div_half_up(t * bp, 10000) for t in totals)
    else:
        tax = _div_half_up(whole * bp, 10000)
    return {"net": whole, "tax": tax, "total": whole + tax}
'''
PRICE_ENGINE_FIXED = PRICE_ENGINE_BUGGY.replace(
    "    return total * bp // (10000 + bp)",
    "    return _div_half_up(total * bp, 10000 + bp)",
)

REGIONS_BUGGY = '''"""Region configuration loader."""

import json
from pathlib import Path


def load_regions(path):
    """Map region code -> {"tax_bp", "included", "scope", "currency"}."""
    regions = {}
    for file in sorted(Path(path).glob("*.json")):
        raw = json.loads(file.read_text(encoding="utf-8"))
        regions[raw["code"]] = {
            "tax_bp": int(raw.get("tax_rate_bp", 0)),
            "included": bool(raw.get("tax_included", False)),
            "scope": raw.get("rounding_scope", "order"),
            "currency": raw["currency"],
        }
    return regions
'''
REGIONS_FIXED = '''"""Region configuration loader."""

import json
from decimal import Decimal
from pathlib import Path


def _rate_bp(raw):
    if "tax_rate_bp" in raw:
        return int(raw["tax_rate_bp"])
    if "tax" in raw:
        return int((Decimal(raw["tax"].rstrip("%")) * 100).to_integral_value())
    return 0


def _included(raw):
    if "tax_included" in raw:
        return bool(raw["tax_included"])
    return raw.get("prices") == "gross"


def load_regions(path):
    """Map region code -> {"tax_bp", "included", "scope", "currency"}."""
    regions = {}
    for file in sorted(Path(path).glob("*.json")):
        raw = json.loads(file.read_text(encoding="utf-8"))
        regions[raw["code"]] = {
            "tax_bp": _rate_bp(raw),
            "included": _included(raw),
            "scope": raw.get("rounding_scope", raw.get("rounding", "order")),
            "currency": raw["currency"],
        }
    return regions
'''

PRICING_SPEC = """# Pricing rules

An order has lines (`qty`, `unit_minor`: the unit price in minor units of the region's currency) and a region.
`price_order(order, regions)` returns `net`, `tax` and `total`, all integers in minor units.

- **Rate**: `tax_bp` is the region's tax rate in basis points (1900 = 19%).
- **Included or not**: when prices include tax, `total` is the sum of the line totals and the tax is the part of it
  that is tax, `line_total * bp / (10000 + bp)`; `net` is `total - tax`. Otherwise `net` is the sum of the line
  totals, the tax is `line_total * bp / 10000` and `total` is `net + tax`.
- **Scope**: with scope `line` the tax is rounded per line and summed; with scope `order` it is computed on the
  sum of the lines and rounded once. A region without a scope uses `order`.
- **Rounding**: every division rounds half up (ties go up) to a whole minor unit.

Region settings live in `config/regions/*.json`, one file per region. The regional teams edit their own files, and the
files of different teams were exported in different years: the same setting can be spelled differently in
different files. The meaning is what this document says.

The nightly audit (`logs/audit-*.txt`) prices a sample of real orders with the engine and compares with the amounts
the billing system booked.
"""

LOG_NOISE = (
    "DEBUG worker=%d batch=%d size=50 elapsed_ms=%d",
    "INFO heartbeat worker=%d queue=%d lag_ms=%d",
    "WARN slow region lookup worker=%d region=R%02d ms=%d",
    "DEBUG cache warm worker=%d entries=%d ms=%d",
)


def _spell_region(rng: random.Random, i: int, prefix: str) -> dict[str, Any]:
    raw: dict[str, Any] = {
        "code": f"{prefix}{i:02d}",
        "name": f"{rng.choice(NOUNS)}-{rng.choice(NOUNS)}",
        "currency": rng.choice(CURRENCIES),
        "notes": f"Maintained by team-{rng.choice(NOUNS)}; last export {rng.randrange(2019, 2025)}.",
    }
    bp = rng.choice((0, 500, 600, 700, 750, 800, 1000, 1200, 1900, 2000, 2100, 2500))
    if rng.random() < 0.2:
        pct = bp / 100
        raw["tax"] = f"{pct:g}%"
    else:
        raw["tax_rate_bp"] = bp
    included = rng.random() < 0.5
    if rng.random() < 0.15:
        raw["prices"] = "gross" if included else "net"
    else:
        raw["tax_included"] = included
    scope = rng.choice(("line", "order"))
    roll = rng.random()
    if roll < 0.15:
        raw["rounding"] = scope
    elif roll < 0.9:
        raw["rounding_scope"] = scope
    return raw


def _random_order(rng: random.Random, region: str, n: int) -> dict[str, Any]:
    lines = [
        {"qty": rng.randrange(1, 7), "unit_minor": rng.randrange(99, 99999)}
        for _ in range(rng.randrange(1, 6))
    ]
    return {"id": f"ORD-{n:06d}", "region": region, "lines": lines}


def _audit_logs(
    rng: random.Random, regions: dict[str, dict[str, Any]]
) -> dict[str, str]:
    """Run the buggy and fixed sources over random orders and write the three weekly logs."""
    with tempfile.TemporaryDirectory() as tmp:
        for code, raw in regions.items():
            (Path(tmp) / f"{code}.json").write_text(json.dumps(raw))
        with loaded_package(
            "bug", {"regions": REGIONS_BUGGY, "engine": PRICE_ENGINE_BUGGY}
        ) as bug:
            bug_regions = bug["regions"].load_regions(tmp)
            bug_price = bug["engine"].price_order
        with loaded_package(
            "fix", {"regions": REGIONS_FIXED, "engine": PRICE_ENGINE_FIXED}
        ) as fix:
            fix_regions = fix["regions"].load_regions(tmp)
            fix_price = fix["engine"].price_order
    logs: dict[str, str] = {}
    n = 4000
    clock = datetime(2024, 3, 4, 2, 0, 0, tzinfo=UTC)
    codes = sorted(regions)
    for week in (10, 11, 12):
        lines: list[str] = []
        for _ in range(ORDERS_PER_LOG):
            n += 1
            clock += timedelta(seconds=rng.randrange(1, 40))
            stamp = clock.strftime("%Y-%m-%dT%H:%M:%SZ")
            order = _random_order(rng, rng.choice(codes), n)
            want = fix_price(order, fix_regions)
            got = bug_price(order, bug_regions)
            status = "OK" if want == got else "MISMATCH"
            lines.append(
                f"{stamp} INFO order={order['id']} region={order['region']} cur={bug_regions[order['region']]['currency']} "
                f"lines={len(order['lines'])} total_exp={want['total']} total_act={got['total']} "
                f"tax_exp={want['tax']} tax_act={got['tax']} status={status}"
            )
            if rng.random() < 0.2:
                tpl = rng.choice(LOG_NOISE)
                lines.append(
                    f"{stamp} "
                    + tpl
                    % (rng.randrange(1, 9), rng.randrange(1, 99), rng.randrange(5, 999))
                )
        logs[f"audit-2024-w{week}.txt"] = "\n".join(lines) + "\n"
    return logs


def build_log_mismatch() -> Tree:
    """Tree of the long-log-mismatch case (repo/, oracle/, hidden/data/)."""
    rng = rng_for("long-log-mismatch")
    regions = {f"R{i:02d}": _spell_region(rng, i, "R") for i in range(REGIONS)}
    extra = {f"X{i:02d}": _spell_region(rng, i, "X") for i in range(EXTRA_REGIONS)}
    tree: Tree = {
        "repo/README.md": "# pricing\n\nOrder pricing and its nightly audit. Rules: `docs/SPEC.md`; audit logs: `logs/`.\n",
        "repo/docs/SPEC.md": PRICING_SPEC,
        "repo/pricing/__init__.py": "",
        "repo/pricing/engine.py": PRICE_ENGINE_BUGGY,
        "repo/pricing/regions.py": REGIONS_BUGGY,
        "repo/pricing/ext/__init__.py": "",
        "repo/tests/test_engine.py": (
            "from pricing.engine import price_order\n\n\ndef test_plain_order():\n"
            '    regions = {"R": {"tax_bp": 1000, "included": False, "scope": "order", "currency": "EUR"}}\n'
            '    order = {"id": "o", "region": "R", "lines": [{"qty": 2, "unit_minor": 500}]}\n'
            '    assert price_order(order, regions) == {"net": 1000, "tax": 100, "total": 1100}\n'
        ),
        "oracle/pricing/engine.py": PRICE_ENGINE_FIXED,
        "oracle/pricing/regions.py": REGIONS_FIXED,
        "repo/config/currencies.json": dump_json(
            {
                c: {"exponent": 0 if c == "JPY" else 3 if c == "KWD" else 2}
                for c in CURRENCIES
            }
        ),
    }
    for _ in range(20):
        name = f"{rng.choice(VERBS)}_{rng.choice(NOUNS)}"
        tree[f"repo/pricing/ext/{name}.py"] = filler_code(
            rng, 5400, f"Helpers of the {name} feature; unrelated to tax."
        )
    for code, raw in regions.items():
        tree[f"repo/config/regions/{code.lower()}.json"] = dump_json(raw)
    for code, raw in extra.items():
        tree[f"hidden/data/regions_extra/{code.lower()}.json"] = dump_json(raw)
    for name, text in _audit_logs(rng, regions).items():
        tree[f"repo/logs/{name}"] = text
    orders: list[dict[str, Any]] = []
    with tempfile.TemporaryDirectory() as tmp:
        for code, raw in {**regions, **extra}.items():
            (Path(tmp) / f"{code}.json").write_text(json.dumps(raw))
        with loaded_package(
            "fix", {"regions": REGIONS_FIXED, "engine": PRICE_ENGINE_FIXED}
        ) as fix:
            fixed = fix["regions"].load_regions(tmp)
            for code in sorted(fixed):
                for k in range(8):
                    order = _random_order(rng, code, k)
                    orders.append(
                        {
                            "order": order,
                            "expect": fix["engine"].price_order(order, fixed),
                        }
                    )
    tree["hidden/data/expected.json"] = dump_json({"orders": orders}, indent=None)
    return tree


# ---------------------------------------------------------------------------------- long-recon-drift

EVENTS = 9600
EVENT_FILES = 12
ACCOUNTS = 60

RECON_APPLY_BUGGY = '''"""Applies events to account balances."""


def apply_events(events):
    """Return (balances, rejected seqs). events: dicts from loader.load_events."""
    balances = {}
    applied = {}
    rejected = []
    for ev in sorted(events, key=lambda e: e["ts"]):
        account = ev["account"]
        kind = ev["type"]
        if kind == "deposit":
            delta = ev["amount"]
        elif kind == "withdraw":
            if balances.get(account, 0) < ev["amount"]:
                rejected.append(ev["seq"])
                continue
            delta = -ev["amount"]
        elif kind == "fee":
            delta = -ev["amount"]
        else:
            original = applied.pop(ev["ref"], None)
            if original is None:
                continue
            account, delta = original[0], -original[1]
        balances[account] = balances.get(account, 0) + delta
        if kind in ("deposit", "withdraw"):
            applied[ev["seq"]] = (account, delta)
    return dict(sorted(balances.items())), sorted(rejected)
'''
RECON_APPLY_FIXED = RECON_APPLY_BUGGY.replace(
    'key=lambda e: e["ts"]', 'key=lambda e: (e["ts"], e["seq"])'
).replace('if kind in ("deposit", "withdraw"):', 'if kind != "reversal":')

RECON_LOADER = '''"""Reads the event files."""

import csv
from pathlib import Path


def load_events(events_dir):
    """Every event of every `events-N.csv`, as dicts, in file order."""
    events = []
    for path in sorted(Path(events_dir).glob("events-*.csv")):
        with path.open(newline="", encoding="utf-8") as fh:
            for row in csv.DictReader(fh):
                events.append(
                    {
                        "seq": int(row["seq"]),
                        "ts": row["ts"],
                        "account": row["account"],
                        "type": row["type"],
                        "amount": int(row["amount"] or 0),
                        "ref": int(row["ref"]) if row["ref"] else None,
                    }
                )
    return events
'''

RECON_SPEC = """# Reconciliation rules

Events (`events/events-N.csv`: `seq`, `ts`, `account`, `type`, `amount`, `ref`; amounts in cents) are applied to
account balances that start at 0. The files are shipped as they arrive: a late event can sit in a later file than
its timestamp suggests, so file order says nothing about the real order.

- **Order**: all events of all files are applied in the order of `(ts, seq)`; `seq` is a unique integer and breaks
  ties between events with the same `ts`.
- `deposit` adds `amount`. `withdraw` subtracts `amount`, but is rejected (no effect, its `seq` is reported)
  when the balance at that moment is below `amount`. `fee` subtracts `amount` always, even below zero.
- `reversal` (with `ref` = the `seq` of an earlier event) undoes that event on its account: a deposit is
  subtracted, a withdraw or a fee is added back. It applies only if the referenced event was applied (not rejected)
  and not yet reversed; otherwise it is ignored. A reversal of a reversal is ignored.

The nightly reconciliation (`reports/`) compares the ledger built from the events with the bank's balances.
"""


def _stamp(base: datetime, offset: int) -> str:
    return (base + timedelta(seconds=offset)).strftime("%Y-%m-%dT%H:%M:%SZ")


def _make_events(rng: random.Random) -> list[dict[str, Any]]:
    """Events in true (ts, seq) order."""
    base = datetime(2024, 3, 1, tzinfo=UTC)
    accounts = [f"acct-{i:04d}" for i in range(1, ACCOUNTS + 1)]
    hot = accounts[:15]
    events: list[dict[str, Any]] = []
    sec = 0
    for seq in range(1, EVENTS + 1):
        if rng.random() < 0.45:
            sec += 1
        roll = rng.random()
        recent = [e for e in events[-40:] if e["type"] != "reversal"]
        ev: dict[str, Any] = {
            "seq": seq,
            "ts": _stamp(base, sec),
            "account": rng.choice(hot if rng.random() < 0.7 else accounts),
            "type": "deposit",
            "amount": 0,
            "ref": "",
        }
        if roll < 0.15 and recent:
            same = [e for e in recent if e["ts"] == ev["ts"]]
            target = rng.choice(same if same and rng.random() < 0.6 else recent)
            ev.update(type="reversal", account=target["account"], ref=target["seq"])
        elif roll < 0.25:
            ev.update(type="fee", amount=rng.randrange(100, 5000))
        elif roll < 0.55:
            ev.update(type="withdraw", amount=rng.randrange(500, 60000))
        else:
            ev.update(amount=rng.randrange(1000, 90000))
        events.append(ev)
    return events


def _spread_files(
    rng: random.Random, events: list[dict[str, Any]]
) -> list[list[dict[str, Any]]]:
    """Chunk by time into the files; about 8% of events arrive late, in a later file."""
    size = len(events) // EVENT_FILES
    files: list[list[dict[str, Any]]] = [[] for _ in range(EVENT_FILES)]
    for i, ev in enumerate(events):
        home = min(i // size, EVENT_FILES - 1)
        if home < EVENT_FILES - 1 and rng.random() < 0.08:
            home = min(home + rng.randrange(1, 3), EVENT_FILES - 1)
        files[home].append(ev)
    return files


def _csv_text(rows: list[dict[str, Any]]) -> str:
    out = io.StringIO()
    writer = csv.writer(out, lineterminator="\n")
    writer.writerow(["seq", "ts", "account", "type", "amount", "ref"])
    for ev in rows:
        writer.writerow(
            [
                ev["seq"],
                ev["ts"],
                ev["account"],
                ev["type"],
                ev["amount"] or "",
                ev["ref"],
            ]
        )
    return out.getvalue()


def _loaded_events(files: dict[str, str]) -> list[dict[str, Any]]:
    with (
        tempfile.TemporaryDirectory() as tmp,
        loaded_package("rec", {"loader": RECON_LOADER}) as mods,
    ):
        for name, text in files.items():
            (Path(tmp) / name).write_text(text)
        events: list[dict[str, Any]] = mods["loader"].load_events(tmp)
    return events


def _drift_log(rng: random.Random, events: list[dict[str, Any]]) -> str:
    """Twelve reconciliation runs, each as of the end of one file's period."""
    lines: list[str] = []
    last = max(e["ts"] for e in events)
    cutoffs = sorted({e["ts"] for e in events})
    with (
        loaded_package("bug", {"apply": RECON_APPLY_BUGGY}) as bug,
        loaded_package("fix", {"apply": RECON_APPLY_FIXED}) as fix,
    ):
        for run in range(1, EVENT_FILES + 1):
            cut = cutoffs[min(len(cutoffs) - 1, run * len(cutoffs) // EVENT_FILES - 1)]
            part = [e for e in events if e["ts"] <= cut]
            ledger, _ = bug["apply"].apply_events(part)
            bank, _ = fix["apply"].apply_events(part)
            lines.append(
                f"{cut} INFO reconcile run={run} events={len(part)} accounts={len(bank)}"
            )
            for acct in sorted(bank):
                diff = ledger.get(acct, 0) - bank[acct]
                if diff:
                    lines.append(
                        f"{cut} WARN drift run={run} acct={acct} ledger={ledger.get(acct, 0)} bank={bank[acct]} diff={diff}"
                    )
                elif rng.random() < 0.3:
                    lines.append(
                        f"{cut} INFO ok run={run} acct={acct} balance={bank[acct]}"
                    )
            lines.append(f"{cut} INFO run={run} done, last event {last}")
    return "\n".join(lines) + "\n"


def build_recon_drift() -> Tree:
    """Tree of the long-recon-drift case (repo/, oracle/, hidden/data/)."""
    rng = rng_for("long-recon-drift")
    events = _make_events(rng)
    files = {
        f"events-{i + 1}.csv": _csv_text(rows)
        for i, rows in enumerate(_spread_files(rng, events))
    }
    tree: Tree = {
        "repo/README.md": "# recon\n\nLedger reconciliation from event files. Rules: `docs/SPEC.md`; nightly reports: `reports/`.\n",
        "repo/docs/SPEC.md": RECON_SPEC,
        "repo/recon/__init__.py": "",
        "repo/recon/loader.py": RECON_LOADER,
        "repo/recon/apply.py": RECON_APPLY_BUGGY,
        "repo/recon/ext/__init__.py": "",
        "repo/tests/test_apply.py": (
            "from recon.apply import apply_events\n\n\ndef test_deposit_and_withdraw():\n"
            '    evs = [\n        {"seq": 1, "ts": "t1", "account": "a", "type": "deposit", "amount": 100, "ref": None},\n'
            '        {"seq": 2, "ts": "t2", "account": "a", "type": "withdraw", "amount": 30, "ref": None},\n    ]\n'
            '    assert apply_events(evs) == ({"a": 70}, [])\n'
        ),
        "oracle/recon/apply.py": RECON_APPLY_FIXED,
    }
    for _ in range(12):
        name = f"{rng.choice(VERBS)}_{rng.choice(NOUNS)}"
        tree[f"repo/recon/ext/{name}.py"] = filler_code(
            rng, 5000, f"Reporting helper {name}; unrelated to event ordering."
        )
    for name, text in files.items():
        tree[f"repo/events/{name}"] = text
    loaded = _loaded_events(files)
    tree["repo/reports/drift-2024-03.txt"] = _drift_log(rng, loaded)
    with loaded_package("fix", {"apply": RECON_APPLY_FIXED}) as fix:
        balances, rejected = fix["apply"].apply_events(loaded)
    tree["hidden/data/expected.json"] = dump_json(
        {
            "balances": balances,
            "rejected_count": len(rejected),
            "rejected_sha256": hashlib.sha256(
                json.dumps(rejected).encode()
            ).hexdigest(),
            "rejected_head": rejected[:20],
        },
        indent=None,
    )
    return tree
