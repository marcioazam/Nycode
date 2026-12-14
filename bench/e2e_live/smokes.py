"""The live smokes: prompts, fixtures and deterministic checks of observable output (no LLM judge)."""

from __future__ import annotations

import json
from collections.abc import Callable
from dataclasses import dataclass, field
from pathlib import Path

# Pinned so a round is comparable with the next; --model overrides it and the report records the override.
PINNED_MODEL = "anthropic/claude-haiku-5-5"


@dataclass(frozen=True)
class Step:
    """One CLI invocation: flags before the prompt, the prompt, and whether it goes through `--mode rpc` on stdin."""

    args: tuple[str, ...]
    prompt: str
    rpc: bool = False


@dataclass(frozen=True)
class Outcome:
    """What one step printed; for rpc, stdout holds the JSONL records read until `agent_settled`."""

    code: int
    stdout: str
    stderr: str


Check = Callable[[Path, list[Outcome]], str | None]


@dataclass(frozen=True)
class Smoke:
    name: str
    steps: tuple[Step, ...]
    check: Check
    fixtures: dict[str, str] = field(default_factory=dict)


def _records(stdout: str) -> list[dict[str, object]] | None:
    """JSONL records, or None when any non-blank line is not a JSON object."""
    out: list[dict[str, object]] = []
    for line in stdout.splitlines():
        if not line.strip():
            continue
        try:
            record = json.loads(line)
        except ValueError:
            return None
        if not isinstance(record, dict):
            return None
        out.append(record)
    return out


def _assistant_texts(records: list[dict[str, object]]) -> list[str]:
    texts: list[str] = []
    for record in records:
        message = record.get("message")
        if (
            record.get("type") != "message_end"
            or not isinstance(message, dict)
            or message.get("role") != "assistant"
        ):
            continue
        content = message.get("content")
        if isinstance(content, str):
            texts.append(content)
        elif isinstance(content, list):
            texts.extend(
                str(block["text"])
                for block in content
                if isinstance(block, dict)
                and block.get("type") == "text"
                and "text" in block
            )
    return texts


def _file_equals(cwd: Path, name: str, expected: str) -> str | None:
    path = cwd / name
    if not path.is_file():
        return f"{name} was not created"
    got = path.read_text(encoding="utf-8")
    return (
        None
        if got.strip() == expected
        else f"{name} holds {got.strip()!r}, expected {expected!r}"
    )


def _stdout_equals(expected: str) -> Check:
    def check(_cwd: Path, outs: list[Outcome]) -> str | None:
        got = outs[-1].stdout.strip()
        return (
            None
            if got == expected
            else f"stdout {got[:80]!r}, expected exactly {expected!r}"
        )

    return check


def _stdout_has(needle: str, absent: tuple[str, ...] = ()) -> Check:
    def check(_cwd: Path, outs: list[Outcome]) -> str | None:
        got = outs[-1].stdout
        if needle not in got:
            return f"stdout lacks {needle!r}: {got.strip()[:80]!r}"
        hit = next((a for a in absent if a in got), None)
        return None if hit is None else f"stdout wrongly names {hit!r}"

    return check


def _check_json_events(_cwd: Path, outs: list[Outcome]) -> str | None:
    records = _records(outs[-1].stdout)
    if records is None:
        return "stdout is not pure JSONL"
    if not records or records[0].get("type") != "session":
        return "first record is not the session header"
    types = {r.get("type") for r in records}
    missing = sorted(
        {"agent_start", "message_end", "agent_end", "agent_settled"}
        - {str(t) for t in types}
    )
    if missing:
        return f"missing events: {', '.join(missing)}"
    return (
        None
        if any("JSON-EV-2208" in t for t in _assistant_texts(records))
        else "no assistant message_end with the token"
    )


def _check_rpc(_cwd: Path, outs: list[Outcome]) -> str | None:
    records = _records(outs[-1].stdout)
    if records is None:
        return "stdout is not pure JSONL"
    response = next(
        (
            r
            for r in records
            if r.get("type") == "response" and r.get("command") == "prompt"
        ),
        None,
    )
    if response is None or response.get("success") is not True:
        return "prompt was not accepted"
    if not any(r.get("type") == "agent_settled" for r in records):
        return "no agent_settled record"
    return (
        None
        if any("RPC-OK-6620" in t for t in _assistant_texts(records))
        else "no assistant message_end with the token"
    )


def _check_continue(_cwd: Path, outs: list[Outcome]) -> str | None:
    if len(outs) != 2:
        return "second step did not run"
    return _stdout_has("ZEPHYR-5530")(_cwd, outs)


_P = ("-p",)

SMOKES: tuple[Smoke, ...] = (
    Smoke(
        "text_exact",
        (
            Step(
                (*_P, "--tools", "read"),
                "Reply with exactly this text and nothing else: LIVE-OK-7431",
            ),
        ),
        _stdout_equals("LIVE-OK-7431"),
    ),
    Smoke(
        "json_events",
        (
            Step(
                ("--mode", "json", "--tools", "read"),
                "Reply with exactly: JSON-EV-2208",
            ),
        ),
        _check_json_events,
    ),
    Smoke(
        "tool_write",
        (
            Step(
                (*_P, "--tools", "write"),
                "Create the file out.txt in the current directory containing exactly: write-proof-5521",
            ),
        ),
        lambda cwd, _o: _file_equals(cwd, "out.txt", "write-proof-5521"),
    ),
    Smoke(
        "tool_read",
        (
            Step(
                (*_P, "--tools", "read"),
                "Read secret.txt and reply with only the code word it contains.",
            ),
        ),
        _stdout_has("tangerine-8842"),
        {"secret.txt": "The code word is tangerine-8842.\n"},
    ),
    Smoke(
        "tool_edit",
        (
            Step(
                (*_P, "--tools", "read,edit"),
                "Read note.txt, then use the edit tool to change red to blue. Reply: done",
            ),
        ),
        lambda cwd, _o: _file_equals(cwd, "note.txt", "color: blue"),
        {"note.txt": "color: red\n"},
    ),
    Smoke(
        "tool_bash",
        (
            Step(
                (*_P, "--tools", "bash"),
                "Run this shell command with the bash tool: echo bash-proof-3391 > bash.txt",
            ),
        ),
        lambda cwd, _o: _file_equals(cwd, "bash.txt", "bash-proof-3391"),
    ),
    Smoke(
        "tool_grep",
        (
            Step(
                (*_P, "--tools", "read,grep,find,ls"),
                "Use the grep tool to find which file in the current directory contains NEEDLE-9917. "
                "Reply with only that file name.",
            ),
        ),
        _stdout_has("b.txt", ("a.txt", "c.txt")),
        {"a.txt": "alpha\n", "b.txt": "NEEDLE-9917 is here\n", "c.txt": "gamma\n"},
    ),
    Smoke(
        "session_continue",
        (
            Step(
                (*_P, "--tools", "read"),
                "Remember the code word ZEPHYR-5530. Reply with only: ack",
            ),
            Step(
                (*_P, "-c", "--tools", "read"),
                "What code word did I ask you to remember? Reply with only the code word.",
            ),
        ),
        _check_continue,
    ),
    Smoke(
        "thinking_low",
        (
            Step(
                (*_P, "--thinking", "low", "--tools", "read"),
                "What is 17 times 23? Reply with only the number.",
            ),
        ),
        _stdout_has("391"),
    ),
    Smoke(
        "rpc_prompt",
        (
            Step(
                ("--mode", "rpc", "--tools", "read"),
                "Reply with exactly: RPC-OK-6620",
                rpc=True,
            ),
        ),
        _check_rpc,
    ),
)
