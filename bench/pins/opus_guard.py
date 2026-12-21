"""Opus integrity guard of bench-pr (owner decision 2026-12-20).

After the Sonnet gate passes, bench-pr runs the `nycode` arm alone on the 8 guard tasks of the Opus suite (k=1,
claude-opus-5-5, effort medium; `sota run --suite sota_tb41_opus_pr`) and this module judges the 8 runs against the
frozen Opus base (docs/bench/baseline-main-opus). It checks INTEGRITY only (the model and effort were accepted, the
harness did not break, the agent did not time out en masse); accuracy, cost and turns are reported, never gated.

  opus-base   copy the nycode arm's runs of the 8 guard tasks out of a finished three-arm `sota run` round into the base
              directory, and write the 8-task manifest the guard suite runs (bench/tasks/tb41cpu-pr.json)
  opus-guard  judge a candidate round against the base; stdout = one line, a blank line, a markdown summary

Exit codes of opus-guard: 0 PASS, 1 FAIL, 2 ERROR (base or manifest missing or inconsistent: never a pass),
3 INFRA (retryable: rows missing or died before the model spent anything).
Only the row's `error` field is read: a rejection with no spend ends as INFRA, which bench-pr reports as `error`
(never a pass), only when its `error` text lacks the provider signature; a matching error is FAIL with or without
spend.
"""

import argparse
import json
import math
import random
import re
import sys
from collections.abc import Callable, Iterable, Mapping
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from bench import pins, runners, stats
from bench.harbor import sota_cli
from bench.sota import official

SUITE = "sota_tb41_opus"  # the full 63-task suite the guard tasks are drawn from
SUITE_PR = "sota_tb41_opus_pr"  # the 8 guard tasks: what bench-pr runs
ARM = "nycode"
N_TASKS = 8
PASS, FAIL, ERROR, INFRA = "PASS", "FAIL", "ERROR", "INFRA"
EXIT = {PASS: 0, FAIL: 1, ERROR: 2, INFRA: 3}
# An error that the provider rejected the request shape (not the agent): the Anthropic error type, the effort field,
# an HTTP 400, and `thinking`/`effort` only when a few words from a rejection word (bare words match benign text).
_REJECT = r"not supported|unsupported|invalid|unexpected|not allowed"
_FIELD = r"thinking|effort"
CONFIG_ERR = re.compile(
    rf"invalid_request_error|output_config|(?:HTTP|status)(?:_code)?\W{{0,3}}400\b"
    rf"|(?:{_FIELD})\W+(?:\w+\W+){{0,4}}(?:{_REJECT})|(?:{_REJECT})\W+(?:\w+\W+){{0,4}}(?:{_FIELD})",
    re.IGNORECASE,
)
# Errors that are a result, not a broken harness (runners.is_infra treats them the same way).
RESULT_ERRORS = ("refusal", "max_budget_usd")
# shortcut: provisional. Mass timeouts = at least MASS_TIMEOUTS of the 8 AND at least MASS_MARGIN above the base's
# timeouts on the same tasks. The 2026-12-20 base has 3 per run, so a PR fails at 6 of 8; changing this needs an ADR.
# Upgrade once enough guard rounds exist to calibrate it on nycode's timeout rate.
MASS_TIMEOUTS = 4
MASS_MARGIN = 3

Row = dict[str, Any]


class GuardError(Exception):
    """The base, a manifest or a round is missing or inconsistent (opus-guard: ERROR, opus-base: exit 2)."""


@dataclass(frozen=True)
class Verdict:
    name: str
    line: str
    summary: str


def pick_tasks(
    manifest: Mapping[str, Any], excluded: Mapping[str, str], seed: int
) -> list[str]:
    """The guard tasks: `random.Random(seed).sample` of the valid tasks, sorted. Not `stratified_sample`: TB task names
    give near-unique strata, so its largest-remainder allocation degenerates to the first n names."""
    valid = sorted(t for t in manifest["tasks"] if t not in excluded)
    if len(valid) < N_TASKS:
        raise GuardError(f"{SUITE}: {len(valid)} valid tasks, need {N_TASKS}")
    return sorted(random.Random(seed).sample(valid, N_TASKS))


def _json(path: Path) -> Any:
    try:
        return json.loads(path.read_text())
    except (OSError, ValueError) as e:
        raise GuardError(f"{path}: unreadable ({type(e).__name__})") from e


def _rows(path: Path) -> list[Row]:
    if not path.is_file():
        return []
    try:
        return [json.loads(x) for x in path.read_text().splitlines() if x.strip()]
    except ValueError as e:
        raise GuardError(f"{path}: invalid JSONL") from e


def _full_manifest() -> tuple[dict[str, Any], dict[str, str], int]:
    cfg = sota_cli.load_suites_cfg()[SUITE]
    tf = sota_cli.BENCH / cfg["tasks_file"]
    if not tf.is_file():
        raise GuardError(
            f"{tf} missing: write it with `sota validate --suite {SUITE} --write-manifest`"
        )
    ef = sota_cli.BENCH / cfg["excluded_file"] if cfg.get("excluded_file") else None
    excl = runners.load_excluded(ef) if ef and ef.is_file() else {}
    return official.load_manifest(tf), excl, int(cfg["seed"])


def _pr_manifest_path() -> Path:
    return sota_cli.BENCH / str(sota_cli.load_suites_cfg()[SUITE_PR]["tasks_file"])


# ------------------------------------------------------------------------------------------------ opus-base


def cmd_base(a: argparse.Namespace) -> int:
    try:
        _make_base(a.round, a.out, a.manifest_out or _pr_manifest_path())
    except GuardError as e:
        print(f"opus-base: {e}", file=sys.stderr)
        return 2
    return 0


def _make_base(round_dir: Path, out: Path, manifest_out: Path) -> None:
    pin = pins.scope_for(SUITE_PR)
    rmeta = _json(round_dir / "meta.json")
    if (rmeta.get("model"), rmeta.get("effort")) != (pin.model, pin.effort):
        raise GuardError(
            f"round ran {rmeta.get('model')}/{rmeta.get('effort')}, pinned {pin.model}/{pin.effort}"
        )
    full, excl, seed = _full_manifest()
    tasks = pick_tasks(full, excl, seed)
    # Infra rows never reached the model: they are not copied, and a task with only those is not covered.
    rows = [
        r
        for r in _rows(round_dir / "arms" / ARM / "runs.jsonl")
        if r.get("task_id") in tasks and not runners.is_infra(r)
    ]
    if missing := sorted(set(tasks) - {r["task_id"] for r in rows}):
        raise GuardError(
            f"round has no usable (non-infra) {ARM} runs of {len(missing)} guard tasks: {', '.join(missing)}"
        )
    if (out / "runs.jsonl").exists() or manifest_out.exists():
        raise GuardError(
            f"{out / 'runs.jsonl'} or {manifest_out} exists: a frozen base is never overwritten"
        )
    dataset = str(rmeta.get("dataset", ""))
    meta = {
        "suite": SUITE_PR, "arm": ARM, "model": pin.model, "effort": pin.effort, "dataset": dataset,
        "dataset_digest": dataset.partition("@")[2], "tasks": tasks, "seed": seed, "rows": len(rows),
        "reps": len({r["rep"] for r in rows}), "source_round": str(round_dir), "code_sha": rmeta.get("git_sha"),
    }  # fmt: skip
    manifest = {
        "suite": SUITE_PR, "dataset": full.get("dataset"), "source_manifest": SUITE, "seed": seed,
        "validated_at": full.get("validated_at"), "n_official": N_TASKS, "tasks": tasks, "heldout": [],
        "strata": {t: full["strata"][t] for t in tasks}, "image_digests": {t: d for t, d in full["image_digests"].items() if t in tasks},
    }  # fmt: skip
    out.mkdir(parents=True, exist_ok=True)
    manifest_out.parent.mkdir(parents=True, exist_ok=True)
    (out / "runs.jsonl").write_text("".join(json.dumps(r) + "\n" for r in rows))
    (out / "meta.json").write_text(json.dumps(meta, indent=2) + "\n")
    manifest_out.write_text(json.dumps(manifest, indent=2) + "\n")


# ----------------------------------------------------------------------------------------------- opus-guard


def _base(base: Path, manifest: Path) -> tuple[list[str], list[Row]]:
    """The base's tasks and rows, or GuardError: absent, empty, another model/effort, another task set or malformed."""
    try:
        return _read_base(base, manifest)
    except (KeyError, TypeError, ValueError, AttributeError) as e:
        raise GuardError(
            f"base ou manifesto malformado ({type(e).__name__}: {e})"
        ) from e


def _read_base(base: Path, manifest: Path) -> tuple[list[str], list[Row]]:
    if not (base / "runs.jsonl").is_file() or not (base / "meta.json").is_file():
        raise GuardError("base ausente")
    meta, rows = _json(base / "meta.json"), _rows(base / "runs.jsonl")
    pin = pins.scope_for(SUITE_PR)
    if (meta.get("model"), meta.get("effort")) != (pin.model, pin.effort):
        raise GuardError(
            f"base de {meta.get('model')}/{meta.get('effort')}, fixado {pin.model}/{pin.effort}"
        )
    if not manifest.is_file():
        raise GuardError(f"manifesto {manifest.name} ausente")
    tasks = sorted(str(t) for t in _json(manifest)["tasks"])
    if len(tasks) != N_TASKS or tasks != sorted(meta.get("tasks") or []):
        raise GuardError("tarefas do manifesto diferem das da base")
    rows = [r for r in rows if r.get("task_id") in tasks]
    if len({r["task_id"] for r in rows}) < N_TASKS:
        raise GuardError(f"base cobre menos de {N_TASKS} tarefas")
    return tasks, rows


def _passes(rows: Iterable[Row]) -> int:
    return sum(1 for r in rows if r.get("passed") and not r.get("error"))


def _mean(xs: list[float]) -> str:
    return f"{sum(xs) / len(xs):.2f}" if xs else "-"


def _cells(rows: list[Row], div: int) -> list[str]:
    turns = [float(r["turns"]) for r in rows if r.get("turns") is not None]
    return [
        f"{_passes(rows) / div:g}/{N_TASKS}",
        f"{sum(r.get('cost_usd') or 0 for r in rows) / div:.2f}",
        _mean(turns),
        f"{sum(1 for r in rows if stats.agent_timeout(r)) / div:g}",
    ]


def _stats_table(rows: list[Row], base: list[Row]) -> str:
    reps = max(
        1, len({r.get("rep") for r in base})
    )  # the base keeps every rep, the candidate runs k=1
    head = "| | aprovadas | custo US$ | turnos (média) | timeouts |\n|---|---|---|---|---|\n"
    return (
        head
        + f"| candidato (k=1) | {' | '.join(_cells(rows, 1))} |\n"
        + f"| base (média por rep, k={reps}) | {' | '.join(_cells(base, reps))} |\n"
    )


def _err(r: Row) -> str:
    return str(r.get("error") or "")


def judge(run: Path, base: Path, manifest: Path) -> Verdict:
    try:
        tasks, brows = _base(base, manifest)
    except GuardError as e:
        return Verdict(
            ERROR,
            f"opus-guard ERROR: {e}",
            f"Base do Opus inválida: {e}. Nunca conta como aprovação.\n",
        )
    rows = [
        r for r in _rows(run / "arms" / ARM / "runs.jsonl") if r.get("task_id") in tasks
    ]
    live = [r for r in rows if not stats.agent_timeout(r)]
    config = [r for r in live if CONFIG_ERR.search(_err(r))]
    harness = [
        r
        for r in live
        if _err(r)
        and r not in config
        and r.get("cost_usd")
        and _err(r) not in RESULT_ERRORS
    ]
    timeouts = sum(1 for r in rows if stats.agent_timeout(r))
    reps = max(1, len({r.get("rep") for r in brows}))
    base_to = math.ceil(sum(1 for r in brows if stats.agent_timeout(r)) / reps)
    problems = [
        *([f"erro de configuração em {len(config)}"] if config else []),
        *([f"erro de harness com gasto em {len(harness)}"] if harness else []),
        *([f"timeouts {timeouts}/{N_TASKS} (base {base_to})"] if timeouts >= MASS_TIMEOUTS and timeouts >= base_to + MASS_MARGIN else []),
    ]  # fmt: skip
    infra = [r for r in rows if runners.is_infra(r) and not r.get("cost_usd")]
    got = len({r["task_id"] for r in rows})
    table = _stats_table(rows, brows)
    if problems:
        name, line = FAIL, "opus-guard FAIL: " + "; ".join(problems)
        detail = "".join(
            f"- {r['task_id']}: {_err(r)[:200]}\n" for r in [*config, *harness]
        )
    elif got < N_TASKS or infra:
        name, line = (
            INFRA,
            f"opus-guard INFRA: {got}/{N_TASKS} tarefas com linha, {len(infra)} sem gasto",
        )
        detail = "".join(f"- {r['task_id']}: {_err(r)[:200]}\n" for r in infra)
    else:
        name, line = (
            PASS,
            f"opus-guard PASS {_passes(rows)}/{N_TASKS} (base {_passes(brows) / reps:g}/{N_TASKS})",
        )
        detail = ""
    body = f"## bench-pr: guarda Opus (integridade)\n\n**{line}**\n\n{table}\nAcurácia, custo e turnos só são reportados; a guarda não os usa.\n"
    return Verdict(name, line, body + ("\n" + detail if detail else ""))


def cmd_guard(a: argparse.Namespace) -> int:
    v = judge(a.run, a.base, a.manifest or _pr_manifest_path())
    print(f"{v.line}\n\n{v.summary}", end="")
    return EXIT[v.name]


def add_parsers(sub: Any) -> None:
    b = sub.add_parser(
        "opus-base",
        help="freeze the Opus base from a finished three-arm sota round (no spend)",
    )
    b.add_argument(
        "--round",
        type=Path,
        required=True,
        help="the `sota run` round directory (arms/nycode/runs.jsonl)",
    )
    b.add_argument(
        "--out",
        type=Path,
        required=True,
        help="the base directory (docs/bench/baseline-main-opus)",
    )
    b.add_argument(
        "--manifest-out",
        type=Path,
        help="the 8-task manifest (default: the suite's tasks_file)",
    )
    g = sub.add_parser(
        "opus-guard", help="judge the Opus guard round against the Opus base"
    )
    g.add_argument(
        "--run",
        type=Path,
        required=True,
        help="the `sota run` round directory of the guard",
    )
    g.add_argument("--base", type=Path, required=True)
    g.add_argument(
        "--manifest",
        type=Path,
        help="the 8-task manifest (default: the suite's tasks_file)",
    )


COMMANDS: dict[str, Callable[[argparse.Namespace], int]] = {
    "opus-base": cmd_base,
    "opus-guard": cmd_guard,
}
