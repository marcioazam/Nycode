"""Tests for official validator (nop/oracle), Reference Vault, LockedDockerEnvironment, and evidence multi-rep fix."""

from __future__ import annotations

import asyncio
import contextlib
import importlib
import json
import shutil
import subprocess
import sys
import types
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest

from bench.sota import official
from bench.tests.helpers import BENCH, MP


def test_reference_store_persists_and_reuses_without_rerun(tmp_path: Path) -> None:
    store = official.ReferenceStore(tmp_path / "vault")
    tdir = tmp_path / "src-trial"
    (tdir / "agent").mkdir(parents=True)
    (tdir / "result.json").write_text(
        '{"task_name":"t1","verifier_result":{"rewards":{"reward":1.0}}}'
    )
    (tdir / "agent" / "sota_provenance.json").write_text(
        '{"image_digest":"sha256:abc"}'
    )

    runs = [
        {
            "suite": "sota_tb21",
            "task_id": "t1",
            "rep": 0,
            "passed": True,
            "cost_usd": 0.30,
            "error": None,
        },
        {
            "suite": "sota_tb21",
            "task_id": "t2",
            "rep": 0,
            "passed": False,
            "cost_usd": None,
            "error": "infra: err",
        },
    ]
    store.save_runs(
        "sota_tb21",
        "ds@sha256:1234567890abcdef",
        "claude-sonnet-5-5",
        "medium",
        "cc-vanilla",
        runs,
        {"arm_version": "cc 2.1"},
        trial_sources={("t1", 0): tdir},
    )
    cached, meta = store.load_valid(
        "sota_tb21",
        "ds@sha256:1234567890abcdef",
        "claude-sonnet-5-5",
        "medium",
        "cc-vanilla",
    )
    assert ("t1", 0) in cached
    assert ("t2", 0) not in cached  # errored run never poisons vault
    assert Path(cached[("t1", 0)]["stored_trial_dir"]).is_dir()
    assert meta["stored_valid_runs"] == 1
    assert store.missing_pairs(["t1", "t2"], 2, cached) == [
        ("t2", 0),
        ("t1", 1),
        ("t2", 1),
    ]


def test_pricing_standardized_cost() -> None:
    pricing = official.load_pricing()
    cost = official.standardized_cost_usd(
        {
            "input": 100_000,
            "output": 10_000,
            "cache_read": 500_000,
            "cache_write": 0,
            "reasoning": 5_000,
        },
        pricing,
        "claude-sonnet-5-5",
    )
    # published 2026-12-20: 2 / 10 / 0.10 per MTok; 0.1*2 + 0.01*10 + 0.5*0.1 + 0.005*10 = 0.20 + 0.10 + 0.05 + 0.05
    assert cost == pytest.approx(0.40)


def test_stratified_sample_preserves_proportions() -> None:
    manifest = {
        "tasks": [f"a__r1-{i}" for i in range(20)] + [f"b__r2-{i}" for i in range(10)],
        "heldout": [f"a__r1-{i}" for i in range(6)],
        "n_official": 30,
        "strata": {
            **{f"a__r1-{i}": "a__r1" for i in range(20)},
            **{f"b__r2-{i}": "b__r2" for i in range(10)},
        },
    }
    tasks, smap, totals = official.stratified_sample(manifest, {}, n=15, seed=42)
    assert len(tasks) == 15
    assert sum(1 for t in tasks if smap[t] == "a__r1") == 10
    assert sum(1 for t in tasks if smap[t] == "b__r2") == 5
    assert totals == {"a__r1": 20, "b__r2": 10}


def test_validate_suite_excludes_nop_pass_and_oracle_fail(
    tmp_path: Path, monkeypatch: MP
) -> None:
    def fake_check(
        dataset_ref: str,
        task_id: str,
        agent_name: str,
        out_dir: Path,
        job_name: str,
        env_args: list[str],
        extra_env: dict[str, str],
        timeout_mult: float | None = None,
    ) -> tuple[dict[str, Any] | None, dict[str, Any], str]:
        prov = {"image_digest": f"sha256:dig-{task_id}", "egress_block_verified": True}
        if task_id == "good":
            return {"passed": agent_name == "oracle", "error": None}, prov, ""
        if task_id == "bad-nop":
            return {"passed": True, "error": None}, prov, ""
        return {"passed": False, "error": None}, prov, "assert failed"

    monkeypatch.setattr(official, "_run_harbor_check", fake_check)
    res = official.validate_suite(
        "sota_tb21",
        {"dataset": "ds@sha256:abcd", "seed": 42, "heldout_pct": 0},
        tasks=["good", "bad-nop", "bad-ora"],
        jobs=2,
        out_dir=tmp_path / "val",
    )
    assert res["valid"] == 1
    assert res["excluded"] == 2
    assert "nop_passed" in res["excluded_map"]["bad-nop"]
    assert "oracle_failed" in res["excluded_map"]["bad-ora"]
    assert res["manifest"]["image_digests"]["good"] == "sha256:dig-good"
    assert res["egress_verified_count"] == 3


def test_evidence_harbor_trials_preserves_distinct_reps_when_k_gt_1(
    tmp_path: Path,
) -> None:
    """Regression test: harbor_trials must index by (task, rep) and never overwrite k=3 transcripts."""
    for rep in range(3):
        tdir = tmp_path / "harbor" / f"wave-{rep}-t1" / f"t1__id{rep}"
        (tdir / "agent").mkdir(parents=True)
        (tdir / "verifier").mkdir(parents=True)
        (tdir / "result.json").write_text(
            json.dumps({"task_name": "t1", "started_at": f"2026-12-03T00:0{rep}:00Z"})
        )
        (tdir / "agent" / "pi.txt").write_text(f"rep-{rep}\n")
        (tdir / "verifier" / "test-stdout.txt").write_text(f"ver-{rep}\n")

    trials = official.harbor_trials(tmp_path)
    assert len(trials) == 3
    seen_paths = set()
    for rep in range(3):
        logs = official.trial_logs(
            tmp_path, "nycode", {"suite": "s2", "task_id": "t1", "rep": rep}, trials
        )
        assert logs["events"].read_text().strip() == f"rep-{rep}"
        assert logs["verifier"].read_text().strip() == f"ver-{rep}"
        seen_paths.add(logs["trial"])
    assert len(seen_paths) == 3


# --- LockedDockerEnvironment unit tests (stubbed Harbor classes, zero Docker required) ---


class _FakeNetworkMode:
    PUBLIC = type("M", (), {"value": "public"})()
    NO_NETWORK = type("M", (), {"value": "no_network"})()
    ALLOWLIST = type("M", (), {"value": "allowlist"})()


class _FakePolicy:
    def __init__(
        self, network_mode: Any, allowed_hosts: list[str] | None = None
    ) -> None:
        self.network_mode = network_mode
        self.allowed_hosts = list(allowed_hosts or [])

    def __eq__(self, other: object) -> bool:
        return isinstance(other, _FakePolicy) and (
            self.network_mode == other.network_mode
            and self.allowed_hosts == other.allowed_hosts
        )


class _FakeDockerOptions:
    def __init__(self, **kw: Any) -> None:
        for cls in reversed(type(self).__mro__):
            for k, v in cls.__dict__.items():
                if not k.startswith("_") and not callable(v):
                    setattr(self, k, v)
        for k, v in kw.items():
            setattr(self, k, v)


class _FakeDockerEnv:
    kernel_ok = True

    def __init__(
        self, *, trial_paths: Any, task_env_config: Any, network_policy: Any, **kw: Any
    ) -> None:
        self.trial_paths = trial_paths
        self.task_env_config = task_env_config
        self._network_policy = network_policy
        self._enable_egress_control = self.kernel_ok
        self._use_prebuilt = True
        self._EGRESS_CONTROL_SERVICE_NAME = "sidecar"
        self.applied: list[Any] = []
        self.execs: list[str] = []

    @classmethod
    def parse_options(cls, kwargs: dict[str, Any] | None = None) -> Any:
        return cls.options_model(**(kwargs or {}))  # type: ignore[attr-defined]

    async def start(self, force_build: bool) -> None:
        pass

    async def stop(self, delete: bool) -> None:
        pass

    async def prepare_logs_for_host(self) -> None:
        pass

    async def _apply_network_policy(self, policy: Any) -> None:
        self.applied.append(policy)

    async def _run_docker_compose_command(self, cmd: list[str]) -> Any:
        return types.SimpleNamespace(stdout="gost denied 1.1.1.1:443\n", stderr="")

    async def exec(self, command: str = "", **kw: Any) -> Any:
        self.execs.append(command)
        return types.SimpleNamespace(
            stdout="EGRESS_BLOCKED\n" if "EGRESS_BLOCKED" in command else "NO_GIT\n"
        )

    async def upload_dir(self, source_dir: Any, target_dir: str) -> None:
        pass

    def with_default_user(self, user: Any) -> Any:
        return contextlib.nullcontext()


@pytest.fixture
def locked_mod() -> Iterator[Any]:
    with pytest.MonkeyPatch.context() as mp:
        for n in (
            "harbor",
            "harbor.environments",
            "harbor.environments.docker",
            "harbor.models",
            "harbor.models.task",
        ):
            mp.setitem(sys.modules, n, types.ModuleType(n))
        m_doc = types.ModuleType("harbor.environments.docker.docker")
        m_doc.__dict__.update(
            {"DockerEnvironment": _FakeDockerEnv, "DockerOptions": _FakeDockerOptions}
        )
        m_cfg = types.ModuleType("harbor.models.task.config")
        m_cfg.__dict__.update(
            {"NetworkMode": _FakeNetworkMode, "NetworkPolicy": _FakePolicy}
        )
        mp.setitem(sys.modules, "harbor.environments.docker.docker", m_doc)
        mp.setitem(sys.modules, "harbor.models.task.config", m_cfg)
        mp.syspath_prepend(str(BENCH / "harbor"))
        sys.modules.pop("locked_docker", None)
        yield importlib.import_module("locked_docker")
    sys.modules.pop("locked_docker", None)


def test_locked_docker_fails_closed_without_kernel_support(
    locked_mod: Any, tmp_path: Path, monkeypatch: MP
) -> None:
    monkeypatch.setattr(_FakeDockerEnv, "kernel_ok", False)
    tp = types.SimpleNamespace(agent_dir=tmp_path / "agent")
    cfg = types.SimpleNamespace(docker_image="official/img:v1")
    with pytest.raises(RuntimeError, match="fail-closed"):
        locked_mod.LockedDockerEnvironment(tmp_path, "env", "s1", tp, cfg)


def test_locked_docker_enforces_3_phases_and_writes_provenance(
    locked_mod: Any, tmp_path: Path, monkeypatch: MP
) -> None:
    monkeypatch.setattr(_FakeDockerEnv, "kernel_ok", True)
    monkeypatch.setattr(
        locked_mod,
        "inspect_image_digest",
        lambda ref: {
            "image": ref,
            "repo_digest": f"{ref}@sha256:deadbeef",
            "image_id": "sha256:1234",
        },
    )
    tp = types.SimpleNamespace(agent_dir=tmp_path / "agent")
    cfg = types.SimpleNamespace(docker_image="official/img:v1")
    env = locked_mod.LockedDockerEnvironment(
        tmp_path,
        "env",
        "s1",
        tp,
        cfg,
        setup_allowed_hosts="nodejs.org",
        agent_allowed_hosts="api.anthropic.com",
        verifier_mode="no_network",
        probe_egress_block=True,
    )

    async def scenario() -> None:
        await env.start(False)
        # Setup phase: with_default_user #1 (_prepare)
        with env.with_default_user("agent"):
            await env.exec("install-agent")
        # Agent phase: with_default_user #2 (_execute_agent) switches to agent ALLOWLIST + runs probe
        with env.with_default_user("agent"):
            await env.set_network_policy(
                _FakePolicy(_FakeNetworkMode.PUBLIC)
            )  # clamped!
            await env.exec("run-agent")
        # Verifier phase: upload_dir(/tests) switches to NO_NETWORK
        await env.upload_dir(tmp_path, "/tests")
        await env.stop(True)

    asyncio.run(scenario())
    prov = json.loads((tmp_path / "agent" / "sota_provenance.json").read_text())
    assert prov["image_digest"] == "official/img:v1@sha256:deadbeef"
    assert prov["egress_block_verified"] is True
    assert prov["egress_blocked_lines"] == 1
    phases = [p["phase"] for p in prov["phase_transitions"]]
    assert phases[:3] == ["setup", "agent", "verifier"]
    assert prov["configured_policies"]["agent"]["allowed_hosts"] == [
        "api.anthropic.com"
    ]
    assert prov["configured_policies"]["verifier"]["mode"] == "no_network"


def test_real_harbor_locked_docker_contract(tmp_path: Path) -> None:
    """Verify LockedDockerEnvironment imports and parses options against the Harbor on PATH (runs pin theirs: ADR-0051)."""
    harbor_bin = shutil.which("harbor")
    if harbor_bin is None:
        pytest.skip("harbor not installed")
        return
    first = Path(harbor_bin).read_text(errors="ignore").splitlines()[0]
    interp = first[2:].strip().split()[0] if first.startswith("#!") else sys.executable
    script = tmp_path / "check_locked.py"
    script.write_text(
        "\n".join(
            [
                "import sys",
                f"sys.path.insert(0, {str(BENCH / 'harbor')!r})",
                "from harbor.environments.docker.docker import DockerEnvironment",
                "from harbor.environments.factory import EnvironmentFactory",
                "import locked_docker as ld",
                "assert issubclass(ld.LockedDockerEnvironment, DockerEnvironment)",
                "cls = EnvironmentFactory.get_environment_class(import_path='locked_docker:LockedDockerEnvironment')",
                "assert cls is ld.LockedDockerEnvironment",
                "opts = cls.parse_options({'agent_allowed_hosts': 'api.anthropic.com', 'verifier_mode': 'no_network', 'strict_egress': True, 'probe_egress_block': True})",
                "assert opts.agent_allowed_hosts == 'api.anthropic.com' and opts.strict_egress is True",
            ]
        )
        + "\n"
    )
    proc = subprocess.run(
        [interp, str(script)], capture_output=True, text=True, check=False
    )
    assert proc.returncode == 0, f"STDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}"
