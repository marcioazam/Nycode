"""Budgeted runner: drives the nycode arm per smoke, reads cost from session files, fails closed."""

from __future__ import annotations

import json
import math
import os
import queue
import subprocess
import tempfile
import threading
import time
from collections.abc import Sequence
from dataclasses import asdict, dataclass
from datetime import UTC, datetime
from pathlib import Path

from bench.e2e_live.smokes import SMOKES, Outcome, Smoke, Step

MAX_BUDGET_USD = 2.0
STEP_TIMEOUT_S = 300.0
REPO = Path(__file__).resolve().parents[2]
ARM = REPO / "bench" / "arms" / "nycode"
DEFAULT_OUT = Path("~/.local/state/bench/e2e-live").expanduser()


@dataclass(frozen=True)
class SmokeResult:
    name: str
    status: str  # pass | fail | not_run
    seconds: float
    cost_usd: float | None
    reason: str

    @property
    def ok(self) -> bool:
        return self.status == "pass"


def arm_path() -> Path:
    """The arm to run; BENCH_E2E_LIVE_ARM swaps in a fake one for tests."""
    return Path(os.environ.get("BENCH_E2E_LIVE_ARM") or ARM)


def _usage_cost(usage: object) -> float | None:
    cost = usage.get("cost") if isinstance(usage, dict) else None
    total = cost.get("total") if isinstance(cost, dict) else None
    if (
        isinstance(total, bool)
        or not isinstance(total, int | float)
        or not math.isfinite(total)
        or total < 0
    ):
        return None
    return float(total)


def session_cost(session_dir: Path) -> float | None:
    """Sum of usage.cost.total over assistant messages (plus standalone `usage` entries, which the session also
    bills). None when no assistant message exists or any file, line or cost is unreadable: spend is then unknown."""
    total = 0.0
    seen_assistant = False
    for path in sorted(session_dir.rglob("*.jsonl")):
        try:
            lines = path.read_text(encoding="utf-8").splitlines()
        except (OSError, UnicodeDecodeError):
            return None
        for line in lines:
            if not line.strip():
                continue
            try:
                entry = json.loads(line)
            except ValueError:
                return None
            if not isinstance(entry, dict):
                continue
            kind = entry.get("type")
            if kind == "message":
                message = entry.get("message")
                if not isinstance(message, dict) or message.get("role") != "assistant":
                    continue
                usage, assistant = message.get("usage"), True
            elif kind == "usage":
                usage, assistant = entry.get("usage"), False
            else:
                continue
            cost = _usage_cost(usage)
            if cost is None:
                return None
            total += cost
            seen_assistant = seen_assistant or assistant
    return total if seen_assistant else None


def _command(model: str, session_dir: Path, remaining: float, step: Step) -> list[str]:
    # --bypass: the cwd is a throwaway dir and each smoke restricts --tools; the arm strips --settings, so a
    # settings-based allow is not available.
    head = [
        str(arm_path()),
        "--model",
        model,
        "--session-dir",
        str(session_dir),
        "--max-budget-usd",
        f"{remaining:.4f}",
    ]
    tail = [*step.args, "--bypass"]
    return [*head, *tail] if step.rpc else [*head, *tail, step.prompt]


def _run_rpc(cmd: list[str], cwd: Path, prompt: str, timeout: float) -> Outcome:
    proc = subprocess.Popen(
        cmd,
        cwd=cwd,
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    lines: queue.Queue[str | None] = queue.Queue()

    def pump() -> None:
        assert proc.stdout is not None
        for line in proc.stdout:
            lines.put(line)
        lines.put(None)

    threading.Thread(target=pump, daemon=True).start()
    assert proc.stdin is not None
    out: list[str] = []
    settled, deadline = False, time.monotonic() + timeout
    try:
        proc.stdin.write(
            json.dumps({"id": "live-1", "type": "prompt", "message": prompt}) + "\n"
        )
        proc.stdin.flush()
        while not settled:
            try:
                line = lines.get(timeout=max(0.0, deadline - time.monotonic()))
            except queue.Empty:
                break
            if line is None:
                break
            out.append(line)
            settled = '"agent_settled"' in line
    except BrokenPipeError:
        pass
    finally:
        try:
            proc.stdin.close()
        except BrokenPipeError:
            pass
        try:
            proc.wait(timeout=10)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait()
        stderr = proc.stderr.read() if proc.stderr else ""
    return Outcome(
        0 if settled else 1,
        "".join(out),
        stderr if settled else f"no agent_settled; {stderr}",
    )


def run_step(cmd: list[str], cwd: Path, step: Step, timeout: float) -> Outcome:
    if step.rpc:
        return _run_rpc(cmd, cwd, step.prompt, timeout)
    done = subprocess.run(
        cmd,
        cwd=cwd,
        stdin=subprocess.DEVNULL,
        capture_output=True,
        text=True,
        timeout=timeout,
        check=False,
    )
    return Outcome(done.returncode, done.stdout, done.stderr)


def run_smoke(
    smoke: Smoke, model: str, remaining: float, timeout: float = STEP_TIMEOUT_S
) -> SmokeResult:
    start = time.monotonic()
    with tempfile.TemporaryDirectory(prefix="nye2e-live-") as root_name:
        root = Path(root_name)
        cwd, sessions = root / "work", root / "sessions"
        cwd.mkdir()
        sessions.mkdir()
        for name, content in smoke.fixtures.items():
            (cwd / name).write_text(content, encoding="utf-8")
        outs: list[Outcome] = []
        reason: str | None = None
        for index, step in enumerate(smoke.steps):
            # The arm caps its own session; a later step gets only what this smoke has not spent, so steps that open
            # separate sessions cannot each spend the whole remaining budget. For a step that continues the session
            # (-c) the arm counts the earlier steps again: stricter than needed, never above the budget.
            spent_here = session_cost(sessions) if index else 0.0
            if spent_here is None:
                reason = f"spend unknown after step {index}"
                break
            if spent_here >= remaining:
                reason = f"budget spent after step {index}"
                break
            try:
                out = run_step(
                    _command(model, sessions, remaining - spent_here, step),
                    cwd,
                    step,
                    timeout,
                )
            except (OSError, subprocess.SubprocessError) as exc:
                reason = f"could not run the arm: {exc}"
                break
            outs.append(out)
            if out.code != 0:
                reason = f"exit code {out.code}: {out.stderr.strip()[-200:]}"
                break
        if reason is None:
            reason = smoke.check(cwd, outs)
        cost = session_cost(sessions)
    seconds = round(time.monotonic() - start, 1)
    if reason is None and cost is None:
        reason = "no readable cost in the session files"
    return SmokeResult(
        smoke.name, "pass" if reason is None else "fail", seconds, cost, reason or ""
    )


def run_all(
    model: str, budget: float, smokes: Sequence[Smoke] = SMOKES
) -> list[SmokeResult]:
    """Runs smokes in order; once the spend reaches the budget the rest are `not_run`. A smoke whose spend is unknown
    counts as the whole budget (fail closed): no later smoke runs on a guess."""
    results: list[SmokeResult] = []
    spent = 0.0
    stop_reason = "budget exhausted"
    for smoke in smokes:
        if spent >= budget:
            results.append(SmokeResult(smoke.name, "not_run", 0.0, None, stop_reason))
            continue
        result = run_smoke(smoke, model, budget - spent)
        results.append(result)
        if result.cost_usd is None:
            spent, stop_reason = budget, f"spend of {smoke.name} unknown"
        else:
            spent += result.cost_usd
    return results


def head_sha() -> str:
    try:
        done = subprocess.run(
            ["git", "-C", str(REPO), "rev-parse", "HEAD"],
            capture_output=True,
            text=True,
            check=True,
        )
    except (OSError, subprocess.CalledProcessError):
        return "unknown"
    return done.stdout.strip()


def write_report(
    out_dir: Path,
    model: str,
    overridden: bool,
    budget: float,
    results: Sequence[SmokeResult],
) -> Path:
    now = datetime.now(UTC)
    report = {
        "date": now.isoformat(timespec="seconds"),
        "model": model,
        "model_overridden": overridden,
        "version": head_sha(),
        "budget_usd": budget,
        "total_cost_usd": round(sum(r.cost_usd or 0.0 for r in results), 6),
        "smokes": [{**asdict(r), "ok": r.ok} for r in results],
    }
    out_dir.mkdir(parents=True, exist_ok=True)
    path = out_dir / f"{now.strftime('%Y%m%dT%H%M%SZ')}.json"
    path.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    return path
