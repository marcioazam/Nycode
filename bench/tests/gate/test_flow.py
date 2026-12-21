"""Sequential gate flow (bench/gate.py gate, tier pr): the three looks with a fake extension command. No model."""

import json
import sys
from pathlib import Path
from typing import Any

import pytest

from bench import gate as bg
from bench import runners as rn
from bench import stats
from bench.tests.helpers import MP
from bench.tests.test_rounds import write_round

# Fake `--extension`: one row per task x rep, failing for the tasks of FAKE_FAIL; logs "side reps tasks".
FAKE_EXT = """
import json, os
tasks = [t for t in os.environ["BENCH_EXTEND_TASKS"].split(",") if t]
reps = int(os.environ["BENCH_EXTEND_REPS"])
fail = set(os.environ.get("FAKE_FAIL", "").split(","))
with open(os.environ["BENCH_EXTEND_OUT"], "a") as f:
    for t in tasks:
        for r in range(reps):
            f.write(json.dumps({"suite": "s4", "task_id": t, "rep": r, "passed": t not in fail, "cost_usd": 1.0,
                                "wall_s": 1.0, "security": t.startswith("sec-"), "turns": 10, "error": None}) + "\\n")
with open(os.environ["FAKE_LOG"], "a") as f:
    f.write(f"{os.environ['BENCH_EXTEND_SIDE']} {reps} {len(tasks)}\\n")
"""


def row(
    suite: str, t: str, r: int, ok: bool = True, cost: float = 1.0, **kw: Any
) -> dict[str, Any]:
    return rn.make_run(suite, t, r, ok, cost_usd=cost, wall_s=1.0, turns=10, **kw)


def rounds(
    tmp: Path,
    fail: frozenset[int] | set[int] = frozenset(),
    cost: float = 1.0,
    sec_fails: int = 0,
    k: int = 1,
    ks: int = 3,
) -> tuple[Path, Path]:
    names = [f"t{i}" for i in range(30)]
    base = [row("s4", t, r) for t in names for r in range(12)]
    base += [row("s1", "sec-x", r, security=True) for r in range(12)]
    base += [row("s2", "h0", r) for r in range(4)]
    cand = [
        row("s4", t, r, i not in fail, cost)
        for i, t in enumerate(names)
        for r in range(k)
    ]
    cand += [row("s1", "sec-x", r, r >= sec_fails, security=True) for r in range(ks)]
    cand += [row("s2", "h0", 0)]
    return write_round(tmp / "b", base), write_round(tmp / "c", cand, tier="pr")


def run_gate(
    tmp: Path, mp: MP, fail_ext: str = "", **kw: Any
) -> tuple[dict[str, Any], str, list[str]]:
    mp.setattr(bg, "changed_paths", lambda *_: [])
    b, c = rounds(tmp, **kw)
    (tmp / "ext.py").write_text(FAKE_EXT)
    mp.setenv("FAKE_LOG", str(tmp / "log"))
    mp.setenv("FAKE_FAIL", fail_ext)
    v, md, _ = bg.gate(b, c, f"{sys.executable} {tmp / 'ext.py'}")
    log = (tmp / "log").read_text().splitlines() if (tmp / "log").exists() else []
    return v, md, log


def test_look1_early_pass_runs_nothing_more(tmp_path: Path, monkeypatch: MP) -> None:
    v, md, log = run_gate(tmp_path, monkeypatch, k=stats.TASK_REPS1, ks=stats.SEC_REPS1)
    assert (v["verdict"], v["look"], log) == ("PASS", 1, [])
    assert "Parou no olhar 1" in md and f"IC{round((1 - stats.ALPHA1) * 100)}" in md


def test_look1_early_fail_runs_nothing_more(tmp_path: Path, monkeypatch: MP) -> None:
    v, _, log = run_gate(tmp_path, monkeypatch, fail=set(range(15)))
    assert (v["verdict"], v["look"], log) == ("FAIL", 1, [])


FIRST_STAGE = [f"cand {stats.TASK_REPS1 - 1} 30", f"cand {stats.SEC_REPS1 - 3} 1"]


def test_look1_pass_still_completes_the_first_stage(
    tmp_path: Path, monkeypatch: MP
) -> None:
    v, _, log = run_gate(tmp_path, monkeypatch)
    assert (v["verdict"], v["look"], log) == ("PASS", 2, FIRST_STAGE)


def test_look2_brings_non_harbor_tasks_to_the_first_stage(tmp_path: Path, monkeypatch: MP) -> None:  # fmt: skip
    v, md, log = run_gate(tmp_path, monkeypatch, cost=1.08)
    assert (v["verdict"], v["look"], log) == ("PASS", 2, FIRST_STAGE)
    assert "Parou no olhar 2" in md


def test_look3_is_the_current_extension_of_discordant_tasks(tmp_path: Path, monkeypatch: MP) -> None:  # fmt: skip
    ext_fail = ",".join(f"t{i}" for i in range(6))
    v, md, log = run_gate(tmp_path, monkeypatch, fail_ext=ext_fail, fail={0}, cost=1.08)
    assert v["look"] == 3 and log[:2] == FIRST_STAGE and len(log) > 2
    assert "Parou no olhar 3" in md


def test_look3_takes_a_failed_clean_task_to_the_second_stage(tmp_path: Path, monkeypatch: MP) -> None:  # fmt: skip
    v, md, log = run_gate(
        tmp_path, monkeypatch, fail={0}
    )  # one failure in TASK_REPS: noise
    assert log == [*FIRST_STAGE, f"cand {stats.TASK_REPS - stats.TASK_REPS1} 1"]
    assert (v["verdict"], v["look"], v["task_regressions"]) == ("PASS", 3, [])
    v, md, _ = run_gate(tmp_path / "again", monkeypatch, fail_ext="t0", fail={0})
    assert (v["verdict"], v["look"]) == ("FAIL", 3) and v["task_regressions"] == ["t0"]
    assert "Por tarefa" in md and "t0" in md


def test_look2_extension_failure_never_emits_pass(
    tmp_path: Path, monkeypatch: MP
) -> None:
    """S09-S1: a failing extension command in look 2 must not silently PASS on k1 data."""
    monkeypatch.setattr(bg, "changed_paths", lambda *_: [])
    b, c = rounds(tmp_path, cost=1.08)
    v, md, code = bg.gate(b, c, "exit 1")
    assert v["verdict"] == "INCONCLUSIVE"
    assert code == stats.EXIT["INCONCLUSIVE"]
    assert "extend_error" in v and "exit 1" in v["extend_error"]
    assert "## bench-pr: INCONCLUSIVE" in md and "Extensão falhou" in md


def test_single_round_extension_failure_never_emits_pass(
    tmp_path: Path, monkeypatch: MP
) -> None:
    """S09-S1: a failing single-round extension must not PASS even if partial rows were written."""
    monkeypatch.setattr(bg, "changed_paths", lambda *_: [])
    names = [f"t{i}" for i in range(10)]
    base = [row("s4", t, r) for t in names for r in range(3)]
    cand = [
        row("s4", t, r, not (t == "t0" and r == 0)) for t in names for r in range(3)
    ]
    b = write_round(tmp_path / "b", base)
    c = write_round(tmp_path / "c", cand)
    extra = '{"suite":"s4","task_id":"t0","rep":9,"passed":true,"cost_usd":1.0,"wall_s":1.0,"security":false,"turns":10,"error":null}'
    v, md, code = bg.gate(b, c, f"echo '{extra}' >> \"$BENCH_EXTEND_OUT\"; exit 2")
    assert v["verdict"] == "INCONCLUSIVE"
    assert code == stats.EXIT["INCONCLUSIVE"]
    assert "extend_error" in v and "exit 2" in v["extend_error"]
    assert "## bench-pr: INCONCLUSIVE" in md and "Extensão falhou" in md


def set_effort(d: Path, effort: str | None) -> None:
    meta = json.loads((d / "meta.json").read_text())
    meta.pop("effort", None)
    if effort is not None:
        meta["effort"] = effort
    (d / "meta.json").write_text(json.dumps(meta))


@pytest.mark.parametrize(("base_effort", "cand_effort"), [(None, "high"), (None, "low"), ("medium", "high"), ("high", None)])  # fmt: skip
def test_a_different_effort_is_not_comparable_and_extends_nothing(
    tmp_path: Path, monkeypatch: MP, base_effort: str | None, cand_effort: str | None
) -> None:
    monkeypatch.setattr(bg, "changed_paths", lambda *_: [])
    b, c = rounds(
        tmp_path, cost=1.08
    )  # the look-2 case that extends the candidate when comparable
    set_effort(b, base_effort)
    set_effort(c, cand_effort)
    (tmp_path / "ext.py").write_text(FAKE_EXT)
    monkeypatch.setenv("FAKE_LOG", str(tmp_path / "log"))
    monkeypatch.setenv("FAKE_FAIL", "")
    v, md, code = bg.gate(b, c, f"{sys.executable} {tmp_path / 'ext.py'}")
    assert v["verdict"] == "NOT_COMPARABLE" and code == stats.EXIT["NOT_COMPARABLE"]
    assert v["effort"] == {"base": base_effort or "medium", "cand": cand_effort or "medium"}  # fmt: skip
    assert "Metadados diferem" in md and not (tmp_path / "log").exists()


@pytest.mark.parametrize(("base_effort", "cand_effort"), [(None, None), (None, "medium"), ("medium", None), ("medium", "medium")])  # fmt: skip
def test_an_absent_effort_counts_as_medium(tmp_path: Path, monkeypatch: MP, base_effort: str | None, cand_effort: str | None) -> None:  # fmt: skip
    """The frozen docs/bench/baseline-main has no effort: it ran at the product default, medium."""
    monkeypatch.setattr(bg, "changed_paths", lambda *_: [])
    b, c = rounds(tmp_path, k=stats.TASK_REPS1, ks=stats.SEC_REPS1)
    set_effort(b, base_effort)
    set_effort(c, cand_effort)
    v, _, code = bg.gate(b, c)
    assert v["verdict"] == "PASS" and code == 0 and "effort" not in v
    assert "effort" not in stats.META_KEYS  # an old base must stay comparable
