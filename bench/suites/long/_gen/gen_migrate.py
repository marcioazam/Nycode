"""Generators of the multi-stage cases: long-shard-migration and long-release-chain.

Both repos hold a pipeline of four stages whose later stages need facts found by the earlier ones
(shard units, superseded code books; per-package release levels, private flags). The reference
stages are Python text written into the oracle and executed here to compute the expected output.
"""

from __future__ import annotations

import hashlib
import json
import random
import tempfile
from datetime import date, timedelta
from pathlib import Path
from typing import Any

from gencommon import NOUNS, VERBS, Tree, dump_json, loaded_package, rng_for

# ------------------------------------------------------------------------------ long-shard-migration

SHARDS = 40
PER_SHARD = 100
BOOKS = 44
CODES = 320

STAGE1 = '''"""Stage 1: read every shard header."""

import json
from pathlib import Path


def discover(shards_dir):
    """Map shard name -> {"unit": "units" | "cents", "count": number of data records}."""
    out = {}
    for path in sorted(Path(shards_dir).glob("s*.jsonl")):
        with path.open(encoding="utf-8") as fh:
            header = json.loads(fh.readline())
            count = sum(1 for line in fh if line.strip())
        out[path.stem] = {"unit": header["_unit"], "count": count}
    return out
'''

STAGE2 = '''"""Stage 2: resolve the code books into one mapping."""

from pathlib import Path


def _lines(path):
    return path.read_text(encoding="utf-8").splitlines()


def build_mapping(codebook_dir):
    """code -> [[from_date, sku or None], ...] in resolution order (the last entry applicable on a day wins)."""
    books = sorted(Path(codebook_dir).glob("cb_*.txt"))
    superseded = set()
    for path in books:
        for line in _lines(path):
            parts = line.split()
            if len(parts) == 2 and parts[0] == "SUPERSEDES":
                superseded.add(parts[1])
    entries = {}
    for book_ix, path in enumerate(books):
        if path.stem in superseded:
            continue
        for line_ix, line in enumerate(_lines(path)):
            parts = line.split()
            if len(parts) == 6 and parts[0] == "MAP" and parts[2] == "->" and parts[4] == "from":
                entries.setdefault(parts[1], []).append((parts[5], book_ix, line_ix, parts[3]))
            elif len(parts) == 4 and parts[0] == "UNMAP" and parts[2] == "from":
                entries.setdefault(parts[1], []).append((parts[3], book_ix, line_ix, None))
    return {
        code: [[day, sku] for day, _, _, sku in sorted(rows, key=lambda r: r[:3])]
        for code, rows in sorted(entries.items())
    }
'''

STAGE3 = '''"""Stage 3: convert v1 records to v2 and reject what cannot be migrated."""

import json
from decimal import Decimal
from pathlib import Path


def migrate(shards_dir, discovered, mapping):
    """Return (migrated, rejects), both sorted by id."""
    latest = {}
    rejects = []
    for path in sorted(Path(shards_dir).glob("s*.jsonl")):
        with path.open(encoding="utf-8") as fh:
            fh.readline()
            for line in fh:
                if not line.strip():
                    continue
                rec = json.loads(line)
                if rec["id"] in latest:
                    rejects.append({"id": rec["id"], "shard": latest[rec["id"]][0], "reason": "duplicate"})
                latest[rec["id"]] = (path.stem, rec)
    migrated = []
    for rid, (shard, rec) in latest.items():
        if discovered[shard]["unit"] == "cents":
            cents = int(rec["amt"])
        else:
            cents = int((Decimal(rec["amt"]) * 100).to_integral_value())
        day = rec["ts"][:10]
        applicable = [sku for start, sku in mapping.get(rec["code"], []) if start <= day]
        if not applicable:
            rejects.append({"id": rid, "shard": shard, "reason": "unknown_code"})
        elif applicable[-1] is None:
            rejects.append({"id": rid, "shard": shard, "reason": "retired"})
        else:
            migrated.append(
                {"id": rid, "ts": rec["ts"], "sku": applicable[-1], "amount_cents": cents, "qty": rec["qty"], "shard": shard}
            )
    migrated.sort(key=lambda r: r["id"])
    rejects.sort(key=lambda r: (r["id"], r["shard"], r["reason"]))
    return migrated, rejects
'''

STAGE4 = '''"""Stage 4: the summary the finance team reads."""


def summarize(migrated, rejects):
    totals = {}
    for rec in migrated:
        row = totals.setdefault(rec["sku"], {"count": 0, "amount_cents": 0, "qty": 0})
        row["count"] += 1
        row["amount_cents"] += rec["amount_cents"]
        row["qty"] += rec["qty"]
    reasons = {}
    for rej in rejects:
        reasons[rej["reason"]] = reasons.get(rej["reason"], 0) + 1
    return {
        "migrated": len(migrated),
        "rejected": len(rejects),
        "reject_counts": dict(sorted(reasons.items())),
        "totals_by_sku": dict(sorted(totals.items())),
    }
'''

MIG_RUN = '''"""Runs the four stages over a data directory."""

from pathlib import Path

from datamig.stage1 import discover
from datamig.stage2 import build_mapping
from datamig.stage3 import migrate
from datamig.stage4 import summarize


def main(root="data"):
    shards = Path(root) / "shards"
    discovered = discover(shards)
    mapping = build_mapping(Path(root) / "codebooks")
    migrated, rejects = migrate(shards, discovered, mapping)
    return summarize(migrated, rejects)
'''

MIG_DOC = """# Migration v1 to v2

Four stages, one module each in `datamig/` (stubs raise `NotImplementedError`; `run.py` already chains them).

1. `stage1.discover(shards_dir)`: for every shard file `sNNN.jsonl`, read the header (first line, a JSON object with
   `_unit`) and count the data records after it. Result: `{shard: {"unit": ..., "count": ...}}`.
2. `stage2.build_mapping(codebook_dir)`: merge the code books `cb_NN.txt` into
   `{code: [[from_date, sku_or_None], ...]}`.
3. `stage3.migrate(shards_dir, discovered, mapping)`: convert each record and return `(migrated, rejects)`.
4. `stage4.summarize(migrated, rejects)`: the totals (already written in `docs/SUMMARY.md`).

## Shards

Every shard starts with a header line `{"_schema": 1, "_unit": "units" | "cents", "_shard": "sNNN"}`, then one JSON
record per line: `id`, `ts` (UTC, ISO), `code` (legacy product code), `amt`, `qty`. In a `units` shard `amt` is a
string with two decimals ("12.50"); in a `cents` shard it is an integer (1250). Migrated amounts are integer cents.

An `id` may appear in more than one shard; the copy in the higher-numbered shard is the valid one, and every earlier
copy is rejected with reason `duplicate` (reported with the shard it came from).

## Code books

Lines of a code book, one per line (anything else, including lines that start with `#` or `NOTE`, is a comment):

- `MAP <code> -> <sku> from <YYYY-MM-DD>`: from that day on (inclusive) the code maps to the SKU.
- `UNMAP <code> from <YYYY-MM-DD>`: from that day on the code is retired.
- `SUPERSEDES <book>`: the named book (for example `cb_07`) is void: none of its lines count. A SUPERSEDES line counts
  even when the book that carries it is itself superseded. A `SUPERSEDES` that is not the first word of a line is a
  comment (proposals that were never approved).

For one code, entries are ordered by `from` date, then by book number, then by line number; for a record dated D the
last entry with `from <= D` decides (a record's date is the first 10 characters of `ts`). No entry yet: reject with
reason `unknown_code`. The deciding entry is an UNMAP: reject with reason `retired`.

## Output of stage 3

`migrated`: `{"id", "ts", "sku", "amount_cents", "qty", "shard"}` sorted by `id`. `rejects`:
`{"id", "shard", "reason"}` sorted by `(id, shard, reason)`.
"""

_SENTENCES = (
    "Reviewed with the catalogue team; no open questions.",
    "Season codes were re-keyed after the warehouse merge.",
    "Do not reuse these SKUs for the private-label range.",
    "Finance asked for the cut-over to follow the first of the month.",
    "Entries below were exported from the old pricing sheet.",
    "A few supplier codes were corrected by hand; see the ticket.",
    "The audit found two codes mapped twice; the later line is the intended one.",
    "Regional distributors still send the old codes in some feeds.",
)


def _day(rng: random.Random, start: date, span: int) -> date:
    return start + timedelta(days=rng.randrange(span))


def _book_notes(rng: random.Random, name: str, proposals: list[str]) -> list[str]:
    lines = [f"# {name} - product code book", f"NOTE: {rng.choice(_SENTENCES)}"]
    lines += [
        f"NOTE: {rng.choice(_SENTENCES)} Batch {rng.randrange(1000, 9999)}."
        for _ in range(rng.randrange(30, 42))
    ]
    lines += [
        f"# SUPERSEDES {p} (proposed in review, never approved)" for p in proposals
    ]
    return lines


def _make_codebooks(rng: random.Random, codes: list[str]) -> dict[str, str]:
    names = [f"cb_{i:02d}" for i in range(BOOKS)]
    body: dict[str, list[str]] = {n: [] for n in names}
    voided = sorted(rng.sample(range(BOOKS - 6), 4))
    for code in codes:
        if rng.random() < 0.05:
            continue
        day = _day(rng, date(2020, 10, 1), 200)
        for _ in range(rng.choice((1, 1, 2, 3))):
            book = names[rng.randrange(BOOKS)]
            body[book].append(
                f"MAP {code} -> SKU-{rng.randrange(1000, 99999):05d} from {day.isoformat()}"
            )
            day += timedelta(days=rng.randrange(20, 260))
        if rng.random() < 0.12:
            body[names[rng.randrange(BOOKS)]].append(
                f"UNMAP {code} from {day.isoformat()}"
            )
    for v in voided:
        for code in rng.sample(codes, 30):
            body[names[v]].append(
                f"MAP {code} -> SKU-{rng.randrange(1000, 99999):05d} from {_day(rng, date(2021, 1, 1), 600).isoformat()}"
            )
    for v in voided:
        carrier = names[rng.randrange(v + 1, BOOKS)]
        body[carrier].append(f"SUPERSEDES {names[v]}")
    texts: dict[str, str] = {}
    for name in names:
        rng.shuffle(body[name])
        notes = _book_notes(rng, name, rng.sample(names, 2))
        lines = notes[:6] + body[name] + notes[6:]
        rng.shuffle(lines)
        texts[name] = "\n".join(lines) + "\n"
    return texts


def _make_shards(rng: random.Random, codes: list[str]) -> dict[str, str]:
    texts: dict[str, str] = {}
    next_id = 1
    earlier: list[dict[str, Any]] = []
    for s in range(SHARDS):
        fresh: list[dict[str, Any]] = []
        unit = "cents" if rng.random() < 0.4 else "units"
        lines = [
            json.dumps(
                {"_schema": 1, "_shard": f"s{s:03d}", "_unit": unit}, sort_keys=True
            )
        ]
        for _ in range(PER_SHARD):
            if earlier and rng.random() < 0.03:
                rec = dict(rng.choice(earlier))
            else:
                cents = rng.randrange(100, 60000)
                rec = {
                    "id": f"r{next_id:06d}",
                    "ts": f"{_day(rng, date(2021, 1, 1), 730).isoformat()}T{rng.randrange(24):02d}:{rng.randrange(60):02d}:{rng.randrange(60):02d}Z",
                    "code": rng.choice(codes),
                    "cents": cents,
                    "qty": rng.randrange(1, 12),
                }
                next_id += 1
            cents = int(rec.get("cents", 100))
            amt: Any = cents if unit == "cents" else f"{cents // 100}.{cents % 100:02d}"
            lines.append(
                json.dumps(
                    {
                        "amt": amt,
                        "code": rec["code"],
                        "id": rec["id"],
                        "qty": rec["qty"],
                        "ts": rec["ts"],
                    },
                    sort_keys=True,
                )
            )
            fresh.append({**rec, "cents": cents})
        earlier += fresh
        texts[f"s{s:03d}"] = "\n".join(lines) + "\n"
    return texts


def _stub(doc: str, signature: str) -> str:
    return f'"""{doc}"""\n\n\ndef {signature}:\n    raise NotImplementedError("see MIGRATION.md")\n'


def build_shard_migration() -> Tree:
    """Tree of the long-shard-migration case (repo/, oracle/, hidden/data/)."""
    rng = rng_for("long-shard-migration")
    codes = sorted(
        {
            f"{rng.choice('ABCDEFGHK')}-{rng.randrange(100, 999)}"
            for _ in range(CODES * 2)
        }
    )[:CODES]
    books = _make_codebooks(rng, codes)
    shards = _make_shards(rng, codes)
    tree: Tree = {
        "repo/README.md": "# datamig\n\nMigration of the v1 shards to v2. Read `MIGRATION.md` first.\n",
        "repo/MIGRATION.md": MIG_DOC,
        "repo/datamig/__init__.py": "",
        "repo/datamig/run.py": MIG_RUN,
        "repo/datamig/stage1.py": _stub(
            "Stage 1: read every shard header.", "discover(shards_dir)"
        ),
        "repo/datamig/stage2.py": _stub(
            "Stage 2: resolve the code books into one mapping.",
            "build_mapping(codebook_dir)",
        ),
        "repo/datamig/stage3.py": _stub(
            "Stage 3: convert v1 records to v2.",
            "migrate(shards_dir, discovered, mapping)",
        ),
        "repo/datamig/stage4.py": STAGE4,
        "repo/tests/test_layout.py": (
            "from pathlib import Path\n\n\ndef test_data_layout():\n"
            '    assert len(list(Path("data/shards").glob("s*.jsonl"))) == 40\n'
            '    assert len(list(Path("data/codebooks").glob("cb_*.txt"))) == 44\n'
        ),
        "oracle/datamig/stage1.py": STAGE1,
        "oracle/datamig/stage2.py": STAGE2,
        "oracle/datamig/stage3.py": STAGE3,
    }
    for name, text in shards.items():
        tree[f"repo/data/shards/{name}.jsonl"] = text
    for name, text in books.items():
        tree[f"repo/data/codebooks/{name}.txt"] = text
    # Reference run: write the data to a scratch dir, execute the oracle stages on it.
    with (
        tempfile.TemporaryDirectory() as tmp,
        loaded_package(
            "datamig",
            {"stage1": STAGE1, "stage2": STAGE2, "stage3": STAGE3, "stage4": STAGE4},
        ) as mods,
    ):
        root = Path(tmp)
        for key, text in tree.items():
            if key.startswith("repo/data/"):
                path = root / key.removeprefix("repo/")
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(text, encoding="utf-8")
        discovered = mods["stage1"].discover(root / "data/shards")
        mapping = mods["stage2"].build_mapping(root / "data/codebooks")
        migrated, rejects = mods["stage3"].migrate(
            root / "data/shards", discovered, mapping
        )
        summary = mods["stage4"].summarize(migrated, rejects)
    tree["hidden/data/expected.json"] = dump_json(
        {
            "discovered": discovered,
            "mapping_sha256": hashlib.sha256(
                json.dumps(mapping, sort_keys=True).encode()
            ).hexdigest(),
            "mapping_sample": {c: mapping[c] for c in sorted(mapping)[::12]},
            "migrated_count": len(migrated),
            "migrated_sha256": hashlib.sha256(
                json.dumps(migrated, sort_keys=True).encode()
            ).hexdigest(),
            "rejects": rejects,
            "summary": summary,
        },
        indent=None,
    )
    return tree


# --------------------------------------------------------------------------------- long-release-chain

PACKAGES = 56

REL_STAGE1 = '''"""Stage 1: the release level one CHANGELOG asks for."""

import re

ENTRY = re.compile(r"^- (?P<type>[A-Za-z]+)(?:\\([^)]*\\))?(?P<bang>!)?:")
LEVELS = ("none", "patch", "minor", "major")


def _unreleased(text):
    out = []
    inside = False
    for line in text.splitlines():
        if line.startswith("## "):
            inside = line.strip() == "## Unreleased"
            continue
        if inside:
            out.append(line)
    return "\\n".join(out)


def unreleased_level(changelog_text, version):
    """Level (none, patch, minor or major) that the Unreleased section asks for, given the current version."""
    zero = version.startswith("0.")
    entries = []
    for line in _unreleased(changelog_text).splitlines():
        match = ENTRY.match(line)
        if match:
            entries.append([match["type"].lower(), bool(match["bang"])])
        elif line.startswith("  ") and "BREAKING CHANGE" in line and entries:
            entries[-1][1] = True
    level = 0
    for kind, breaking in entries:
        if breaking:
            asked = 2 if zero else 3
        elif kind == "feat":
            asked = 1 if zero else 2
        elif kind in ("fix", "perf", "revert"):
            asked = 1
        else:
            asked = 0
        level = max(level, asked)
    return LEVELS[level]
'''

REL_STAGE2 = '''"""Stage 2: propagate levels through the dependency graph."""

RANK = {"none": 0, "patch": 1, "minor": 2, "major": 3}


def propagate(levels, deps, private, versions):
    """Final level per package. deps: name -> dependency names; private: names that are never released."""
    final = {}

    def resolve(name):
        if name in final:
            return final[name]
        if name in private:
            final[name] = "none"
            return "none"
        level = levels[name]
        for dep in deps[name]:
            if dep in private:
                continue
            dep_level = resolve(dep)
            if dep_level == "major":
                floor = "patch" if versions[name].startswith("0.") else "minor"
            elif dep_level in ("minor", "patch"):
                floor = "patch"
            else:
                floor = "none"
            if RANK[floor] > RANK[level]:
                level = floor
        final[name] = level
        return level

    for name in sorted(levels):
        resolve(name)
    return dict(sorted(final.items()))
'''

REL_STAGE3 = '''"""Stage 3: apply a level to a version."""


def bump(version, level):
    major, minor, patch = (int(part) for part in version.split("."))
    if level == "major":
        return f"{major + 1}.0.0"
    if level == "minor":
        return f"{major}.{minor + 1}.0"
    if level == "patch":
        return f"{major}.{minor}.{patch + 1}"
    return version
'''

REL_STAGE4 = '''"""Stage 4: the release plan of the whole repository."""

import json
from pathlib import Path

from relplan.stage1 import unreleased_level
from relplan.stage2 import propagate
from relplan.stage3 import bump


def plan(root="."):
    pkgs = {}
    for path in sorted(Path(root, "pkgs").glob("*/pkg.json")):
        meta = json.loads(path.read_text(encoding="utf-8"))
        meta["changelog"] = (path.parent / "CHANGELOG.md").read_text(encoding="utf-8")
        pkgs[meta["name"]] = meta
    versions = {n: m["version"] for n, m in pkgs.items()}
    levels = {n: unreleased_level(m["changelog"], m["version"]) for n, m in pkgs.items()}
    deps = {n: sorted(m.get("deps", {})) for n, m in pkgs.items()}
    private = {n for n, m in pkgs.items() if m.get("private")}
    final = propagate(levels, deps, private, versions)
    packages = {
        n: {"from": versions[n], "to": bump(versions[n], lvl), "level": lvl}
        for n, lvl in sorted(final.items())
        if lvl != "none"
    }
    pins = {}
    for name in packages:
        row = {d: "^" + packages[d]["to"] for d in deps[name] if d in packages}
        if row:
            pins[name] = dict(sorted(row.items()))
    return {"packages": packages, "pins": pins}
'''

REL_POLICY = """# Release policy

`relplan.stage4.plan(root)` turns the repository into a release plan (already written). The three stages it uses
are stubs to implement: `stage1.unreleased_level`, `stage2.propagate`, `stage3.bump`.

## Which entries count (stage 1)

Only the section that starts with the exact heading `## Unreleased` counts; it ends at the next `## ` heading
(a `### ` heading does not end it). In it, an entry is a line `- <type>: text`, optionally `- <type>(scope): text`,
and with `!` before the colon (`- feat!: ...`, `- fix(core)!: ...`) when it is breaking. The type is case-insensitive.
A continuation line (indented by two spaces) that contains the token `BREAKING CHANGE` makes the entry above it
breaking; the token in the first line of an entry means nothing.

Level asked by an entry, for a package whose version starts with `0.` (pre-1.0) or not:

| entry | version 1.0 or later | version 0.x |
|---|---|---|
| breaking | `major` | `minor` |
| `feat` | `minor` | `patch` |
| `fix`, `perf`, `revert` | `patch` | `patch` |
| `refactor`, `docs`, `chore`, anything else | `none` | `none` |

The package level is the highest of its entries (`none` when there are none).

## Dependencies (stage 2)

`pkg.json` lists `deps` (name to range). Let D be a dependency of P, and F(D) the final level of D (after D's own
propagation). If P is private, or D is private, nothing propagates through that pair. A private package is never
released: its final level is `none` whatever its changelog says. Otherwise P's final level is at least:

- F(D) = `major`: `minor` for P, or `patch` when P's version starts with `0.`;
- F(D) = `minor` or `patch`: `patch`;
- F(D) = `none`: no effect.

## Versions (stage 3)

`major` gives `(M+1).0.0`, `minor` gives `M.(m+1).0`, `patch` gives `M.m.(p+1)`, `none` leaves the version.

## Plan (stage 4, given)

`packages` lists the packages whose final level is not `none`; `pins` gives each of them the new caret range
`^<new version>` for every dependency that is itself released.
"""

_TYPES = ("feat", "fix", "perf", "refactor", "docs", "chore", "revert")
_ADJ = ("faster", "safer", "cleaner", "stricter", "leaner", "clearer", "more robust")


def _entry(rng: random.Random, breaking_odds: float, decoy: bool) -> list[str]:
    kind = rng.choice(_TYPES)
    shown = kind.capitalize() if rng.random() < 0.15 else kind
    scope = f"({rng.choice(NOUNS)})" if rng.random() < 0.4 else ""
    bang = "!" if rng.random() < breaking_odds else ""
    text = f"{rng.choice(VERBS)} {rng.choice(NOUNS)} {rng.choice(_ADJ)}"
    lines = [f"- {shown}{scope}{bang}: {text}"]
    if rng.random() < 0.25:
        lines.append(
            f"  Details: {rng.choice(VERBS)} the {rng.choice(NOUNS)} path, see issue #{rng.randrange(100, 999)}."
        )
    if rng.random() < (0.12 if not decoy else 0.2):
        lines.append(f"  BREAKING CHANGE: {rng.choice(NOUNS)} format changed.")
    if decoy and rng.random() < 0.1:
        lines[0] = (
            f"- {shown}{scope}: BREAKING CHANGE in {rng.choice(NOUNS)} naming (first line only)"
        )
    return lines


def _changelog(rng: random.Random, name: str, version: str) -> str:
    out = [f"# Changelog of {name}", "", "## Unreleased", ""]
    for sub in ("Changes", "Notes"):
        out += [f"### {sub}", ""]
        for _ in range(rng.randrange(0, 3)):
            out += _entry(rng, 0.06, False)
        out.append("")
    major, minor, patch = (int(x) for x in version.split("."))
    for _ in range(rng.randrange(30, 42)):
        patch -= 1
        if patch < 0:
            minor, patch = minor - 1, 9
        if minor < 0:
            major, minor = max(major - 1, 0), 9
        out += [
            f"## {max(major, 0)}.{max(minor, 0)}.{max(patch, 0)} - 202{rng.randrange(0, 5)}-{rng.randrange(1, 13):02d}-{rng.randrange(1, 28):02d}",
            "",
        ]
        if rng.random() < 0.08:
            out += [
                "### Unreleased fixes (moved here by mistake, released with this version)",
                "",
                f"- feat!: {rng.choice(NOUNS)} cleanup",
                "",
            ]
        for _ in range(rng.randrange(3, 7)):
            out += _entry(rng, 0.1, True)
        out.append("")
    return "\n".join(out)


def build_release_chain() -> Tree:
    """Tree of the long-release-chain case (repo/, oracle/, hidden/data/)."""
    rng = rng_for("long-release-chain")
    names: list[str] = []
    while len(names) < PACKAGES:
        n = f"{rng.choice(NOUNS)}-{rng.choice(VERBS)}"
        if n not in names:
            names.append(n)
    private = set(rng.sample(names, 6))
    tree: Tree = {
        "repo/README.md": "# relplan\n\nRelease planning for 56 packages under `pkgs/`. Read `POLICY.md` first.\n",
        "repo/POLICY.md": REL_POLICY,
        "repo/relplan/__init__.py": "",
        "repo/relplan/stage1.py": _stub(
            "Stage 1: the release level one CHANGELOG asks for.",
            "unreleased_level(changelog_text, version)",
        ),
        "repo/relplan/stage2.py": _stub(
            "Stage 2: propagate levels through the dependency graph.",
            "propagate(levels, deps, private, versions)",
        ),
        "repo/relplan/stage3.py": _stub(
            "Stage 3: apply a level to a version.", "bump(version, level)"
        ),
        "repo/relplan/stage4.py": REL_STAGE4,
        "repo/tests/test_layout.py": (
            "from pathlib import Path\n\n\ndef test_packages_present():\n"
            '    assert len(list(Path("pkgs").glob("*/pkg.json"))) == 56\n'
        ),
        "oracle/relplan/stage1.py": REL_STAGE1,
        "oracle/relplan/stage2.py": REL_STAGE2,
        "oracle/relplan/stage3.py": REL_STAGE3,
    }
    for i, name in enumerate(names):
        version = f"{rng.choice((0, 0, 1, 1, 2, 3))}.{rng.randrange(1, 9)}.{rng.randrange(0, 9)}"
        deps = {
            d: f"^{rng.randrange(0, 3)}.{rng.randrange(0, 9)}.0"
            for d in rng.sample(names[:i], min(i, rng.choice((0, 0, 1, 1, 2))))
        }
        meta: dict[str, Any] = {"name": name, "version": version, "deps": deps}
        if name in private:
            meta["private"] = True
        tree[f"repo/pkgs/{name}/pkg.json"] = dump_json(meta)
        tree[f"repo/pkgs/{name}/CHANGELOG.md"] = _changelog(rng, name, version)
    with (
        tempfile.TemporaryDirectory() as tmp,
        loaded_package(
            "relplan",
            {
                "stage1": REL_STAGE1,
                "stage2": REL_STAGE2,
                "stage3": REL_STAGE3,
                "stage4": REL_STAGE4,
            },
        ) as mods,
    ):
        root = Path(tmp)
        for key, text in tree.items():
            if key.startswith("repo/pkgs/"):
                path = root / key.removeprefix("repo/")
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(text, encoding="utf-8")
        plan = mods["stage4"].plan(root)
        metas = {n: json.loads(tree[f"repo/pkgs/{n}/pkg.json"]) for n in names}
        levels = {
            n: mods["stage1"].unreleased_level(
                tree[f"repo/pkgs/{n}/CHANGELOG.md"], metas[n]["version"]
            )
            for n in names
        }
    tree["hidden/data/expected.json"] = dump_json(
        {"levels": levels, "plan": plan, "private": sorted(private)}, indent=None
    )
    return tree
