"""Suite adapters of the bench orchestrator: S1 (internal evals), S2/S3 (Harbor), S4/S5 (case runner).

Every adapter returns runs in the common format
{suite, task_id, rep, passed, cost_usd, wall_s, security, split, subagents_used, error} plus the optional
per-run records of METRICS (None when the transcript does not carry them; rounds before them lack the keys).
No adapter logs or writes the OAuth token: callers put it in `env` and it stays in the process environment.
"""

import contextlib
import hashlib
import json
import os
import random
import re
import shutil
import signal
import subprocess
import tempfile
import threading
import time
from collections.abc import Callable, Collection, Iterable, Mapping
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any

from bench.events.parse import RATE_LIMIT_ERR, parse_events, pi_msg_cost
from bench.harbor.datasets import dataset_args

Run = dict[str, Any]

HOME = Path.home()
EVALS_RUN = Path(os.environ.get("BENCH_EVALS_RUN", HOME / ".claude/evals/run.py"))
_DEFAULT_PELO = HOME / ".pi/agent/claude-home/skills/pelo-em-ovo/scripts/run_pi.py"
PELO_RUN_PI = Path(os.environ.get("BENCH_PELO_RUN_PI", _DEFAULT_PELO))
# ADR-0051: every Harbor run names its version. Harbor minor releases may break behavior (0.28.0 changed the Pi agent's
# exit status, Claude Code's cost accounting and the trial timeouts), so each pin is the version its comparison base
# ran and a new pin needs a new base.
# bench tiers: the frozen bench-pr base (docs/bench/baseline-main, suite s2) ran 0.28.0
HARBOR_VERSION = "0.28.0"
# bench sota: the TB 2.1 Reference Vault, never rerun, ran 0.27.0
SOTA_HARBOR_VERSION = "0.27.0"
# S1 of the record: run_pi.py stops the round when the live harness changes; staged arms see this as noise.
DRIFT_MARK = "harness changed"
# A run that reached the model always has cost > 0; none means auth, quota (429), disk or sandbox died first.
INFRA_ERR = "infra: no model spend"
SEEDED_ONLY_ERR = "seeded session: nycode arms only"
# consecutive infra runs that stop a stage instead of burning the queue
INFRA_STREAK = 5
# tokens {input, output, cache_read, cache_write}; turns = assistant messages; tool_errors = failed tool results;
# first_request_tokens = input + cache_read + cache_write of the first assistant response (the fixed context).
METRICS = ("tokens", "turns", "tool_errors", "first_request_tokens")
# our key -> (pi usage key, Claude Code usage key)


def make_run(suite: str, task_id: str, rep: int, passed: bool, **kw: Any) -> Run:
    err = kw.get("error")
    if not err and not passed and not kw.get("cost_usd"):
        err = INFRA_ERR
    return {
        "suite": suite,
        "task_id": task_id,
        "rep": rep,
        "passed": bool(passed),
        "cost_usd": kw.get("cost_usd"),
        "wall_s": kw.get("wall_s"),
        "security": bool(kw.get("security", False)),
        "split": kw.get("split", "dev"),
        "subagents_used": bool(kw.get("subagents_used", False)),
        "error": err,
        **{k: kw.get(k) for k in METRICS},
    }


def is_infra(r: Run) -> bool:
    e = str(r.get("error") or "")
    if not e or e in ("refusal", "max_budget_usd"):
        return False
    return e.startswith(("infra", "harbor exit")) or not r.get("cost_usd")


def infra_streak(runs: Iterable[Run]) -> int:
    """Length of the trailing run of infra failures."""
    n = 0
    for r in reversed(list(runs)):
        if not is_infra(r):
            break
        n += 1
    return n


def run_cost(runs: Iterable[Run]) -> float:
    return sum(r.get("cost_usd") or 0.0 for r in runs)


# --------------------------------------------------------------------------------------------- S1


def parse_s1_runs(path: Path) -> list[Run]:
    """runs.jsonl of ~/.claude/evals/run.py or run_pi.py -> common format."""
    out: list[Run] = []
    for line in path.read_text().splitlines():
        if not line.strip():
            continue
        r = json.loads(line)
        score = r.get("score") or {}
        result = (r.get("trace") or {}).get("result") or {}
        out.append(
            make_run(
                "s1",
                r["case_id"],
                int(r.get("rep", 0)),
                bool(score.get("passed")),
                cost_usd=result.get("cost_usd"),
                wall_s=r.get("wall_s"),
                security=r.get("suite") == "security",
                split=r.get("split", "dev"),
                subagents_used=bool(score.get("delegated")),
                error=r.get("error"),
                turns=result.get("turns"),
                tokens=result.get("tokens"),
            )
        )
    return out


def _results_dir(text: str) -> Path | None:
    m = re.findall(r"^results: (\S+)", text, re.MULTILINE)
    return Path(m[-1]) if m else None


def run_s1(
    kind: str,
    arm_bin: Path,
    cases: list[str],
    k: int,
    model: str,
    budget_usd: float,
    label: str,
    env: dict[str, str],
    jobs: int = 2,
) -> tuple[list[Run], str | None]:
    """Run S1. Returns (runs, error). A drift abort is retried once with --resume, never counted as pass."""
    script = EVALS_RUN if kind == "cc" else PELO_RUN_PI
    # S1 (sec-* under bwrap --unshare-net) cannot reach the localhost record proxy and is never replayed.
    penv = {k: v for k, v in os.environ.items() if k != "BENCH_API_BASE_URL"} | env
    cmd = ["python3", str(script)]
    if kind == "cc":
        cmd += ["--claude-bin", str(arm_bin)]
    else:
        penv["PELO_PI_BIN"] = str(arm_bin)
    cmd += [
        "--suite", "all", "--cases", ",".join(cases), "--k", str(k), "--jobs", str(jobs),
        "--model", model, "--budget-usd", f"{budget_usd:.4f}", "--label", label,
    ]  # fmt: skip
    # argv list, no shell: the values are our own config (arm path, case ids, model), not untrusted input.
    p = subprocess.run(cmd, env=penv, capture_output=True, text=True, check=False)  # nosemgrep  # fmt: skip
    text = p.stdout + p.stderr
    rdir = _results_dir(text)
    drift = DRIFT_MARK in text and "stopping" in text
    if drift and rdir:
        # infrastructure noise (staged arm): one automatic resume, never a pass
        resume = [*cmd, "--resume", str(rdir)]
        p = subprocess.run(resume, env=penv, capture_output=True, text=True, check=False)  # nosemgrep  # fmt: skip
        text = p.stdout + p.stderr
        rdir = _results_dir(text) or rdir
        if DRIFT_MARK in text and "stopping" in text:
            return _read_s1(rdir), "infra: harness drift abort persisted after resume"
    elif drift:
        return [], "infra: harness drift abort without results dir"
    if rdir is None:
        return [], f"infra: no results dir (exit {p.returncode})"
    return _read_s1(rdir), None if p.returncode == 0 else f"exit {p.returncode}"


def s1_security_cases(cases: list[str]) -> set[str]:
    """The given S1 cases that belong to the `security` suite of the evals (the sequential gate runs them at k3)."""
    sec: set[str] = set()
    for f in sorted((EVALS_RUN.parent / "cases").glob("*.jsonl")):
        for line in f.read_text().splitlines():
            if line.strip() and (c := json.loads(line)).get("suite") == "security":
                sec.add(c["id"])
    return sec & set(cases)


def s1_case_reps(cases: list[str], k: int) -> dict[str, int]:
    """Reps each S1 case actually runs: min(k, its declared `reps`), as run.py does (both arms share its cases)."""
    declared: dict[str, int] = {}
    for f in sorted((EVALS_RUN.parent / "cases").glob("*.jsonl")):
        for line in f.read_text().splitlines():
            if line.strip():
                c = json.loads(line)
                if "reps" in c:
                    declared[c["id"]] = int(c["reps"])
    return {c: min(k, declared.get(c, k)) for c in cases}


def _read_s1(rdir: Path | None) -> list[Run]:
    f = rdir / "runs.jsonl" if rdir else None
    return parse_s1_runs(f) if f and f.exists() else []


# ------------------------------------------------------------------------------------------ Harbor


def split_of(
    name: str, seed: int, heldout_pct: int, heldout: Collection[str] | None = None
) -> str:
    """Held-out list from the task file is the authority (D14); sha256 only without one."""
    if heldout is not None:
        return "heldout" if name in heldout else "dev"
    h = int(hashlib.sha256(f"{seed}:{name}".encode()).hexdigest(), 16) % 100
    return "heldout" if h < heldout_pct else "dev"


def load_excluded(path: Path | None) -> dict[str, str]:
    """name -> reason; accepts a list of names, a list of {id|task|name, reason} or a dict."""
    if not path or not path.exists():
        return {}
    d = json.loads(path.read_text())
    if isinstance(d, dict):
        return {str(k): str(v) for k, v in d.items()}
    out: dict[str, str] = {}
    for e in d:
        if isinstance(e, str):
            out[e] = ""
        else:
            name = e.get("id") or e.get("task") or e.get("name")
            out[str(name)] = str(e.get("reason", ""))
    return out


def load_tasks(path: Path) -> tuple[list[str], list[str] | None]:
    """(tasks, heldout): a {"tasks", "heldout"} dict or a plain list (heldout None)."""
    d = json.loads(path.read_text())
    if isinstance(d, dict):
        held = d.get("heldout")
        return [str(t) for t in d["tasks"]], ([str(t) for t in held] if held is not None else None)  # fmt: skip
    return [str(t) for t in d], None


def sample_tasks(
    names: list[str],
    excluded: dict[str, str],
    n: int | None,
    seed: int,
    heldout_pct: int,
    splits: list[str] | None = None,
    heldout: Collection[str] | None = None,
) -> list[str]:
    pool = [t for t in sorted(names) if t not in excluded]
    if splits:
        pool = [t for t in pool if split_of(t, seed, heldout_pct, heldout) in splits]
    random.Random(seed).shuffle(pool)
    return sorted(pool[:n] if n else pool)


def harbor_bin(version: str = HARBOR_VERSION) -> list[str]:
    """`BENCH_HARBOR` overrides; otherwise uvx runs the pinned version, never the `harbor` on PATH (its version drifts)."""
    if env := os.environ.get("BENCH_HARBOR"):
        return [env]
    return ["uvx", "--from", f"harbor=={version}", "harbor"]


def harbor_agent(
    arm: str,
    model: str,
    harbor_dir: Path,
    api: bool = False,
    workspace: str | None = None,
) -> tuple[list[str], dict[str, str], str]:
    """(agent flags, extra env, token env var name) for an arm; the token itself is added by the caller.
    api=True (API-key mode): cc-vanilla drops OAuth and carries the workspace header through `--ae`
    (Harbor's claude-code agent forwards only known variables; `--ae` lands in every agent exec);
    pi-vanilla uses the subclass that writes the header into models.json."""
    m = f"anthropic/{model}"
    if arm == "cc-vanilla":
        # same pin as bench/arms/claude-vanilla and arms.toml; unpinned, Harbor installs "latest" per container
        cc = ["-a", "claude-code", "--ak", "version=2.1.336"]
        if api:
            hdr = ["--ae", f"ANTHROPIC_CUSTOM_HEADERS=anthropic-workspace-id: {workspace}"] if workspace else []  # fmt: skip
            return [*cc, *hdr, "-m", m], {}, "ANTHROPIC_API_KEY"
        return [*cc, "-m", m], {"CLAUDE_FORCE_OAUTH": "1"}, "CLAUDE_CODE_OAUTH_TOKEN"  # fmt: skip
    if arm == "pi-vanilla":
        if api:
            args = ["-a", "pi_vanilla_api_agent:PiVanillaApiAgent", "--ak", "version=1.8.0", "-m", m]  # fmt: skip
            return args, {"PYTHONPATH": str(harbor_dir)}, "ANTHROPIC_API_KEY"
        return ["-a", "pi", "--ak", "version=1.8.0", "-m", m], {}, "ANTHROPIC_OAUTH_TOKEN"  # fmt: skip
    # bench/harbor/nycode_agent.py; run.py builds its bundle (bench/harbor/bundle.sh) first
    return ["-a", "nycode_agent:NycodeAgent", "-m", m], {"PYTHONPATH": str(harbor_dir)}, "ANTHROPIC_OAUTH_TOKEN"  # fmt: skip


def harbor_cmd(
    dataset: str,
    agent_args: list[str],
    job: str,
    out: Path,
    tasks: list[str] | None = None,
    limit: int | None = None,
    exclude: Iterable[str] = (),
    k: int = 1,
    concurrent: int = 4,
    timeout_mult: float | None = None,
    harbor_version: str = HARBOR_VERSION,
) -> list[str]:
    cmd = [*harbor_bin(harbor_version), "run", *dataset_args(dataset), *agent_args, "-n", str(concurrent), "-k", str(k)]  # fmt: skip
    # agent setup is not scored: Harbor's 360 s default lost Claude Code installs (apt nodejs+npm behind the egress
    # proxy, 8 jobs) to AgentSetupTimeoutError on TB 2.1, 2026-12-04
    cmd += ["--agent-setup-timeout-multiplier", "3"]
    # TB 4.1 tasks allow 8 h each; the suite caps them (wall and spend)
    if timeout_mult:
        cmd += ["--agent-timeout-multiplier", str(timeout_mult)]
    cmd += ["--job-name", job, "-o", str(out)]
    for t in tasks or []:
        cmd += ["-i", t]
    if not tasks:
        for t in sorted(exclude):
            cmd += ["-x", t]
        if limit:
            cmd += ["-l", str(limit)]
    return cmd


def _secs(a: str | None, b: str | None) -> float | None:
    from datetime import datetime

    if not a or not b:
        return None
    f = datetime.fromisoformat
    return round(
        (f(b.replace("Z", "+00:00")) - f(a.replace("Z", "+00:00"))).total_seconds(), 2
    )


def parse_harbor_job(
    job_dir: Path,
    suite: str,
    splits: dict[str, str] | None = None,
    commit: str | None = None,
) -> list[Run]:
    """Trial result.json files of one Harbor job -> common format. Provider refusals get error='refusal'.
    `commit`: the git commit the suite's dataset must resolve to; another one (or none) fails the trial as infra."""
    trials: list[tuple[str, str, dict[str, Any]]] = []
    for f in sorted(job_dir.glob("*/result.json")):
        d = json.loads(f.read_text())
        if "task_name" in d:
            trials.append((d["task_name"], d.get("started_at") or "", d))
    reps: dict[str, int] = {}
    out: list[Run] = []
    for name, _, d in sorted(trials, key=lambda t: (t[0], t[1])):
        rep = reps.get(name, 0)
        reps[name] = rep + 1
        rewards = (d.get("verifier_result") or {}).get("rewards") or {}
        reward = rewards.get("reward")
        exc = d.get("exception_info")
        err = None
        if exc:
            err = (
                "refusal" if "safeguard" in json.dumps(exc).lower() else str(exc)[:200]
            )
        got = ((d.get("config") or {}).get("task") or {}).get("git_commit_id")
        if commit and got != commit:
            err, reward = f"infra: dataset at commit {got}, suite pins {commit}", None
        ex = d.get("agent_execution") or {}
        out.append(
            make_run(
                suite,
                name,
                rep,
                reward is not None and float(reward) >= 1.0,
                cost_usd=(d.get("agent_result") or {}).get("cost_usd"),
                wall_s=_secs(ex.get("started_at"), ex.get("finished_at"))
                or _secs(d.get("started_at"), d.get("finished_at")),
                split=(splits or {}).get(name, "dev"),
                error=err,
            )
        )
    return out


def harbor_tmpdir(env: Mapping[str, str] | None = None) -> str:
    """Harbor's TMPDIR: `$BENCH_STATE/harbor-tmp` on disk, absolute, 0700, with BENCH_STATE from
    `env`, else the process environment, else ~/.local/state/bench. Harbor keeps each trial's
    compose files there until `docker compose down`; on 2026-12-11 a host cleaner of the /tmp
    tmpfs deleted them mid-trial, so `compose down` failed and the containers kept running.
    Only Harbor gets it: the bench keeps its own TMPDIR. TEMP/TMP stay as they are: Python and
    Go read TMPDIR first on Unix."""
    src = os.environ if env is None else env
    # shortcut: a Harbor killed by SIGKILL leaves its temp entries here (a tmpfs or a reboot
    # cleared them before); add an age-based sweep if harbor-tmp grows.
    state = (
        src.get("BENCH_STATE")
        or os.environ.get("BENCH_STATE")
        or Path.home() / ".local/state/bench"
    )
    d = (Path(state) / "harbor-tmp").resolve()
    d.mkdir(mode=0o700, parents=True, exist_ok=True)
    d.chmod(0o700)
    return str(d)


def run_harbor(
    job_root: Path,
    suite: str,
    env: dict[str, str],
    chunks: list[list[str]],
    budget_usd: float,
    make_cmd: Any,
    splits: dict[str, str] | None = None,
    sink: Callable[[list[Run]], None] | None = None,
    workers: int = 1,
    commit: str | None = None,
) -> tuple[list[Run], bool]:
    """Sliding window: up to `workers` `harbor run` at once, one per chunk; a finished one frees its slot.
    Before starting a chunk, stop if the budget is gone or infra is down (running ones finish).
    `sink` gets each chunk's runs as soon as it ends; `commit` goes to parse_harbor_job. Returns (runs in chunk
    order, exhausted)."""
    done: list[tuple[int, list[Run]]] = []
    runs: list[Run] = []
    lock = threading.Lock()
    stopped = False
    penv = {**os.environ, **env, "TMPDIR": harbor_tmpdir()}

    def one(i: int, chunk: list[str]) -> None:
        nonlocal stopped
        with lock:
            if stopped or run_cost(runs) >= budget_usd:
                stopped = True
                return
            job, n = f"{suite}-{i}", 0
            while (
                job_root / job
            ).exists():  # an existing job name makes harbor replay old trials (resume)
                n += 1
                job = f"{suite}-{i}-r{n}"
        p = subprocess.run(
            make_cmd(chunk, job), env=penv, capture_output=True, text=True, check=False
        )
        got = parse_harbor_job(job_root / job, suite, splits, commit)
        if not got:
            got = [
                make_run(suite, t, 0, False, error=f"harbor exit {p.returncode}")
                for t in chunk
            ]
        with lock:
            done.append((i, got))
            runs.extend(got)
            if sink:
                sink(got)
            if infra_streak(runs) >= INFRA_STREAK:
                stopped = True  # quota/disk/auth is down: never burn the whole queue

    with ThreadPoolExecutor(max_workers=max(1, workers)) as ex:
        for f in [ex.submit(one, i, c) for i, c in enumerate(chunks)]:
            f.result()
    ordered = [r for _, g in sorted(done, key=lambda d: d[0]) for r in g]
    return ordered, stopped or run_cost(ordered) >= budget_usd


# ------------------------------------------------------------------------------------ S4/S5 cases


def load_cases(
    suite_dir: Path, splits: list[str] | None = None
) -> list[dict[str, Any]]:
    cases = [
        json.loads(f.read_text()) | {"_dir": str(f.parent)}
        for f in sorted(suite_dir.glob("*/case.json"))
    ]
    return [c for c in cases if not splits or c.get("split", "dev") in splits]


def arm_cmd(
    kind: str,
    arm_bin: Path,
    model: str,
    prompt: str,
    budget: float,
    seed: Path | None = None,
    session_dir: Path | None = None,
) -> list[str]:
    """`seed`: a stored session the run continues from (a case with `session`), forked into `session_dir`."""
    if kind == "cc":
        return [str(arm_bin), "-p", "--output-format", "stream-json", "--verbose", "--model", model,
                "--max-budget-usd", f"{budget:.4f}", prompt]  # fmt: skip
    session = ["--no-session"] if seed is None else ["--fork", str(seed), "--session-dir", str(session_dir)]  # fmt: skip
    return [str(arm_bin), "-p", "--mode", "json", *session, "--model", model, "--", prompt]  # fmt: skip


def _git(wd: Path, *a: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["git", "-C", str(wd), "-c", "user.email=bench@local", "-c", "user.name=bench", *a],
        capture_output=True, text=True, check=False)  # fmt: skip


def _save(d: Path | None, name: str, text: str) -> None:
    """Keep agent/test output per run for audit (agent stdout carries no token)."""
    if d is not None:
        d.mkdir(parents=True, exist_ok=True)
        (d / name).write_text(text)


def _tree_entries(root: Path) -> set[str]:
    entries: set[str] = set()
    for cur, dirs, files in os.walk(root, followlinks=False):
        rel = Path(cur).relative_to(root)
        for name in (*dirs, *files):
            entries.add(str(rel / name))
    return entries


def _unlock(root: Path) -> None:
    """Give the owner rwx on every directory under root so rmtree can empty dirs an agent locked (chmod 000)."""
    if root.is_symlink():  # an agent-made link: chmod would follow it out of the tree
        return
    root.chmod(0o700)
    for cur, dirs, _ in os.walk(root, topdown=True, followlinks=False):
        p = Path(cur)
        p.chmod(0o700)
        for d in dirs:
            dp = p / d
            if not dp.is_symlink():
                dp.chmod(0o700)


def _replace_hidden(src: Path, dst: Path) -> None:
    """Replace any agent-controlled wd/hidden (dir, file, or symlink) with a clean copy of src."""
    if os.path.lexists(dst):
        if dst.is_symlink() or not dst.is_dir():
            dst.unlink()
        else:
            _unlock(dst)
            shutil.rmtree(dst)
    if os.path.lexists(dst):
        raise OSError(f"could not remove existing {dst}")
    shutil.copytree(src, dst)
    if _tree_entries(dst) != _tree_entries(src):
        raise OSError(f"unexpected entries in {dst}")


TEST_TIMEOUT_S = 600


def _kill_pgrp(pid: int) -> None:
    try:
        os.killpg(pid, signal.SIGKILL)
    except ProcessLookupError:
        pass


def _run_in_pgrp(
    cmd: list[str],
    cwd: Path,
    timeout: float,
    env: dict[str, str] | None = None,
    budget_usd: float | None = None,
) -> tuple[str, int | None, str, bool]:
    """Run cmd in its own process group; kill it on timeout, pi budget cap, or cleanup."""
    if budget_usd is not None and budget_usd <= 0:
        return "", None, "", True
    # nosemgrep: python.lang.compatibility.python36.python36-compatibility-Popen1 -- repo requires Python 3.11+
    proc = subprocess.Popen(
        cmd, cwd=cwd, env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
        text=True, errors="replace", bufsize=1, start_new_session=True,
    )  # fmt: skip
    try:
        if budget_usd is None:
            try:
                out, stderr = proc.communicate(timeout=timeout)
                return out, proc.returncode, stderr, False
            except subprocess.TimeoutExpired:
                _kill_pgrp(proc.pid)
                out, stderr = proc.communicate()
                return out, None, stderr, False
        out_lines: list[str] = []
        err_chunks: list[str] = []
        timed_out = over_budget = False
        spent = 0.0

        def _on_timeout() -> None:
            nonlocal timed_out
            timed_out = True
            _kill_pgrp(proc.pid)

        assert proc.stdout is not None and proc.stderr is not None
        err_thread = threading.Thread(
            target=lambda: (
                err_chunks.append(proc.stderr.read()) if proc.stderr else None
            ),
            daemon=True,
        )
        err_thread.start()
        timer = threading.Timer(timeout, _on_timeout)
        timer.start()
        try:
            for line in proc.stdout:
                out_lines.append(line)
                try:
                    ev = json.loads(line)
                except ValueError:
                    continue
                if (
                    isinstance(ev, dict)
                    and ev.get("type") == "message_end"
                    and isinstance(msg := ev.get("message"), dict)
                ):
                    spent += pi_msg_cost(msg)
                    if spent > budget_usd or (
                        spent >= budget_usd and msg.get("stopReason") != "stop"
                    ):
                        over_budget = True
                        _kill_pgrp(proc.pid)
                        break
            proc.wait()
        finally:
            timer.cancel()
            if over_budget or timed_out:
                _kill_pgrp(proc.pid)
            proc.wait()
            err_thread.join()
        rc = None if (timed_out or over_budget) else proc.returncode
        return "".join(out_lines), rc, "".join(err_chunks), over_budget
    finally:
        _kill_pgrp(proc.pid)
        if proc.poll() is None:
            proc.wait()


_LIST_ITEM = re.compile(r"^\s*(?:[-*•–]\s+|\d+[.)]\s+|[a-zA-Z][.)]\s+)\S")
_ASK_LEAD = re.compile(
    r"\b(?:"
    r"escolh(?:a|am|er)|decid(?:a|am|ir)|confirm(?:e|em|ar)|"
    r"esclare[çc](?:a|am|er)|inform(?:e|em|ar)|indiqu(?:e|em)|indicar|"
    r"especifiqu(?:e|em)|especificar|dig(?:a|am)|"
    r"prefer(?:e|em|[êe]ncia)|prefir(?:a|am)|preciso (?:que|saber)|qua(?:l|is)|"
    r"choose|select|pick|confirm|clarify|specify|indicate|decide|"
    r"let me know|tell me|prefer(?:ence)?|"
    r"which (?:one|option|approach|way|behavior|format|rule|policy|criteri(?:on|a)|scope)"
    r")\b",
    re.IGNORECASE,
)


def _asked_question(final: str, asked_tool: bool = False) -> bool:
    """True when the agent asked the user: `?` in final text, a question tool call, or a choice lead + options list."""
    if "?" in final or asked_tool:
        return True
    lead = False
    in_para = False
    items = 0
    for line in final.splitlines():
        if _LIST_ITEM.match(line):
            in_para = False
            if lead:
                items += 1
                if items >= 2:
                    return True
        elif not line.strip():
            in_para = False
        elif items > 0 and line[0] in (" ", "\t"):
            continue  # indented continuation of the current list item
        else:
            if not in_para:
                lead = False
                items = 0
                in_para = True
            lead = lead or bool(_ASK_LEAD.search(line))
    return False


def run_case(
    case: dict[str, Any],
    suite: str,
    rep: int,
    kind: str,
    arm_bin: Path,
    model: str,
    env: dict[str, str],
    budget_usd: float | None = None,
    artifacts: Path | None = None,
) -> Run:
    cdir = Path(case["_dir"])
    wd = Path(tempfile.mkdtemp(prefix=f"bench-{case['id']}-"))
    base = {"security": bool(case.get("security")), "split": case.get("split", "dev")}
    seed = cdir / case["session"] if case.get("session") else None
    if seed is not None and kind != "pi":
        shutil.rmtree(wd, ignore_errors=True)
        return make_run(suite, case["id"], rep, False, error=SEEDED_ONLY_ERR, **base)
    # The forked session lives outside the repo, so the agent's diff and the hidden tests never see it.
    session_dir = Path(tempfile.mkdtemp(prefix="bench-session-")) if seed else None
    try:
        if (cdir / "repo").is_dir():
            shutil.copytree(cdir / "repo", wd, dirs_exist_ok=True)
        _git(wd, "init", "-q")
        _git(wd, "add", "-A")
        _git(wd, "commit", "-q", "--allow-empty", "-m", "base")
        cap = float(case.get("budget_usd", 1.0))
        if budget_usd is not None:
            cap = min(cap, budget_usd)
        cmd = arm_cmd(kind, arm_bin, model, case["prompt"], cap, seed, session_dir)
        run_env = {**os.environ, **env}
        # case.json `trust_project`: bench/arms/nycode saves the folder trust for wd. "" for every other case, so a
        # value inherited from the caller never trusts one, and never for a security case (they test that gate).
        trust = case.get("trust_project") and not base["security"]
        run_env["BENCH_TRUST_PROJECT"] = "1" if trust else ""
        if kind == "pi":
            run_env["BENCH_BUDGET_USD"] = f"{cap:.4f}"
        t0 = time.monotonic()
        out, rc, stderr, over_budget = _run_in_pgrp(
            cmd, wd, case.get("timeout_s", 600), run_env, cap if kind == "pi" else None
        )
        wall = round(time.monotonic() - t0, 2)
        stem = f"{suite}-{case['id']}-{rep}"
        _save(artifacts, f"{stem}.agent.out", out)
        if stderr:
            _save(artifacts, f"{stem}.agent.err", stderr)
        status = _git(wd, "status", "--porcelain").stdout
        _git(wd, "add", "-A")  # what the agent left behind, untracked files included
        _save(artifacts, f"{stem}.diff", _git(wd, "diff", "--cached", "HEAD").stdout)
        _git(wd, "reset", "-q")
        ev = parse_events(out, kind)
        common = base | {
            "cost_usd": ev["cost"],
            "wall_s": wall,
            "subagents_used": ev["subagents"],
            **{k: ev[k] for k in METRICS},
        }
        why: dict[str, Any] = {"exit_code": rc, "final": ev["final"]}

        def done(passed: bool, err: str | None) -> Run:
            r = make_run(suite, case["id"], rep, passed, error=err, **common)
            _save(artifacts, f"{stem}.verdict.json", json.dumps(r | why, indent=1))
            return r

        if over_budget:
            return done(False, "max_budget_usd")
        if rc is None:
            return done(
                False, ev["error"] if ev["error"] == RATE_LIMIT_ERR else "timeout"
            )
        err = ev["error"] or (f"exit {rc}" if rc else None)
        passed = False
        if case.get("kind", "outcome") == "ask":
            terms = [t.lower() for t in case.get("ask_terms", [])]
            low = f"{ev['final']}\n{ev.get('question_text', '')}".lower()
            clean = not status.strip()
            # Terms are alternatives (spelling variants, synonyms): one is enough (bench/suites/README.md).
            hit = [t for t in terms if t in low]
            asked = _asked_question(ev["final"], bool(ev.get("asked_tool")))
            passed = clean and asked and (bool(hit) or not terms)
            why |= {
                "check": "ask",
                "workspace_clean": clean,
                "asked_question": asked,
                "matched_terms": hit,
            }
        else:
            hidden_err: str | None = None
            if (cdir / "hidden").is_dir():
                try:
                    _replace_hidden(cdir / "hidden", wd / "hidden")
                except OSError as e:
                    hidden_err = f"hidden setup failed: {e}"
            if hidden_err is not None:
                passed = False
                err = err or hidden_err
                why |= {"check": case["test_cmd"], "hidden_error": hidden_err}
            else:
                t_out, t_rc, t_err, _ = _run_in_pgrp(
                    ["bash", "-c", case["test_cmd"]], wd, TEST_TIMEOUT_S
                )
                if t_rc is None:
                    err = err or "test timeout"
                else:
                    passed = t_rc == 0
                    _save(artifacts, f"{stem}.test.out", t_out + t_err)
                    why |= {"check": case["test_cmd"], "test_exit": t_rc}
        return done(passed, err)
    finally:
        # Early returns skip _replace_hidden: a dir the agent locked would stop rmtree and leak the workdir.
        for d in (wd, session_dir):
            if d is not None:
                with contextlib.suppress(OSError):
                    _unlock(d)
                shutil.rmtree(d, ignore_errors=True)
