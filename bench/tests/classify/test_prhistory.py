"""Adaptive bench-pr: replay over stored rounds, the CLI and the versioned map (spec B2, B5, B7; goal phase 3)."""

import argparse
import json
import subprocess
from pathlib import Path
from typing import Any

import pytest

from bench import gate
from bench.classify import pieces, prhistory, select
from bench.classify import prcli as adaptive

REPO = Path(__file__).resolve().parents[3]


def runs(
    task: str, outcomes: list[bool], cost: float = 0.1, sec: bool = False
) -> list[dict[str, Any]]:
    s, t = task.split("/")
    return [{"suite": s, "task_id": t, "rep": i, "passed": p, "cost_usd": cost, "security": sec, "error": None}
            for i, p in enumerate(outcomes)]  # fmt: skip


BASE = [r for i in range(20) for r in runs(f"s4/t{i}", [True] * 12)]


def stored_round(
    tmp: Path, verdict: str, outcome: bool = True, cost: float = 0.1, ext: int = 0
) -> Path:
    d = tmp / f"round-{verdict}-{outcome}-{cost}"
    d.mkdir()
    look1 = [r for i in range(20) for r in runs(f"s4/t{i}", [outcome], cost)]
    (d / "runs.jsonl").write_text("".join(json.dumps(r) + "\n" for r in look1))
    later = [r | {"rep": 1} for r in look1[:ext]]
    (d / "runs.ext.jsonl").write_text("".join(json.dumps(r) + "\n" for r in later))
    (d / "verdict.json").write_text(json.dumps({"verdict": verdict}))
    return d


CORE = {"mode": "core", "rings": [[{"tier": "pr-look1"}], [{"tier": "pr"}]]}


def test_core_round_decided_at_look_one_saves_the_later_looks(tmp_path: Path) -> None:
    d = stored_round(tmp_path, "PASS", ext=20)
    look1 = d / "runs.jsonl"
    look1.write_text(
        look1.read_text() * 3
    )  # a full look 1 (60 runs): enough evidence to decide at ring 0
    r = prhistory.replay(d, BASE, CORE, n_population=20)
    assert r["decision"] == "PASS" and r["decided_by"] == "adaptive" and r["ring"] == 0
    assert r["today_cost_usd"] == pytest.approx(8.0) and r["cost_usd"] == pytest.approx(
        6.0
    )


def test_core_regression_is_caught_and_never_passes(tmp_path: Path) -> None:
    r = prhistory.replay(
        stored_round(tmp_path, "FAIL", outcome=False), BASE, CORE, n_population=20
    )
    assert r["decision"] == "FAIL" and r["caught"] is True and not r["false_alarm"]
    r = prhistory.replay(
        stored_round(tmp_path, "FAIL", cost=0.5), BASE, CORE, n_population=20
    )
    assert r["decision"] == "FAIL" and r["caught"] is True  # cost blow-up


def test_undecided_and_not_comparable_rounds_keep_todays_verdict(
    tmp_path: Path,
) -> None:
    d = stored_round(tmp_path, "NOT_COMPARABLE")
    assert prhistory.replay(d, BASE, CORE, 20)["decided_by"] == "today"
    few = [r for i in range(3) for r in runs(f"s4/t{i}", [True] * 12)]
    r = prhistory.replay(
        stored_round(tmp_path, "PASS", ext=20), few, CORE, n_population=20
    )
    assert r["decided_by"] == "today" and r["cost_usd"] == pytest.approx(4.0)


def test_isolated_rings_short_of_stored_reps_hand_off_with_ring_cost_on_top(
    tmp_path: Path,
) -> None:
    d = stored_round(tmp_path, "PASS")
    plan = {
        "mode": "isolated",
        "rings": [[{"task": "s4/t0", "k": 2}], [{"tier": "pr"}]],
    }
    r = prhistory.replay(d, BASE, plan, n_population=20)
    assert (
        r["short_data"]
        and r["decided_by"] == "today"
        and r["cost_usd"] == pytest.approx(2.1)
    )


def test_spec_variant_prices_tb21_fast(tmp_path: Path) -> None:
    plan = {
        "mode": "core",
        "rings": [[{"tier": "pr-look1"}, dict(select.TB21_FAST)], [{"tier": "pr"}]],
    }
    r = prhistory.replay(stored_round(tmp_path, "PASS"), BASE, plan, n_population=20)
    assert r["cost_usd"] == pytest.approx(2.0 + 45 * prhistory.TB21_EST_USD)


def test_non_functional_plan_costs_nothing(tmp_path: Path) -> None:
    r = prhistory.replay(
        stored_round(tmp_path, "PASS"), BASE, {"mode": "none", "rings": []}, 20
    )
    assert r["cost_usd"] == 0 and r["saving_usd"] == pytest.approx(2.0)
    s = prhistory.summarize(
        [r, prhistory.replay(stored_round(tmp_path, "FAIL", False), BASE, CORE, 20)]
    )
    assert s == {"rounds": 2, "today_usd": 4.0, "adaptive_usd": 2.0, "regressions": 1, "caught": 1, "false_alarms": 0, "decided_early": 1}  # fmt: skip


def test_git_helpers_read_this_repository() -> None:
    files, changes = prhistory.pr_diff(REPO, "HEAD", main="HEAD~1")
    assert isinstance(files, list) and isinstance(changes, dict)
    assert len(prhistory.base_at(REPO, "2026-12-03T00:00:00+00:00")) > 100
    with pytest.raises(ValueError):
        prhistory.base_at(REPO, "2000-01-01")


def test_github_fallback_reads_every_page(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[list[str]] = []

    def fake(cmd: list[str], **_: Any) -> subprocess.CompletedProcess[str]:
        calls.append(cmd)
        out = "428\n" if cmd[:3] == ["gh", "pr", "list"] else "a.ts\nb.md\n"
        return subprocess.CompletedProcess(cmd, 0, out, "")

    monkeypatch.setattr("subprocess.run", fake)
    assert prhistory.pr_files_gh("53b614262") == ["a.ts", "b.md"]
    assert "--paginate" in calls[1] and calls[1][3].endswith("/pulls/428/files")


def test_replay_rounds_skips_unreadable_heads_and_runs_both_variants(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:  # fmt: skip
    d = stored_round(tmp_path, "PASS")
    (d / "runs.jsonl").write_text(
        (d / "runs.jsonl").read_text() * 3
    )  # a full look 1 (>= MIN_LOOK1 runs)
    monkeypatch.setattr(
        prhistory, "pr_diff", lambda repo, head: (["packages/ai/src/x.ts"], {})
    )
    monkeypatch.setattr(prhistory, "base_at", lambda repo, when: BASE)
    pmap = pieces.seal(
        {"file_pieces": {}, "piece_tasks": {}, "tasks": {}, "n_population": 20}
    )
    (row,) = prhistory.replay_rounds(REPO, [d, tmp_path / "missing"], pmap, [])
    assert row["adopted"]["mode"] == "core" and set(select.VARIANTS) <= set(row)

    def broken(repo: Path, head: str) -> Any:
        raise subprocess.CalledProcessError(128, "git")

    monkeypatch.setattr(prhistory, "pr_diff", broken)
    monkeypatch.setattr(
        prhistory,
        "pr_files_gh",
        lambda head: (_ for _ in ()).throw(ValueError("0 PRs found")),
    )
    (row,) = prhistory.replay_rounds(REPO, [d], pmap, [])
    assert row["skipped"] == "0 PRs found"
    monkeypatch.setattr(prhistory, "pr_files_gh", lambda head: ["packages/ai/src/x.ts"])
    monkeypatch.setattr(
        prhistory,
        "base_at",
        lambda repo, when: (_ for _ in ()).throw(ValueError("no base")),
    )
    assert "skipped" in prhistory.replay_rounds(REPO, [d], pmap, [])[0]
    (row,) = prhistory.replay_rounds(REPO, [d], pmap, [], legacy_base=BASE)
    assert row["base"] == "legacy" and row["diff"] == "github"


# ---------------------------------------------------------------------------------------------- versioned map


def test_versioned_map_and_sentinels_are_sealed() -> None:
    pmap = json.loads((REPO / adaptive.MAP).read_text())
    sent = json.loads((REPO / adaptive.SENTINELS).read_text())
    assert pieces.verify(pmap) and pieces.verify(sent)
    assert len(sent["sentinels"]) == 4 and set(sent["sentinels"]) <= set(pmap["tasks"])
    assert pmap["n_population"] == len(pmap["tasks"])


def test_every_piece_has_a_task_or_is_a_reviewed_known_gap() -> None:
    """A new piece (extension tool, skill, agent) with no covering task fails here: add a task that exercises it,
    rerun `bench.cli pieces-map`, or record it under known_uncovered in review (it then always runs as core)."""
    pmap = json.loads((REPO / adaptive.MAP).read_text())
    new = sorted(
        set(pieces.uncovered(pieces.owners(REPO), pmap["piece_tasks"]))
        - set(pmap["known_uncovered"])
    )
    assert new == [], f"pieces without a covering task: {new}"


# ------------------------------------------------------------------------------------------------------ CLI


def args(tmp: Path, **kw: Any) -> argparse.Namespace:
    d = {"repo": REPO, "main": "HEAD~1", "head": "HEAD", "variant": "adopted", "base": tmp / "base", "out": tmp / "out",
         "model": "m", "budget_usd": 5.0, "jobs": 1}  # fmt: skip
    return argparse.Namespace(**(d | kw))


def test_ring_runner_groups_tasks_by_suite_and_k(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    seen: list[tuple[Path, list[str]]] = []

    def fake_run(
        a: argparse.Namespace, out: Path, extra: list[str]
    ) -> list[dict[str, Any]]:
        seen.append((out, extra))
        return []

    monkeypatch.setattr(adaptive, "_bench_run", fake_run)
    rr = adaptive.ring_runner(args(tmp_path))
    rr(
        0,
        [
            {"task": "s4/b", "k": 2},
            {"task": "s4/a", "k": 2},
            {"task": "s1/sec", "k": 3},
            {"tier": "pr-look1"},
        ],
    )
    assert seen[0] == (tmp_path / "out", [])
    assert seen[1] == (
        tmp_path / "out/adaptive/r0-s1-k3",
        ["--suites", "s1", "--tasks", "sec", "--k", "3"],
    )
    assert seen[2][1] == ["--suites", "s4", "--tasks", "a,b", "--k", "2"]
    with pytest.raises(ValueError):
        rr(1, [dict(select.TB21_FAST)])


@pytest.mark.parametrize(
    ("outcome", "cost", "rc"),
    [(True, 0.1, 0), (False, 0.1, 1), (True, 0.13, adaptive.HANDOFF)],
)
def test_pr_adaptive_exit_codes(tmp_path: Path, monkeypatch: pytest.MonkeyPatch, outcome: bool, cost: float, rc: int) -> None:  # fmt: skip
    monkeypatch.setattr(adaptive, "_plan", lambda a: dict(CORE))
    monkeypatch.setattr(gate, "load_round", lambda d: (BASE, {"model": "m"}))
    look1 = [r for i in range(20) for r in runs(f"s4/t{i}", [outcome] * 2, cost)]
    monkeypatch.setattr(adaptive, "_bench_run", lambda a, out, extra: look1)
    # budget above 40 runs at the dearest cost (0.13): the case tests the cost limit (1.25), not the budget stop
    assert adaptive.cmd_pr_adaptive(args(tmp_path, budget_usd=10.0)) == rc
    if rc != adaptive.HANDOFF:
        v = json.loads((tmp_path / "out/verdict.json").read_text())
        assert v["verdict"] == ("PASS" if rc == 0 else "FAIL") and v["adaptive"] is True


@pytest.mark.parametrize(("effort", "rc"), [("high", 4), ("medium", 0)])
def test_pr_adaptive_compares_effort_like_the_gate(tmp_path: Path, monkeypatch: pytest.MonkeyPatch, effort: str, rc: int) -> None:  # fmt: skip
    """A ring round at another effort than the base is NOT_COMPARABLE; a base without `effort` counts as medium."""
    monkeypatch.setattr(adaptive, "_plan", lambda a: dict(CORE))
    monkeypatch.setattr(gate, "load_round", lambda d: (BASE, {"model": "m"}))
    look1 = [r for i in range(20) for r in runs(f"s4/t{i}", [True] * 2)]
    monkeypatch.setattr(adaptive, "_bench_run", lambda a, out, extra: look1)
    (tmp_path / "out").mkdir()
    (tmp_path / "out/meta.json").write_text(
        json.dumps({"model": "m", "effort": effort})
    )
    assert adaptive.cmd_pr_adaptive(args(tmp_path)) == rc


def test_pr_adaptive_not_comparable_and_non_functional(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(adaptive, "_plan", lambda a: dict(CORE))
    monkeypatch.setattr(gate, "load_round", lambda d: (BASE, {"model": "base-model"}))
    look1 = [r for i in range(20) for r in runs(f"s4/t{i}", [True] * 2)]
    monkeypatch.setattr(adaptive, "_bench_run", lambda a, out, extra: look1)
    (tmp_path / "out").mkdir()
    (tmp_path / "out/meta.json").write_text(json.dumps({"model": "other"}))
    assert adaptive.cmd_pr_adaptive(args(tmp_path)) == 4
    monkeypatch.setattr(adaptive, "_plan", lambda a: {"mode": "none", "rings": []})
    assert adaptive.cmd_pr_adaptive(args(tmp_path)) == adaptive.HANDOFF


def test_bench_run_raises_on_a_crashed_run(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(
        "subprocess.run",
        lambda cmd, **kw: subprocess.CompletedProcess(cmd, 2),
    )
    with pytest.raises(RuntimeError):
        adaptive._bench_run(args(tmp_path), tmp_path, [])
    monkeypatch.setattr(
        "subprocess.run",
        lambda cmd, **kw: subprocess.CompletedProcess(cmd, 5),
    )
    assert adaptive._bench_run(args(tmp_path), tmp_path, []) == []


def test_pr_plan_and_broken_sentinel_seal_fail_closed(tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]) -> None:  # fmt: skip
    monkeypatch.setattr(
        prhistory, "pr_diff", lambda repo, head, main: (["docs/x.md"], {})
    )
    assert adaptive.cmd_pr_plan(args(tmp_path)) == 0
    assert json.loads(capsys.readouterr().out)["mode"] == "none"
    repo = tmp_path / "repo"
    (repo / "docs/bench").mkdir(parents=True)
    (repo / adaptive.MAP).write_text((REPO / adaptive.MAP).read_text())
    (repo / adaptive.SENTINELS).write_text(json.dumps({"sentinels": [], "sha256": "x"}))
    monkeypatch.setattr(prhistory, "pr_diff", lambda repo, head, main: (["packages/coding-agent/src/extensions/todo/index.ts"], {}))  # fmt: skip
    assert adaptive._plan(args(tmp_path, repo=repo))["mode"] == "core"


def test_pieces_map_builds_seals_and_freezes_sentinels(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    graph = tmp_path / "graph.json"
    graph.write_text(
        json.dumps({"packages/coding-agent/src/extensions/todo/index.ts": []})
    )
    out, sent = tmp_path / "map.json", tmp_path / "sent.json"
    monkeypatch.setattr(
        pieces, "round_fired", lambda r: [("s4/plan-ask-date-format", {"tool:todo"})]
    )
    a = argparse.Namespace(
        repo=REPO,
        graph=graph,
        round=[tmp_path],
        out=out,
        sentinels=sent,
        accept_uncovered=False,
    )
    assert (
        adaptive.cmd_pieces_map(a) == 1
    )  # uncovered pieces that nobody reviewed fail the build
    a.accept_uncovered = True
    assert adaptive.cmd_pieces_map(a) == 0
    doc, s1 = json.loads(out.read_text()), sent.read_text()
    assert pieces.verify(doc) and "tool:todo" not in doc["known_uncovered"]
    assert (
        adaptive.cmd_pieces_map(a) == 0 and sent.read_text() == s1
    )  # sentinels are drawn once


def test_pr_replay_writes_both_variants(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    rows = [
        {
            "sha": "a",
            "adopted": {
                "mode": "core",
                "today": "FAIL",
                "today_cost_usd": 4.0,
                "cost_usd": 2.0,
                "caught": True,
                "decided_by": "adaptive",
            },
            "spec": {
                "mode": "core",
                "today": "FAIL",
                "today_cost_usd": 4.0,
                "cost_usd": 14.6,
                "caught": True,
                "decided_by": "adaptive",
            },
        }
    ]
    monkeypatch.setattr(prhistory, "replay_rounds", lambda *x: rows)
    out = tmp_path / "replay.json"
    legacy = tmp_path / "legacy"
    legacy.mkdir()
    (legacy / "runs.jsonl").write_text("")
    ns = argparse.Namespace(
        repo=REPO, rounds=tmp_path, last=5, out=out, legacy_base=legacy
    )
    assert adaptive.cmd_pr_replay(ns) == 0
    doc = json.loads(out.read_text())
    assert (
        doc["selected"]["adopted"]["adaptive_usd"] == 2.0
        and doc["selected"]["spec"]["adaptive_usd"] == 14.6
    )
