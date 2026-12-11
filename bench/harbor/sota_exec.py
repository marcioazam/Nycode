"""Validated Harbor argv and allowlisted environment builders for SOTA trials.

Builds Harbor subprocess invocations safe by construction:
  - Every dynamic CLI argument (dataset, arm, model, effort, task_id, job_name, workspace,
    host policies, paths, harbor binary) is validated against strict allowlists/regexes and
    rejected with ValueError otherwise.
  - Subprocess environment is built from an explicit allowlist of host keys plus validated
    arm/lock/auth entries (keys matching ^[A-Z][A-Z0-9_]*$, values free of NUL/CR/LF).
"""

from __future__ import annotations

import math
import os
import re
import subprocess
from collections.abc import Mapping, Sequence
from pathlib import Path
from typing import Any

from bench import runners

_ENV_KEY_RE = re.compile(r"^[A-Z][A-Z0-9_]*$")
_BAD_ENV_VAL_RE = re.compile(r"[\x00\r\n]")
_ARM_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{0,63}$")
_TASK_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:/-]{0,255}$")
_JOB_NAME_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$")
_MODEL_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$")
_DATASET_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:@+/,#-]{0,511}$")
# comma-separated hosts; a host may start with one "*." label wildcard (the egress sidecar's subdomain match)
_HOST_ITEM = r"(?:\*\.)?[A-Za-z0-9][A-Za-z0-9._:-]*"
_HOST_POLICY_RE = re.compile(rf"^(?=.{{1,2048}}$){_HOST_ITEM}(?:,{_HOST_ITEM})*$")
_WORKSPACE_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$")
_BIN_TOKEN_RE = re.compile(r"^[A-Za-z0-9._/@+=:-]+$")

VALID_EFFORTS: dict[str, str] = {
    v: v
    for v in (
        "",
        "default",
        "off",
        "none",
        "minimal",
        "low",
        "medium",
        "high",
        "xhigh",
        "max",
    )
}

ALLOWED_HOST_ENV_KEYS: frozenset[str] = frozenset(
    {
        "PATH",
        "HOME",
        "USER",
        "LOGNAME",
        "SHELL",
        "LANG",
        "LC_ALL",
        "LC_CTYPE",
        "TZ",
        "TERM",
        "TMPDIR",
        "TEMP",
        "TMP",
        "XDG_CACHE_HOME",
        "XDG_CONFIG_HOME",
        "XDG_DATA_HOME",
        "XDG_RUNTIME_DIR",
        "XDG_STATE_HOME",
        "DOCKER_HOST",
        "DOCKER_CONFIG",
        "DOCKER_CONTEXT",
        "DOCKER_TLS_VERIFY",
        "DOCKER_CERT_PATH",
        "DOCKER_BUILDKIT",
        "COMPOSE_PROJECT_NAME",
        "BUILDKIT_PROGRESS",
        "PYTHONPATH",
        "VIRTUAL_ENV",
        "UV_CACHE_DIR",
        "UV_PYTHON_PREFERENCE",
        "SSL_CERT_FILE",
        "SSL_CERT_DIR",
        "REQUESTS_CA_BUNDLE",
        "CURL_CA_BUNDLE",
        "NODE_EXTRA_CA_CERTS",
        "HTTP_PROXY",
        "HTTPS_PROXY",
        "NO_PROXY",
        "BENCH_HARBOR",
        "BENCH_DATASETS_DIR",
        "BENCH_API_BASE_URL",
        "ANTHROPIC_BASE_URL",
        # the Nycode build to measure; without it nycode_agent.py silently uses /tmp/nycode-bundle.tgz
        "NYCODE_BUNDLE",
    }
)

FORBIDDEN_ENV_KEYS: frozenset[str] = frozenset(
    {
        "LD_PRELOAD",
        "LD_LIBRARY_PATH",
        "DYLD_INSERT_LIBRARIES",
        "DYLD_LIBRARY_PATH",
        "PYTHONSTARTUP",
        "BASH_ENV",
        "ENV",
        "NODE_OPTIONS",
        "IFS",
        "PROMPT_COMMAND",
    }
)

_LOCKED_ENV_CLASS = "locked_docker:LockedDockerEnvironment"
_LOCKED_HOST_KEYS = frozenset(
    {"setup_allowed_hosts", "agent_allowed_hosts", "verifier_mode"}
)
_LOCKED_BOOL_KEYS = frozenset({"strict_egress", "probe_egress_block"})
_OAUTH_ENV_KEYS = ("PATH", "HOME", "BENCH_CC_CREDENTIALS")


def validate_env_key(key: Any) -> str:
    if not isinstance(key, str) or not _ENV_KEY_RE.fullmatch(key):
        raise ValueError(f"invalid env key {key!r}: must match ^[A-Z][A-Z0-9_]*$")
    if key in FORBIDDEN_ENV_KEYS:
        raise ValueError(f"forbidden env key {key!r}")
    return key


def validate_env_value(value: Any, key: str = "") -> str:
    if not isinstance(value, str) or _BAD_ENV_VAL_RE.search(value):
        raise ValueError(
            f"invalid env value for {key or 'env'}: must be a string without NUL or newline"
        )
    return value


def validate_env_map(env: Mapping[str, Any], source: str = "env") -> dict[str, str]:
    out: dict[str, str] = {}
    for k, v in env.items():
        ck = validate_env_key(k)
        out[ck] = validate_env_value(v, ck)
    return out


def validate_task_id(task_id: str) -> str:
    if (
        not isinstance(task_id, str)
        or not _TASK_ID_RE.fullmatch(task_id)
        or ".." in task_id.split("/")
        or "//" in task_id
        or task_id.endswith("/")
    ):
        raise ValueError(f"invalid task_id {task_id!r}")
    return task_id


def validate_arm(arm: str, arms_cfg: Mapping[str, Any] | None = None) -> str:
    if not isinstance(arm, str) or not _ARM_RE.fullmatch(arm):
        raise ValueError(f"invalid arm name {arm!r}")
    if arms_cfg and arm not in arms_cfg:
        raise ValueError(f"unknown arm {arm!r}: not in configured arms")
    return arm


def validate_effort(effort: str) -> str:
    if not isinstance(effort, str) or effort not in VALID_EFFORTS:
        allowed = ", ".join(sorted(k or "<empty>" for k in VALID_EFFORTS))
        raise ValueError(f"invalid effort {effort!r}: expected one of {allowed}")
    return VALID_EFFORTS[effort]


def validate_model(model: str) -> str:
    if not isinstance(model, str) or not _MODEL_RE.fullmatch(model):
        raise ValueError(f"invalid model {model!r}")
    return model


def validate_job_name(job_name: str) -> str:
    if (
        not isinstance(job_name, str)
        or not _JOB_NAME_RE.fullmatch(job_name)
        or ".." in job_name
    ):
        raise ValueError(f"invalid job_name {job_name!r}")
    return job_name


def validate_dataset_ref(dataset_ref: str) -> str:
    if (
        not isinstance(dataset_ref, str)
        or not _DATASET_RE.fullmatch(dataset_ref)
        or ".." in re.split(r"[/#]", dataset_ref)
    ):
        raise ValueError(f"invalid dataset_ref {dataset_ref!r}")
    return dataset_ref


def validate_host_policy(spec: str, field: str = "host_policy") -> str:
    if not isinstance(spec, str) or not _HOST_POLICY_RE.fullmatch(spec):
        raise ValueError(f"invalid {field} {spec!r}")
    return spec


def validate_workspace_id(workspace: str) -> str:
    if not isinstance(workspace, str) or not _WORKSPACE_RE.fullmatch(workspace):
        raise ValueError(f"invalid workspace id {workspace!r}")
    return workspace


def validate_timeout_mult(timeout_mult: Any) -> float | None:
    if timeout_mult is None:
        return None
    if (
        isinstance(timeout_mult, bool)
        or not isinstance(timeout_mult, (int, float))
        or not math.isfinite(float(timeout_mult))
        or float(timeout_mult) <= 0
    ):
        raise ValueError(
            f"invalid timeout_mult {timeout_mult!r}: must be a positive finite number"
        )
    return float(timeout_mult)


def validate_path_arg(path: Path | str, field: str) -> str:
    raw = str(path)
    if not raw or _BAD_ENV_VAL_RE.search(raw):
        raise ValueError(f"invalid {field}: empty or contains NUL/newline")
    resolved = str(Path(raw).resolve())
    if not resolved or resolved.startswith("-") or _BAD_ENV_VAL_RE.search(resolved):
        raise ValueError(f"invalid {field} path {resolved!r}")
    return resolved


def validate_harbor_bin(argv: Sequence[str]) -> list[str]:
    if not argv:
        raise ValueError("invalid harbor binary argv: empty")
    clean: list[str] = []
    for idx, tok in enumerate(argv):
        if (
            not isinstance(tok, str)
            or not tok
            or _BAD_ENV_VAL_RE.search(tok)
            or not _BIN_TOKEN_RE.fullmatch(tok)
        ):
            raise ValueError(f"invalid harbor binary token {tok!r}")
        if idx == 0 and tok.startswith("-"):
            raise ValueError(f"invalid harbor executable {tok!r}: starts with '-'")
        clean.append(tok)
    return clean


def validate_locked_env_args(env_args: Sequence[str]) -> list[str]:
    items = list(env_args)
    if len(items) % 2 != 0:
        raise ValueError("invalid env_args: flags must be flag/value pairs")
    clean: list[str] = []
    for i in range(0, len(items), 2):
        flag, val = items[i], items[i + 1]
        if flag == "-e":
            if val != _LOCKED_ENV_CLASS:
                raise ValueError(f"invalid harbor environment {val!r}")
            clean.extend(["-e", _LOCKED_ENV_CLASS])
        elif flag == "--ek":
            if "=" not in val:
                raise ValueError(f"invalid --ek option {val!r}: expected key=value")
            k, v = val.split("=", 1)
            if k in _LOCKED_HOST_KEYS:
                cv = validate_host_policy(v, k)
            elif k in _LOCKED_BOOL_KEYS:
                if v not in ("true", "false"):
                    raise ValueError(f"invalid boolean --ek {k}={v!r}")
                cv = "true" if v == "true" else "false"
            else:
                raise ValueError(f"unknown --ek key {k!r}")
            clean.extend(["--ek", f"{k}={cv}"])
        else:
            raise ValueError(f"disallowed env_args flag {flag!r}")
    return clean


def build_harbor_cmd(
    *,
    dataset_ref: str,
    arm: str,
    model: str,
    job_name: str,
    harbor_root: Path,
    task_id: str,
    harbor_dir: Path,
    api: bool = False,
    workspace: str | None = None,
    timeout_mult: float | None = None,
    env_args: Sequence[str] = (),
    effort: str = "default",
    arms_cfg: Mapping[str, Any] | None = None,
) -> tuple[list[str], dict[str, str], str]:
    """Validate all Harbor CLI parameters and build a safe argv list + agent extra env."""
    clean_bin = validate_harbor_bin(runners.harbor_bin(runners.SOTA_HARBOR_VERSION))
    clean_ds = validate_dataset_ref(dataset_ref)
    clean_arm = validate_arm(arm, arms_cfg)
    clean_model = validate_model(model)
    clean_job = validate_job_name(job_name)
    clean_task = validate_task_id(task_id)
    clean_effort = validate_effort(effort)
    clean_tmult = validate_timeout_mult(timeout_mult)
    clean_root = Path(validate_path_arg(harbor_root, "harbor_root"))
    clean_hdir = Path(validate_path_arg(harbor_dir, "harbor_dir"))
    clean_ws = validate_workspace_id(workspace) if workspace else None
    clean_env_args = validate_locked_env_args(env_args)

    agent_args, extra, tok_name = runners.harbor_agent(
        clean_arm, clean_model, clean_hdir, api=bool(api), workspace=clean_ws
    )
    validate_env_key(tok_name)
    clean_extra = validate_env_map(extra, "agent extra env")

    cmd = runners.harbor_cmd(
        clean_ds,
        agent_args,
        clean_job,
        clean_root,
        [clean_task],
        k=1,
        concurrent=1,
        timeout_mult=clean_tmult,
        harbor_version=runners.SOTA_HARBOR_VERSION,
    )
    # Replace leading binary prefix with the already-validated binary tokens.
    cmd = [*clean_bin, *cmd[len(clean_bin) :], *clean_env_args]
    if clean_effort and clean_effort != "default" and clean_arm == "cc-vanilla":
        cmd.extend(["--ae", f"CLAUDE_CODE_EFFORT_LEVEL={clean_effort}"])
    for arg in cmd:
        validate_env_value(arg, "cmd")
    return cmd, clean_extra, tok_name


def build_harbor_env(
    host_env: Mapping[str, str] | None = None,
    *,
    arm_env: Mapping[str, Any] | None = None,
    lock_env: Mapping[str, str] | None = None,
    extra_env: Mapping[str, str] | None = None,
    auth_env: Mapping[str, str] | None = None,
    api_mode: bool = False,
    bundle_path: Path | None = None,
    effort: str = "default",
    harbor_dir: Path | None = None,
) -> dict[str, str]:
    """Build Harbor subprocess env from an explicit host allowlist + validated overrides."""
    src = os.environ if host_env is None else host_env
    clean_effort = validate_effort(effort)
    penv: dict[str, str] = {}
    for key in sorted(ALLOWED_HOST_ENV_KEYS):
        if key in src:
            penv[key] = validate_env_value(src[key], key)

    if arm_env:
        penv.update(validate_env_map(arm_env, "arm env"))
    clean_lock = validate_env_map(lock_env, "lock env") if lock_env else {}
    clean_extra = validate_env_map(extra_env, "extra env") if extra_env else {}
    penv.update(clean_lock)
    penv.update(clean_extra)
    if (
        "PYTHONPATH" in clean_lock
        and "PYTHONPATH" in clean_extra
        and harbor_dir is not None
    ):
        hd = validate_path_arg(harbor_dir, "harbor_dir")
        lock_pp = clean_lock["PYTHONPATH"]
        penv["PYTHONPATH"] = (
            lock_pp
            if lock_pp == hd or lock_pp.startswith(f"{hd}:")
            else validate_env_value(f"{hd}:{lock_pp}", "PYTHONPATH")
        )
    if auth_env:
        penv.update(validate_env_map(auth_env, "auth env"))
    if api_mode:
        penv.pop("ANTHROPIC_OAUTH_TOKEN", None)
        penv.pop("CLAUDE_CODE_OAUTH_TOKEN", None)
    if bundle_path is not None:
        penv["NYCODE_BUNDLE"] = validate_path_arg(bundle_path, "bundle_path")
        penv["NYCODE_SOTA_EXPORT_DIFF"] = "1"
        if clean_effort and clean_effort != "default":
            penv["NYCODE_REASONING_EFFORT"] = clean_effort
    # Last, so neither the host's nor an arm's TMPDIR reaches Harbor: it keeps each trial's
    # compose files there (runners.harbor_tmpdir).
    penv["TMPDIR"] = validate_env_value(runners.harbor_tmpdir(src), "TMPDIR")
    return penv


def _read_oauth_token(bench_dir: Path, host_env: Mapping[str, str]) -> str:
    script = validate_path_arg(bench_dir / "arms" / "oauth-token.sh", "oauth_script")
    oauth_env = {
        k: validate_env_value(host_env[k], k) for k in _OAUTH_ENV_KEYS if k in host_env
    }
    tok = subprocess.run(
        [
            "bash",
            "--noprofile",
            "--norc",
            "-c",
            '. "$1" && bench_oauth_token',
            "_",
            script,
        ],
        env=oauth_env,
        capture_output=True,
        text=True,
        check=True,
    ).stdout.strip()
    if not tok:
        raise ValueError("OAuth token from oauth-token.sh is empty")
    return validate_env_value(tok, "OAUTH_TOKEN")


def prepare_harbor_trial(
    *,
    dataset_ref: str,
    arm: str,
    model: str,
    effort: str,
    task_id: str,
    job_name: str,
    harbor_root: Path,
    harbor_dir: Path,
    bench_dir: Path,
    timeout_mult: float | None = None,
    env_args: Sequence[str] = (),
    lock_env: Mapping[str, str] | None = None,
    arms_cfg: Mapping[str, Any] | None = None,
    bundle_path: Path | None = None,
    host_env: Mapping[str, str] | None = None,
) -> tuple[list[str], dict[str, str]]:
    """Validate all inputs and return (cmd, penv) for one Harbor trial subprocess."""
    env_src = os.environ if host_env is None else host_env
    kf_raw = env_src.get("BENCH_API_KEY_FILE")
    ws_raw = env_src.get("BENCH_ANTHROPIC_WORKSPACE_ID")
    api_mode = bool(kf_raw)
    clean_ws = validate_workspace_id(ws_raw) if ws_raw else None

    cmd, extra, tok_name = build_harbor_cmd(
        dataset_ref=dataset_ref,
        arm=arm,
        model=model,
        job_name=job_name,
        harbor_root=harbor_root,
        task_id=task_id,
        harbor_dir=harbor_dir,
        api=api_mode,
        workspace=clean_ws,
        timeout_mult=timeout_mult,
        env_args=env_args,
        effort=effort,
        arms_cfg=arms_cfg,
    )

    auth_env: dict[str, str] = {}
    if kf_raw:
        kf_path = Path(validate_path_arg(kf_raw, "BENCH_API_KEY_FILE"))
        api_key = kf_path.read_text().strip()
        if not api_key:
            raise ValueError("BENCH_API_KEY_FILE is empty")
        auth_env["ANTHROPIC_API_KEY"] = validate_env_value(api_key, "ANTHROPIC_API_KEY")
        if clean_ws:
            auth_env["ANTHROPIC_WORKSPACE_ID"] = clean_ws
    else:
        auth_env[tok_name] = _read_oauth_token(bench_dir, env_src)

    arm_entry = (arms_cfg or {}).get(arm, {})
    arm_env = arm_entry.get("env") if isinstance(arm_entry, Mapping) else None
    penv = build_harbor_env(
        env_src,
        arm_env=arm_env,
        lock_env=lock_env,
        extra_env=extra,
        auth_env=auth_env,
        api_mode=api_mode,
        bundle_path=bundle_path,
        effort=effort,
        harbor_dir=harbor_dir,
    )
    return cmd, penv
