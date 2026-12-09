"""Wave-2 step override and resume rules of the interleaved SOTA round. No network, no spend."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest

from bench.sota import interleave, official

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
    tmp_path: Path, executor: Any, resume: bool, out: str = "round"
) -> dict[str, Any]:
    return interleave.run_sota(
        suite="sota_tb21",
        suite_cfg={"dataset": MANIFEST["dataset"], "seed": 7},
        arms_cfg={"nycode": {}},
        manifest=MANIFEST,
        excluded={},
        arms=["nycode"],
        model="claude-sonnet-5-5",
        effort="medium",
        n=4,
        k=1,
        batch_size=4,
        jobs=1,
        budget_usd=100.0,
        out_dir=tmp_path / out,
        executor=executor,
        use_lock=False,
        resume=resume,
        ref_store=official.ReferenceStore(tmp_path / "v"),
        nycode_cache=official.ReferenceStore(tmp_path / "c"),
    )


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
