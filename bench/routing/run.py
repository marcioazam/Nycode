"""Skill-routing eval: does the model load the right skill for a prompt?

Usage:
  python3 -m bench.routing.run --cases FILE --out DIR [--bin nycode]
      [--model claude-sonnet-5-5] [--thinking medium] [--k 1] [--jobs 4]
      [--budget-usd 5] [--timeout 120] [--max-calls 3] [--baseline RESULTS_JSON]

Cases (JSONL, kept outside the repo): {"id", "prompt", "expected": str|null,
"also": [str]?}. Negatives have expected null. Each attempt runs the CLI in
JSON mode in one shared empty cwd with read-only tools plus the skill tool, and
is killed (SIGKILL on the process group) at the first skill load (skill tool, or
read of .../<skill>/SKILL.md) or after --max-calls other tool calls (no skill).
With --max-calls 1 the first tool call is the decision; more lets the model look
around first, as it does in an empty directory. Writes DIR/results.json
and DIR/report.md (per-skill precision/recall/F1, macro-F1, optional baseline
delta and recall drops). An attempt with no assistant response, or one that timed
out undecided, is an error: it is left out of the metrics (a crashed CLI would
otherwise score every negative as correct). Exit 1 when attempts were left unrun
by the budget or ended in error.
Needs >= 3 positives per skill and >= 20 negatives for AC6; not enforced here.
"""

from __future__ import annotations

import argparse
import json
import os
import signal
import subprocess
import sys
import threading
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path
from typing import Any


class CaseError(ValueError):
    pass


@dataclass(frozen=True)
class Case:
    id: str
    prompt: str
    expected: str | None
    also: tuple[str, ...] = ()


def load_cases(path: Path) -> list[Case]:
    cases: list[Case] = []
    seen: set[str] = set()
    for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip():
            continue

        def bad(msg: str, n: int = n) -> CaseError:
            return CaseError(f"{path}:{n}: {msg}")

        try:
            d = json.loads(line)
        except json.JSONDecodeError as e:
            raise bad(f"invalid JSON ({e})") from e
        if not isinstance(d, dict):
            raise bad("case must be an object")
        cid, prompt, exp, also = (
            d.get("id"),
            d.get("prompt"),
            d.get("expected"),
            d.get("also", []),
        )
        if not isinstance(cid, str) or not cid:
            raise bad("id must be a non-empty string")
        if cid in seen:
            raise bad(f"duplicate id {cid!r}")
        if not isinstance(prompt, str) or not prompt.strip():
            raise bad("prompt must be a non-empty string")
        if exp is not None and not isinstance(exp, str):
            raise bad("expected must be a string or null")
        if not isinstance(also, list) or not all(isinstance(a, str) for a in also):
            raise bad("also must be a list of strings")
        seen.add(cid)
        cases.append(Case(cid, prompt, exp, tuple(also)))
    if not cases:
        raise CaseError(f"{path}: no cases")
    return cases


def detect(event: dict[str, Any]) -> tuple[bool, str | None]:
    """(tool call started, loaded skill or None) for one JSON event."""
    if event.get("type") != "tool_execution_start":
        return False, None
    tool = str(event.get("toolName", "")).lower()
    args = event.get("args")
    args = args if isinstance(args, dict) else {}
    if tool == "skill":
        name = args.get("skill")
        if not isinstance(name, str) or not name:
            cmd = args.get("command")
            parts = cmd.split() if isinstance(cmd, str) else []
            name = parts[0].lstrip("/") if parts else None
        return True, name or None
    if tool == "read":
        p = args.get("path") or args.get("file_path")
        if isinstance(p, str) and p.endswith("/SKILL.md"):
            return True, Path(p).parent.name
    return True, None


def _kill(proc: subprocess.Popen[str]) -> None:
    try:
        os.killpg(proc.pid, signal.SIGKILL)
    except (ProcessLookupError, PermissionError):
        pass


def run_attempt(cfg: dict[str, Any], case: Case, rep: int) -> dict[str, Any]:
    cmd = [
        cfg["bin"],
        "--mode",
        "json",
        "-p",
        "--no-session",
        "--verbatim-prompts",
        "--model",
        cfg["model"],
        "--thinking",
        cfg["thinking"],
        "--tools",
        "read,grep,find,ls,skill",
        case.prompt,
    ]
    env = {
        **os.environ,
        "NYCODE_HEADLESS_LEAN": "0",
        "NYCODE_BYPASS_PERMISSIONS": "0",
        "NYCODE_MCP_CONFIG": str(Path(cfg["out"]) / "mcp-empty.json"),
    }
    proc = subprocess.Popen(
        cmd,
        cwd=Path(cfg["out"]) / "cwd",
        env=env,
        text=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL,
        start_new_session=True,
    )
    timed_out = threading.Event()

    def expire() -> None:
        timed_out.set()
        _kill(proc)

    timer = threading.Timer(cfg["timeout"], expire)
    timer.start()
    cost, unknown, skill, answered, decided, calls = 0.0, 0, None, False, False, 0
    assert proc.stdout is not None
    try:
        for line in proc.stdout:
            try:
                ev = json.loads(line)
            except json.JSONDecodeError:
                continue
            if not isinstance(ev, dict):
                continue
            msg = ev.get("message")
            if (
                ev.get("type") == "message_end"
                and isinstance(msg, dict)
                and msg.get("role") == "assistant"
            ):
                answered = True
                usage = msg.get("usage")
                total = (
                    usage.get("cost", {}).get("total")
                    if isinstance(usage, dict) and isinstance(usage.get("cost"), dict)
                    else None
                )
                if isinstance(total, (int, float)):
                    cost += total
                else:
                    unknown += 1
            started, skill = detect(ev)
            calls += started
            decided = skill is not None or calls >= cfg["max_calls"]
            if decided:
                break
    finally:
        timer.cancel()
        _kill(proc)
        proc.stdout.close()
        proc.wait()
    timeout = timed_out.is_set() and not decided
    error = "timeout" if timeout else None if decided or answered else "no_response"
    return {
        "id": case.id,
        "rep": rep,
        "expected": case.expected,
        "also": list(case.also),
        "predicted": skill,
        "correct": error is None and is_correct(case.expected, case.also, skill),
        "cost": cost,
        "cost_unknown": unknown,
        "timeout": timeout,
        "error": error,
    }


def is_correct(
    expected: str | None, also: list[str] | tuple[str, ...], pred: str | None
) -> bool:
    return pred is None if expected is None else pred in ({expected} | set(also))


def _prf(tp: int, fp: int, fn: int) -> dict[str, float]:
    p = tp / (tp + fp) if tp + fp else 0.0
    r = tp / (tp + fn) if tp + fn else 0.0
    return {"precision": p, "recall": r, "f1": 2 * p * r / (p + r) if p + r else 0.0}


def compute_metrics(all_rows: list[dict[str, Any]]) -> dict[str, Any]:
    rows = [r for r in all_rows if not r.get("error")]
    expected_set = {r["expected"] for r in rows if r["expected"]}
    skills = expected_set | {r["predicted"] for r in rows if r["predicted"]}
    per: dict[str, dict[str, float]] = {}
    for s in sorted(skills):
        tp = sum(1 for r in rows if r["predicted"] == s and r["correct"])
        fp = sum(1 for r in rows if r["predicted"] == s and not r["correct"])
        fn = sum(1 for r in rows if r["expected"] == s and not r["correct"])
        per[s] = {"tp": tp, "fp": fp, "fn": fn, **_prf(tp, fp, fn)}
    neg = [r for r in rows if r["expected"] is None]
    return {
        "skills": per,
        "macro_f1": sum(per[s]["f1"] for s in expected_set) / len(expected_set)
        if expected_set
        else 0.0,
        "negative_accuracy": sum(r["correct"] for r in neg) / len(neg) if neg else None,
        "accuracy": sum(r["correct"] for r in rows) / len(rows) if rows else 0.0,
        "attempts": len(all_rows),
        "errors": len(all_rows) - len(rows),
        "timeouts": sum(bool(r["timeout"]) for r in all_rows),
        "cost_usd": sum(r["cost"] for r in all_rows),
        "cost_unknown": sum(r["cost_unknown"] for r in all_rows),
    }


def compare(metrics: dict[str, Any], baseline: dict[str, Any]) -> dict[str, Any]:
    cur, old = metrics["skills"], baseline["skills"]
    dropped = [
        {
            "skill": s,
            "baseline": o["recall"],
            "current": cur.get(s, {}).get("recall", 0.0),
        }
        for s, o in sorted(old.items())
        if cur.get(s, {}).get("recall", 0.0) < o["recall"]
    ]
    return {
        "macro_f1_delta": metrics["macro_f1"] - baseline["macro_f1"],
        "recall_drops": dropped,
    }


def render(
    metrics: dict[str, Any], unrun: list[str], cmp: dict[str, Any] | None
) -> str:
    out = [
        "# Routing eval",
        "",
        "| skill | precision | recall | F1 | TP | FP | FN |",
        "|---|---|---|---|---|---|---|",
    ]
    for s, m in sorted(metrics["skills"].items(), key=lambda kv: (kv[1]["f1"], kv[0])):
        out.append(
            f"| {s} | {m['precision']:.2f} | {m['recall']:.2f} | {m['f1']:.2f} | {m['tp']} | {m['fp']} | {m['fn']} |"
        )
    na = metrics["negative_accuracy"]
    out += [
        "",
        f"- macro-F1: {metrics['macro_f1']:.3f}",
        f"- negative accuracy: {'n/a' if na is None else f'{na:.3f}'}",
        f"- accuracy: {metrics['accuracy']:.3f}",
        f"- attempts: {metrics['attempts']}",
        f"- errors (left out of the metrics): {metrics['errors']}, timeouts among them: {metrics['timeouts']}",
        f"- cost: ${metrics['cost_usd']:.4f} (attempts with unknown cost: {metrics['cost_unknown']})",
    ]
    if unrun:
        out.append(f"- INCOMPLETE, unrun attempts (budget): {', '.join(unrun)}")
    if cmp:
        out += [
            "",
            "## Baseline",
            "",
            f"- macro-F1 delta: {cmp['macro_f1_delta']:+.3f}",
        ]
        drops = cmp["recall_drops"]
        out.append(
            "- recall drops: "
            + (
                "none"
                if not drops
                else ", ".join(
                    f"{d['skill']} ({d['baseline']:.2f} -> {d['current']:.2f})"
                    for d in drops
                )
            )
        )
    return "\n".join(out) + "\n"


def run_all(
    cfg: dict[str, Any], cases: list[Case]
) -> tuple[list[dict[str, Any]], list[str]]:
    jobs = [(c, r) for r in range(cfg["k"]) for c in cases]
    rows: list[dict[str, Any]] = []
    unrun: list[str] = []
    lock = threading.Lock()
    spent = [0.0]

    def work(job: tuple[Case, int]) -> None:
        c, rep = job
        with lock:
            over = spent[0] >= cfg["budget_usd"]
        if over:
            with lock:
                unrun.append(f"{c.id}#{rep}")
            return
        row = run_attempt(cfg, c, rep)
        with lock:
            spent[0] += row["cost"]
            rows.append(row)

    work(jobs[0])  # alone first: writes the provider cache once
    with ThreadPoolExecutor(max_workers=max(1, cfg["jobs"])) as ex:
        list(ex.map(work, jobs[1:]))
    rows.sort(key=lambda r: (r["rep"], r["id"]))
    return rows, sorted(unrun)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(
        prog="bench.routing.run", description="Skill-routing eval"
    )
    ap.add_argument("--cases", required=True, type=Path)
    ap.add_argument("--out", required=True, type=Path)
    ap.add_argument("--bin", default="nycode")
    ap.add_argument("--model", default="claude-sonnet-5-5")
    ap.add_argument("--thinking", default="medium")
    ap.add_argument("--k", type=int, default=1)
    ap.add_argument("--jobs", type=int, default=4)
    ap.add_argument("--budget-usd", type=float, default=5.0)
    ap.add_argument("--timeout", type=float, default=120.0)
    ap.add_argument(
        "--max-calls",
        type=int,
        default=3,
        help="non-skill tool calls before deciding 'no skill'",
    )
    ap.add_argument("--baseline", type=Path)
    a = ap.parse_args(argv)
    try:
        cases = load_cases(a.cases)
        base = (
            json.loads(a.baseline.read_text(encoding="utf-8"))["metrics"]
            if a.baseline
            else None
        )
    except (CaseError, OSError, KeyError, json.JSONDecodeError) as e:
        print(f"error: {e}", file=sys.stderr)
        return 2
    if a.k < 1 or a.max_calls < 1:
        print("error: --k and --max-calls must be >= 1", file=sys.stderr)
        return 2
    out: Path = a.out
    (out / "cwd").mkdir(parents=True, exist_ok=True)
    (out / "mcp-empty.json").write_text('{"mcpServers": {}}\n', encoding="utf-8")
    cfg = {
        "bin": a.bin,
        "model": a.model,
        "thinking": a.thinking,
        "k": a.k,
        "jobs": a.jobs,
        "budget_usd": a.budget_usd,
        "timeout": a.timeout,
        "max_calls": a.max_calls,
        "out": str(out),
    }
    rows, unrun = run_all(cfg, cases)
    metrics = compute_metrics(rows)
    cmp = compare(metrics, base) if base else None
    (out / "results.json").write_text(
        json.dumps(
            {
                "config": cfg,
                "rows": rows,
                "unrun": unrun,
                "metrics": metrics,
                "comparison": cmp,
            },
            indent=2,
        ),
        encoding="utf-8",
    )
    report = render(metrics, unrun, cmp)
    (out / "report.md").write_text(report, encoding="utf-8")
    print(report)
    return 1 if unrun or metrics["errors"] else 0


if __name__ == "__main__":
    sys.exit(main())
