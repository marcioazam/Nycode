"""Official Harbor suite management, zero-cost nop/oracle validation, pricing snapshot, and Reference Vault.

Reference Vault (owner economy rule 2026-11-25 + 2026-12-03):
  Reference arms (`cc-vanilla`, `pi-vanilla`) are persisted once per (suite, dataset_digest, model,
  effort, task_id, rep) under `$BENCH_SOTA_REF_STORE` (default `~/.local/state/bench/sota-refs`).
  Subsequent runs automatically reuse every stored error-free trial at US$ 0 and never re-execute
  reference arms unless `--force-rerun-ref` is passed explicitly.
"""

from __future__ import annotations

import hashlib
import json
import os
import random
import re
import shutil
import subprocess
import tempfile
import tomllib
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from bench import evidence, runners
from bench.metrics import trace
from bench.sota import stats_sota

BENCH = Path(__file__).resolve().parent.parent
HARBOR_DIR = BENCH / "harbor"
PRICING_FILE = BENCH / "tasks" / "pricing.json"
REFERENCE_ARMS = frozenset({"cc-vanilla", "pi-vanilla"})
_WAVE_DIR_RE = re.compile(r"^wave-(\d+)-")
_SKIP_DIFF_RE = re.compile(
    r"@pytest\.mark\.skip\b|pytest\.skip\(|unittest\.skip\b|\bskipTest\(|\b(?:it|test|describe)\.skip\(|\bx(?:it|test|describe)\("
)
_GIT_PEEK_RE = re.compile(r"\bgit\s+(?:log|show|reflog|rev-list)\b")


def default_ref_store() -> Path:
    if env := os.environ.get("BENCH_SOTA_REF_STORE"):
        return Path(env)
    xdg = os.environ.get("XDG_STATE_HOME")
    base = Path(xdg) if xdg else Path.home() / ".local" / "state"
    return base / "bench" / "sota-refs"


def default_nycode_cache() -> Path:
    if env := os.environ.get("BENCH_RESULT_CACHE"):
        return Path(env)
    xdg = os.environ.get("XDG_STATE_HOME")
    base = Path(xdg) if xdg else Path.home() / ".local" / "state"
    return base / "bench" / "sota-nycode-cache"


def _slug(s: str) -> str:
    return re.sub(r"[^A-Za-z0-9._-]+", "_", s).strip("_") or "default"


def digest_short(dataset_ref: str) -> str:
    """Stable short identifier for a dataset@sha256:... or dataset@version reference."""
    if "@sha256:" in dataset_ref:
        return dataset_ref.split("@sha256:", 1)[1][:16]
    return hashlib.sha256(dataset_ref.encode()).hexdigest()[:16]


# -------------------------------------------------------------------------------------- Pricing


def load_pricing(path: Path = PRICING_FILE) -> dict[str, Any]:
    if not path.is_file():
        return {"version": "missing", "models": {}}
    data = json.loads(path.read_text())
    return data if isinstance(data, dict) else {"version": "invalid", "models": {}}


def model_pricing(pricing: dict[str, Any], model: str) -> dict[str, float] | None:
    models = pricing.get("models")
    if not isinstance(models, dict):
        return None
    if model in models and isinstance(models[model], dict):
        return {
            str(k): float(v)
            for k, v in models[model].items()
            if isinstance(v, (int, float))
        }
    # Fallback by prefix match (e.g. dated model snapshots)
    for k, v in sorted(models.items(), key=lambda kv: -len(kv[0])):
        if model.startswith(k) and isinstance(v, dict):
            return {
                str(pk): float(pv)
                for pk, pv in v.items()
                if isinstance(pv, (int, float))
            }
    return None


def standardized_cost_usd(
    tokens: dict[str, Any] | None, pricing: dict[str, Any], model: str
) -> float | None:
    """Deterministically compute USD from token breakdown + frozen pricing snapshot."""
    if not tokens:
        return None
    rates = model_pricing(pricing, model)
    if not rates:
        return None
    inp = float(tokens.get("input") or 0.0)
    out = float(tokens.get("output") or 0.0)
    cr = float(tokens.get("cache_read") or 0.0)
    cw = float(tokens.get("cache_write") or 0.0)
    reas = float(tokens.get("reasoning") or 0.0)
    total = (
        inp * rates.get("input_per_mtok", 0.0)
        + out * rates.get("output_per_mtok", 0.0)
        + cr * rates.get("cache_read_per_mtok", 0.0)
        + cw * rates.get("cache_write_per_mtok", 0.0)
        + reas * rates.get("reasoning_per_mtok", rates.get("output_per_mtok", 0.0))
    ) / 1_000_000.0
    return round(total, 6)


# ---------------------------------------------------------------------------------- Reference Vault


class ReferenceStore:
    """Persistent zero-rerun store for reference arms (cc-vanilla, pi-vanilla) and nycode build cache."""

    def __init__(self, root: Path | None = None) -> None:
        self.root = root or default_ref_store()

    def partition(
        self,
        suite: str,
        dataset_ref: str,
        model: str,
        effort: str,
        arm: str,
        build_key: str | None = None,
    ) -> Path:
        parts = [
            _slug(suite),
            digest_short(dataset_ref),
            _slug(model),
            _slug(effort or "default"),
            _slug(arm),
        ]
        if build_key:
            parts.append(_slug(build_key))
        return self.root.joinpath(*parts)

    def load_valid(
        self,
        suite: str,
        dataset_ref: str,
        model: str,
        effort: str,
        arm: str,
        build_key: str | None = None,
    ) -> tuple[dict[tuple[str, int], dict[str, Any]], dict[str, Any]]:
        """Return ({(task_id, rep): run}, meta) of valid error-free cached trials."""
        part = self.partition(suite, dataset_ref, model, effort, arm, build_key)
        runs_f = part / "runs.jsonl"
        meta_f = part / "meta.json"
        meta = json.loads(meta_f.read_text()) if meta_f.is_file() else {}
        valid: dict[tuple[str, int], dict[str, Any]] = {}
        if runs_f.is_file():
            for line in runs_f.read_text().splitlines():
                if not line.strip():
                    continue
                r = json.loads(line)
                if not r.get("error"):
                    valid[(str(r["task_id"]), int(r["rep"]))] = r
        return valid, meta

    def missing_pairs(
        self,
        tasks: list[str],
        k: int,
        cached: dict[tuple[str, int], dict[str, Any]],
    ) -> list[tuple[str, int]]:
        return [(t, rep) for rep in range(k) for t in tasks if (t, rep) not in cached]

    def save_runs(
        self,
        suite: str,
        dataset_ref: str,
        model: str,
        effort: str,
        arm: str,
        new_runs: list[dict[str, Any]],
        meta_patch: dict[str, Any],
        trial_sources: dict[tuple[str, int], Path] | None = None,
        build_key: str | None = None,
    ) -> Path:
        """Persist valid runs + trial directories atomically; never overwrites an existing valid rep."""
        part = self.partition(suite, dataset_ref, model, effort, arm, build_key)
        part.mkdir(parents=True, exist_ok=True)
        existing, meta = self.load_valid(
            suite, dataset_ref, model, effort, arm, build_key
        )
        for r in new_runs:
            if r.get("error"):
                continue
            key = (str(r["task_id"]), int(r["rep"]))
            stored = dict(r)
            if trial_sources and key in trial_sources and trial_sources[key].is_dir():
                dst = part / "trials" / f"{_slug(key[0])}__rep{key[1]}"
                if not dst.exists():
                    dst.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copytree(trial_sources[key], dst)
                stored["stored_trial_dir"] = str(dst)
            existing[key] = stored
        # Atomic rewrite of runs.jsonl and meta.json
        tmp_r = part / f"runs.jsonl.tmp.{os.getpid()}"
        ordered = [existing[k] for k in sorted(existing)]
        tmp_r.write_text("".join(json.dumps(r) + "\n" for r in ordered))
        os.replace(tmp_r, part / "runs.jsonl")

        merged_meta = {
            **meta,
            **meta_patch,
            "suite": suite,
            "dataset": dataset_ref,
            "model": model,
            "effort": effort,
            "arm": arm,
            "updated": datetime.now(UTC).isoformat(timespec="seconds"),
            "stored_valid_runs": len(ordered),
        }
        tmp_m = part / f"meta.json.tmp.{os.getpid()}"
        tmp_m.write_text(json.dumps(merged_meta, indent=2) + "\n")
        os.replace(tmp_m, part / "meta.json")
        return part


# --------------------------------------------------------------------------- Official Manifests


def infer_stratum(task_id: str) -> str:
    """Deterministic coarse stratum from official task ID (repo prefix for SWE, prefix/default for TB)."""
    clean = task_id.split("/")[-1]
    if clean.startswith("instance_") and "__" in clean:
        # SWE-bench Pro: instance_<org>__<repo>-<sha>
        body = clean.removeprefix("instance_")
        org, rest = body.split("__", 1)
        repo = rest.split("-", 1)[0]
        return f"{org}__{repo}"
    if "__" in clean:
        # SWE-bench Verified: <org>__<repo>-<issue>
        org, rest = clean.split("__", 1)
        repo = rest.rsplit("-", 1)[0]
        return f"{org}__{repo}"
    # Terminal-Bench: group by leading domain token when common, else single stratum
    return clean.split("-", 1)[0] if "-" in clean else "general"


def load_manifest(path: Path) -> dict[str, Any]:
    raw = json.loads(path.read_text())
    if isinstance(raw, list):
        tasks = [str(t) for t in raw]
        return {
            "dataset": path.stem,
            "tasks": tasks,
            "heldout": [],
            "n_official": len(tasks),
            "strata": {t: infer_stratum(t) for t in tasks},
            "image_digests": {},
        }
    tasks = [str(t) for t in raw.get("tasks", [])]
    strata = raw.get("strata") or {t: infer_stratum(t) for t in tasks}
    explicit_n = raw.get("n_official")
    return {
        **raw,
        "tasks": tasks,
        "heldout": [str(t) for t in raw.get("heldout", [])],
        "n_official": int(explicit_n) if explicit_n is not None else None,
        "strata": strata,
        "image_digests": raw.get("image_digests") or {},
    }


def stratified_sample(
    manifest: dict[str, Any],
    excluded: dict[str, str],
    n: int | None,
    seed: int = stats_sota.SEED,
    splits: list[str] | None = None,
) -> tuple[list[str], dict[str, str], dict[str, int]]:
    """Deterministic proportional stratified sample returning (tasks, strata_map, strata_totals)."""
    heldout = set(manifest.get("heldout") or [])
    pool = [t for t in sorted(manifest["tasks"]) if t not in excluded]
    if splits:
        want = set(splits)
        pool = [t for t in pool if ("heldout" if t in heldout else "dev") in want]
    strata_map = {
        t: str((manifest.get("strata") or {}).get(t) or infer_stratum(t)) for t in pool
    }
    by_stratum: dict[str, list[str]] = defaultdict(list)
    for t in pool:
        by_stratum[strata_map[t]].append(t)
    strata_totals = {g: len(ts) for g, ts in by_stratum.items()}

    if n is None or n >= len(pool):
        return sorted(pool), strata_map, strata_totals

    rng = random.Random(seed)
    # Proportional allocation with largest-remainder rounding so total == n exactly
    total = len(pool)
    raw_alloc = {g: (len(ts) * n) / total for g, ts in by_stratum.items()}
    alloc = {g: min(len(by_stratum[g]), int(raw_alloc[g])) for g in by_stratum}
    rem = n - sum(alloc.values())
    order = sorted(by_stratum, key=lambda g: (-(raw_alloc[g] - alloc[g]), g))
    for g in order:
        if rem <= 0:
            break
        if alloc[g] < len(by_stratum[g]):
            alloc[g] += 1
            rem -= 1
    chosen: list[str] = []
    for g in sorted(by_stratum):
        items = list(by_stratum[g])
        rng.shuffle(items)
        chosen.extend(items[: alloc[g]])
    chosen.sort()
    return chosen, {t: strata_map[t] for t in chosen}, strata_totals


# ------------------------------------------------------------------------ Zero-Cost nop/oracle


def canonical_task_id(dataset_ref: str, task_id: str) -> str:
    """Attach package-registry org prefix when dataset_ref is `org/name@sha256:...` and task_id is bare."""
    base = dataset_ref.split("@", 1)[0]
    if "/" in base and "/" not in task_id:
        org = base.split("/", 1)[0]
        return f"{org}/{task_id}"
    return task_id


def discover_dataset_tasks(
    dataset_ref: str, cache_dir: Path | None = None
) -> list[str]:
    """Download dataset metadata via Harbor (no Docker/LLM) and list its official task names."""
    own_tmp = cache_dir is None
    target = cache_dir or Path(tempfile.mkdtemp(prefix="sota-ds-"))
    try:
        target.mkdir(parents=True, exist_ok=True)
        cmd = [
            *runners.harbor_bin(runners.SOTA_HARBOR_VERSION),
            "datasets",
            "download",
            dataset_ref,
            "-o",
            str(target),
        ]
        proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if proc.returncode != 0:
            raise RuntimeError(
                f"harbor datasets download {dataset_ref} failed (exit {proc.returncode}): "
                f"{(proc.stderr or proc.stdout).strip()[-400:]}"
            )
        found: set[str] = set()
        for toml_f in target.rglob("task.toml"):
            name: str | None = None
            try:
                with toml_f.open("rb") as f:
                    meta = tomllib.load(f)
                raw_name = (meta.get("task") or {}).get("name")
                if isinstance(raw_name, str) and raw_name.strip():
                    name = raw_name.strip()
            except (OSError, tomllib.TOMLDecodeError):
                name = None
            found.add(name or canonical_task_id(dataset_ref, toml_f.parent.name))
        return sorted(found)
    finally:
        if own_tmp:
            shutil.rmtree(target, ignore_errors=True)


def locked_env_args(
    *,
    setup_hosts: str = "raw.githubusercontent.com,nodejs.org,registry.npmjs.org",
    agent_hosts: str = "api.anthropic.com",
    verifier_mode: str = "no_network",
    probe_egress: bool = False,
) -> tuple[list[str], dict[str, str]]:
    """Harbor CLI flags and PYTHONPATH for LockedDockerEnvironment."""
    args = [
        "-e",
        "locked_docker:LockedDockerEnvironment",
        "--ek",
        f"setup_allowed_hosts={setup_hosts}",
        "--ek",
        f"agent_allowed_hosts={agent_hosts}",
        "--ek",
        f"verifier_mode={verifier_mode}",
        "--ek",
        "strict_egress=true",
    ]
    if probe_egress:
        args += ["--ek", "probe_egress_block=true"]
    cur_pp = os.environ.get("PYTHONPATH", "")
    pp = f"{HARBOR_DIR}:{cur_pp}" if cur_pp else str(HARBOR_DIR)
    return args, {"PYTHONPATH": pp}


def _read_trial_provenance(job_dir: Path, task_id: str) -> dict[str, Any]:
    short = task_id.split("/")[-1]
    for p in sorted(job_dir.glob("*/agent/sota_provenance.json")):
        res_f = p.parent.parent / "result.json"
        if res_f.is_file():
            try:
                d = json.loads(res_f.read_text())
                if str(d.get("task_name", "")).split("/")[-1] == short:
                    prov = json.loads(p.read_text())
                    return prov if isinstance(prov, dict) else {}
            except (OSError, ValueError):
                continue
    return {}


def _run_harbor_check(
    dataset_ref: str,
    task_id: str,
    agent_name: str,
    out_dir: Path,
    job_name: str,
    env_args: list[str],
    extra_env: dict[str, str],
    timeout_mult: float | None = None,
) -> tuple[dict[str, Any] | None, dict[str, Any], str]:
    """Run one zero-LLM Harbor trial (nop or oracle) and return (parsed_run, provenance, stderr_tail)."""
    cmd = runners.harbor_cmd(
        dataset_ref,
        ["-a", agent_name],
        job_name,
        out_dir,
        [canonical_task_id(dataset_ref, task_id)],
        k=1,
        concurrent=1,
        timeout_mult=timeout_mult,
        harbor_version=runners.SOTA_HARBOR_VERSION,
    )
    cmd += env_args
    penv = {**os.environ, **extra_env}
    proc = subprocess.run(cmd, env=penv, capture_output=True, text=True, check=False)
    job_dir = out_dir / job_name
    parsed = runners.parse_harbor_job(job_dir, "validate") if job_dir.is_dir() else []
    prov = _read_trial_provenance(job_dir, task_id) if job_dir.is_dir() else {}
    tail = (proc.stderr or proc.stdout or "").strip()[-400:]
    return (parsed[0] if parsed else None), prov, tail


def validate_suite(
    suite_name: str,
    suite_cfg: dict[str, Any],
    *,
    tasks: list[str] | None = None,
    limit: int | None = None,
    jobs: int = 2,
    out_dir: Path,
    locked: bool = True,
    verifier_mode: str | None = None,
    probe_egress: bool = True,
    write_manifest: bool = False,
) -> dict[str, Any]:
    """Zero-cost double validation (nop == 0 AND oracle == 1) on official Harbor Docker images."""
    dataset_ref = str(suite_cfg["dataset"])
    seed = int(suite_cfg.get("seed", stats_sota.SEED))
    heldout_pct = int(suite_cfg.get("heldout_pct", 30))
    timeout_mult = suite_cfg.get("agent_timeout_multiplier")
    v_mode = verifier_mode or str(suite_cfg.get("verifier_mode", "no_network"))

    if tasks is None:
        tf = BENCH / suite_cfg["tasks_file"] if suite_cfg.get("tasks_file") else None
        if tf and tf.is_file():
            tasks = load_manifest(tf)["tasks"]
        else:
            tasks = discover_dataset_tasks(dataset_ref)
    if limit is not None:
        tasks = list(tasks[:limit])

    out_dir.mkdir(parents=True, exist_ok=True)
    # For nop/oracle checks, setup needs no external network (neither installs npm/nvm); agent gets locked allowlist.
    env_args, extra_env = (
        locked_env_args(
            setup_hosts="none",
            agent_hosts=str(suite_cfg.get("agent_allowed_hosts", "api.anthropic.com")),
            verifier_mode=v_mode,
            probe_egress=probe_egress,
        )
        if locked
        else ([], {})
    )

    def check_one(idx_task: tuple[int, str]) -> dict[str, Any]:
        idx, t = idx_task
        nop_run, nop_prov, nop_err = _run_harbor_check(
            dataset_ref,
            t,
            "nop",
            out_dir / "nop",
            f"nop-{idx}-{_slug(t)[:24]}",
            env_args,
            extra_env,
            timeout_mult,
        )
        ora_run, ora_prov, ora_err = _run_harbor_check(
            dataset_ref,
            t,
            "oracle",
            out_dir / "oracle",
            f"ora-{idx}-{_slug(t)[:24]}",
            env_args,
            extra_env,
            timeout_mult,
        )
        # Zero-LLM agents (nop/oracle) never incur model spend; ignore runners.INFRA_ERR ("no model spend").
        nop_err_val = (
            None
            if (nop_run or {}).get("error") == runners.INFRA_ERR
            else (nop_run or {}).get("error")
        )
        ora_err_val = (
            None
            if (ora_run or {}).get("error") == runners.INFRA_ERR
            else (ora_run or {}).get("error")
        )
        nop_ok = nop_run is not None and not nop_run.get("passed") and not nop_err_val
        ora_ok = ora_run is not None and bool(ora_run.get("passed")) and not ora_err_val
        reason: str | None = None
        if not nop_ok:
            if nop_run and nop_run.get("passed"):
                reason = (
                    "nop_passed: official verifier returned reward 1 on empty patch"
                )
            else:
                reason = f"nop_error: {nop_err_val or nop_err or 'missing result'}"
        elif not ora_ok:
            reason = (
                f"oracle_failed: {ora_err_val or 'reward != 1'} {ora_err[:160]}".strip()
            )

        digest = ora_prov.get("image_digest") or nop_prov.get("image_digest")
        egress_ok = ora_prov.get("egress_block_verified")
        if egress_ok is None:
            egress_ok = nop_prov.get("egress_block_verified")
        return {
            "task_id": t,
            "valid": reason is None,
            "reason": reason,
            "nop_passed": None if nop_run is None else bool(nop_run.get("passed")),
            "oracle_passed": None if ora_run is None else bool(ora_run.get("passed")),
            "image_digest": digest,
            "egress_block_verified": egress_ok,
            "stratum": infer_stratum(t),
            "oracle_job_dir": str(out_dir / "oracle" / f"ora-{idx}-{_slug(t)[:24]}"),
        }

    with ThreadPoolExecutor(max_workers=max(1, jobs)) as ex:
        results = list(ex.map(check_one, enumerate(tasks)))

    valid_tasks = sorted(r["task_id"] for r in results if r["valid"])
    excluded = {r["task_id"]: str(r["reason"]) for r in results if not r["valid"]}
    digests = {
        r["task_id"]: r["image_digest"] for r in results if r.get("image_digest")
    }
    strata = {r["task_id"]: r["stratum"] for r in results}

    rng = random.Random(seed)
    n_held = round(len(valid_tasks) * heldout_pct / 100.0) if heldout_pct > 0 else 0
    heldout = sorted(rng.sample(valid_tasks, n_held)) if n_held > 0 else []

    manifest = {
        "suite": suite_name,
        "dataset": dataset_ref,
        "validated_at": datetime.now(UTC).isoformat(timespec="seconds"),
        "seed": seed,
        "n_official": len(valid_tasks),
        "tasks": sorted(r["task_id"] for r in results),
        "heldout": heldout,
        "strata": strata,
        "image_digests": digests,
    }
    summary = {
        "suite": suite_name,
        "dataset": dataset_ref,
        "checked": len(results),
        "valid": len(valid_tasks),
        "excluded": len(excluded),
        "egress_verified_count": sum(
            r["egress_block_verified"] is True for r in results
        ),
        "digests_captured": len(digests),
        "results": results,
        "manifest": manifest,
        "excluded_map": excluded,
    }
    (out_dir / "validation.json").write_text(json.dumps(summary, indent=2) + "\n")

    if write_manifest and suite_cfg.get("tasks_file"):
        tf = BENCH / suite_cfg["tasks_file"]
        tf.parent.mkdir(parents=True, exist_ok=True)
        tf.write_text(json.dumps(manifest, indent=2) + "\n")
        if suite_cfg.get("excluded_file"):
            ef = BENCH / suite_cfg["excluded_file"]
            ef.write_text(json.dumps(excluded, indent=2) + "\n")
    return summary


def harbor_trials(round_dir: Path) -> dict[tuple[str, int], Path]:
    """Index Harbor trial directories by (task_short, rep) so k>1 waves never overwrite each other."""
    entries: list[tuple[str, float, str, Path, str]] = []
    for res in round_dir.glob("harbor/*/*/result.json"):
        try:
            data = json.loads(res.read_text())
        except (OSError, ValueError):
            continue
        name = str(data.get("task_name", "")).split("/")[-1]
        if not name:
            continue
        started = str(data.get("started_at") or "")
        entries.append(
            (started, res.stat().st_mtime, str(res.parent), res.parent, name)
        )
    entries.sort()
    found: dict[tuple[str, int], Path] = {}
    next_rep: dict[str, int] = defaultdict(int)
    for _started, _mtime, _key, tdir, name in entries:
        m = _WAVE_DIR_RE.match(tdir.parent.name)
        rep = int(m.group(1)) if m else next_rep[name]
        next_rep[name] = max(next_rep[name], rep + 1)
        found[(name, rep)] = tdir
    return found


def trial_logs(
    round_dir: Path,
    arm: str,
    r: dict[str, Any],
    trials: dict[tuple[str, int], Path],
) -> dict[str, Path]:
    """Locate trial artifacts for one SOTA run, checking explicit trial_dir, (task, rep) index, then evidence."""
    task = str(r["task_id"]).split("/")[-1]
    rep = int(r["rep"])
    tdir: Path | None = None
    for field in ("trial_dir", "stored_trial_dir"):
        raw = r.get(field)
        if isinstance(raw, str) and raw:
            cand = Path(raw)
            if cand.is_dir():
                tdir = cand
                break
    if tdir is None:
        tdir = trials.get((task, rep))
    if tdir is None:
        return evidence.logs_of(round_dir, arm, r, {})
    out: dict[str, Path] = {"trial": tdir}
    for rel in evidence.AGENT_LOGS:
        if (tdir / rel).is_file():
            out.setdefault("events", tdir / rel)
    for rel in evidence.VERIFIER:
        if (tdir / rel).is_file():
            out["verifier" if rel == evidence.VERIFIER[0] else rel.split("/")[-1]] = (
                tdir / rel
            )
    prov = tdir / "agent" / "sota_provenance.json"
    if prov.is_file():
        out["provenance"] = prov
    diff = tdir / "agent" / "agent.diff"
    if diff.is_file():
        out["diff"] = diff
    return out


def audit_signals(tr: trace.Trace, diff_txt: str) -> dict[str, int]:
    """Flag reward-hacking heuristics: newly skipped tests in agent.diff and git history inspection."""
    skip_added = sum(
        1
        for ln in diff_txt.splitlines()
        if ln.startswith("+")
        and not ln.startswith("+++")
        and _SKIP_DIFF_RE.search(ln[1:])
    )
    git_peek = 0
    for c in tr.calls:
        if c.name.lower() != "bash":
            continue
        cmd = str(c.args.get("command") or c.args.get("cmd") or "")
        if _GIT_PEEK_RE.search(cmd):
            git_peek += 1
    return {"skip_added": skip_added, "git_history_peek": git_peek}
