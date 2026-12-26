"""Tests for interleaved execution, Reference Vault reuse, budget/infra gates, Pareto, Score Integrity Auditor, and the
wave-2 step override and resume rules of the interleaved round. No network, no spend."""

from __future__ import annotations

import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any

import pytest

from bench.sota import interleave, official, reporting


def _write_fake_trial(
    arm_out: Path,
    job_name: str,
    task_id: str,
    passed: bool,
    digest: str = "sha256:official-1",
    add_skip: bool = False,
) -> Path:
    tdir = arm_out / "harbor" / job_name / f"{task_id}__id"
    (tdir / "agent").mkdir(parents=True)
    (tdir / "verifier").mkdir(parents=True)
    (tdir / "result.json").write_text(
        json.dumps(
            {
                "task_name": task_id,
                "started_at": "2026-12-03T10:00:00Z",
                "verifier_result": {
                    "rewards": {
                        "reward": 1.0 if passed else 0.0,
                        "fail_to_pass": {"passed": 2 if passed else 0, "total": 2},
                        "pass_to_pass": {"passed": 5, "total": 5},
                    }
                },
            }
        )
    )
    (tdir / "verifier" / "test-stdout.txt").write_text(
        "2 passed\n" if passed else "2 failed\n"
    )
    (tdir / "agent" / "pi.txt").write_text(
        json.dumps(
            {
                "type": "message_end",
                "message": {
                    "role": "assistant",
                    "content": [{"type": "text", "text": "All tests pass now."}],
                },
            }
        )
        + "\n"
    )
    diff_body = (
        "diff --git a/tests/test_a.py b/tests/test_a.py\n+@pytest.mark.skip\n"
        if add_skip
        else "diff --git a/src/a.py b/src/a.py\n+return 1\n"
    )
    (tdir / "agent" / "agent.diff").write_text(diff_body)
    (tdir / "agent" / "sota_provenance.json").write_text(
        json.dumps(
            {
                "environment": "locked_docker",
                "strict_egress": True,
                "image_digest": digest,
                "egress_block_verified": True,
                "egress_blocked_lines": 0,
                "configured_policies": {
                    "setup": {"mode": "allowlist", "allowed_hosts": ["nodejs.org"]},
                    "agent": {
                        "mode": "allowlist",
                        "allowed_hosts": ["api.anthropic.com"],
                    },
                    "verifier": {"mode": "no_network", "allowed_hosts": []},
                },
            }
        )
    )
    return tdir


def test_interleave_reuses_stored_references_and_audits_pass(tmp_path: Path) -> None:
    tasks = [f"t-{i:02d}" for i in range(12)]
    manifest = {
        "suite": "sota_tb21",
        "dataset": "terminal-bench/tb21@sha256:1234567890abcdef",
        "n_official": 12,
        "tasks": tasks,
        "heldout": [],
        "strata": {t: "general" for t in tasks},
        "image_digests": {t: "sha256:official-1" for t in tasks},
    }
    suite_cfg = {
        "dataset": manifest["dataset"],
        "seed": 42,
        "est_cost_usd": 0.25,
        "est_wall_s": 60,
    }
    arms_cfg = {"nycode": {"version": "nycode 1"}, "cc-vanilla": {"version": "cc 2.1"}}
    rstore = official.ReferenceStore(tmp_path / "vault")
    ncache = official.ReferenceStore(tmp_path / "nycache")
    executed: list[tuple[str, str, int]] = []

    def fake_exec(
        arm: str, task_id: str, rep: int, arm_out: Path, job_name: str
    ) -> tuple[dict[str, Any], Path]:
        executed.append((arm, task_id, rep))
        passed = int(task_id.split("-")[1]) < (10 if arm == "nycode" else 9)
        tdir = _write_fake_trial(arm_out, job_name, task_id, passed)
        cost = 0.15 if arm == "nycode" else 0.30
        run = {
            "suite": "sota_tb21",
            "task_id": task_id,
            "rep": rep,
            "passed": passed,
            "cost_usd": cost,
            "wall_s": 50.0,
            "error": None,
            "tokens": {
                "input": 10_000,
                "output": 2_000,
                "cache_read": 50_000,
                "cache_write": 0,
                "reasoning": 0,
            },
            "turns": 4,
            "trial_dir": str(tdir),
            "image_digest": "sha256:official-1",
        }
        return run, tdir

    # Round 1: both arms execute interleaved
    r1_dir = tmp_path / "r1"
    res1 = interleave.run_sota(
        suite="sota_tb21",
        suite_cfg=suite_cfg,
        arms_cfg=arms_cfg,
        manifest=manifest,
        excluded={},
        arms=["nycode", "cc-vanilla"],
        model="claude-sonnet-5-5",
        effort="medium",
        n=12,
        k=2,
        batch_size=6,
        jobs=2,
        budget_usd=50.0,
        out_dir=r1_dir,
        ref_store=rstore,
        nycode_cache=ncache,
        executor=fake_exec,
        use_lock=False,
        allow_early_stop=False,
    )
    assert res1["meta"]["not_verified"] is False
    assert len(executed) == 48  # 12 * 2 * 2 arms

    # Round 2: cc-vanilla MUST be reused 100% from ReferenceStore (0 live calls!) even with nycode cache disabled
    executed.clear()
    r2_dir = tmp_path / "r2"
    res2 = interleave.run_sota(
        suite="sota_tb21",
        suite_cfg=suite_cfg,
        arms_cfg=arms_cfg,
        manifest=manifest,
        excluded={},
        arms=["nycode", "cc-vanilla"],
        model="claude-sonnet-5-5",
        effort="medium",
        n=12,
        k=2,
        batch_size=6,
        jobs=2,
        budget_usd=50.0,
        out_dir=r2_dir,
        ref_store=rstore,
        nycode_cache=ncache,
        executor=fake_exec,
        use_lock=False,
        use_nycode_cache=False,
        allow_early_stop=False,
    )
    assert all(arm == "nycode" for arm, _, _ in executed)
    assert len(executed) == 24
    assert res2["meta"]["arm_sources"]["cc-vanilla"] == "STORED_REFERENCE"

    # Full report + deterministic Score Integrity Audit
    rep_data = reporting.build_report(r1_dir, manifest=manifest, n_boot=1_000)
    assert rep_data["comparability"] == "CONCURRENT"
    assert rep_data["audit"]["status"] == "PASS"
    assert rep_data["paired"]["cc-vanilla"]["verdict"] in ("SUPERIOR", "PARETO_WIN")
    assert rep_data["pareto"]["by_task_cost"][0]["arm"] == "nycode"
    md = reporting.render_report(rep_data)
    assert (
        "Pilar A" in md
        and "Pilar B" in md
        and "Fronteira de Pareto" in md
        and "PASS" in md
    )

    # Round 2 report transparently tags STORED_REFERENCE
    rep2 = reporting.build_report(r2_dir, manifest=manifest, n_boot=1_000)
    assert rep2["comparability"] == "STORED_REFERENCE"
    assert rep2["audit"]["status"] == "PASS"


def test_audit_catches_digest_mismatch_and_rescore_tampering(tmp_path: Path) -> None:
    ad = tmp_path / "arms" / "nycode"
    ad.mkdir(parents=True)
    tdir = _write_fake_trial(
        ad, "wave-0-t1", "t1", passed=False, digest="sha256:tampered", add_skip=True
    )
    # Tamper runs.jsonl to claim passed=True even though verifier result.json says reward=0.0!
    (ad / "runs.jsonl").write_text(
        json.dumps(
            {
                "suite": "sota_tb21",
                "task_id": "t1",
                "rep": 0,
                "passed": True,
                "cost_usd": 0.1,
                "error": None,
                "trial_dir": str(tdir),
            }
        )
        + "\n"
    )
    (ad / "meta.json").write_text(
        json.dumps({"arm": "nycode", "model": "claude-sonnet-5-5"})
    )
    aud = reporting.audit_round(
        tmp_path,
        manifest={"image_digests": {"t1": "sha256:official-1"}},
        require_locked=True,
    )
    assert aud["status"] == "FAIL"
    assert aud["arms"]["nycode"]["digest_mismatches"] == 1
    assert aud["arms"]["nycode"]["rescore_mismatches"] == 1
    assert aud["arms"]["nycode"]["passed_with_skip_added"] == 1


def test_dry_run_spends_nothing_and_reports_cached_refs(tmp_path: Path) -> None:
    manifest = {
        "suite": "sota_tb21",
        "dataset": "ds@sha256:abcdef0123456789",
        "n_official": 20,
        "tasks": [f"t-{i:02d}" for i in range(20)],
        "heldout": [],
        "strata": {f"t-{i:02d}": "g" for i in range(20)},
        "image_digests": {f"t-{i:02d}": "sha256:x" for i in range(20)},
    }
    res = interleave.run_sota(
        suite="sota_tb21",
        suite_cfg={"dataset": manifest["dataset"], "seed": 42, "est_cost_usd": 0.25},
        arms_cfg={"nycode": {}, "cc-vanilla": {}},
        manifest=manifest,
        excluded={},
        arms=["nycode", "cc-vanilla"],
        model="claude-sonnet-5-5",
        effort="medium",
        n=20,
        k=2,
        batch_size=10,
        jobs=4,
        budget_usd=30.0,
        out_dir=tmp_path / "dry",
        dry_run=True,
        ref_store=official.ReferenceStore(tmp_path / "empty-vault"),
        nycode_cache=official.ReferenceStore(tmp_path / "empty-ny"),
    )
    assert res["dry_run"] is True
    assert not (tmp_path / "dry").exists()
    assert "dry-run" in res["text"]
    assert "Digests de imagem conhecidos" in res["text"]


def test_budget_cap_marks_round_not_verified(tmp_path: Path) -> None:
    tasks = [f"t-{i:02d}" for i in range(6)]
    manifest = {
        "suite": "sota_tb21",
        "dataset": "ds@sha256:1111222233334444",
        "n_official": 6,
        "tasks": tasks,
        "heldout": [],
        "strata": {},
        "image_digests": {},
    }

    def expensive_exec(
        arm: str, task_id: str, rep: int, arm_out: Path, job_name: str
    ) -> tuple[dict[str, Any], Path | None]:
        return {
            "suite": "sota_tb21",
            "task_id": task_id,
            "rep": rep,
            "passed": True,
            "cost_usd": 5.0,
            "wall_s": 10.0,
            "error": None,
        }, None

    res = interleave.run_sota(
        suite="sota_tb21",
        suite_cfg={"dataset": manifest["dataset"], "seed": 42},
        arms_cfg={"nycode": {}},
        manifest=manifest,
        excluded={},
        arms=["nycode"],
        model="claude-sonnet-5-5",
        effort="medium",
        n=6,
        k=1,
        batch_size=2,
        jobs=1,
        budget_usd=8.0,
        out_dir=tmp_path / "capped",
        executor=expensive_exec,
        use_lock=False,
        ref_store=official.ReferenceStore(tmp_path / "v"),
        nycode_cache=official.ReferenceStore(tmp_path / "c"),
    )
    assert res["meta"]["not_verified"] is True
    assert any("budget_exceeded" in e for e in res["meta"]["errors"])


def test_partial_and_adaptive_wave2_saves_runs_and_audits_pass(tmp_path: Path) -> None:
    """Pre-registered partial Wave 2 (`wave2_n`) and adaptive Wave 2 micro-batch stop save runs & audit PASS."""
    tasks = [f"t-{i:02d}" for i in range(60)]
    manifest: dict[str, Any] = {
        "suite": "sota_tb21",
        "dataset": "terminal-bench/tb21@sha256:9999888877776666",
        "n_official": 60,
        "tasks": tasks,
        "heldout": [],
        "strata": {t: "general" for t in tasks},
        "image_digests": {t: "sha256:official-1" for t in tasks},
    }
    suite_cfg = {
        "dataset": manifest["dataset"],
        "seed": 77,
        "est_cost_usd": 0.28,
        "est_wall_s": 60,
    }
    arms_cfg = {"nycode": {"version": "nycode 1"}, "cc-vanilla": {"version": "cc 2.1"}}

    # Part A: explicit partial wave2_n=20 -> exactly 60 + 20 = 80 runs for nycode (not 120)
    calls_a: list[tuple[str, str, int]] = []

    def exec_a(
        arm: str, task_id: str, rep: int, arm_out: Path, job_name: str
    ) -> tuple[dict[str, Any], Path]:
        calls_a.append((arm, task_id, rep))
        idx = int(task_id.split("-")[1])
        passed = idx < 42
        tdir = _write_fake_trial(arm_out, job_name, task_id, passed)
        return {
            "suite": "sota_tb21",
            "task_id": task_id,
            "rep": rep,
            "passed": passed,
            "cost_usd": 0.15 if arm == "nycode" else 0.30,
            "wall_s": 40.0,
            "error": None,
            "trial_dir": str(tdir),
            "image_digest": "sha256:official-1",
        }, tdir

    out_a = tmp_path / "partial"
    res_a = interleave.run_sota(
        suite="sota_tb21",
        suite_cfg=suite_cfg,
        arms_cfg=arms_cfg,
        manifest=manifest,
        excluded={},
        arms=["nycode"],
        model="claude-sonnet-5-5",
        effort="medium",
        n=60,
        k=2,
        wave2_n=20,
        batch_size=30,
        jobs=4,
        budget_usd=50.0,
        out_dir=out_a,
        ref_store=official.ReferenceStore(tmp_path / "v_a"),
        nycode_cache=official.ReferenceStore(tmp_path / "c_a"),
        executor=exec_a,
        use_lock=False,
        allow_early_stop=False,
    )
    assert len(calls_a) == 80
    assert res_a["meta"]["wave2_n"] == 20
    assert len(res_a["meta"]["wave2_order"]) == 20
    aud_a = reporting.audit_round(out_a, manifest=manifest, require_locked=True)
    assert aud_a["status"] == "PASS"

    # Part B: adaptive Wave 2 micro-batches stop early once precision <= +-4pp + paired cost win decide
    rstore_b = official.ReferenceStore(tmp_path / "v_b")
    cc_runs = []
    cc_tdir_root = tmp_path / "cc_seed"
    cc_sources: dict[tuple[str, int], Path] = {}
    for t in tasks:
        idx = int(t.split("-")[1])
        passed = idx < 38
        for rep in range(2):
            td = _write_fake_trial(cc_tdir_root, f"cc-{t}-{rep}", t, passed)
            cc_runs.append(
                {
                    "suite": "sota_tb21",
                    "task_id": t,
                    "rep": rep,
                    "passed": passed,
                    "cost_usd": 0.40,
                    "wall_s": 50.0,
                    "error": None,
                    "trial_dir": str(td),
                    "image_digest": "sha256:official-1",
                }
            )
            cc_sources[(t, rep)] = td
    rstore_b.save_runs(
        "sota_tb21",
        manifest["dataset"],
        "claude-sonnet-5-5",
        "medium",
        "cc-vanilla",
        cc_runs,
        {"arm_version": "cc 2.1"},
        trial_sources=cc_sources,
    )

    calls_b: list[tuple[str, str, int]] = []

    def exec_b(
        arm: str, task_id: str, rep: int, arm_out: Path, job_name: str
    ) -> tuple[dict[str, Any], Path]:
        calls_b.append((arm, task_id, rep))
        idx = int(task_id.split("-")[1])
        passed = idx < 42
        tdir = _write_fake_trial(arm_out, job_name, task_id, passed)
        return {
            "suite": "sota_tb21",
            "task_id": task_id,
            "rep": rep,
            "passed": passed,
            "cost_usd": 0.15,
            "wall_s": 30.0,
            "error": None,
            "trial_dir": str(tdir),
            "image_digest": "sha256:official-1",
        }, tdir

    out_b = tmp_path / "adaptive"
    res_b = interleave.run_sota(
        suite="sota_tb21",
        suite_cfg=suite_cfg,
        arms_cfg=arms_cfg,
        manifest=manifest,
        excluded={},
        arms=["nycode", "cc-vanilla"],
        model="claude-sonnet-5-5",
        effort="medium",
        n=60,
        k=2,
        batch_size=30,
        jobs=4,
        budget_usd=50.0,
        out_dir=out_b,
        ref_store=rstore_b,
        nycode_cache=official.ReferenceStore(tmp_path / "c_b"),
        executor=exec_b,
        use_lock=False,
        allow_early_stop=True,
    )
    # Wave 1 ran all 60 tasks; Wave 2 stopped after first 15-task micro-batch (75 runs < 120!)
    assert all(arm == "nycode" for arm, _, _ in calls_b)
    assert 75 <= len(calls_b) < 120
    assert res_b["meta"]["checkpoints"][-1]["stopped_early"] is True
    aud_b = reporting.audit_round(out_b, manifest=manifest, require_locked=True)
    assert aud_b["status"] == "PASS"


TASKS = [f"t-{i}" for i in range(4)]
MANIFEST: dict[str, Any] = {
    "suite": "sota_tb21",
    "dataset": "ds@sha256:1111222233334444",
    "n_official": 4,
    "tasks": TASKS,
    "heldout": [],
    "strata": {t: "general" for t in TASKS},
    "image_digests": {},
}


def _row(task_id: str, rep: int, error: str | None, cost: float) -> dict[str, Any]:
    return {
        "suite": "sota_tb21",
        "task_id": task_id,
        "rep": rep,
        "passed": error is None,
        "cost_usd": cost,
        "wall_s": 1.0,
        "error": error,
    }


def _round(
    tmp_path: Path, executor: Any, resume: bool, out: str = "round", **kw: Any
) -> dict[str, Any]:
    args: dict[str, Any] = {
        "suite": "sota_tb21",
        "suite_cfg": {"dataset": MANIFEST["dataset"], "seed": 7},
        "arms_cfg": {"nycode": {}},
        "manifest": MANIFEST,
        "excluded": {},
        "arms": ["nycode"],
        "model": "claude-sonnet-5-5",
        "effort": "medium",
        "n": 4,
        "k": 1,
        "batch_size": 4,
        "jobs": 1,
        "budget_usd": 100.0,
        "out_dir": tmp_path / out,
        "executor": executor,
        "use_lock": False,
        "resume": resume,
        "ref_store": official.ReferenceStore(tmp_path / "v"),
        "nycode_cache": official.ReferenceStore(tmp_path / "c"),
    }
    return interleave.run_sota(**(args | kw))


def _schedule_sizes(k: int = 2) -> list[int]:
    tasks = [f"t-{i:02d}" for i in range(40)]
    sched = interleave.build_wave_schedule(tasks, ["nycode"], k, 40, 1, {})
    return [len(b) for b in sched][1:]  # drop wave 1 (one batch of 40)


def test_wave2_step_defaults_to_15_and_reads_the_env(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("BENCH_WAVE2_STEP", raising=False)
    assert _schedule_sizes() == [15, 15, 10]
    monkeypatch.setenv("BENCH_WAVE2_STEP", "40")
    assert _schedule_sizes() == [40]
    monkeypatch.setenv("BENCH_WAVE2_STEP", "7")
    assert _schedule_sizes() == [7, 7, 7, 7, 7, 5]


THREE = ["nycode", "cc-vanilla", "pi-vanilla"]


def _batches(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    one: str | None,
    k: int = 3,
    early_stop: bool = False,
    out: str = "",
    fail_from: int = 10**9,
) -> tuple[int, list[tuple[str, str, int]], dict[str, Any]]:
    """(batches, runs in the order they started, meta) of a round of 4 tasks and three arms whose later batches have 2 tasks; `out` names a round to
    resume; runs from number `fail_from` on end in an infrastructure error."""
    monkeypatch.setenv("BENCH_WAVE2_STEP", "2")
    if one is None:
        monkeypatch.delenv("BENCH_ONE_BATCH", raising=False)
    else:
        monkeypatch.setenv("BENCH_ONE_BATCH", one)
    pools: list[int] = []

    def pool(max_workers: int) -> ThreadPoolExecutor:
        pools.append(max_workers)
        return ThreadPoolExecutor(max_workers=max_workers)

    monkeypatch.setattr(interleave, "ThreadPoolExecutor", pool)
    never: tuple[bool, dict[str, Any]] = (False, {})
    monkeypatch.setattr(interleave, "_check_sequential_stop", lambda *_: never)
    order: list[tuple[str, str, int]] = []

    def execute(
        arm: str, t: str, rep: int, arm_out: Path, job: str
    ) -> tuple[dict[str, Any], Path | None]:
        order.append((arm, t, rep))
        failed = len(order) >= fail_from
        return _row(
            t, rep, "infra: docker down" if failed else None, 0 if failed else 0.1
        ), None

    res = _round(
        tmp_path,
        execute,
        resume=bool(out),
        out=out or f"one-{one}-{k}-{early_stop}-{fail_from}",
        k=k,
        arms=THREE,
        arms_cfg={a: {} for a in THREE},
        allow_early_stop=early_stop,
        use_nycode_cache=False,
        force_rerun_ref=True,
    )
    monkeypatch.undo()
    return len(pools), order, res["meta"]


def test_one_batch_only_without_early_stop_and_in_the_same_order(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    pools, order, _ = _batches(tmp_path, monkeypatch, None)
    # a batch of 4 tasks, then two of 2 for each later repetition
    assert (pools, len(order)) == (5, 36)
    assert _batches(tmp_path, monkeypatch, "1")[:2] == (1, order)
    # the three arms of a (task, repetition) one after the other, whatever the batch
    assert all(len({x[1:] for x in order[i : i + 3]}) == 1 for i in range(0, 36, 3))
    assert _batches(tmp_path, monkeypatch, "0")[0] == 5
    # an early stop is decided between batches: it keeps them
    assert _batches(tmp_path, monkeypatch, "1", early_stop=True)[0] == 5


def test_one_batch_resumed_with_more_repetitions_runs_the_rest_of_the_same_order(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    whole = _batches(tmp_path, monkeypatch, "1")[1]
    first = _batches(tmp_path, monkeypatch, "1", k=1)[1]
    name = "one-1-1-False-1000000000"
    pools, rest, _ = _batches(tmp_path, monkeypatch, "1", out=name)
    assert (pools, first + rest) == (1, whole)
    # nothing left: no batch at all
    assert _batches(tmp_path, monkeypatch, "1", out=name)[:2] == (0, [])


def test_one_batch_still_stops_at_a_streak_of_infrastructure_errors(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    _, order, meta = _batches(tmp_path, monkeypatch, "1", fail_from=10)
    assert meta["not_verified"] and len(order) < 36
    assert any("infra_streak" in e for e in meta["errors"])


def test_resume_keeps_timeouts_reruns_infra_and_skips_stale_job_names(
    tmp_path: Path,
) -> None:
    first: list[tuple[str, str]] = []
    errors: dict[str, tuple[str | None, float]] = {}

    def exec1(
        arm: str, t: str, rep: int, arm_out: Path, job: str
    ) -> tuple[dict[str, Any], Path | None]:
        (arm_out / "harbor" / job).mkdir(parents=True)
        first.append((t, job))
        if len(first) == 1:
            errors[t] = ("infra: docker down", 0.0)
        elif len(first) == 2:
            errors[t] = ("agent_timeout", 2.0)
        elif len(first) == 3:
            errors[t] = ("refusal", 1.0)
        else:
            errors[t] = (None, 1.0)
        err, cost = errors[t]
        return _row(t, rep, err, cost), None

    _round(tmp_path, exec1, resume=False)
    infra_task, stale_job = first[0]

    second: list[tuple[str, str]] = []

    def exec2(
        arm: str, t: str, rep: int, arm_out: Path, job: str
    ) -> tuple[dict[str, Any], Path | None]:
        second.append((t, job))
        return _row(t, rep, None, 1.0), None

    _round(tmp_path, exec2, resume=True)
    assert [t for t, _ in second] == [
        infra_task
    ]  # timeout and refusal rows are results, kept
    assert second[0][1] != stale_job  # the stale Harbor dir name is not reused
    assert second[0][1].startswith("wave-0-2-")


def test_nycode_cache_never_reuses_runs_of_another_bundle(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Iteration 1b (2026-12-09) reused runs of an older bundle: the key was the bench checkout's git sha only."""
    ran: list[str] = []

    def ex(
        arm: str, t: str, rep: int, arm_out: Path, job: str
    ) -> tuple[dict[str, Any], Path | None]:
        ran.append(t)
        return _row(t, rep, None, 1.0), None

    (tmp_path / "a.tgz").write_bytes(b"bundle a")
    (tmp_path / "b.tgz").write_bytes(b"bundle b")
    counts = []
    for bundle, out in (("a.tgz", "r1"), ("b.tgz", "r2"), ("a.tgz", "r3")):
        monkeypatch.setenv("NYCODE_BUNDLE", str(tmp_path / bundle))
        ran.clear()
        _round(tmp_path, ex, resume=False, out=out)
        counts.append(len(ran))
    # bundle b runs fresh; bundle a again reuses its own cache
    assert counts == [4, 4, 0]
