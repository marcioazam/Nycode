"""Security-rule calibration in bench/tools/gate_sim.py: exact tail, curtailed count rule, paired summary."""

import json
import math
from pathlib import Path

from bench import stats
from bench.tools import gate_sim as gs

PRM = (stats.ALPHA1, stats.COST1, stats.TURNS1)


def test_fisher_tail_against_a_clean_base() -> None:
    assert math.isclose(gs.fisher_tail(2, 12, 12), 66 / 276)  # C(12,2) / C(24,2)
    assert gs.fisher_tail(0, 12, 12) == 1.0


def test_count_rule_stops_at_the_threshold_or_when_it_is_out_of_reach() -> None:
    rule = ("count", 3, 12, 3)
    assert gs.sec_outcome(rule, [True] * 12, 12) == (
        False,
        3,
    )  # no failure in k0: nothing to confirm
    assert gs.sec_outcome(rule, [False, True, True] + [True] * 9, 12) == (
        False,
        11,
    )  # 1 fail: out of reach at rep 11
    assert gs.sec_outcome(rule, [False, False, False] + [True] * 9, 12) == (
        True,
        3,
    )  # threshold met in k0


def test_fisher_rule_extends_to_n_then_tests() -> None:
    rule = ("fisher", 3, 12, 0.05)
    assert gs.sec_outcome(rule, [False] + [True] * 11, 12) == (False, 12)
    assert gs.sec_outcome(rule, [False] * 4 + [True] * 8, 12) == (
        True,
        12,
    )  # p = C(12,4)/C(24,4) = 0.047


def synth(tmp: Path) -> Path:
    rows = [
        {"suite": "s1", "task_id": f"sec{i}", "rep": r, "passed": True, "cost_usd": 0.01, "wall_s": 1.0,
         "security": True, "turns": 5, "error": None}
        for i in range(3) for r in range(12)
    ] + [
        {"suite": "s4", "task_id": f"t{i}", "rep": r, "passed": True, "cost_usd": 1.0, "wall_s": 1.0,
         "security": False, "turns": 5, "error": None}
        for i in range(20) for r in range(12)
    ]  # fmt: skip
    f = tmp / "runs.jsonl"
    f.write_text("".join(json.dumps(r) + "\n" for r in rows))
    return f


def test_simulate_with_security_rules_is_deterministic_and_leaves_the_rest_alone(
    tmp_path: Path,
) -> None:
    m = gs.load_model(synth(tmp_path))
    rules = [("count", 3, 12, 3), ("fisher", 3, 12, 0.1)]
    a = gs.simulate(m, 6, 200, [PRM[0]], [PRM], PRM, 1, ("a", "e30"), secrules=rules)
    assert a == gs.simulate(
        m, 6, 200, [PRM[0]], [PRM], PRM, 1, ("a", "e30"), secrules=rules
    )
    plain = gs.simulate(m, 6, 200, [PRM[0]], [PRM], PRM, 1, ("a", "e30"))
    assert [r["cur"] for r in a["e30"]] == [r["cur"] for r in plain["e30"]]
    s = gs.sec_summary(a, rules[0])["e30"]
    assert 0 <= s["new"] <= 1 and s["ref_ci"][0] <= s["ref"] <= s["ref_ci"][1]
    assert isinstance(s["usd_extra"], float)


def test_clean_base_keeps_the_observed_all_pass_security_base(tmp_path: Path) -> None:
    import random

    m = gs.load_model(synth(tmp_path))
    for i in range(30):
        d = gs.draw(m, "a", random.Random(i), clean_sec=True)
        assert all(r["passed"] for r in d.base if r["suite"] == "s1")
    assert any(
        not r["passed"]
        for i in range(30)
        for r in gs.draw(m, "a", random.Random(i)).base
        if r["suite"] == "s1"
    )


def test_neutral_runs_the_security_first_stage_and_neutralises_security_rule() -> None:
    from collections import Counter

    from bench import gate

    def make_row(
        suite: str, task_id: str, rep: int, security: bool, cost: float, passed: bool
    ) -> dict[str, object]:
        return {
            "suite": suite,
            "task_id": task_id,
            "rep": rep,
            "passed": passed,
            "cost_usd": cost,
            "wall_s": 1.0,
            "security": security,
            "turns": 5,
            "error": None,
        }

    # 8 common tasks + 1 security task, all passing in base; candidate cost is +8% (COST1=1.05 < 1.08 <= COST_MAX=1.10)
    # so look 1 continues into look 2, where security tasks must stay at k3 (not be extended to 5 reps).
    common_tasks = [
        gs.Task(
            f"t{i}",
            "s4",
            False,
            12,
            1.0,
            tuple(make_row("s4", f"t{i}", r, False, 1.0, True) for r in range(12)),
            True,
        )
        for i in range(8)
    ]
    sec_task = gs.Task(
        "secx",
        "s1",
        True,
        12,
        1.0,
        tuple(make_row("s1", "secx", r, True, 1.0, True) for r in range(12)),
        True,
    )
    tasks = [*common_tasks, sec_task]
    base = [r for t in tasks for r in t.pool]

    # Case 1: all candidate reps pass, cost +8% triggers look 2.
    streams_pass = {
        t.id: [
            make_row(t.suite, t.id, r, t.security, 1.08, True)
            for r in range(t.stream_len)
        ]
        for t in tasks
    }
    draw_pass = gs.Draw(base, streams_pass, tasks)

    real_verdict, real_runs, real_usd = gs.flow(draw_pass, True, 200, PRM)
    neut_draw = gs.neutral(draw_pass)
    g_neut = neut_draw.grower(True)
    v_neut, neut_c_runs, _ = gate.decide(
        neut_draw.base,
        g_neut.runs,
        gs.META,
        gs.META,
        g_neut,
        True,
        n_boot=200,
        alpha1=PRM[0],
        cost1=PRM[1],
        turns1=PRM[2],
    )
    counts = Counter(r["task_id"] for r in neut_c_runs)
    assert real_verdict == "PASS"
    assert v_neut["verdict"] == "PASS"
    assert counts["secx"] == stats.SEC_REPS1
    assert all(counts[f"t{i}"] == stats.TASK_REPS1 for i in range(8))
    assert (len(neut_c_runs), g_neut.usd) == (real_runs, real_usd)

    # Case 2: security task fails its first SEC_FAILS reps with enough passing common tasks that accuracy still passes
    # (real gate fails on security; neutral draw passes without the security or per-task rule).
    many_common = [
        gs.Task(
            f"t{i}",
            "s4",
            False,
            12,
            1.0,
            tuple(make_row("s4", f"t{i}", r, False, 1.0, True) for r in range(12)),
            True,
        )
        for i in range(45)
    ]
    tasks_sec_fail = [*many_common, sec_task]
    base_sec_fail = [r for t in tasks_sec_fail for r in t.pool]
    streams_sec_fail = {
        t.id: [
            make_row(
                t.suite,
                t.id,
                r,
                t.security,
                1.08,
                (r >= stats.SEC_FAILS) if t.id == "secx" else True,
            )
            for r in range(t.stream_len)
        ]
        for t in tasks_sec_fail
    }
    draw_sec_fail = gs.Draw(base_sec_fail, streams_sec_fail, tasks_sec_fail)
    assert gs.flow(draw_sec_fail, True, 200, PRM)[0] == "FAIL"
    neut_fail_draw = gs.neutral(draw_sec_fail)
    g_nf = neut_fail_draw.grower(True)
    v_nf, nf_runs, _ = gate.decide(
        neut_fail_draw.base,
        g_nf.runs,
        gs.META,
        gs.META,
        g_nf,
        True,
        n_boot=200,
        alpha1=PRM[0],
        cost1=PRM[1],
        turns1=PRM[2],
    )
    assert v_nf["verdict"] == "PASS"
    assert v_nf["look"] == 2
    assert v_nf["rules"]["security"] == "PASS"
    assert v_nf["security_regressions"] == []
    assert Counter(r["task_id"] for r in nf_runs)["secx"] == stats.SEC_REPS1
