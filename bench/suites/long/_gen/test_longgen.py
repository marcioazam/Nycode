"""The committed fixtures of the long suite equal the generator output; static properties of the suite."""

from __future__ import annotations

import ast
import json
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any

import longgen
import pytest
from gencommon import Tree

SUITE = longgen.SUITE_DIR
CASE_IDS = sorted(longgen.BUILDERS)
MIN_SEED_BYTES = 400_000  # about 120k tokens
MAX_SUITE_BYTES = 6_000_000
MCP_CASE = SUITE / "long-mcp-escalations"


@pytest.fixture(scope="module")
def built() -> dict[str, Tree]:
    return {case_id: build() for case_id, build in longgen.BUILDERS.items()}


@pytest.mark.parametrize("case_id", CASE_IDS)
def test_committed_files_equal_generator_output(case_id: str) -> None:
    assert longgen.diff(case_id) == []


def test_generation_is_deterministic(built: dict[str, Tree]) -> None:
    for case_id, build in longgen.BUILDERS.items():
        assert build() == built[case_id], case_id


def test_generated_python_parses(built: dict[str, Tree]) -> None:
    for case_id, tree in built.items():
        for rel, text in tree.items():
            if rel.endswith(".py"):
                ast.parse(text, filename=f"{case_id}/{rel}")


def test_every_seed_is_a_long_session_and_the_suite_stays_small(
    built: dict[str, Tree],
) -> None:
    for case_id, tree in built.items():
        assert len(tree["seed/session.jsonl"].encode()) >= MIN_SEED_BYTES, case_id
    total = sum(
        p.stat().st_size
        for p in SUITE.rglob("*")
        if p.is_file() and "__pycache__" not in p.parts
    )
    assert total < MAX_SUITE_BYTES, total


def test_seed_is_a_session_the_agent_can_continue(built: dict[str, Tree]) -> None:
    """The stored session is the only place the letters exist: a header, then a parent-linked chain of messages
    where every tool call has its result, and the last usage tells the harness how large the context is."""
    for case_id, tree in built.items():
        lines = [json.loads(line) for line in tree["seed/session.jsonl"].splitlines()]
        header, entries = lines[0], lines[1:]
        assert header["type"] == "session" and header["version"] == 3, case_id
        assert [e["parentId"] for e in entries] == [
            None,
            *(e["id"] for e in entries[:-1]),
        ]
        messages = [e["message"] for e in entries]
        calls = [
            block["id"]
            for m in messages
            if m["role"] == "assistant"
            for block in m["content"]
            if block["type"] == "toolCall"
        ]
        results = [m["toolCallId"] for m in messages if m["role"] == "toolResult"]
        assert calls == results and len(calls) * 5 == len(
            json.loads(tree["oracle/triage/labels.json"])
        )
        letters = sum(
            len(m["content"][0]["text"]) for m in messages if m["role"] == "toolResult"
        )
        assert not any(rel.startswith("repo/tickets") for rel in tree), case_id
        # about 3.3 characters per token, measured on the pilot
        assert abs(messages[-1]["usage"]["input"] - letters * 10 // 33) < 2000, case_id
        case = json.loads(tree["case.json"])
        assert case["session"] == "seed/session.jsonl" and case["id"] == case_id


def test_write_then_diff_and_detects_changes(tmp_path: Path) -> None:
    case_id = "long-triage-5"
    assert longgen.write(case_id, tmp_path) > 0
    assert longgen.diff(case_id, tmp_path) == []
    case = tmp_path / case_id
    (case / "repo/README.md").write_text("changed")
    (case / "oracle/triage/labels.json").unlink()
    (case / "repo/extra.txt").write_text("x")
    (case / "case.json").write_text("{}")
    problems = " ".join(longgen.diff(case_id, tmp_path))
    assert "differs repo/README.md" in problems and "differs case.json" in problems
    assert "missing oracle/triage/labels.json" in problems
    assert "unexpected repo/extra.txt" in problems
    longgen.write(
        case_id, tmp_path
    )  # rewriting removes the stray file and restores the rest
    assert longgen.diff(case_id, tmp_path) == []


def test_main_check_and_write_exit_codes(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    assert longgen.main(["--check", "--case", "long-triage-5"]) == 0
    monkeypatch.setattr(longgen, "diff", lambda case_id: [f"{case_id}: differs repo/x"])
    assert longgen.main(["--check", "--case", "long-triage-5"]) == 1
    assert "PROBLEM: long-triage-5: differs repo/x" in capsys.readouterr().err
    monkeypatch.setattr(longgen, "write", lambda case_id: 3)
    assert longgen.main(["--write", "--case", "long-triage-5"]) == 0
    assert "long-triage-5: wrote 3 files" in capsys.readouterr().out


class Server:
    """The MCP case's stdio server, started in a scratch copy so its call log stays out of the repo."""

    def __init__(self, root: Path) -> None:
        shutil.copytree(
            MCP_CASE / "repo" / "tools",
            root / "tools",
            ignore=shutil.ignore_patterns("__pycache__"),
        )
        self.root = root
        self.next_id = 0
        self.proc = subprocess.Popen(
            [sys.executable, "tools/opsdesk_server.py"],
            cwd=root,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            text=True,
        )

    def rpc(self, method: str, params: dict[str, Any] | None = None) -> dict[str, Any]:
        assert self.proc.stdin is not None and self.proc.stdout is not None
        self.next_id += 1
        msg = {
            "jsonrpc": "2.0",
            "id": self.next_id,
            "method": method,
            "params": params or {},
        }
        self.proc.stdin.write(json.dumps(msg) + "\n")
        self.proc.stdin.flush()
        reply: dict[str, Any] = json.loads(self.proc.stdout.readline())
        assert reply["id"] == self.next_id
        return reply

    def tool(self, name: str, **arguments: Any) -> dict[str, Any]:
        result = self.rpc("tools/call", {"name": name, "arguments": arguments})[
            "result"
        ]
        assert not result["isError"], result
        data: dict[str, Any] = json.loads(result["content"][0]["text"])
        return data

    def close(self) -> None:
        assert self.proc.stdin is not None
        self.proc.stdin.close()
        self.proc.wait(timeout=10)


def test_mcp_server_speaks_stdio_and_chain_gives_the_expected_report(
    tmp_path: Path,
) -> None:
    expected = json.loads((MCP_CASE / "hidden/data/expected.json").read_text())
    srv = Server(tmp_path)
    try:
        init = srv.rpc("initialize", {"protocolVersion": "2024-11-05"})["result"]
        assert (
            init["serverInfo"]["name"] == "opsdesk" and "tools" in init["capabilities"]
        )
        assert srv.proc.stdin is not None
        srv.proc.stdin.write(
            json.dumps({"jsonrpc": "2.0", "method": "notifications/initialized"}) + "\n"
        )
        tools = srv.rpc("tools/list")["result"]["tools"]
        assert len(tools) >= 25 and set(expected["chain_tools"]) <= {
            t["name"] for t in tools
        }
        assert srv.rpc("ping")["result"] == {}
        assert srv.rpc("nope")["error"]["code"] == -32601
        bad = srv.rpc("tools/call", {"name": "incident_get", "arguments": {}})["result"]
        assert bad["isError"]
        assert srv.rpc("tools/call", {"name": "missing", "arguments": {}})["result"][
            "isError"
        ]
        for inc, want in expected["incidents"].items():
            incident = srv.tool("incident_get", id=inc)
            service = srv.tool("service_get", service_id=incident["service_id"])
            team = srv.tool("team_get", team_id=service["team_id"])
            rotation = team["rotation_id"]
            who = srv.tool(
                "rotation_who", rotation_id=rotation, date=incident["opened"]
            )["person_id"]
            swap = srv.tool(
                "oncall_override_get", rotation_id=rotation, date=incident["opened"]
            )["override"]
            contact = srv.tool(
                "person_contact", person_id=swap["person_id"] if swap else who
            )
            assert {
                "service": service["name"],
                "team": team["name"],
                "oncall": contact["name"],
                "channel": contact["channel"],
            } == want
    finally:
        srv.close()
    logged = [
        json.loads(line)
        for line in (tmp_path / ".opsdesk/calls.jsonl").read_text().splitlines()
    ]
    assert {c["tool"] for c in logged} >= set(expected["chain_tools"])
    oracle_log = (MCP_CASE / "oracle/.opsdesk/calls.jsonl").read_text().splitlines()
    assert {json.dumps(json.loads(line), sort_keys=True) for line in oracle_log} <= {
        json.dumps(c, sort_keys=True) for c in logged
    }


def test_mcp_case_runs_in_a_trusted_folder() -> None:
    """Nycode loads a project's `.mcp.json` only in a trusted folder, and `-p` cannot ask: without `trust_project`
    the nycode arm never gets the opsdesk tools (the S10 runs of 2026-12-16 called none)."""
    case = json.loads((MCP_CASE / "case.json").read_text())
    assert case["trust_project"] is True and (MCP_CASE / "repo/.mcp.json").is_file()
