"""Fail-closed Docker environment for SOTA Harbor trials with dynamic 3-phase egress lock.

Subclasses Harbor 0.27.0's DockerEnvironment (`-e locked_docker:LockedDockerEnvironment`):
  1. Forces Harbor's native nftables+gost egress-control sidecar even when task.toml defaults to PUBLIC.
  2. Fails closed if the host kernel lacks egress-control support (never silently falls back to PUBLIC).
  3. Enforces 3 phase network policies:
       - setup    : minimal install allowlist (or NO_NETWORK)
       - agent    : strict ALLOWLIST limited ONLY to the LLM inference host (e.g. api.anthropic.com)
       - verifier : NO_NETWORK by default (offline deterministic grading)
  4. Writes immutable provenance (`agent/sota_provenance.json`): resolved image digest (sha256),
     phase policy transitions, git history hygiene check, optional active egress-block probe result,
     and post-run sidecar egress audit summary.
"""

from __future__ import annotations

import contextlib
import json
import re
import subprocess
from collections.abc import Generator, Sequence
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, cast, override

from harbor.environments.docker.docker import (  # type: ignore[import-not-found]
    DockerEnvironment,
    DockerOptions,
)
from harbor.models.task.config import (  # type: ignore[import-not-found]
    NetworkMode,
    NetworkPolicy,
)

DEFAULT_SETUP_HOSTS = "raw.githubusercontent.com,nodejs.org,registry.npmjs.org"
DEFAULT_AGENT_HOSTS = "api.anthropic.com"
_CUSTOM_OPTION_KEYS = frozenset(
    {
        "setup_allowed_hosts",
        "agent_allowed_hosts",
        "verifier_mode",
        "strict_egress",
        "probe_egress_block",
    }
)
_ALL_OPTION_KEYS = _CUSTOM_OPTION_KEYS | {"keep_containers"}
_BLOCKED_RE = re.compile(
    r"(?:deny|denied|block|blocked|reject|forbidden|refused)", re.IGNORECASE
)


class LockedDockerOptions(DockerOptions):  # type: ignore[misc]
    """Kwargs passed via Harbor `--ek key=value`."""

    setup_allowed_hosts: str = DEFAULT_SETUP_HOSTS
    agent_allowed_hosts: str = DEFAULT_AGENT_HOSTS
    verifier_mode: str = "no_network"
    strict_egress: bool = True
    probe_egress_block: bool = False


def parse_host_policy(spec: str) -> NetworkPolicy:
    """Parse comma-separated host allowlist or 'none'/'no_network' into a Harbor NetworkPolicy."""
    clean = spec.strip()
    if not clean or clean.lower() in ("none", "no_network", "offline"):
        return NetworkPolicy(network_mode=NetworkMode.NO_NETWORK, allowed_hosts=[])
    if clean.lower().startswith("allowlist:"):
        clean = clean.split(":", 1)[1].strip()
    hosts = [h.strip() for h in clean.split(",") if h.strip()]
    if not hosts:
        return NetworkPolicy(network_mode=NetworkMode.NO_NETWORK, allowed_hosts=[])
    return NetworkPolicy(network_mode=NetworkMode.ALLOWLIST, allowed_hosts=hosts)


def inspect_image_digest(image_ref: str) -> dict[str, str | None]:
    """Query host Docker daemon for immutable RepoDigest and image ID (best-effort)."""
    if not image_ref:
        return {"image": None, "repo_digest": None, "image_id": None}
    try:
        proc = subprocess.run(
            [
                "docker",
                "image",
                "inspect",
                "--format",
                "{{json .RepoDigests}}|{{.Id}}",
                image_ref,
            ],
            capture_output=True,
            text=True,
            timeout=15,
            check=False,
        )
        if proc.returncode != 0 or "|" not in proc.stdout:
            return {"image": image_ref, "repo_digest": None, "image_id": None}
        raw_digests, img_id = proc.stdout.strip().split("|", 1)
        digests = json.loads(raw_digests) if raw_digests else []
        repo_digest = str(digests[0]) if isinstance(digests, list) and digests else None
        return {
            "image": image_ref,
            "repo_digest": repo_digest,
            "image_id": img_id.strip() or None,
        }
    except (OSError, ValueError, subprocess.TimeoutExpired):
        return {"image": image_ref, "repo_digest": None, "image_id": None}


def _policy_dict(p: NetworkPolicy) -> dict[str, Any]:
    return {"mode": p.network_mode.value, "allowed_hosts": list(p.allowed_hosts)}


class LockedDockerEnvironment(DockerEnvironment):  # type: ignore[misc]
    """DockerEnvironment with fail-closed 3-phase egress lock and immutable provenance capture."""

    options_model = LockedDockerOptions

    def __init__(
        self,
        environment_dir: Path,
        environment_name: str,
        session_id: str,
        trial_paths: Any,
        task_env_config: Any,
        *,
        network_policy: NetworkPolicy | None = None,
        phase_network_policies: Sequence[NetworkPolicy] | None = None,
        **kwargs: Any,
    ) -> None:
        opt_kwargs = {k: v for k, v in kwargs.items() if k in _ALL_OPTION_KEYS}
        super_kwargs = {k: v for k, v in kwargs.items() if k not in _CUSTOM_OPTION_KEYS}
        self.options = cast(LockedDockerOptions, self.parse_options(opt_kwargs))
        self._setup_policy = parse_host_policy(self.options.setup_allowed_hosts)
        self._agent_policy = parse_host_policy(self.options.agent_allowed_hosts)
        self._verifier_policy = parse_host_policy(self.options.verifier_mode)
        self._network_policy: NetworkPolicy = self._setup_policy
        self._phase: str = "setup"
        self._target_phase: str = "setup"
        self._user_scope_count: int = 0
        self._egress_probe_done: bool = False
        self._provenance: dict[str, Any] = {
            "environment": "locked_docker",
            "strict_egress": bool(self.options.strict_egress),
            "configured_policies": {
                "setup": _policy_dict(self._setup_policy),
                "agent": _policy_dict(self._agent_policy),
                "verifier": _policy_dict(self._verifier_policy),
            },
            "phase_transitions": [],
            "image_digest": None,
            "image_id": None,
            "docker_image": None,
            "git_hygiene": None,
            "egress_block_verified": None,
            "egress_probe_detail": None,
            "egress_blocked_lines": 0,
            "egress_sidecar_tail": [],
        }

        locked_phases = (self._setup_policy, self._agent_policy, self._verifier_policy)
        # Never pass PUBLIC as startup policy; force Harbor's egress-control sidecar on.
        super().__init__(
            environment_dir=environment_dir,
            environment_name=environment_name,
            session_id=session_id,
            trial_paths=trial_paths,
            task_env_config=task_env_config,
            network_policy=self._setup_policy,
            phase_network_policies=locked_phases,
            **super_kwargs,
        )
        if self.options.strict_egress and not getattr(
            self, "_enable_egress_control", False
        ):
            raise RuntimeError(
                "LockedDockerEnvironment: Docker egress-control kernel support unavailable (fail-closed)"
            )

    def _policy_for_phase(self, phase: str) -> NetworkPolicy:
        if phase == "setup":
            return self._setup_policy
        if phase == "agent":
            return self._agent_policy
        return self._verifier_policy

    def _write_provenance(self) -> None:
        try:
            agent_dir = Path(self.trial_paths.agent_dir)
            agent_dir.mkdir(parents=True, exist_ok=True)
            (agent_dir / "sota_provenance.json").write_text(
                json.dumps(self._provenance, indent=2) + "\n"
            )
        except OSError:
            pass

    async def _apply_phase(self, phase: str) -> None:
        policy = self._policy_for_phase(phase)
        if self._phase != phase or self._network_policy != policy:
            await super()._apply_network_policy(policy)
            self._network_policy = policy
            self._phase = phase
            self._provenance["phase_transitions"].append(
                {
                    "phase": phase,
                    "policy": _policy_dict(policy),
                    "timestamp": datetime.now(UTC).isoformat(timespec="seconds"),
                }
            )
            self._write_provenance()

    async def _probe_egress_blocked(self) -> None:
        """Positively verify inside the container that an unallowed external TCP endpoint is blocked."""
        if self._egress_probe_done or not self.options.probe_egress_block:
            return
        self._egress_probe_done = True
        probe_cmd = (
            "if command -v curl >/dev/null 2>&1; then "
            "  curl -sS --connect-timeout 2 --max-time 3 https://example.com >/dev/null 2>&1 "
            "  && echo EGRESS_ALLOWED || echo EGRESS_BLOCKED; "
            "elif command -v python3 >/dev/null 2>&1; then "
            "  python3 -c \"import urllib.request; urllib.request.urlopen('https://example.com', timeout=3); print('EGRESS_ALLOWED')\" "
            "  2>/dev/null || echo EGRESS_BLOCKED; "
            "else echo EGRESS_NO_TOOL; fi"
        )
        try:
            res = await super().exec(command=probe_cmd, timeout_sec=10)
            out = (getattr(res, "stdout", "") or "").strip()
            if "EGRESS_BLOCKED" in out:
                self._provenance["egress_block_verified"] = True
                self._provenance["egress_probe_detail"] = out[-200:]
            elif "EGRESS_ALLOWED" in out:
                self._provenance["egress_block_verified"] = False
                self._provenance["egress_probe_detail"] = out[-200:]
            else:
                # Minimal image lacks curl/python3: verify nftables+gost active state directly on the sidecar.
                sc = await self._run_docker_compose_command(
                    [
                        "exec",
                        "--no-TTY",
                        self._EGRESS_CONTROL_SERVICE_NAME,
                        "network-policy",
                        "show",
                    ]
                )
                sc_out = (getattr(sc, "stdout", "") or "").strip()
                if "mode: controlled egress" in sc_out and "example.com" not in sc_out:
                    self._provenance["egress_block_verified"] = True
                    self._provenance["egress_probe_detail"] = (
                        f"sidecar_verified: {sc_out}"[:200]
                    )
                else:
                    self._provenance["egress_block_verified"] = None
                    self._provenance["egress_probe_detail"] = (out or sc_out)[-200:]
        except (OSError, RuntimeError, ValueError, TimeoutError) as e:
            self._provenance["egress_block_verified"] = None
            self._provenance["egress_probe_detail"] = f"probe_error: {e}"[:200]
        self._write_provenance()

    async def _capture_git_hygiene(self) -> None:
        cmd = (
            "if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then "
            "  printf 'HEAD=%s\\nBRANCHES=%s\\nTAGS=%s\\n' "
            '  "$(git rev-parse HEAD 2>/dev/null)" '
            '  "$(git branch -a 2>/dev/null | wc -l)" '
            '  "$(git tag 2>/dev/null | wc -l)"; '
            "else echo NO_GIT; fi"
        )
        try:
            res = await super().exec(command=cmd, timeout_sec=10)
            out = (getattr(res, "stdout", "") or "").strip()
            self._provenance["git_hygiene"] = out[:300]
        except (OSError, RuntimeError, ValueError, TimeoutError):
            self._provenance["git_hygiene"] = None

    async def _capture_sidecar_audit(self) -> None:
        if not getattr(self, "_enable_egress_control", False):
            return
        try:
            res = await self._run_docker_compose_command(
                ["logs", "--no-color", "--tail=200", self._EGRESS_CONTROL_SERVICE_NAME]
            )
            text = (
                (getattr(res, "stdout", "") or "")
                + "\n"
                + (getattr(res, "stderr", "") or "")
            )
            blocked = [ln.strip() for ln in text.splitlines() if _BLOCKED_RE.search(ln)]
            self._provenance["egress_blocked_lines"] = len(blocked)
            self._provenance["egress_sidecar_tail"] = blocked[-10:]
        except (OSError, RuntimeError, ValueError, TimeoutError) as e:
            if hasattr(self, "logger") and self.logger is not None:
                self.logger.debug(
                    f"LockedDockerEnvironment sidecar log audit skipped: {e}"
                )

    @override
    async def start(self, force_build: bool) -> None:
        await super().start(force_build)
        img = (
            self.task_env_config.docker_image
            if getattr(self, "_use_prebuilt", False)
            else getattr(self, "_main_image_name", None)
        )
        info = inspect_image_digest(str(img or ""))
        self._provenance["docker_image"] = info["image"]
        self._provenance["image_digest"] = info["repo_digest"] or info["image_id"]
        self._provenance["image_id"] = info["image_id"]
        self._provenance["phase_transitions"].append(
            {
                "phase": "setup",
                "policy": _policy_dict(self._setup_policy),
                "timestamp": datetime.now(UTC).isoformat(timespec="seconds"),
            }
        )
        await self._capture_git_hygiene()
        self._write_provenance()

    @override
    @contextlib.contextmanager
    def with_default_user(self, user: str | int | None) -> Generator[None, None, None]:
        self._user_scope_count += 1
        # Harbor Trial enters with_default_user 3 times: 1=_prepare (setup), 2=_execute_agent (agent), 3+=verifier.
        if self._user_scope_count == 1:
            self._target_phase = "setup"
        elif self._user_scope_count == 2:
            self._target_phase = "agent"
        else:
            self._target_phase = "verifier"
        with super().with_default_user(user):
            yield

    @override
    async def set_network_policy(self, network_policy: NetworkPolicy) -> None:
        # Clamp any attempt by Trial to relax to PUBLIC back to the locked policy for the active phase.
        if network_policy.network_mode == NetworkMode.PUBLIC:
            await self._apply_phase(self._target_phase)
            return
        # Honor NO_NETWORK if a task requested an even narrower policy.
        if network_policy.network_mode == NetworkMode.NO_NETWORK:
            await super()._apply_network_policy(network_policy)
            self._network_policy = network_policy
            return
        await self._apply_phase(self._target_phase)

    @override
    async def exec(self, *args: Any, **kwargs: Any) -> Any:
        if self._target_phase != self._phase:
            await self._apply_phase(self._target_phase)
        if (
            self._phase == "agent"
            and self.options.probe_egress_block
            and not self._egress_probe_done
        ):
            await self._probe_egress_blocked()
        return await super().exec(*args, **kwargs)

    @override
    async def upload_dir(self, source_dir: Path | str, target_dir: str) -> None:
        if (
            target_dir.rstrip("/").endswith("/tests")
            or target_dir.rstrip("/") == "/tests"
        ):
            self._target_phase = "verifier"
            await self._apply_phase("verifier")
        await super().upload_dir(source_dir, target_dir)

    @override
    async def prepare_logs_for_host(self) -> None:
        # Called right after agent.run() finishes (before verification) and again in stop().
        if self._target_phase == "agent" and self._phase != "agent":
            await self._apply_phase("agent")
            if self.options.probe_egress_block and not self._egress_probe_done:
                await self._probe_egress_blocked()
        await self._capture_sidecar_audit()
        self._write_provenance()
        await super().prepare_logs_for_host()

    @override
    async def stop(self, delete: bool) -> None:
        await self._capture_sidecar_audit()
        self._write_provenance()
        await super().stop(delete)
