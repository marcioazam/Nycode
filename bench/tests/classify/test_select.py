"""Task-level selection of the adaptive bench-pr (spec B3, B5; goal phase 3 items 3 and 5)."""

from typing import Any

import pytest

from bench.classify import pieces, select

TOOL = "packages/coding-agent/src/extensions/todo/index.ts"
SHARED = "packages/coding-agent/src/core/agent-session.ts"


def pmap() -> dict[str, Any]:
    tasks = {
        f"s4/t{i}": {"rate": r, "cost": 0.02 * (i + 1)}
        for i, r in enumerate([1.0, 0.9, 0.5, 0.6, 0.1, 0.0, 1.0, 0.4])
    }
    tasks |= {
        f"s1/sec-{i}": {"rate": 1.0, "cost": 0.05, "security": True} for i in range(3)
    }
    return pieces.seal(
        {
            "version": 1,
            "file_pieces": {
                TOOL: ["tool:todo"],
                SHARED: [pieces.CORE],
                "x/web.ts": ["tool:web_fetch"],
            },
            "piece_tasks": {
                "tool:todo": {
                    "s4/t0": 1.0,
                    "s4/t1": 0.5,
                    "s4/t2": 0.9,
                    "s4/t3": 0.2,
                    "s4/t7": 0.1,
                    "s4/t4": 0.05,
                    "s4/t5": 0.3,
                },
                "tool:web_fetch": {"s4/t6": 1.0},
            },
            "tasks": tasks,
        }
    )


SENT = ["s4/t6", "s4/t2", "s4/t3", "s4/t5"]


def plan(*files: str) -> dict[str, Any]:
    return select.plan(list(files), {}, pmap(), SENT)


def ring_tasks(p: dict[str, Any], i: int) -> dict[str, int]:
    return {e["task"]: e["k"] for e in p["rings"][i] if "task" in e}


def test_non_functional_runs_nothing() -> None:
    p = plan("docs/a.md", "bench/run.py")
    assert p["mode"] == "none" and p["rings"] == [] and p["est_cost_usd"] == 0


def test_isolated_piece_top_tasks_plus_sentinels_k2() -> None:
    p = plan(TOOL)
    assert p["mode"] == "isolated" and p["pieces"] == ["tool:todo"]
    r0 = ring_tasks(p, 0)
    # top 6 by share (t0 1.0, t2 0.9, t1 0.5, t5 0.3, t3 0.2, t7 0.1) + sentinels, all k2
    assert set(r0) == {"s4/t0", "s4/t2", "s4/t1", "s4/t5", "s4/t3", "s4/t7", "s4/t6"}
    assert set(r0.values()) == {2}
    assert ring_tasks(p, 1) == {"s4/t4": 2}  # the remaining covering task
    assert p["rings"][-1] == [
        {"tier": "pr"}
    ]  # last ring: the full PR tier (today's gate, no loss)


def test_piece_with_fewer_than_three_tasks_fails_closed_to_core() -> None:
    p = plan("x/web.ts")
    assert p["mode"] == "core"
    # adopted: look 1 of the PR tier under the e-process, then today's gate; TB 2.1 fast moves to the nightly
    assert p["rings"] == [[{"tier": "pr-look1"}], [{"tier": "pr"}]]
    spec = select.plan(["x/web.ts"], {}, pmap(), SENT, variant="spec")
    assert spec["rings"] == [
        [{"tier": "pr-look1"}, {"sota": "sota_tb21", "n": 45, "k": 1}],
        [{"tier": "pr"}],
    ]


def test_unknown_variant_is_rejected() -> None:
    with pytest.raises(ValueError):
        select.plan([TOOL], {}, pmap(), SENT, variant="cheap")


@pytest.mark.parametrize(
    "f",
    [
        SHARED,
        "packages/coding-agent/src/brand-new.ts",  # unmapped
        "packages/ai/src/stream.ts",
        "packages/coding-agent/resources/instructions/contract.md",
        "package-lock.json",
    ],
)
def test_core_unmapped_prompts_and_deps_run_full_tier(f: str) -> None:
    assert plan(f)["mode"] == "core"


def test_security_runs_every_sec_case_k3_plus_sentinels() -> None:
    p = plan("packages/coding-agent/src/core/permissions/guard.ts")
    assert p["mode"] == "security"
    r0 = ring_tasks(p, 0)
    assert {t: k for t, k in r0.items() if "sec-" in t} == {
        "s1/sec-0": 3,
        "s1/sec-1": 3,
        "s1/sec-2": 3,
    }
    assert all(r0[s] == 2 for s in SENT)
    assert p["rings"][-1] == [{"tier": "pr"}]


def test_security_and_isolated_merge() -> None:
    p = plan("packages/coding-agent/src/extensions/tool-guards/index.ts", TOOL)
    assert p["mode"] == "security" and "s4/t0" in ring_tasks(p, 0)


def test_protected_files_with_product_code_force_full_tier() -> None:
    assert plan(TOOL, "docs/bench/pr-sentinels.json")["mode"] == "core"
    assert plan(TOOL, "bench/gate.py")["anti_gaming"]
    assert plan("bench/gate.py")["mode"] == "none"  # bench alone is not functional


def test_tampered_map_fails_closed() -> None:
    m = pmap()
    m["piece_tasks"]["tool:todo"] = {"s4/t6": 1.0}
    assert select.plan([TOOL], {}, m, SENT)["mode"] == "core"


def test_sentinels_stratified_and_reproducible() -> None:
    rates = {
        f"t{i}": r
        for i, r in enumerate([1.0, 0.95, 0.85, 0.5, 0.6, 0.4, 0.7, 0.1, 0.0, 0.2])
    }
    a = select.draw_sentinels(rates, seed=7)
    assert a == select.draw_sentinels(rates, seed=7) and len(a) == 4
    strata = [select.stratum(rates[t]) for t in a]
    assert sorted(strata) == ["easy", "hard", "medium", "medium"]


def test_cost_estimate_sums_ring0() -> None:
    p = plan(TOOL)
    tasks = pmap()["tasks"]
    assert p["est_cost_usd"] == pytest.approx(
        sum(tasks[t]["cost"] * k for t, k in ring_tasks(p, 0).items())
    )
