"""Seeded-session cases and the cost of compaction summaries (long suite s10)."""

import json
from pathlib import Path

from bench import runners as rn
from bench.events.parse import parse_events
from bench.tests.helpers import CC_ARM, PI_ARM, make_case, script


def test_pi_cost_and_tokens_include_the_compaction_summary_call() -> None:
    """A compaction is a paid model call outside the messages: an arm that compacts more must not look cheaper."""
    usage = {"input": 100, "output": 10, "cacheRead": 0, "cacheWrite": 0}
    reply = {
        "type": "message_end",
        "message": {"role": "assistant", "content": [], "usage": usage | {"cost": {"total": 0.5}}},
    }  # fmt: skip
    summary = {
        "type": "compaction_end",
        "result": {"usage": {"input": 4000, "output": 300, "cost": {"total": 0.25}}},
    }
    out = "\n".join(json.dumps(e) for e in (reply, summary, {"type": "compaction_end", "result": None}))  # fmt: skip
    ev = parse_events(out, "pi")
    assert ev["cost"] == 0.75
    assert ev["tokens"] == {"input": 4100, "output": 310, "cache_read": 0, "cache_write": 0}  # fmt: skip
    assert ev["turns"] == 1 and ev["first_request_tokens"] == 100


def test_seeded_session_case_forks_the_session_and_is_refused_by_the_cc_arm(
    tmp_path: Path,
) -> None:
    """A case with `session` starts from a stored conversation: the long history is in the context, not on disk."""
    cmd = rn.arm_cmd("pi", Path("a"), "m", "p", 0.5, Path("/c/seed.jsonl"), Path("/s"))
    assert "--no-session" not in cmd and cmd[-2:] == ["--", "p"]
    assert cmd[cmd.index("--fork") + 1] == "/c/seed.jsonl"
    assert cmd[cmd.index("--session-dir") + 1] == "/s"
    # the arm records its arguments: the absolute seed path, and a session directory; the seed is not copied to the repo
    case = make_case(
        tmp_path / "cases",
        "c1",
        session="seed/session.jsonl",
        test_cmd='grep -q -- "--fork .*/c1/seed/session.jsonl --session-dir /" out.txt && test ! -e seed',
    )
    (Path(case["_dir"]) / "seed").mkdir()
    (Path(case["_dir"]) / "seed" / "session.jsonl").write_text("{}")
    arm = script(tmp_path / "arm", PI_ARM + 'echo "$@" > out.txt\n')
    assert rn.run_case(case, "s4", 0, "pi", arm, "m", {})["passed"]
    refused = rn.run_case(case, "s4", 0, "cc", script(tmp_path / "cc", CC_ARM), "m", {})
    assert (
        not refused["passed"] and refused["error"] == "seeded session: nycode arms only"
    )
