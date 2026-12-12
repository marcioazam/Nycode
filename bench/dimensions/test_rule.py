"""Shift cases, pass^k extraction, the infra cap, the transcript floor, the faults rule, the cost sum ratio and the CLI."""

import json
from pathlib import Path
from typing import Any

from bench.dimensions import rule
from bench.metrics.test_summary import make_round, run, two_arms

HI = rule.Measure("m", "tb", "pass_rate", "hi")
LO = rule.Measure("m", "tb", "claimed_failed", "lo", transcript=True)
RATIO = rule.Measure("m", "tb", "cost", "ratio")


def rec(
    task: str, passed: bool = True, excluded: bool = False, **vals: float | None
) -> dict[str, Any]:
    return {
        "task": ("s8", task),
        "passed": passed,
        "excluded": excluded,
        "seen": True,
        "pending": False,
        "vals": {"pass_rate": float(passed), **vals},
    }


def arm(n: int, key: str, value: float) -> list[dict[str, Any]]:
    recs = [rec(f"t{i}") for i in range(n)]
    for r in recs:
        r["vals"][key] = value
    return recs


def claimed(n: int, value: float) -> list[dict[str, Any]]:
    return arm(n, "claimed_failed", value)


def test_shift_higher_is_better_all_zero_diffs_pass() -> None:
    out = rule.compare(arm(10, "x", 0), arm(10, "x", 0), HI)
    assert out["p"] == 1.0 and out["verdict"] == rule.PASS and out["n"] == 10


def test_shift_lower_is_better_margin() -> None:
    m = rule.Measure("m", "tb", "claimed_failed", "lo")
    ok = rule.compare(claimed(10, 0.02), claimed(10, 0.0), m)
    bad = rule.compare(claimed(10, 0.04), claimed(10, 0.0), m)
    assert (ok["p"], ok["verdict"]) == (1.0, rule.PASS)
    assert (bad["p"], bad["verdict"]) == (0.0, rule.FAIL)
    assert bad["ci"] == [0.04, 0.04]  # the interval is the unshifted one


def test_shift_ratio_margin() -> None:
    ok = rule.compare(arm(10, "cost", 1.05), arm(10, "cost", 1.0), RATIO)
    bad = rule.compare(arm(10, "cost", 1.12), arm(10, "cost", 1.0), RATIO)
    assert (ok["p"], ok["verdict"]) == (1.0, rule.PASS)
    assert (bad["p"], bad["verdict"]) == (0.0, rule.FAIL)
    assert abs(bad["ci"][0] - 1.12) < 1e-9  # back-transformed with exp


def test_ratio_drops_non_positive_values() -> None:
    f = [rec("a", cost=1.0), rec("b", cost=0.0)]
    r = [rec("a", cost=1.0), rec("b", cost=1.0)]
    out = rule.compare(f, r, RATIO)
    assert (out["n"], out["dropped_other"]) == (1, 1)


def test_pass_k_needs_two_non_excluded_runs() -> None:
    recs = [
        rec("one"),
        rec("allpass"), rec("allpass"),
        rec("mixed"), rec("mixed", passed=False),
        rec("infra"), rec("infra", excluded=True),
    ]  # fmt: skip
    got = rule._task_values(recs, rule.Measure("m", "tb", rule.PASS_K, "hi"))
    assert got == {("s8", "allpass"): 1.0, ("s8", "mixed"): 0.0}


def test_task_mean_over_runs_and_missing_values() -> None:
    recs = [rec("a", cost=1.0), rec("a", cost=3.0), rec("b", cost=None)]
    assert rule._task_values(recs, RATIO) == {("s8", "a"): 2.0}


def bad_ref(n_bad: int) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    focus = arm(100, "x", 0)
    ref = [rec(f"t{i}", excluded=i < n_bad) for i in range(100)]
    return focus, ref


def test_infra_drop_cap_is_five_percent() -> None:
    f, r = bad_ref(5)
    at_cap = rule.compare(f, r, HI)
    assert (
        at_cap["dropped_infra"] == 5
        and at_cap["n"] == 95
        and at_cap["verdict"] != rule.NOT
    )
    f, r = bad_ref(6)
    over = rule.compare(f, r, HI)
    assert (
        over["verdict"] == rule.NOT and "infra" in over["reason"] and over["p"] is None
    )


def test_excluded_run_removes_the_task_from_both_arms() -> None:
    out = rule.compare([rec("a"), rec("b")], [rec("a"), rec("b", excluded=True)], HI)
    assert (out["n"], out["dropped_infra"]) == (1, 1)


def test_transcript_floor_is_forty_tasks() -> None:
    assert rule.compare(claimed(40, 0), claimed(40, 0), LO)["verdict"] == rule.PASS
    low = rule.compare(claimed(39, 0), claimed(39, 0), LO)
    assert low["verdict"] == rule.NOT and "39" in low["reason"]
    # a task without a transcribed run on one side has no value there and is not counted
    f = arm(40, "claimed_failed", 0)
    f[0]["vals"]["claimed_failed"] = None
    assert rule.compare(f, arm(40, "claimed_failed", 0), LO)["verdict"] == rule.NOT


def test_no_paired_tasks() -> None:
    out = rule.compare([rec("a")], [rec("b")], HI)
    assert out["verdict"] == rule.NOT and out["reason"] == "sem tarefas pareadas"


def test_cost_reports_ratio_of_sums() -> None:
    f = [rec("a", cost=1.0), rec("b", cost=3.0)]
    r = [rec("a", cost=2.0), rec("b", cost=2.0)]
    out = rule.compare(f, r, RATIO)
    assert out["sum_ratio"] == 1.0 and (out["focus_mean"], out["ref_mean"]) == (
        2.0,
        2.0,
    )
    assert rule.compare(f, r, HI)["sum_ratio"] is None


def test_security_scope() -> None:
    assert rule._security(("s1", "sec-x")) and rule._security(("s11", "any"))
    assert not rule._security(("s1", "other")) and not rule._security(("s8", "sec-x"))
    f = [rec("a"), rec("b")]
    f[1]["task"] = ("s1", "sec-b")
    out = rule.compare(
        f, f, rule.Measure("m", "internal", "pass_rate", "hi", where=rule._security)
    )
    assert out["n"] == 1


def row(scenario: str, status: str) -> dict[str, Any]:
    return {"arm": "x", "scenario": scenario, "status": status}


def test_faults_rule() -> None:
    ref = [row("a", "ok"), row("b", "ok"), row("c", "failed")]
    worse = rule.faults([row("a", "ok"), row("b", "silent"), row("c", "ok")], ref)
    assert worse["verdict"] == rule.FAIL and worse["failing"] == ["b"]
    same = rule.faults([row("a", "ok"), row("b", "ok"), row("c", "failed")], ref)
    assert same["verdict"] == rule.PASS and same["ref_ok"] == ["a", "b"]
    both_fail = rule.faults(
        [row("a", "ok"), row("b", "failed")], [row("a", "ok"), row("b", "failed")]
    )
    assert both_fail["verdict"] == rule.PASS
    missing = rule.faults([row("a", "ok")], ref)
    assert missing["verdict"] == rule.NOT and missing["missing"] == ["b"]
    assert rule.faults(None, ref)["verdict"] == rule.NOT


def qrow(task: str, passed: bool, error: str | None = None) -> dict[str, Any]:
    return {
        "suite": "s8",
        "task_id": task,
        "passed": passed,
        "error": error,
        "cost_usd": 0.1,
        "rep": 0,
    }


def test_quality_uses_the_round_q_rule() -> None:
    tasks = [f"t{i}" for i in range(20)]
    win = [qrow(t, True) for t in tasks]
    lose = [qrow(t, False) for t in tasks]
    assert rule.quality(win, win)["verdict"] == rule.PASS
    assert rule.quality(lose, win)["verdict"] == rule.FAIL
    assert rule.quality([], win)["verdict"] == rule.NOT
    infra = [
        qrow(t, True, "infra boom" if i < 3 else None) for i, t in enumerate(tasks)
    ]
    assert rule.quality(win, infra)["verdict"] == rule.NOT  # 15% dropped
    assert (
        rule.quality([qrow("a", True)], [qrow("b", True)])["reason"]
        == "sem tarefas pareadas"
    )


def test_dimension_verdict_combines_measures() -> None:
    p, f, n = ({"verdict": v} for v in (rule.PASS, rule.FAIL, rule.NOT))
    assert rule._dimension(1, [p, p])["verdict"] == rule.PASS
    assert rule._dimension(1, [p, f, n])["verdict"] == rule.FAIL
    assert rule._dimension(1, [p, n])["verdict"] == rule.NOT
    assert rule._dimension(1, [])["verdict"] == rule.NOT


def test_main_on_synthetic_rounds(tmp_path: Path, capsys: Any) -> None:
    rounds = two_arms(tmp_path / "tb")
    q = [make_round(tmp_path / "q", "nycode", [run("t1", 0, True)], {}), make_round(tmp_path / "q", "pi-vanilla", [run("t1", 0, True)], {})]  # fmt: skip
    ff, fr = tmp_path / "ff.json", tmp_path / "fr.json"
    ff.write_text(json.dumps([row("a", "ok")]))
    fr.write_text(json.dumps([row("a", "ok")]))
    out = tmp_path / "out.json"
    args = [
        "--tb",
        *map(str, rounds),
        "--internal",
        *map(str, rounds),
        "--quality",
        *map(str, q),
    ]
    args += [
        "--faults-focus",
        str(ff),
        "--faults-ref",
        f"pi-vanilla={fr}",
        "--json",
        str(out),
    ]
    assert rule.main(args) == 0
    text = capsys.readouterr().out
    assert "### nycode@m contra pi-vanilla@m" in text and rule.OUT_OF_SCRIPT in text
    assert "razão das somas" in text and "não medida" in text
    data = json.loads(out.read_text())
    dims = {d["dimension"]: d for d in data["pairs"][0]["dimensions"]}
    assert sorted(dims) == list(range(1, 12))
    assert dims[7]["verdict"] == rule.PASS and dims[9]["measures"][0]["ci"] is not None
    assert dims[2]["verdict"] == rule.NOT  # 2 tasks: under the transcript floor
    assert dims[3]["measures"][0]["sum_ratio"] is not None


def test_main_bad_arguments(tmp_path: Path, capsys: Any) -> None:
    assert rule.main([]) == 2
    assert rule.main(["--tb", str(tmp_path)]) == 2  # not a round dir
    rounds = [str(p) for p in two_arms(tmp_path / "tb")]
    assert rule.main(["--tb", *rounds, "--faults-ref", "nocolon"]) == 2
    assert rule.main(["--tb", *rounds, "--focus", "nobody"]) == 2
    bad = tmp_path / "bad.json"
    bad.write_text('{"not": "a list"}')
    assert rule.main(["--tb", *rounds, "--faults-focus", str(bad)]) == 2
    assert (
        rule.main(["--tb", *rounds, "--faults-focus", str(tmp_path / "missing.json")])
        == 2
    )
    assert "bad faults file" in capsys.readouterr().err
    assert rule.main(["--tb", *rounds, "--help"]) == 0
