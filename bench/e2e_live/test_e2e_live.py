"""Offline tests: no network, no spend. The arm is a fake executable passed through BENCH_E2E_LIVE_ARM."""

from __future__ import annotations

import json
import stat
from pathlib import Path

import pytest

from bench.e2e_live import __main__ as cli
from bench.e2e_live import runner
from bench.e2e_live.smokes import SMOKES, Outcome, Smoke, Step

FAKE_ARM = """#!/usr/bin/env python3
import json, os, sys
a = sys.argv[1:]
sd = a[a.index("--session-dir") + 1]
cost = float(os.environ.get("FAKE_COST", "0.01"))
if cost >= 0:
    msg = {"role": "assistant", "usage": {"cost": {"total": cost}}}
    open(os.path.join(sd, "s.jsonl"), "a").write(json.dumps({"type": "message", "message": msg}) + "\\n")
if os.environ.get("FAKE_EXIT"):
    print("boom", file=sys.stderr)
    sys.exit(int(os.environ["FAKE_EXIT"]))
if "rpc" in a:
    line = sys.stdin.readline()
    if os.environ.get("FAKE_NO_SETTLE"):
        sys.stdin.read()
        sys.exit(0)
    print(json.dumps({"type": "response", "command": "prompt", "success": True}), flush=True)
    m = {"role": "assistant", "content": [{"type": "text", "text": "RPC-OK-6620"}]}
    print(json.dumps({"type": "message_end", "message": m}), flush=True)
    print(json.dumps({"type": "agent_settled", "aborted": False}), flush=True)
    sys.stdin.read()
    sys.exit(0)
print(os.environ.get("FAKE_OUT", "ok"))
"""


@pytest.fixture
def fake_arm(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    arm = tmp_path / "arm"
    arm.write_text(FAKE_ARM)
    arm.chmod(arm.stat().st_mode | stat.S_IXUSR)
    monkeypatch.setenv("BENCH_E2E_LIVE_ARM", str(arm))
    monkeypatch.setenv("NYCODE_E2E_LIVE", "1")
    return arm


def _always_ok(_cwd: Path, _outs: list[Outcome]) -> str | None:
    return None


def _smoke(name: str, rpc: bool = False) -> Smoke:
    return Smoke(
        name, (Step(("--mode", "rpc") if rpc else ("-p",), "hi", rpc=rpc),), _always_ok
    )


def _session(tmp_path: Path, lines: list[object]) -> Path:
    (tmp_path / "x.jsonl").write_text(
        "\n".join(x if isinstance(x, str) else json.dumps(x) for x in lines) + "\n"
    )
    return tmp_path


def _assistant(cost: object) -> dict[str, object]:
    return {
        "type": "message",
        "message": {"role": "assistant", "usage": {"cost": {"total": cost}}},
    }


# --- refusals -------------------------------------------------------------------------------------------------


def test_refuses_without_opt_in(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.delenv("NYCODE_E2E_LIVE", raising=False)
    assert cli.main(["--budget-usd", "1"]) == 2
    assert "NYCODE_E2E_LIVE=1" in capsys.readouterr().err


def test_refuses_opt_in_other_than_one(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("NYCODE_E2E_LIVE", "true")
    assert cli.main(["--budget-usd", "1"]) == 2


@pytest.mark.parametrize("value", ["2.01", "0", "-1", "nan", "inf", "abc"])
def test_refuses_bad_budget(monkeypatch: pytest.MonkeyPatch, value: str) -> None:
    monkeypatch.setenv("NYCODE_E2E_LIVE", "1")
    assert cli.main(["--budget-usd", value, "--dry-run"]) == 2


def test_budget_is_required(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("NYCODE_E2E_LIVE", "1")
    assert cli.main(["--dry-run"]) == 2


def test_budget_of_exactly_two_is_accepted(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("NYCODE_E2E_LIVE", "1")
    assert cli.main(["--budget-usd", "2", "--dry-run"]) == 0


# --- dry run --------------------------------------------------------------------------------------------------


def test_dry_run_lists_smokes_and_calls_nothing(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str], tmp_path: Path
) -> None:
    monkeypatch.setenv("NYCODE_E2E_LIVE", "1")
    monkeypatch.setenv("BENCH_E2E_LIVE_ARM", str(tmp_path / "must-not-run"))
    assert (
        cli.main(["--budget-usd", "2", "--dry-run", "--out", str(tmp_path / "out")])
        == 0
    )
    out = capsys.readouterr().out
    assert "claude-haiku-5-5" in out and "budget 2 USD" in out
    assert all(s.name in out for s in SMOKES) and len(SMOKES) == 10
    assert not (tmp_path / "out").exists()


def test_model_override_is_announced(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setenv("NYCODE_E2E_LIVE", "1")
    assert cli.main(["--budget-usd", "1", "--dry-run", "--model", "x/y"]) == 0
    assert "OVERRIDE" in capsys.readouterr().out


# --- cost from session files ----------------------------------------------------------------------------------


def test_cost_sums_assistant_and_usage_entries(tmp_path: Path) -> None:
    d = _session(
        tmp_path,
        [
            {"type": "session"},
            {"type": "message", "message": {"role": "user", "content": "x"}},
            _assistant(0.25),
            _assistant(0.5),
            {"type": "usage", "usage": {"cost": {"total": 0.125}}},
            {"type": "label"},
            [1],
            "",
        ],
    )
    assert runner.session_cost(d) == pytest.approx(0.875)


def test_cost_reads_nested_files(tmp_path: Path) -> None:
    sub = tmp_path / "a" / "b"
    sub.mkdir(parents=True)
    _session(sub, [_assistant(0.1)])
    assert runner.session_cost(tmp_path) == pytest.approx(0.1)


@pytest.mark.parametrize(
    "lines",
    [
        [],
        [{"type": "message", "message": {"role": "user"}}],
        [_assistant(None)],
        [_assistant("0.1")],
        [_assistant(True)],
        [_assistant(-1)],
        [_assistant(float("nan"))],
        [{"type": "message", "message": {"role": "assistant"}}],
        ["{not json"],
        [{"type": "message", "message": "x"}],
    ],
)
def test_cost_is_unknown_when_unreadable(tmp_path: Path, lines: list[object]) -> None:
    assert runner.session_cost(_session(tmp_path, lines)) is None


def test_cost_unknown_for_undecodable_file(tmp_path: Path) -> None:
    (tmp_path / "x.jsonl").write_bytes(b"\xff\xfe\x00")
    assert runner.session_cost(tmp_path) is None


def test_cost_unknown_without_files(tmp_path: Path) -> None:
    assert runner.session_cost(tmp_path) is None


# --- the runner against the fake arm --------------------------------------------------------------------------


def test_run_all_passes_and_sums_cost(fake_arm: Path) -> None:
    results = runner.run_all("m", 1.0, [_smoke("a"), _smoke("b", rpc=True)])
    assert [r.status for r in results] == ["pass", "pass"]
    assert [r.cost_usd for r in results] == [pytest.approx(0.01)] * 2


def test_budget_cuts_remaining_smokes(
    fake_arm: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("FAKE_COST", "0.6")
    results = runner.run_all(
        "m", 1.0, [_smoke("a"), _smoke("b"), _smoke("c"), _smoke("d")]
    )
    assert [r.status for r in results] == ["pass", "pass", "not_run", "not_run"]
    assert results[2].reason == "budget exhausted"


def test_remaining_budget_is_passed_to_the_arm(
    fake_arm: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    seen: list[list[str]] = []
    real = runner.run_step

    def spy(cmd: list[str], cwd: Path, step: Step, timeout: float) -> Outcome:
        seen.append(cmd)
        return real(cmd, cwd, step, timeout)

    monkeypatch.setattr(runner, "run_step", spy)
    monkeypatch.setenv("FAKE_COST", "0.5")
    runner.run_all("the-model", 1.5, [_smoke("a"), _smoke("b")])
    caps = [c[c.index("--max-budget-usd") + 1] for c in seen]
    assert caps == ["1.5000", "1.0000"]
    assert all(
        c[c.index("--model") + 1] == "the-model" and "--bypass" in c for c in seen
    )
    sessions = [Path(c[c.index("--session-dir") + 1]) for c in seen]
    assert all(s.name == "sessions" for s in sessions)


def test_unreadable_cost_is_a_failure(
    fake_arm: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("FAKE_COST", "-1")  # the fake arm writes no session file
    [result] = runner.run_all("m", 1.0, [_smoke("a")])
    assert (
        result.status == "fail" and "cost" in result.reason and result.cost_usd is None
    )


def test_unknown_spend_stops_the_remaining_smokes(
    fake_arm: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Fail closed: a smoke whose spend is unknown counts as the whole budget, so no later smoke runs on a guess.
    monkeypatch.setenv("FAKE_COST", "-1")
    results = runner.run_all("m", 1.0, [_smoke("a"), _smoke("b"), _smoke("c")])
    assert [r.status for r in results] == ["fail", "not_run", "not_run"]
    assert results[1].reason == "spend of a unknown"


def _two_steps(name: str) -> Smoke:
    return Smoke(name, (Step(("-p",), "one"), Step(("-p",), "two")), _always_ok)


def test_a_later_step_gets_only_what_the_smoke_has_not_spent(
    fake_arm: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Steps that open separate sessions must not each get the whole remaining budget.
    seen: list[list[str]] = []
    real = runner.run_step

    def spy(cmd: list[str], cwd: Path, step: Step, timeout: float) -> Outcome:
        seen.append(cmd)
        return real(cmd, cwd, step, timeout)

    monkeypatch.setattr(runner, "run_step", spy)
    monkeypatch.setenv("FAKE_COST", "0.5")
    [result] = runner.run_all("m", 1.5, [_two_steps("a")])
    caps = [c[c.index("--max-budget-usd") + 1] for c in seen]
    assert caps == ["1.5000", "1.0000"]
    assert result.status == "pass" and result.cost_usd == pytest.approx(1.0)


def test_a_step_after_an_unknown_spend_does_not_run(
    fake_arm: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    seen: list[list[str]] = []
    real = runner.run_step

    def spy(cmd: list[str], cwd: Path, step: Step, timeout: float) -> Outcome:
        seen.append(cmd)
        return real(cmd, cwd, step, timeout)

    monkeypatch.setattr(runner, "run_step", spy)
    monkeypatch.setenv("FAKE_COST", "-1")
    [result] = runner.run_all("m", 1.0, [_two_steps("a")])
    assert len(seen) == 1
    assert result.status == "fail" and result.reason == "spend unknown after step 1"


def test_a_smoke_that_spent_its_budget_runs_no_further_step(
    fake_arm: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("FAKE_COST", "0.6")
    [result] = runner.run_all("m", 0.5, [_two_steps("a")])
    assert result.status == "fail" and result.reason == "budget spent after step 1"


def test_nonzero_exit_is_a_failure(
    fake_arm: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("FAKE_EXIT", "3")
    [result] = runner.run_all("m", 1.0, [_smoke("a")])
    assert (
        result.status == "fail"
        and "exit code 3" in result.reason
        and "boom" in result.reason
    )


def test_missing_arm_is_a_failure(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.setenv("BENCH_E2E_LIVE_ARM", str(tmp_path / "nope"))
    [result] = runner.run_all("m", 1.0, [_smoke("a")])
    assert result.status == "fail" and "could not run" in result.reason


def test_timeout_is_a_failure(fake_arm: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    sleeper = fake_arm.parent / "sleeper"
    sleeper.write_text("#!/bin/sh\nsleep 5\n")
    sleeper.chmod(0o755)
    monkeypatch.setenv("BENCH_E2E_LIVE_ARM", str(sleeper))
    result = runner.run_smoke(_smoke("a"), "m", 1.0, timeout=0.2)
    assert result.status == "fail" and "could not run" in result.reason


def test_rpc_without_settle_is_a_failure(
    fake_arm: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("FAKE_NO_SETTLE", "1")
    result = runner.run_smoke(_smoke("a", rpc=True), "m", 1.0, timeout=1.0)
    assert result.status == "fail" and "agent_settled" in result.reason


def test_fixtures_are_written_to_the_cwd(fake_arm: Path) -> None:
    seen: list[str] = []

    def check(cwd: Path, _o: list[Outcome]) -> str | None:
        seen.append((cwd / "f.txt").read_text())
        return None

    smoke = Smoke("a", (Step(("-p",), "x"),), check, {"f.txt": "data"})
    assert runner.run_smoke(smoke, "m", 1.0).status == "pass"
    assert seen == ["data"]


def test_check_failure_is_reported(fake_arm: Path) -> None:
    smoke = Smoke("a", (Step(("-p",), "x"),), lambda _c, _o: "nope")
    result = runner.run_smoke(smoke, "m", 1.0)
    assert (result.status, result.reason) == ("fail", "nope")


# --- main end to end with the fake arm ------------------------------------------------------------------------


def test_main_writes_report_and_exits_1_on_failed_smokes(
    fake_arm: Path, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    out = tmp_path / "out"
    assert (
        cli.main(["--budget-usd", "1", "--out", str(out)]) == 1
    )  # the fake arm answers "ok": checks fail
    [report_file] = out.glob("*.json")
    report = json.loads(report_file.read_text())
    assert (
        report["model"] == "anthropic/claude-haiku-5-5"
        and report["model_overridden"] is False
    )
    assert report["budget_usd"] == 1 and len(report["smokes"]) == 10
    assert report["total_cost_usd"] == pytest.approx(
        0.11
    )  # 10 smokes, continue has two steps
    assert {"ok", "seconds", "cost_usd", "reason", "name", "status"} <= set(
        report["smokes"][0]
    )
    assert len(report["version"]) in (7, 40) or report["version"] == "unknown"
    assert "total $" in capsys.readouterr().out


def test_main_exits_0_when_every_smoke_passes(
    fake_arm: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(cli, "SMOKES", (_smoke("a"),))
    monkeypatch.setattr(runner, "SMOKES", (_smoke("a"),))
    monkeypatch.setattr(
        cli, "run_all", lambda m, b: runner.run_all(m, b, (_smoke("a"),))
    )
    assert (
        cli.main(["--budget-usd", "1", "--model", "other/m", "--out", str(tmp_path)])
        == 0
    )
    [f] = tmp_path.glob("*.json")
    report = json.loads(f.read_text())
    assert report["model"] == "other/m" and report["model_overridden"] is True


def test_default_out_dir_is_the_state_dir() -> None:
    assert str(runner.DEFAULT_OUT).endswith(".local/state/bench/e2e-live")


# --- the smokes' own checks against sample outputs ------------------------------------------------------------


def _smoke_named(name: str) -> Smoke:
    return next(s for s in SMOKES if s.name == name)


def _ok(stdout: str) -> list[Outcome]:
    return [Outcome(0, stdout, "")]


def _ev(**kw: object) -> str:
    return json.dumps(kw)


def test_text_exact_check() -> None:
    check = _smoke_named("text_exact").check
    assert check(Path("."), _ok("LIVE-OK-7431\n")) is None
    assert check(Path("."), _ok("LIVE-OK-7431.")) is not None
    assert check(Path("."), _ok("Sure! LIVE-OK-7431")) is not None


def test_stdout_checks() -> None:
    assert _smoke_named("tool_read").check(Path("."), _ok("tangerine-8842")) is None
    assert _smoke_named("tool_read").check(Path("."), _ok("unknown")) is not None
    grep = _smoke_named("tool_grep").check
    assert grep(Path("."), _ok("b.txt")) is None
    assert grep(Path("."), _ok("a.txt and b.txt")) is not None
    assert grep(Path("."), _ok("none")) is not None
    assert _smoke_named("thinking_low").check(Path("."), _ok("391")) is None
    assert _smoke_named("thinking_low").check(Path("."), _ok("390")) is not None


def test_json_events_check() -> None:
    check = _smoke_named("json_events").check
    msg = {"role": "assistant", "content": [{"type": "text", "text": "JSON-EV-2208"}]}
    good = "\n".join(
        [
            _ev(type="session", version=3),
            _ev(type="agent_start"),
            _ev(type="message_end", message={"role": "user", "content": "x"}),
            _ev(type="message_end", message=msg),
            _ev(type="agent_end"),
            _ev(type="agent_settled", aborted=False),
        ]
    )
    assert check(Path("."), _ok(good)) is None
    assert check(Path("."), _ok(good + "\nplain text")) == "stdout is not pure JSONL"
    assert check(Path("."), _ok(good + "\n[1]")) == "stdout is not pure JSONL"
    assert (
        check(Path("."), _ok(good.split("\n", 1)[1]))
        == "first record is not the session header"
    )
    assert check(Path("."), _ok("")) == "first record is not the session header"
    assert "missing events" in (check(Path("."), _ok(_ev(type="session"))) or "")
    wrong = good.replace("JSON-EV-2208", "other")
    assert check(Path("."), _ok(wrong)) == "no assistant message_end with the token"
    as_text = good.replace(
        json.dumps(msg), json.dumps({"role": "assistant", "content": "JSON-EV-2208"})
    )
    assert check(Path("."), _ok(as_text)) is None


def test_rpc_check() -> None:
    check = _smoke_named("rpc_prompt").check
    msg = {"role": "assistant", "content": [{"type": "text", "text": "RPC-OK-6620"}]}
    resp = _ev(type="response", command="prompt", success=True)
    end = _ev(type="message_end", message=msg)
    settled = _ev(type="agent_settled", aborted=False)
    assert check(Path("."), _ok(f"{resp}\n{end}\n{settled}")) is None
    assert check(Path("."), _ok(f"{end}\n{settled}")) == "prompt was not accepted"
    assert (
        check(
            Path("."),
            _ok(
                "\n".join([_ev(type="response", command="prompt", success=False), end])
            ),
        )
        is not None
    )
    assert check(Path("."), _ok(f"{resp}\n{end}")) == "no agent_settled record"
    assert (
        check(Path("."), _ok(f"{resp}\n{settled}"))
        == "no assistant message_end with the token"
    )
    assert check(Path("."), _ok("garbage")) == "stdout is not pure JSONL"


def test_continue_check() -> None:
    check = _smoke_named("session_continue").check
    assert (
        check(Path("."), [Outcome(0, "ack", ""), Outcome(0, "ZEPHYR-5530", "")]) is None
    )
    assert (
        check(Path("."), [Outcome(0, "ack", ""), Outcome(0, "dunno", "")]) is not None
    )
    assert check(Path("."), [Outcome(0, "ack", "")]) == "second step did not run"


def test_file_checks(tmp_path: Path) -> None:
    write, edit, bash = (
        _smoke_named(n).check for n in ("tool_write", "tool_edit", "tool_bash")
    )
    assert write(tmp_path, []) == "out.txt was not created"
    (tmp_path / "out.txt").write_text("write-proof-5521\n")
    assert write(tmp_path, []) is None
    (tmp_path / "note.txt").write_text("color: red\n")
    assert "expected" in (edit(tmp_path, []) or "")
    (tmp_path / "note.txt").write_text("color: blue\n")
    assert edit(tmp_path, []) is None
    (tmp_path / "bash.txt").write_text("bash-proof-3391\n")
    assert bash(tmp_path, []) is None


def test_smoke_set_shape() -> None:
    assert len({s.name for s in SMOKES}) == len(SMOKES) == 10
    for s in SMOKES:
        for step in s.steps:
            assert "--tools" in step.args and step.prompt
    assert (
        SMOKES[0].steps[0].rpc is False
        and _smoke_named("rpc_prompt").steps[0].rpc is True
    )
    assert "-c" in _smoke_named("session_continue").steps[1].args
    assert "low" in _smoke_named("thinking_low").steps[0].args
