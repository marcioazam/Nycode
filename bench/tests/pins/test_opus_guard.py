"""Opus integrity guard (bench/pins/opus_guard.py): the guard tasks, the frozen base, one test per verdict path."""

import argparse
import json
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest

from bench import cli, pins, runners
from bench.harbor import sota_cli
from bench.pins import opus_guard as og
from bench.tests.helpers import CF, MP

OPUS, EFFORT = "claude-opus-5-5", "medium"
SEED = 20261220
ALL = [f"terminal-bench/task-{i:02d}" for i in range(63)]
EXCLUDED = {ALL[0]: "s6 task"}
TIMEOUT = "{'exception_type': 'AgentTimeoutError', 'exception_message': 'Agent execution timed out after 3600.0 seconds'}"
Row = dict[str, Any]
Make = Callable[[list[Row], list[Row]], tuple[Path, Path, Path]]


def row(task: str, rep: int = 0, passed: bool = True, cost: float | None = 0.5, error: str | None = None, **kw: Any) -> Row:  # fmt: skip
    return {"suite": og.SUITE, "task_id": task, "rep": rep, "passed": passed, "cost_usd": cost, "error": error, "turns": 10, **kw}  # fmt: skip


def write_rows(path: Path, rows: list[Row]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("".join(json.dumps(r) + "\n" for r in rows))


def full_manifest() -> dict[str, Any]:
    return {
        "suite": og.SUITE, "dataset": "terminal-bench/terminal-bench-cpu-only@sha256:ff57", "validated_at": "t",
        "tasks": ALL, "heldout": [], "n_official": 62, "strata": {t: f"s{i}" for i, t in enumerate(ALL)},
        "image_digests": {t: f"img/{t}@sha256:{i}" for i, t in enumerate(ALL)},
    }  # fmt: skip


@pytest.fixture(autouse=True)
def fixture_manifest(monkeypatch: MP) -> None:
    monkeypatch.setattr(og, "_full_manifest", lambda: (full_manifest(), EXCLUDED, SEED))


TASKS = og.pick_tasks(full_manifest(), EXCLUDED, SEED)


def round_dir(
    root: Path, rows: list[Row], model: str = OPUS, effort: str = EFFORT
) -> Path:
    d = root / "round"
    (d).mkdir(parents=True, exist_ok=True)
    meta = {
        "model": model,
        "effort": effort,
        "dataset": full_manifest()["dataset"],
        "git_sha": "abc123",
    }
    (d / "meta.json").write_text(json.dumps(meta))
    write_rows(d / "arms" / "nycode" / "runs.jsonl", rows)
    write_rows(
        d / "arms" / "cc-vanilla" / "runs.jsonl", [row(t, passed=False) for t in TASKS]
    )
    return d


@pytest.fixture
def make(tmp_path: Path) -> Make:
    """(candidate round, base dir, manifest) from base rows (k=2 round of the whole suite) and candidate rows."""

    def build(base: list[Row], cand: list[Row]) -> tuple[Path, Path, Path]:
        root = (
            tmp_path / f"case{len(list(tmp_path.glob('case*')))}"
        )  # one directory per call
        src = round_dir(root / "src", base)
        base_dir, manifest = root / "base", root / "tb41cpu-pr.json"
        og._make_base(src, base_dir, manifest)
        run = root / "cand"
        write_rows(run / "arms" / "nycode" / "runs.jsonl", cand)
        return run, base_dir, manifest

    return build


def good(passed: bool = True, rep: int = 0) -> list[Row]:
    return [row(t, rep, passed) for t in TASKS]


BASE_K2 = [*good(rep=0), *good(rep=1)]


def verdict(make: Make, base: list[Row], cand: list[Row]) -> og.Verdict:
    return og.judge(*make(base, cand))


# --- selection and base


def test_guard_tasks_are_a_seeded_sample_not_the_first_names() -> None:
    valid = sorted(t for t in ALL if t not in EXCLUDED)
    assert len(TASKS) == 8 and TASKS == sorted(TASKS) and set(TASKS) <= set(valid)
    assert TASKS == og.pick_tasks(full_manifest(), EXCLUDED, SEED)
    assert TASKS != valid[:8]  # stratified_sample degenerates to this on TB names
    assert TASKS != og.pick_tasks(full_manifest(), EXCLUDED, SEED + 1)


def test_pick_needs_eight_valid_tasks() -> None:
    with pytest.raises(og.GuardError):
        og.pick_tasks({"tasks": ALL[:7]}, {}, SEED)


def test_guard_suite_config() -> None:
    full, pr = (sota_cli.load_suites_cfg()[s] for s in (og.SUITE, og.SUITE_PR))
    assert pr["tasks_file"] == "tasks/tb41cpu-pr.json" and "excluded_file" not in pr
    assert {k: v for k, v in pr.items() if k != "tasks_file"} == {k: v for k, v in full.items() if k not in ("tasks_file", "excluded_file")}  # fmt: skip
    assert (
        pins.scope_for(og.SUITE_PR)
        == pins.scope_for(og.SUITE)
        == pins.Pin("opus", OPUS, EFFORT)
    )


def test_guard_suite_follows_an_override_of_its_parent(
    tmp_path: Path, monkeypatch: MP
) -> None:
    """A suites.toml override of sota_tb41_opus (hosts, timeout, digest) must reach the guard suite too."""
    (tmp_path / "suites.toml").write_text(
        f'[suite.{og.SUITE}]\nkind = "harbor"\ndataset = "terminal-bench/x@sha256:abc"\nseed = 7\n'
        'tasks_file = "tasks/other.json"\nexcluded_file = "tasks/other.excluded.json"\n'
        'agent_allowed_hosts = "only.example"\nagent_timeout_multiplier = 0.5\n'
    )
    monkeypatch.setattr(sota_cli, "BENCH", tmp_path)
    cfg = sota_cli.load_suites_cfg()
    full, pr = cfg[og.SUITE], cfg[og.SUITE_PR]
    assert full["agent_allowed_hosts"] == "only.example" and full["seed"] == 7
    assert pr["tasks_file"] == "tasks/tb41cpu-pr.json" and "excluded_file" not in pr
    skip = ("tasks_file", "excluded_file")
    assert {k: v for k, v in pr.items() if k not in skip} == {k: v for k, v in full.items() if k not in skip}  # fmt: skip


def test_base_keeps_the_nycode_rows_of_the_guard_tasks_and_writes_the_manifest(make: Make) -> None:  # fmt: skip
    other = [row("terminal-bench/task-99", 0)]
    _, base, manifest = make([*BASE_K2, *other], [])
    kept = [json.loads(x) for x in (base / "runs.jsonl").read_text().splitlines()]
    assert len(kept) == 16 and {r["task_id"] for r in kept} == set(TASKS)
    meta = json.loads((base / "meta.json").read_text())
    assert (meta["model"], meta["effort"], meta["tasks"], meta["code_sha"], meta["reps"]) == (OPUS, EFFORT, TASKS, "abc123", 2)  # fmt: skip
    assert meta["dataset_digest"] == "sha256:ff57" and meta["source_round"].endswith(
        "round"
    )
    m = json.loads(manifest.read_text())
    assert m["tasks"] == TASKS and set(m["strata"]) == set(TASKS) == set(m["image_digests"]) and m["n_official"] == 8  # fmt: skip


def test_base_needs_a_non_infra_row_per_task_and_copies_none(
    tmp_path: Path, capsys: CF
) -> None:
    dead: dict[str, Any] = {"cost": None, "passed": False, "error": runners.INFRA_ERR}
    mixed = [*BASE_K2, row(TASKS[1], 2, **dead), row(TASKS[2], 3, **dead)]
    assert (
        og.cmd_base(
            _ns(round_dir(tmp_path / "a", mixed), tmp_path / "o", tmp_path / "m.json")
        )
        == 0
    )
    kept = [json.loads(x) for x in (tmp_path / "o/runs.jsonl").read_text().splitlines()]
    assert len(kept) == 16 and not any(r["error"] for r in kept)
    assert (
        json.loads((tmp_path / "o/meta.json").read_text())["reps"] == 2
    )  # counted from the copied rows
    only_infra = [r for r in BASE_K2 if r["task_id"] != TASKS[4]] + [
        row(TASKS[4], i, **dead) for i in range(2)
    ]
    assert (
        og.cmd_base(
            _ns(
                round_dir(tmp_path / "b", only_infra),
                tmp_path / "o2",
                tmp_path / "m2.json",
            )
        )
        == 2
    )
    err = capsys.readouterr().err
    assert TASKS[4] in err and not (tmp_path / "o2").exists()


def test_base_errors_and_never_overwrites(
    tmp_path: Path, make: Make, capsys: CF
) -> None:
    out, man = tmp_path / "o", tmp_path / "m.json"
    short = round_dir(
        tmp_path / "a", BASE_K2[2:]
    )  # rep 0 of the first task is gone, rep 1 remains: still covered
    assert og.cmd_base(_ns(short, out, man)) == 0
    assert (
        og.cmd_base(_ns(short, out, man)) == 2
        and "never overwritten" in capsys.readouterr().err
    )
    gone = round_dir(tmp_path / "b", [r for r in BASE_K2 if r["task_id"] != TASKS[0]])
    assert og.cmd_base(_ns(gone, tmp_path / "o2", tmp_path / "m2.json")) == 2
    assert TASKS[0] in capsys.readouterr().err
    sonnet = round_dir(tmp_path / "c", BASE_K2, model="claude-sonnet-5-5")
    assert og.cmd_base(_ns(sonnet, tmp_path / "o3", tmp_path / "m3.json")) == 2


def _ns(round_: Path, out: Path, manifest_out: Path) -> Any:
    return argparse.Namespace(round=round_, out=out, manifest_out=manifest_out)


# --- verdicts


def test_pass_and_accuracy_alone_never_fails(make: Make) -> None:
    v = verdict(make, BASE_K2, good())
    assert v.name == og.PASS and v.line == "opus-guard PASS 8/8 (base 8/8)"
    worse = verdict(
        make, BASE_K2, good(passed=False)
    )  # 0/8 against 8/8, no error anywhere
    assert worse.name == og.PASS and worse.line.startswith(
        "opus-guard PASS 0/8 (base 8/8)"
    )
    assert (
        "| candidato (k=1) | 0/8 |" in worse.summary
        and "base (média por rep, k=2)" in worse.summary
    )


CONFIG_ERRORS = [
    "HTTP 400 invalid_request_error",
    "invalid_request_error: messages.0",
    "output_config.effort: extra inputs",
    "thinking is not supported for this model",
    "effort: unsupported value",
    "invalid thinking budget",
    "Error code: 400 - HTTP 400 Bad Request",
    "status: 400",
]
NOT_CONFIG_ERRORS = [
    "best effort retry",
    "listening on port 4000",
    "thinking...",
    "request 400 of 1200 done",
    "unexpected EOF reached; retry later with best effort and backoff",
]


@pytest.mark.parametrize("err", NOT_CONFIG_ERRORS)
def test_other_text_with_the_same_words_is_not_a_config_error(
    make: Make, err: str
) -> None:
    assert not og.CONFIG_ERR.search(err)
    cand = [row(TASKS[0], passed=False, cost=None, error=err), *good()[1:]]
    assert (
        verdict(make, BASE_K2, cand).name == og.INFRA
    )  # an unspent row, never a config FAIL


@pytest.mark.parametrize("err", CONFIG_ERRORS)
def test_fail_on_config_class_error(make: Make, err: str) -> None:
    for cost in (None, 0.5):  # with or without spend
        cand = [row(TASKS[0], passed=False, cost=cost, error=err), *good()[1:]]
        v = verdict(make, BASE_K2, cand)
        assert v.name == og.FAIL and "configuração" in v.line and TASKS[0] in v.summary


def test_fail_on_harness_error_with_spend_but_not_without(make: Make) -> None:
    bad = [row(TASKS[0], passed=False, error="harbor exit 1"), *good()[1:]]
    v = verdict(make, BASE_K2, bad)
    assert v.name == og.FAIL and "harness" in v.line
    nospend = [
        row(TASKS[0], passed=False, cost=None, error="harbor exit 1"),
        *good()[1:],
    ]
    assert (
        og.judge(*make(BASE_K2, nospend)).name == og.INFRA
    )  # an infra row, not a harness error


def timeouts(n: int) -> list[Row]:
    return [
        row(t, passed=False, error=TIMEOUT) if i < n else row(t)
        for i, t in enumerate(TASKS)
    ]


def base_with_timeouts(n: int) -> list[Row]:
    return [*timeouts(n), *[{**r, "rep": 1} for r in timeouts(n)]]


@pytest.mark.parametrize(("base_to", "cand_to", "name"), [(0, 3, og.PASS), (0, 4, og.FAIL), (2, 4, og.PASS), (2, 5, og.FAIL), (1, 8, og.FAIL)])  # fmt: skip
def test_mass_timeouts_need_4_of_8_and_base_plus_3(make: Make, base_to: int, cand_to: int, name: str) -> None:  # fmt: skip
    v = verdict(make, base_with_timeouts(base_to), timeouts(cand_to))
    assert v.name == name
    if name == og.FAIL:
        assert f"timeouts {cand_to}/8 (base {base_to})" in v.line


def test_infra_when_rows_are_missing_or_died_before_the_model(make: Make) -> None:
    v = verdict(make, BASE_K2, good()[:7])
    assert v.name == og.INFRA and "7/8" in v.line
    assert verdict(make, BASE_K2, []).name == og.INFRA
    rows = [
        row(TASKS[0], passed=False, cost=None, error=runners.INFRA_ERR),
        *good()[1:],
    ]
    v = verdict(make, BASE_K2, rows)
    assert v.name == og.INFRA and runners.INFRA_ERR in v.summary


def test_a_fail_outranks_infra(make: Make) -> None:
    rows = [
        row(TASKS[0], passed=False, cost=None, error="HTTP 400"),
        *good()[2:],
    ]  # also a row short
    assert verdict(make, BASE_K2, rows).name == og.FAIL


def test_error_when_the_base_is_missing_or_empty(make: Make, tmp_path: Path) -> None:
    run, base, manifest = make(BASE_K2, good())
    assert og.judge(run, base, manifest).name == og.PASS
    v = og.judge(run, tmp_path / "nope", manifest)
    assert v.name == og.ERROR and "base ausente" in v.line
    (base / "runs.jsonl").write_text("")
    assert (
        og.judge(run, base, manifest).name == og.ERROR
    )  # an empty base covers no task


@pytest.mark.parametrize(
    ("key", "val"), [("model", "claude-sonnet-5-5"), ("effort", "high")]
)
def test_error_when_the_base_is_not_the_pin(make: Make, key: str, val: str) -> None:
    run, base, manifest = make(BASE_K2, good())
    meta = json.loads((base / "meta.json").read_text())
    (base / "meta.json").write_text(json.dumps({**meta, key: val}))
    v = og.judge(run, base, manifest)
    assert v.name == og.ERROR and val in v.line


def test_error_when_the_base_has_fewer_than_8_tasks(make: Make) -> None:
    run, base, manifest = make(BASE_K2, good())
    write_rows(base / "runs.jsonl", [r for r in BASE_K2 if r["task_id"] != TASKS[3]])
    v = og.judge(run, base, manifest)
    assert v.name == og.ERROR and "menos de 8" in v.line


@pytest.mark.parametrize("bad", [{}, {"tasks": 5}, [1, 2], {"tasks": [["x"]]}])
def test_malformed_manifest_is_an_error_not_a_traceback(
    make: Make, capsys: CF, bad: Any
) -> None:
    run, base, manifest = make(BASE_K2, good())
    manifest.write_text(json.dumps(bad))
    v = og.judge(run, base, manifest)
    assert v.name == og.ERROR and v.line.startswith("opus-guard ERROR")
    args = [
        "opus-guard",
        "--run",
        str(run),
        "--base",
        str(base),
        "--manifest",
        str(manifest),
    ]
    assert cli.main(args) == 2 and "opus-guard ERROR" in capsys.readouterr().out


def test_error_when_the_manifest_is_missing_or_differs_from_the_base(
    make: Make,
) -> None:
    run, base, manifest = make(BASE_K2, good())
    manifest.write_text(json.dumps({"tasks": [*TASKS[:7], "terminal-bench/other"]}))
    assert og.judge(run, base, manifest).name == og.ERROR
    manifest.write_text(json.dumps({"tasks": TASKS[:7]}))
    assert og.judge(run, base, manifest).name == og.ERROR
    manifest.unlink()
    v = og.judge(run, base, manifest)
    assert v.name == og.ERROR and "ausente" in v.line


# --- command line


@pytest.mark.parametrize(
    ("cand", "code"),
    [(good(), 0), ([row(TASKS[0], error="HTTP 400")], 1), (good()[:3], 3)],
)
def test_cli_exit_codes_and_output(
    make: Make, capsys: CF, cand: list[Row], code: int
) -> None:
    run, base, manifest = make(BASE_K2, cand)
    args = [
        "opus-guard",
        "--run",
        str(run),
        "--base",
        str(base),
        "--manifest",
        str(manifest),
    ]
    assert cli.main(args) == code
    first, blank, *rest = capsys.readouterr().out.splitlines()
    assert (
        first.startswith("opus-guard ")
        and blank == ""
        and rest[0].startswith("## bench-pr")
    )
    assert (
        cli.main([*args[:4], str(base / "missing"), "--manifest", str(manifest)]) == 2
    )
    assert (
        cli.main(["opus-guard", "--run", str(run), "--base", str(base / "none")]) == 2
    )  # real manifest absent too
