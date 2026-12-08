import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

import tb21_tables as tt


def _run(task: str, passed: bool, cost: float, error: object = None) -> tt.Run:
    return {
        "task_id": f"terminal-bench/{task}",
        "passed": passed,
        "cost_usd": cost,
        "wall_s": 10.0,
        "error": error,
    }


def test_agent_timeout_is_a_failure_but_verifier_timeout_is_infra() -> None:
    assert not tt.is_infra(_run("a", False, 1, {"exception_type": "AgentTimeoutError"}))
    assert tt.is_infra(_run("a", False, 1, {"exception_type": "VerifierTimeoutError"}))
    assert not tt.is_infra(_run("a", True, 1))


def test_tables_pair_only_tasks_cc_ran() -> None:
    pi = [_run("a", True, 1.0), _run("a", False, 1.0), _run("b", True, 2.0)]
    cc = [_run("a", True, 4.0)]
    t = tt.tables(pi, cc, {"a": "games"})
    assert t["overall"]["passed"] == 2 and t["overall"]["pass_k"] == 0.5
    assert t["categories"]["games"]["runs"] == 2 and t["categories"]["?"]["runs"] == 1
    assert t["paired_cc"] == {
        "tasks": 1,
        "pass_diff_mean": -0.5,
        "cost_ratio_pi_over_cc": 0.5,
    }
    md = tt.render(t)
    assert "| b | ? | 1/1 |" in md and "pendente: CC não terminou" in md
