"""Shift cases, pass^k extraction, the infra cap, the coverage of the reference's tasks, the transcript floor, the
faults rule, the cost sum ratio, the refusals of mixed rounds and the CLI."""

import json
from pathlib import Path
from typing import Any

import pytest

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
    # --internal and --quality get their own rounds on other suites: a run key (arm, suite, task, rep) is unique
    internal = [
        make_round(tmp_path / "in", a, [run(t, k, k == 0, suite="s9") for t in ("t1", "t2") for k in (0, 1)], {})
        for a in ("nycode", "pi-vanilla")
    ]  # fmt: skip
    q = [make_round(tmp_path / "q", "nycode", [run("t1", 0, True, suite="s10")], {}), make_round(tmp_path / "q", "pi-vanilla", [run("t1", 0, True, suite="s10")], {})]  # fmt: skip
    ff, fr = tmp_path / "ff.json", tmp_path / "fr.json"
    ff.write_text(json.dumps([row("a", "ok")]))
    fr.write_text(json.dumps([row("a", "ok")]))
    out = tmp_path / "out.json"
    args = [
        "--tb",
        *map(str, rounds),
        "--internal",
        *map(str, internal),
        "--quality",
        *map(str, q),
    ]
    args += [
        "--faults-focus",
        str(ff),
        "--faults-ref",
        f"pi-vanilla={fr}",
        "--refs",
        "pi-vanilla",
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
    # only pi-vanilla is in these rounds: name it, so each case reaches its own error path
    tb = ["--tb", *rounds, "--refs", "pi-vanilla"]
    assert rule.main([*tb, "--faults-ref", "nocolon"]) == 2
    assert rule.main([*tb, "--focus", "nobody"]) == 2
    bad = tmp_path / "bad.json"
    bad.write_text('{"not": "a list"}')
    assert rule.main([*tb, "--faults-focus", str(bad)]) == 2
    assert rule.main([*tb, "--faults-focus", str(tmp_path / "missing.json")]) == 2
    assert "bad faults file" in capsys.readouterr().err
    assert rule.main(["--tb", *rounds, "--help"]) == 0


def lo_recs(
    flags: list[float], runs_of: dict[int, int] | None = None
) -> list[dict[str, Any]]:
    """One run per task (extra runs per index in `runs_of`) with the given claimed_failed flag."""
    out = []
    for i, v in enumerate(flags):
        out += [
            rec(f"t{i}", claimed_failed=v) for _ in range((runs_of or {}).get(i, 1))
        ]
    return out


def pair_of(res: dict[str, Any], num: int = 6) -> dict[str, Any]:
    return {"focus": "f", "ref": "r", "dimensions": [rule._dimension(num, [res])]}


def test_rate_counts_and_ratio_over_the_paired_tasks() -> None:
    m = rule.Measure("pergunta", "tb", "claimed_failed", "lo")
    f = lo_recs([1.0, 1.0, *[0.0] * 28], {0: 2})  # 30 paired runs, 3 events
    r = lo_recs([1.0, *[0.0] * 29])
    r[29] = rec(
        "t29", excluded=True, claimed_failed=1.0
    )  # leaves both arms: not counted
    out = rule.compare(f, r, m)
    assert (out["focus_runs"], out["focus_events"]) == (30, 3)
    assert (out["ref_runs"], out["ref_events"]) == (29, 1)
    assert out["rate_ratio"] == (3 / 30) / (1 / 29)
    assert (
        "eventos 3/30 no foco, 1/29 na ref, razão das taxas 2.90×"
        in rule.render_pair(pair_of(out))
    )
    assert rule.compare(arm(10, "x", 0), arm(10, "x", 0), HI)["focus_runs"] is None


def test_rate_ratio_without_reference_events() -> None:
    m = rule.Measure("pergunta", "tb", "claimed_failed", "lo")
    zero = lo_recs([0.0] * 10)
    some = lo_recs([1.0, *[0.0] * 9])
    inf = rule.compare(some, zero, m)
    assert inf["rate_ratio"] is None and "razão das taxas ∞" in rule.render_pair(
        pair_of(inf)
    )
    none = rule.compare(zero, zero, m)
    assert none["rate_ratio"] is None and "razão das taxas 0/0" in rule.render_pair(
        pair_of(none)
    )


def test_sensitivity_counts_infra_as_failure_and_never_changes_the_verdict() -> None:
    f = [
        rec(f"t{i}", excluded=i < 4) for i in range(100)
    ]  # a passed run flagged excluded
    r = arm(100, "x", 0)
    out = rule.compare(f, r, HI)
    assert (out["n"], out["dropped_infra"], out["verdict"]) == (96, 4, rule.PASS)
    assert (out["sens_n"], out["sens_verdict"]) == (100, rule.FAIL) and out[
        "sens_p"
    ] < 0.8
    assert (
        f"sensibilidade (infra como reprovação): P {out['sens_p']:.2f}, {rule.FAIL}"
        in rule.render_pair(pair_of(out, 10))
    )
    k = rule.compare(f, r, rule.Measure("m", "tb", rule.PASS_K, "hi"))
    assert k["sens_verdict"] is not None
    assert (
        rule.compare(arm(10, "cost", 1.0), arm(10, "cost", 1.0), RATIO)["sens_verdict"]
        is None
    )


def test_faults_never_pass_vacuously() -> None:
    ok = [row("a", "ok")]
    for ref in ([], [row("a", "failed")]):
        out = rule.faults(ok, ref)
        assert (
            out["verdict"] == rule.NOT and out["reason"] == "referência sem cenário ok"
        )
    assert rule.faults([], ok)["verdict"] == rule.NOT


def test_load_refuses_one_run_in_two_directories(tmp_path: Path) -> None:
    a = make_round(tmp_path / "a", "nycode", [run("t1", 0, True)], {})
    b = make_round(tmp_path / "b", "nycode", [run("x/t1", 0, True)], {})
    with pytest.raises(ValueError, match="t1"):
        rule.load([a, b])
    # another suite or another rep of the same arm is a different run
    c = make_round(
        tmp_path / "c",
        "nycode",
        [run("t1", 0, True, suite="s9"), run("t1", 1, True)],
        {},
    )
    assert len(rule.load([a, c]).recs["nycode@m"]) == 3
    rounds = [str(p) for p in two_arms(tmp_path / "tb")]
    assert rule.main(["--tb", *rounds, "--internal", str(a), str(b)]) == 2
    # the same directory twice would count every run twice
    with pytest.raises(ValueError, match="twice"):
        rule.load([a, a])
    assert rule.main(["--tb", *rounds, rounds[0]]) == 2


def test_refs_option_names_the_compared_arms(tmp_path: Path, capsys: Any) -> None:
    rounds = [
        *two_arms(tmp_path / "tb"),
        make_round(tmp_path / "tb", "other", [run("t1", 0, True)], {}),
    ]
    args = ["--tb", *map(str, rounds)]
    assert rule.main(args) == 2  # `other` is neither the focus nor a default reference
    assert "other@m" in capsys.readouterr().err
    assert rule.main([*args, "--refs", "pi-vanilla"]) == 2
    assert rule.main([*args, "--refs", "other"]) == 2  # pi-vanilla is not named
    assert "pi-vanilla@m" in capsys.readouterr().err
    assert rule.main([*args, "--refs", "other,pi-vanilla"]) == 0
    assert "### nycode@m contra other@m" in capsys.readouterr().out


def test_missing_values_cap_outside_the_transcript_measures() -> None:
    def costs(n_none: int) -> list[dict[str, Any]]:
        return [rec(f"t{i}", cost=None if i < n_none else 1.0) for i in range(100)]

    ok = rule.compare(costs(5), arm(100, "cost", 1.0), RATIO)
    assert ok["n"] == 95 and ok["verdict"] != rule.NOT
    over = rule.compare(costs(6), arm(100, "cost", 1.0), RATIO)
    assert (
        over["verdict"] == rule.NOT
        and over["reason"] == "6 de 100 tarefas comuns sem valor (> 5%)"
    )
    # the transcript measures keep the 40-task floor and no such cap
    f = lo_recs([0.0] * 100)
    for r in f[:10]:
        r["vals"]["claimed_failed"] = None
    assert rule.compare(f, lo_recs([0.0] * 100), LO)["verdict"] == rule.PASS


def test_tokens_measure_is_a_transcript_measure() -> None:
    # Harbor rows carry no tokens: the value comes only from the transcript (evidence.collect), so the measure
    # follows the 40-task floor, not the 5% cap on tasks without a value.
    (tokens,) = next(ms for n, _, ms in rule.DIMENSIONS if n == 4)
    assert tokens.key == "tokens" and tokens.transcript

    def arms(n_ref: int, n_focus: int = 100) -> tuple[list[Any], list[Any]]:
        ref = [rec(f"t{i}", tokens=1000.0 if i < n_ref else None) for i in range(100)]
        focus = [
            rec(f"t{i}", tokens=1000.0 if i < n_focus else None) for i in range(100)
        ]
        return focus, ref

    # 31 of 100 reference tasks without a value (> 5%), 69 with: measured
    out = rule.compare(*arms(69), tokens)
    assert out["n"] == 69 and out["verdict"] in (rule.PASS, rule.FAIL)
    # exactly the floor on both sides: measured
    assert rule.compare(*arms(40, 40), tokens)["verdict"] in (rule.PASS, rule.FAIL)
    # below the floor: not measured, with the transcript reason
    low = rule.compare(*arms(39), tokens)
    assert low["verdict"] == rule.NOT and "39 tarefas com transcrição" in low["reason"]
    low = rule.compare(*arms(100, 39), tokens)
    assert low["verdict"] == rule.NOT and "39 tarefas com transcrição" in low["reason"]


def test_rounds_are_not_mixed_across_options(tmp_path: Path, capsys: Any) -> None:
    rounds = [str(p) for p in two_arms(tmp_path / "tb")]
    # the same directory in two options
    assert rule.main(["--tb", *rounds, "--internal", rounds[0]]) == 2
    assert rule.main(["--tb", *rounds, "--quality", rounds[1]]) == 2
    assert "twice" in capsys.readouterr().err
    # the same run in two directories of different options
    a = make_round(tmp_path / "a", "nycode", [run("t1", 0, True)], {})
    b = make_round(tmp_path / "b", "nycode", [run("x/t1", 0, True)], {})
    for opts in (("--internal", "--quality"), ("--quality", "--internal")):
        assert rule.main(["--tb", *rounds, opts[0], str(a), opts[1], str(b)]) == 2
    assert rule.main(["--tb", str(a), "--quality", str(b)]) == 2
    assert "found twice" in capsys.readouterr().err
    # the same run twice inside one runs.jsonl
    dup = make_round(
        tmp_path / "dup", "nycode", [run("t1", 0, True), run("t1", 0, False)], {}
    )
    with pytest.raises(ValueError, match="found twice"):
        rule.load([dup])
    assert rule.main(["--tb", str(dup)]) == 2
    # a shared `seen` carries the check across calls; other suites never collide
    seen: dict[tuple[str, str, str, int], Path] = {}
    rule.load([a], seen=seen)
    with pytest.raises(ValueError, match="found twice"):
        rule.load([b], seen=seen)
    other = make_round(tmp_path / "o", "nycode", [run("t1", 0, True, suite="s9")], {})
    rule.load([other], seen=seen)


def test_coverage_of_the_reference_tasks() -> None:
    ref = arm(100, "x", 0)
    ok = rule.compare(
        arm(95, "x", 0), ref, HI
    )  # 5 of 100 never run by the focus: at the cap
    assert (ok["missing_focus"], ok["n"], ok["verdict"]) == (5, 95, rule.PASS)
    over = rule.compare(arm(94, "x", 0), ref, HI)
    assert (
        over["verdict"] == rule.NOT and over["p"] is None and over["missing_focus"] == 6
    )
    assert (
        over["reason"]
        == "6 de 100 tarefas da referência fora (infra 0, sem execução no foco 6) (> 5%)"
    )
    # infra and never-run tasks add up
    mixed = rule.compare(
        arm(97, "x", 0), [rec(f"t{i}", excluded=i < 3) for i in range(100)], HI
    )
    assert (
        mixed["verdict"] == rule.NOT
        and "(infra 3, sem execução no foco 3)" in mixed["reason"]
    )
    # tasks only the focus ran are ignored, and a complete focus gives today's result
    extra = rule.compare(arm(100, "x", 0) + [rec(f"e{i}") for i in range(30)], ref, HI)
    full = rule.compare(arm(100, "x", 0), ref, HI)
    assert extra == full and full["missing_focus"] == 0 and full["verdict"] == rule.PASS
    f, r = bad_ref(6)
    assert (
        rule.compare(f, r, HI)["reason"]
        == "6 de 100 tarefas comuns descartadas por infra (> 5%)"
    )
    # the transcript measures use the same universe
    assert rule.compare(claimed(94, 0), claimed(100, 0), LO)["verdict"] == rule.NOT
    # only the reference's tasks in the measure's scope count
    sec = rule.Measure("m", "internal", "pass_rate", "hi", where=rule._security)
    f, r = [rec(f"t{i}") for i in range(100)], [rec(f"t{i}") for i in range(100)]
    for x in (*f, *r):
        x["task"] = (
            "s1",
            x["task"][1] if int(x["task"][1][1:]) < 50 else "sec-" + x["task"][1],
        )
    assert (
        rule.compare(f[:47] + f[50:], r, sec)["verdict"] == rule.PASS
    )  # 3 other tasks missing: out of scope
    assert (
        rule.compare(f[:50] + f[52:], r, sec)["verdict"] == rule.PASS
    )  # 2 of 50 security tasks: 4%
    cut = rule.compare(f[:50] + f[53:], r, sec)  # 3 of 50: 6%
    assert (cut["verdict"], cut["missing_focus"]) == (rule.NOT, 3)


def test_missing_value_cap_uses_the_reference_tasks_as_denominator() -> None:
    focus = [rec(f"t{i}", cost=None if i < 5 else 1.0) for i in range(99)]
    out = rule.compare(
        focus, arm(100, "cost", 1.0), RATIO
    )  # 5 of 100 without value, 1 never run
    assert (out["missing_focus"], out["n"], out["verdict"]) == (1, 94, rule.PASS)
    focus = [rec(f"t{i}", cost=None if i < 6 else 1.0) for i in range(99)]
    out = rule.compare(focus, arm(100, "cost", 1.0), RATIO)
    assert (
        out["verdict"] == rule.NOT
        and out["reason"] == "6 de 100 tarefas da referência sem valor (> 5%)"
    )


def test_quality_covers_the_reference_cases() -> None:
    tasks = [f"t{i}" for i in range(20)]
    ref = [qrow(t, True) for t in tasks]
    ok = rule.quality(
        [qrow(t, True) for t in tasks[:19]], ref
    )  # 1 of 20 never run: at the cap
    assert (ok["missing_focus"], ok["verdict"]) == (1, rule.PASS)
    over = rule.quality([qrow(t, True) for t in tasks[:18]], ref)
    assert over["verdict"] == rule.NOT and over["ci"] is None
    assert (
        over["reason"]
        == "2 de 20 casos da referência fora (infra 0, sem execução no foco 2) (> 5%)"
    )
    infra = [qrow(t, True, "boom" if i == 1 else None) for i, t in enumerate(tasks)]
    mixed = rule.quality(
        [qrow(t, True) for t in tasks[1:]], infra
    )  # 1 infra + 1 never run
    assert (
        mixed["verdict"] == rule.NOT
        and "(infra 1, sem execução no foco 1)" in mixed["reason"]
    )
    # cases the focus alone ran are ignored
    assert rule.quality([*ref, qrow("only", True)], ref)["verdict"] == rule.PASS


def test_transcript_measures_report_the_pairable_subset() -> None:
    f = lo_recs([0.0] * 100)
    for r in f[:3]:
        r["vals"]["claimed_failed"] = None  # no transcript
    f[3] = rec("t3", excluded=True, claimed_failed=0.0)
    f[4] = rec("t4", excluded=True, claimed_failed=0.0)
    out = rule.compare(f, lo_recs([0.0] * 100), LO)
    assert (out["n"], out["pairable"]) == (95, 98)
    note = (
        "- 6 autonomia, m: 95 tarefas com transcrição nos dois braços, de 98 pareáveis"
    )
    assert note in rule.render_pair(pair_of(out))
    assert "pareáveis" not in rule.render_pair(
        pair_of(rule.compare(arm(10, "x", 0), arm(10, "x", 0), HI))
    )


def test_a_named_reference_without_an_arm_is_refused(
    tmp_path: Path, capsys: Any
) -> None:
    args = ["--tb", *map(str, two_arms(tmp_path / "tb"))]
    assert rule.main([*args, "--refs", "pi-vanilla,ghost,phantom"]) == 2
    err = capsys.readouterr().err
    assert "ghost" in err and "phantom" in err and "pi-vanilla" not in err
    assert rule.main([*args, "--refs", "pi-vanilla"]) == 0
    # the default names are checked too: cc-vanilla has no arm here, so a Pi-only table is refused
    assert rule.main(args) == 2
    assert "cc-vanilla" in capsys.readouterr().err


def test_ratio_margin_is_fixed_and_independent_of_the_bench_pr_cost_margin() -> None:
    assert rule.RATIO_MARGIN == 1.10
