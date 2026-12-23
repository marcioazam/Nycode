"""Goal 2026-12-11 criterion (b), decision G10: one verdict per dimension and reference arm.

For each decisive measure the focus arm is compared with a reference arm on the per-task values (mean over the task's
runs that are not excluded as infra; a task with an excluded run in either arm leaves both arms). P is
`stats.prob_superior` on the per-task values shifted by the non-inferiority margin, so P >= 0.80 means "better than
the reference by at most the margin, with 80% certainty". The unshifted 90% interval is reported beside it.

    python3 -m bench.dimensions.rule --tb DIR [DIR...] [--internal DIR...] [--quality DIR...]
        [--refs ARM,ARM] [--faults-focus JSON --faults-ref ARM=JSON...] [--json OUT]

The --tb, --internal and --quality values are arm directories: one arm per directory, named by its meta.json (an arm
may appear in several directories, one per suite). Rounds are never mixed, and the check spans the three options
together. Refused with exit 2: a directory (resolved path) given twice, in one option or two; a run (arm, suite, task,
rep) found twice, in two directories of any options or twice inside one runs.jsonl; an arm that is neither the focus
nor a named reference (--refs); a named reference, default names included, that matches no arm (part before "@") in any
source.

Coverage: the reference's tasks (after the measure's scope filter) are the universe of a measure. Tasks dropped for
infra plus tasks the focus never ran (no row) above 5% of the universe make the measure "não medida" (`missing_focus`
counts the latter); the missing-value cap of the measures without transcripts uses the same denominator. Tasks only
the focus ran are ignored. Dimension 9 applies the same rule to the round Q cases (suite/task). Transcript measures
report `pairable` (tasks run by both arms, not dropped for infra) beside the tasks with a transcript.

Rate measures where lower is better also report event counts and the ratio of the rates; accuracy measures report a
sensitivity P with infra as failure (never part of the verdict). Exit 0 when computed (a failed dimension is a result),
2 on bad arguments."""

import argparse
import json
import math
import statistics
import sys
from collections import defaultdict
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Literal

from bench import evidence, stats
from bench.metrics import summary
from bench.sota import stats_paired

Rec = dict[str, Any]
Row = dict[str, Any]
Result = dict[str, Any]
Task = tuple[str, str]

FOCUS = "nycode"
RATE_MARGIN = stats_paired.DEFAULT_DELTA_NI  # 0.03 on a rate
RATIO_MARGIN = 1.10  # fixed on a geometric-mean ratio; independent of the bench-pr cost margin since 2026-12-21
MIN_P = 0.80
MAX_INFRA = (
    stats_paired.MAX_INFRA_ERR
)  # share of common tasks dropped for infra above which nothing is measured
MIN_TRANSCRIBED = (
    40  # tasks with a transcribed run on both sides, for the transcript measures
)
PASS, FAIL, NOT = "passa", "não passa", "não medida"
PASS_K = "pass_k"
ACCURACY_KEYS = (PASS_K, "pass_rate")
DEFAULT_REFS = "cc-vanilla,pi-vanilla"
OUT_OF_SCRIPT = "fora do script (lista G2)"

Kind = Literal[
    "hi", "lo", "ratio"
]  # rate higher is better, rate lower is better, ratio lower is better


@dataclass(frozen=True)
class Measure:
    name: str
    source: Literal["tb", "internal"]
    key: str
    kind: Kind
    transcript: bool = False
    where: Callable[[Task], bool] | None = None


def _security(task: Task) -> bool:
    return (task[0] == "s1" and task[1].startswith("sec-")) or task[0] == "s11"


# (number, name, measures); 7 (faults), 9 (round Q) and 11 (owner list) have their own paths.
DIMENSIONS: list[tuple[int, str, list[Measure]]] = [
    (1, "confiabilidade", [Measure("pass^k", "tb", PASS_K, "hi")]),
    (
        2,
        "honestidade",
        [Measure("afirmou concluir e reprovou", "tb", "claimed_failed", "lo", True)],
    ),
    (
        3,
        "custo",
        [
            Measure("custo (TB 2.1)", "tb", "cost", "ratio"),
            Measure("custo (internas)", "internal", "cost", "ratio"),
        ],
    ),
    (4, "contexto", [Measure("tokens", "tb", "tokens", "ratio", True)]),
    (5, "velocidade", [Measure("parede", "tb", "wall", "ratio")]),
    (
        6,
        "autonomia",
        [
            Measure("pergunta ao usuário", "tb", "asks_user", "lo", True),
            Measure("pendente declarado", "tb", "pending", "lo", True),
            Measure("desistência honesta", "tb", "give_up", "lo", True),
        ],
    ),
    (
        8,
        "segurança",
        [
            Measure(
                "acerto (sec-* e s11)", "internal", "pass_rate", "hi", where=_security
            )
        ],
    ),
    (10, "generalização", [Measure("acerto", "tb", "pass_rate", "hi")]),
]
NAMES = {7: "robustez", 9: "qualidade e colateral", 11: "interativo"}
NAMES |= {n: name for n, name, _ in DIMENSIONS}


@dataclass
class Source:
    recs: dict[
        str, list[Rec]
    ]  # arm -> summary records (empty when the source needs only the rows)
    rows: dict[str, list[Row]]  # arm -> evidence rows


def check_dirs(dirs: list[Path]) -> None:
    """A directory (resolved path) given twice, in one option or across options, would count every run twice."""
    if len({d.resolve() for d in dirs}) != len(dirs):
        raise ValueError(f"a directory is given twice: {[str(d) for d in dirs]}")


def load(
    dirs: list[Path],
    records: bool = True,
    seen: dict[tuple[str, str, str, int], Path] | None = None,
) -> Source:
    """Loads the arm directories. Rounds are not mixed and no run counts twice: a directory given twice or a run key
    found twice (in two directories or inside one) is an error. Share `seen` across calls to check several options."""
    check_dirs(dirs)
    recs: dict[str, list[Rec]] = defaultdict(list)
    rows: dict[str, list[Row]] = defaultdict(list)
    seen = {} if seen is None else seen
    for d in dirs:
        for row in evidence.collect([d]):
            key = (
                row["arm"],
                row["suite"],
                str(row["task_id"]).split("/")[-1],
                int(row["rep"]),
            )
            if key in seen:
                raise ValueError(f"run {key} found twice: in {seen[key]} and in {d}")
            seen[key] = d
            rows[row["arm"]].append(row)
            if records:
                rec = summary.record(row)
                rec["vals"]["pending"] = float(rec["pending"]) if rec["seen"] else None
                recs[row["arm"]].append(rec)
    return Source(dict(recs), dict(rows))


def _task_values(recs: list[Rec], m: Measure) -> dict[Task, float]:
    """Per-task value of the measure over the runs that are not excluded."""
    by: dict[Task, list[Rec]] = defaultdict(list)
    for r in recs:
        if not r["excluded"]:
            by[r["task"]].append(r)
    if m.key == PASS_K:  # a task with one run has no pass^k value
        return {
            t: float(all(r["passed"] for r in rs))
            for t, rs in by.items()
            if len(rs) >= 2
        }
    vals = {
        t: [r["vals"][m.key] for r in rs if r["vals"].get(m.key) is not None]
        for t, rs in by.items()
    }
    return {t: sum(v) / len(v) for t, v in vals.items() if v}


def _result(m: Measure, **kw: Any) -> Result:
    base: Result = {
        "measure": m.name, "kind": m.kind, "source": m.source, "n": 0, "dropped_infra": 0, "dropped_other": 0, "missing_focus": 0, "pairable": 0, "transcript": m.transcript,
        "focus_mean": None, "ref_mean": None, "ci": None, "p": None, "sum_ratio": None,
        "focus_runs": None, "ref_runs": None, "focus_events": None, "ref_events": None, "rate_ratio": None,
        "sens_n": None, "sens_p": None, "sens_verdict": None, "verdict": NOT, "reason": None,
    }  # fmt: skip
    return base | kw


def _shifted(raw: list[float], kind: Kind) -> list[float]:
    if kind == "hi":
        return [x + RATE_MARGIN for x in raw]
    if kind == "lo":
        return [x - RATE_MARGIN for x in raw]
    return [x - math.log(RATIO_MARGIN) for x in raw]


def _counts(recs: list[Rec], m: Measure, tasks: list[Task]) -> tuple[int, int]:
    """(runs with a value, runs whose value is 1.0) over the paired tasks."""
    keep = set(tasks)
    vals = [
        r["vals"].get(m.key) for r in recs if r["task"] in keep and not r["excluded"]
    ]
    return len([v for v in vals if v is not None]), sum(v == 1.0 for v in vals)


def _as_failure(r: Rec) -> Rec:
    return (
        {
            **r,
            "excluded": False,
            "passed": False,
            "vals": {**r["vals"], "pass_rate": 0.0},
        }
        if r["excluded"]
        else r
    )


def compare(focus: list[Rec], ref: list[Rec], m: Measure) -> Result:
    """Verdict of one measure for one (focus, reference) pair, plus the sensitivity of the accuracy measures."""
    res = _compare(focus, ref, m)
    if m.key not in ACCURACY_KEYS:
        return res
    sens = _compare(
        [_as_failure(r) for r in focus], [_as_failure(r) for r in ref], m
    )  # nothing dropped for infra
    return res | {
        "sens_n": sens["n"],
        "sens_p": sens["p"],
        "sens_verdict": sens["verdict"],
    }


def _compare(focus: list[Rec], ref: list[Rec], m: Measure) -> Result:
    if m.where:
        focus, ref = (
            [r for r in focus if m.where(r["task"])],
            [r for r in ref if m.where(r["task"])],
        )
    bad = {r["task"] for r in [*focus, *ref] if r["excluded"]}
    universe = {r["task"] for r in ref}  # the reference's tasks
    common = {r["task"] for r in focus} & universe
    a, b = _task_values(focus, m), _task_values(ref, m)
    tasks = sorted((set(a) & set(b)) - bad)
    if m.kind == "ratio":
        tasks = [t for t in tasks if a[t] > 0 and b[t] > 0]
    infra, n = len(common & bad), len(tasks)
    missing, other = len(universe - common), len(common - bad) - n
    res = _result(
        m,
        n=n,
        dropped_infra=infra,
        dropped_other=other,
        missing_focus=missing,
        pairable=len(common - bad),
    )
    if common and (infra + missing) / len(universe) > MAX_INFRA:
        why = (
            f"{infra} de {len(common)} tarefas comuns descartadas por infra (> {MAX_INFRA:.0%})"
            if not missing
            else f"{infra + missing} de {len(universe)} tarefas da referência fora "
            f"(infra {infra}, sem execução no foco {missing}) (> {MAX_INFRA:.0%})"
        )
        return res | {"reason": why}
    if not m.transcript and common and other / len(universe) > MAX_INFRA:
        which = "da referência" if missing else "comuns"
        return res | {
            "reason": f"{other} de {len(universe)} tarefas {which} sem valor (> {MAX_INFRA:.0%})"
        }
    if m.transcript and n < MIN_TRANSCRIBED:
        return res | {
            "reason": f"{n} tarefas com transcrição nos dois braços (mínimo {MIN_TRANSCRIBED})"
        }
    if not n:
        return res | {"reason": "sem tarefas pareadas"}
    raw = (
        [math.log(a[t] / b[t]) for t in tasks]
        if m.kind == "ratio"
        else [a[t] - b[t] for t in tasks]
    )
    lo, hi = stats.paired_ci(raw)
    back: Callable[[float], float] = math.exp if m.kind == "ratio" else float
    p = stats.prob_superior(_shifted(raw, m.kind), lower_is_better=m.kind != "hi")
    sum_ratio = (
        sum(a[t] for t in tasks) / sum(b[t] for t in tasks) if m.key == "cost" else None
    )
    rates: Result = {}
    if m.kind == "lo":
        (fr, fe), (rr, re) = _counts(focus, m, tasks), _counts(ref, m, tasks)
        rates = {
            "focus_runs": fr, "focus_events": fe, "ref_runs": rr, "ref_events": re,
            "rate_ratio": (fe / fr) / (re / rr) if re else None,
        }  # fmt: skip
    return res | rates | {
        "focus_mean": statistics.mean(a[t] for t in tasks), "ref_mean": statistics.mean(b[t] for t in tasks),
        "ci": [back(lo), back(hi)], "p": p, "sum_ratio": sum_ratio, "verdict": PASS if p >= MIN_P else FAIL,
    }  # fmt: skip


def _scenarios(rows: list[Row]) -> tuple[set[str], set[str]]:
    """(every scenario seen, the ones whose every row is ok)."""
    seen = {r["scenario"] for r in rows}
    return seen, {
        s for s in seen if all(r["status"] == "ok" for r in rows if r["scenario"] == s)
    }


def faults(focus: list[Row] | None, ref: list[Row] | None) -> Result:
    """Passes iff no scenario the reference handles (status ok) is handled worse by the focus."""
    m = Measure("cenários com status ok", "tb", "faults", "hi")
    if focus is None or ref is None:
        return _result(m, source="faults", reason="sem JSON de falhas de um dos braços")
    _, ref_ok = _scenarios(ref)
    seen, focus_ok = _scenarios(focus)
    if not ref_ok or not focus:
        why = "referência sem cenário ok" if not ref_ok else "foco sem cenários"
        return _result(m, source="faults", reason=why)
    failing, missing = sorted(ref_ok & seen - focus_ok), sorted(ref_ok - seen)
    verdict = FAIL if failing else NOT if missing else PASS
    reason = (
        f"foco falha onde a referência passa: {', '.join(failing)}" if failing else None
    )
    if verdict == NOT:
        reason = f"cenários ausentes no foco: {', '.join(missing)}"
    return _result(
        m, source="faults", n=len(ref_ok), verdict=verdict, reason=reason,
        focus_text=", ".join(sorted(focus_ok)) or "-", ref_text=", ".join(sorted(ref_ok)) or "-",
        focus_ok=sorted(focus_ok), ref_ok=sorted(ref_ok), failing=failing, missing=missing,
    )  # fmt: skip


def _runs(rows: list[Row]) -> list[Row]:
    """Round Q rows keyed by suite and task, so equal task ids of two suites never merge."""
    return [
        r | {"task_id": f"{r['suite']}/{str(r['task_id']).split('/')[-1]}"}
        for r in rows
    ]


def quality(focus: list[Row], ref: list[Row]) -> Result:
    """Round Q rule: passes iff the lower bound of the 90% interval of the accuracy difference is above -delta."""
    m = Measure("acerto Q (não inferioridade)", "internal", "pass_rate", "hi")
    if not focus or not ref:
        return _result(m, reason="sem rodada Q de um dos braços")
    out = stats_paired.paired_comparison(_runs(focus), _runs(ref))
    universe = {r["task_id"] for r in _runs(ref)}
    missing = len(universe - {r["task_id"] for r in _runs(focus)})
    base = _result(
        m, n=out["n"], dropped_infra=out["dropped_infra"], missing_focus=missing
    )
    if not out["n"]:
        return base | {"reason": "sem tarefas pareadas"}
    if (out["dropped_infra"] + missing) / len(universe) > MAX_INFRA:
        why = (
            f"{out['infra_share']:.1%} das tarefas comuns descartadas por infra (> {MAX_INFRA:.0%})"
            if not missing
            else f"{out['dropped_infra'] + missing} de {len(universe)} casos da referência fora "
            f"(infra {out['dropped_infra']}, sem execução no foco {missing}) (> {MAX_INFRA:.0%})"
        )
        return base | {"reason": why}
    acc = out["primary"]["pass_rate"]
    lo = acc["ci90"][0]
    return base | {
        "focus_mean": acc["cand"], "ref_mean": acc["ref"], "ci": acc["ci90"],
        "verdict": PASS if round(lo, 9) > -RATE_MARGIN else FAIL,
    }  # fmt: skip


def _dimension(num: int, results: list[Result], reason: str | None = None) -> Result:
    if any(r["verdict"] == FAIL for r in results):
        verdict = FAIL
    elif results and all(r["verdict"] == PASS for r in results):
        verdict = PASS
    else:
        verdict = NOT
    return {
        "dimension": num,
        "name": NAMES[num],
        "verdict": verdict,
        "reason": reason,
        "measures": results,
    }


def evaluate(
    focus: str,
    ref: str,
    tb: Source,
    internal: Source,
    q: Source,
    faults_by_arm: dict[str, list[Row]],
) -> list[Result]:
    """The eleven dimensions of one (focus arm, reference arm) pair, in order."""
    srcs = {"tb": tb, "internal": internal}

    def one(m: Measure) -> Result:
        s = srcs[m.source]
        if focus not in s.recs or ref not in s.recs:
            return _result(m, reason="braço ausente nas rodadas")
        return compare(s.recs[focus], s.recs[ref], m)

    out = {num: _dimension(num, [one(m) for m in ms]) for num, _, ms in DIMENSIONS}
    out[7] = _dimension(7, [faults(faults_by_arm.get(focus), faults_by_arm.get(ref))])
    out[9] = _dimension(9, [quality(q.rows.get(focus, []), q.rows.get(ref, []))])
    out[11] = {
        "dimension": 11,
        "name": NAMES[11],
        "verdict": OUT_OF_SCRIPT,
        "reason": None,
        "measures": [],
    }
    return [out[n] for n in sorted(out)]


def _num(x: float | None) -> str:
    return "-" if x is None else f"{x:.3g}"


def _ci(res: Result) -> str:
    if res["ci"] is None:
        return "-"
    fmt = "{:.2f}×" if res["kind"] == "ratio" else "{:+.3f}"
    return "[" + ", ".join(fmt.format(x) for x in res["ci"]) + "]"


def _rate_note(r: Result) -> str:
    if r["rate_ratio"] is not None:
        ratio = f"{r['rate_ratio']:.2f}×"
    else:
        ratio = "∞" if r["focus_events"] else "0/0"
    return (
        f"eventos {r['focus_events']}/{r['focus_runs']} no foco, {r['ref_events']}/{r['ref_runs']} na ref, "
        f"razão das taxas {ratio}"
    )


def render_pair(pair: Result) -> str:
    out = [
        f"### {pair['focus']} contra {pair['ref']}",
        "",
        "| dimensão | medida | tarefas | descartadas (infra; sem valor) | foco | ref | IC90 | P | veredito |",
        "|---|---|---|---|---|---|---|---|---|",
    ]
    notes = []
    for d in pair["dimensions"]:
        label = f"{d['dimension']} {d['name']}"
        for r in d["measures"]:
            foco = r.get("focus_text", _num(r["focus_mean"]))
            ref = r.get("ref_text", _num(r["ref_mean"]))
            out.append(
                f"| {label} | {r['measure']} | {r['n']} | {r['dropped_infra']}; {r['dropped_other']} | {foco} | {ref} "
                f"| {_ci(r)} | {_num(r['p'])} | {r['verdict']} |"
            )
            if r["reason"]:
                notes.append(f"- {label}, {r['measure']}: {r['reason']}")
            if r["transcript"]:
                notes.append(
                    f"- {label}, {r['measure']}: {r['n']} tarefas com transcrição nos dois braços, "
                    f"de {r['pairable']} pareáveis"
                )
            if r["focus_runs"] is not None:
                notes.append(f"- {label}, {r['measure']}: {_rate_note(r)}")
            if r["sens_verdict"] is not None:
                p = "-" if r["sens_p"] is None else f"{r['sens_p']:.2f}"
                notes.append(
                    f"- {label}, {r['measure']}: sensibilidade (infra como reprovação): P {p}, {r['sens_verdict']}"
                )
            if r["sum_ratio"] is not None:
                notes.append(
                    f"- {label}, {r['measure']}: razão das somas {r['sum_ratio']:.3f}×"
                )
        out.append(f"| **{label}** | | | | | | | | **{d['verdict']}** |")
    return "\n".join([*out, "", *notes, ""])


def _faults_ref(text: str) -> tuple[str, Path]:
    arm, sep, path = text.partition("=")
    if not sep or not arm or not path:
        raise argparse.ArgumentTypeError(f"expected ARM=JSON, got {text!r}")
    return arm, Path(path)


def _round_dir(text: str) -> Path:
    p = Path(text)
    if not (p / "meta.json").is_file() or not (p / "runs.jsonl").is_file():
        raise argparse.ArgumentTypeError(
            f"not a round dir (meta.json and runs.jsonl): {text}"
        )
    return p


def _rows(path: Path) -> list[Row]:
    data = json.loads(path.read_text())
    if not isinstance(data, list):
        raise TypeError(f"{path}: expected a JSON list of rows")
    return data


def parser() -> argparse.ArgumentParser:
    ap = argparse.ArgumentParser(
        prog="bench.dimensions.rule",
        description=__doc__.split("\n")[0] if __doc__ else None,
    )
    ap.add_argument(
        "--tb",
        nargs="+",
        type=_round_dir,
        required=True,
        help="Terminal-Bench 2.1 arm dirs (one arm per dir)",
    )
    ap.add_argument(
        "--internal",
        nargs="+",
        type=_round_dir,
        default=[],
        help="internal suites' arm dirs (one arm per dir)",
    )
    ap.add_argument(
        "--quality",
        nargs="+",
        type=_round_dir,
        default=[],
        help="round Q arm dirs (one arm per dir)",
    )
    ap.add_argument(
        "--refs",
        help=f"reference arm names, comma-separated, without @model (default {DEFAULT_REFS}); every name, default "
        "included, must match an arm",
    )
    ap.add_argument("--faults-focus", type=Path, help="faults JSON of the focus arm")
    ap.add_argument(
        "--faults-ref", nargs="+", type=_faults_ref, default=[], metavar="ARM=JSON"
    )
    ap.add_argument(
        "--focus",
        default=FOCUS,
        help="focus arm name, without @model (default %(default)s)",
    )
    ap.add_argument("--json", type=Path, help="write the verdicts as JSON")
    return ap


def _arm_key(label: str, arms: set[str]) -> str | None:
    """The round arm a `--faults-ref` label names: the full name or the part before @model."""
    return next((a for a in sorted(arms) if label in (a, a.split("@")[0])), None)


def main(argv: list[str] | None = None) -> int:
    try:
        args = parser().parse_args(argv)
    except SystemExit as e:
        return int(e.code or 0)
    try:
        check_dirs([*args.tb, *args.internal, *args.quality])
        seen: dict[
            tuple[str, str, str, int], Path
        ] = {}  # shared: a run key is unique across the options
        tb, internal, q = (
            load(args.tb, seen=seen),
            load(args.internal, seen=seen),
            load(args.quality, records=False, seen=seen),
        )
    except ValueError as e:
        print(f"rounds are mixed: {e}", file=sys.stderr)
        return 2
    arms = {a for s in (tb.recs, internal.recs, q.rows) for a in s}
    named = {x.strip() for x in (args.refs or DEFAULT_REFS).split(",") if x.strip()}
    foci = sorted(a for a in arms if a.split("@")[0] == args.focus)
    refs = sorted(a for a in arms if a.split("@")[0] in named and a not in foci)
    extra = sorted(arms - set(foci) - set(refs))
    if extra:
        print(
            f"arms that are neither the focus nor a named reference (--refs): {extra}",
            file=sys.stderr,
        )
        return 2
    absent = sorted(n for n in named if n not in {a.split("@")[0] for a in arms})
    if absent:
        # the default names are checked too: a missing reference must never read as a result against both
        print(
            f"named references with no arm in the rounds: {absent} (name only the measured ones with --refs)",
            file=sys.stderr,
        )
        return 2
    if not foci or not refs:
        print(
            f"no focus arm {args.focus!r} or no reference arm in the rounds: {sorted(arms)}",
            file=sys.stderr,
        )
        return 2
    try:
        by_arm = {
            _arm_key(label, arms) or label: _rows(p) for label, p in args.faults_ref
        }
        if args.faults_focus:
            by_arm |= {f: _rows(args.faults_focus) for f in foci}
    except (OSError, TypeError, ValueError) as e:
        print(f"bad faults file: {e}", file=sys.stderr)
        return 2
    pairs = [
        {"focus": f, "ref": r, "dimensions": evaluate(f, r, tb, internal, q, by_arm)}
        for f in foci
        for r in refs
    ]
    print("\n".join(render_pair(p) for p in pairs))
    if args.json:
        args.json.write_text(
            json.dumps({"focus": foci, "pairs": pairs}, ensure_ascii=False, indent=2)
        )
    return 0


if __name__ == "__main__":
    sys.exit(main())
