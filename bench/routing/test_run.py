"""Offline tests for bench.routing.run using a fake CLI."""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path
from typing import Any

import pytest

from bench.routing import run as R

FAKE = f"""#!{sys.executable}
import json, sys, time
p = sys.argv[-1]
def emit(o): print(json.dumps(o), flush=True)
print("not json", flush=True)
emit({{"type": "session"}})
if "CRASH" in p:
    sys.exit(1)
if "NOCOST" in p:
    emit({{"type": "message_end", "message": {{"role": "assistant", "usage": {{}}}}}})
else:
    emit({{"type": "message_end", "message": {{"role": "assistant", "usage": {{"cost": {{"total": 0.5}}}}}}}})
if "SLEEP" in p:
    time.sleep(30)
if "SKILL:" in p:
    emit({{"type": "tool_execution_start", "toolName": "Skill", "args": {{"skill": p.split("SKILL:")[1].split()[0]}}}})
elif "CMD:" in p:
    emit({{"type": "tool_execution_start", "toolName": "skill", "args": {{"command": "/" + p.split("CMD:")[1].split()[0] + " x"}}}})
elif "READ:" in p:
    emit({{"type": "tool_execution_start", "toolName": "read", "args": {{"file_path": "/s/" + p.split("READ:")[1].split()[0] + "/SKILL.md"}}}})
elif "BASH" in p:
    emit({{"type": "tool_execution_start", "toolName": "bash", "args": {{"command": "ls"}}}})
else:
    sys.exit(0)
time.sleep(1)
open("survived", "w").write("x")
"""


@pytest.fixture
def fake(tmp_path: Path) -> str:
    f = tmp_path / "fake"
    f.write_text(FAKE)
    f.chmod(0o755)
    return str(f)


def cfg(tmp_path: Path, fake: str, **kw: object) -> dict[str, Any]:
    (tmp_path / "cwd").mkdir(exist_ok=True)
    (tmp_path / "mcp-empty.json").write_text("{}")
    base = {
        "bin": fake,
        "model": "m",
        "thinking": "low",
        "k": 1,
        "jobs": 2,
        "budget_usd": 100.0,
        "timeout": 10.0,
        "max_calls": 3,
        "out": str(tmp_path),
    }
    return {**base, **kw}


@pytest.mark.parametrize(
    "prompt,pred",
    [
        ("SKILL:tdd go", "tdd"),
        ("CMD:git-workflow go", "git-workflow"),
        ("READ:review go", "review"),
        ("BASH go", None),
        ("nothing", None),
    ],
)
def test_detection_paths(
    tmp_path: Path, fake: str, prompt: str, pred: str | None
) -> None:
    row = R.run_attempt(cfg(tmp_path, fake), R.Case("a", prompt, None), 0)
    assert row["predicted"] == pred and not row["timeout"]
    assert row["cost"] == 0.5 and row["cost_unknown"] == 0


def test_kill_on_first_tool_call(tmp_path: Path, fake: str) -> None:
    R.run_attempt(cfg(tmp_path, fake), R.Case("a", "SKILL:tdd", "tdd"), 0)
    time.sleep(1.6)
    assert not (tmp_path / "cwd" / "survived").exists()


def test_max_calls_decides_no_skill(tmp_path: Path, fake: str) -> None:
    # max_calls 1: the bash call decides and the fake is killed before it writes "survived"
    row = R.run_attempt(cfg(tmp_path, fake, max_calls=1), R.Case("a", "BASH", None), 0)
    time.sleep(1.6)
    assert row["predicted"] is None and row["error"] is None and row["correct"]
    assert not (tmp_path / "cwd" / "survived").exists()
    # max_calls 3: one bash call leaves it undecided; the fake runs on and exits after answering
    row = R.run_attempt(cfg(tmp_path, fake), R.Case("a", "BASH", None), 0)
    assert row["predicted"] is None and row["error"] is None
    assert (tmp_path / "cwd" / "survived").exists()


def test_unknown_cost_and_timeout(tmp_path: Path, fake: str) -> None:
    # The timeout has to cover the fake's start up to its message_end line. Under
    # ci-static's coverage (patch = subprocess) on a loaded host that passed 0.5 s;
    # the fake sleeps 30 s after that line, so 5 s still times out.
    row = R.run_attempt(
        cfg(tmp_path, fake, timeout=5.0), R.Case("a", "SLEEP NOCOST", None), 0
    )
    assert row["timeout"] and row["predicted"] is None and row["cost_unknown"] == 1
    assert (
        row["error"] == "timeout" and not row["correct"]
    )  # undecided is never a correct negative


def test_crash_without_response_is_error(tmp_path: Path, fake: str) -> None:
    row = R.run_attempt(cfg(tmp_path, fake), R.Case("a", "CRASH", None), 0)
    assert row["error"] == "no_response" and not row["correct"] and not row["timeout"]


def test_errors_left_out_of_metrics_and_exit1(tmp_path: Path, fake: str) -> None:
    m = R.compute_metrics(
        [row(None, None), {**row(None, None), "correct": False, "error": "no_response"}]
    )
    assert m["negative_accuracy"] == 1.0 and m["errors"] == 1 and m["attempts"] == 2
    cases = write_cases(
        tmp_path / "c.jsonl",
        [json.dumps({"id": "n", "prompt": "CRASH", "expected": None})],
    )
    assert (
        R.main(["--cases", str(cases), "--out", str(tmp_path / "o"), "--bin", fake])
        == 1
    )
    assert (
        "errors (left out of the metrics): 1"
        in (tmp_path / "o" / "report.md").read_text()
    )


def test_detect_edge_cases() -> None:
    assert R.detect({"type": "x"}) == (False, None)
    assert R.detect(
        {"type": "tool_execution_start", "toolName": "skill", "args": {}}
    ) == (True, None)
    assert R.detect(
        {
            "type": "tool_execution_start",
            "toolName": "read",
            "args": {"path": "/a/b.md"},
        }
    ) == (True, None)
    assert R.detect(
        {
            "type": "tool_execution_start",
            "toolName": "read",
            "args": {"path": "/a/tdd/SKILL.md"},
        }
    ) == (True, "tdd")


def write_cases(p: Path, lines: list[str]) -> Path:
    p.write_text("\n".join(lines) + "\n")
    return p


@pytest.mark.parametrize(
    "lines,msg",
    [
        (["{bad"], ":1: invalid JSON"),
        (["[]"], ":1: case must be an object"),
        (
            [
                '{"id":"a","prompt":"p","expected":null}',
                '{"id":"a","prompt":"p","expected":null}',
            ],
            ":2: duplicate",
        ),
        (['{"id":"a","prompt":" ","expected":null}'], ":1: prompt"),
        (['{"id":"","prompt":"p","expected":null}'], ":1: id"),
        (['{"id":"a","prompt":"p","expected":3}'], ":1: expected"),
        (['{"id":"a","prompt":"p","expected":null,"also":"x"}'], ":1: also"),
        ([], "no cases"),
    ],
)
def test_case_validation(tmp_path: Path, lines: list[str], msg: str) -> None:
    with pytest.raises(R.CaseError, match=msg):
        R.load_cases(write_cases(tmp_path / "c.jsonl", lines))


def test_load_ok(tmp_path: Path) -> None:
    cs = R.load_cases(
        write_cases(
            tmp_path / "c.jsonl",
            ['{"id":"a","prompt":"p","expected":"x","also":["y"]}', ""],
        )
    )
    assert cs == [R.Case("a", "p", "x", ("y",))]


def row(
    exp: str | None, pred: str | None, also: tuple[str, ...] = ()
) -> dict[str, Any]:
    return {
        "id": "i",
        "rep": 0,
        "expected": exp,
        "also": list(also),
        "predicted": pred,
        "correct": R.is_correct(exp, also, pred),
        "cost": 0.0,
        "cost_unknown": 0,
        "timeout": False,
    }


def test_metrics_hand_computed() -> None:
    rows = [
        row("a", "a"),
        row("a", "b"),
        row("a", "c", ("c",)),  # a: TP1 FN1; c acceptable -> TP for c
        row("b", "b"),
        row("b", None),  # b: TP2 (one from a-row? no) see below
        row(None, None),
        row(None, "a"),
    ]  # neg: ok, FP for a
    m = R.compute_metrics(rows)
    s = m["skills"]
    assert (s["a"]["tp"], s["a"]["fp"], s["a"]["fn"]) == (1, 1, 1)
    assert (s["b"]["tp"], s["b"]["fp"], s["b"]["fn"]) == (1, 1, 1)
    assert (s["c"]["tp"], s["c"]["fp"], s["c"]["fn"]) == (1, 0, 0)
    assert (
        s["a"]["precision"] == 0.5 and s["a"]["recall"] == 0.5 and s["a"]["f1"] == 0.5
    )
    assert m["macro_f1"] == pytest.approx(0.5)  # a and b only; c is never expected
    assert m["negative_accuracy"] == 0.5
    assert m["accuracy"] == pytest.approx(4 / 7)


def test_metrics_empty_and_undefined() -> None:
    m = R.compute_metrics([row(None, None)])
    assert m["macro_f1"] == 0.0 and m["negative_accuracy"] == 1.0
    assert R.compute_metrics([row("a", None)])["skills"]["a"]["f1"] == 0.0
    assert R.compute_metrics([row("a", "a")])["negative_accuracy"] is None


def test_baseline_comparison() -> None:
    base = R.compute_metrics([row("a", "a"), row("b", "b"), row("c", "c")])
    cur = R.compute_metrics([row("a", "a"), row("b", None), row("c", "c")])
    cmp = R.compare(cur, base)
    assert cmp["macro_f1_delta"] == pytest.approx(cur["macro_f1"] - 1.0)
    assert cmp["recall_drops"] == [{"skill": "b", "baseline": 1.0, "current": 0.0}]
    text = R.render(cur, ["x#0"], cmp)
    assert "b (1.00 -> 0.00)" in text and "INCOMPLETE" in text and "delta" in text
    assert "none" in R.render(base, [], R.compare(base, base))


def test_budget_stop_exit1_and_outputs(
    tmp_path: Path, fake: str, capsys: pytest.CaptureFixture[str]
) -> None:
    cases = write_cases(
        tmp_path / "c.jsonl",
        [
            json.dumps({"id": f"c{i}", "prompt": f"BASH {i}", "expected": None})
            for i in range(4)
        ],
    )
    out = tmp_path / "o"
    code = R.main(
        [
            "--cases",
            str(cases),
            "--out",
            str(out),
            "--bin",
            fake,
            "--budget-usd",
            "0.5",
            "--jobs",
            "1",
        ]
    )
    assert code == 1
    res = json.loads((out / "results.json").read_text())
    assert len(res["rows"]) == 1 and len(res["unrun"]) == 3
    assert (
        "INCOMPLETE" in (out / "report.md").read_text()
        and "INCOMPLETE" in capsys.readouterr().out
    )


def test_main_full_with_baseline(tmp_path: Path, fake: str) -> None:
    cases = write_cases(
        tmp_path / "c.jsonl",
        [
            json.dumps({"id": "p", "prompt": "SKILL:tdd", "expected": "tdd"}),
            json.dumps({"id": "n", "prompt": "BASH", "expected": None}),
        ],
    )
    out = tmp_path / "o"
    args = ["--cases", str(cases), "--out", str(out), "--bin", fake, "--k", "2"]
    assert R.main(args) == 0
    res = json.loads((out / "results.json").read_text())
    assert res["metrics"]["macro_f1"] == 1.0 and len(res["rows"]) == 4
    assert json.loads((out / "mcp-empty.json").read_text()) == {"mcpServers": {}}
    assert R.main(args + ["--baseline", str(out / "results.json")]) == 0
    assert (
        json.loads((out / "results.json").read_text())["comparison"]["recall_drops"]
        == []
    )


def test_main_errors(tmp_path: Path) -> None:
    c = write_cases(tmp_path / "c.jsonl", ['{"id":"a","prompt":"p","expected":null}'])
    assert (
        R.main(["--cases", str(tmp_path / "missing"), "--out", str(tmp_path / "o")])
        == 2
    )
    assert R.main(["--cases", str(c), "--out", str(tmp_path / "o"), "--k", "0"]) == 2
    assert (
        R.main(["--cases", str(c), "--out", str(tmp_path / "o"), "--max-calls", "0"])
        == 2
    )
    assert (
        R.main(
            [
                "--cases",
                str(c),
                "--out",
                str(tmp_path / "o"),
                "--baseline",
                str(tmp_path / "nope"),
            ]
        )
        == 2
    )
