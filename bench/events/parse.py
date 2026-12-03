"""Reads the event stream an arm prints: cost, tokens, turns, tool errors, the final text and the run's error.

`kind` is the arm family: "cc" (Claude Code stream-json) or "pi" (Nycode and pi JSON mode).
"""

import json
import re
from collections.abc import Iterable
from typing import Any

SUBAGENT_NAMES = {"Task", "Agent", "subagent"}
QUESTION_NAMES = {"AskUserQuestion", "question"}
RATE_LIMIT_ERR = "infra: provider rate limit (429)"
_RATE_LIMIT = re.compile(
    r"rate_limit_error|rate limit|quota exceeded \(account usage limit", re.IGNORECASE
)
_USAGE = {
    "input": ("input", "input_tokens"),
    "output": ("output", "output_tokens"),
    "cache_read": ("cacheRead", "cache_read_input_tokens"),
    "cache_write": ("cacheWrite", "cache_creation_input_tokens"),
}


def _walk(o: Any) -> Iterable[Any]:
    yield o
    if isinstance(o, dict):
        for v in o.values():
            yield from _walk(v)
    elif isinstance(o, list):
        for v in o:
            yield from _walk(v)


def _text_of(content: Any) -> str:
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        return "".join(
            b.get("text", "")
            for b in content
            if isinstance(b, dict) and b.get("type") == "text"
        )
    return ""


def _usage(u: Any, kind: str) -> dict[str, int] | None:
    i = 1 if kind == "cc" else 0
    if not isinstance(u, dict) or not any(names[i] in u for names in _USAGE.values()):
        return None  # a usage block with the cost only carries no token record
    return {k: int(u.get(names[i]) or 0) for k, names in _USAGE.items()}


def pi_msg_cost(msg: dict[str, Any]) -> float:
    """Cost of one pi message_end event: assistant spend plus any child subagent spend."""
    role = msg.get("role")
    if role == "assistant":
        return float(((msg.get("usage") or {}).get("cost") or {}).get("total") or 0.0)
    if role == "toolResult" and msg.get("toolName") in SUBAGENT_NAMES:
        # Child sessions bill apart from the main one: their usage reaches the transcript in details.results[].usage.cost.
        details = msg.get("details")
        results = details.get("results") if isinstance(details, dict) else None
        return sum(
            float(r["usage"].get("cost") or 0.0)
            for r in (results if isinstance(results, list) else [])
            if isinstance(r, dict) and isinstance(r.get("usage"), dict)
        )
    return 0.0


def parse_events(text: str, kind: str) -> dict[str, Any]:
    """cost, final text, subagent use, error and the METRICS from a headless cc (stream-json) or pi (json)
    transcript."""
    events: list[Any] = []
    for line in text.splitlines():
        try:
            events.append(json.loads(line))
        except ValueError:
            continue
    if not events:
        try:
            events = [json.loads(text)]
        except ValueError:
            pass
    cost, final, err = 0.0, "", None
    sub = False
    asked_tool = False
    question_texts: list[str] = []
    used: list[dict[str, int]] = []  # usage of each assistant message, in order
    extra: list[
        dict[str, int]
    ] = []  # usage of model calls outside the messages (compaction summaries)
    total: dict[str, int] | None = None  # cc: the cumulative usage of the result event
    seen: set[str] = set()  # cc repeats an assistant message once per content block
    turns = tool_errors = 0
    for ev in events:
        if not isinstance(ev, dict):
            continue
        for node in _walk(ev):
            if not isinstance(node, dict):
                continue
            is_call = node.get("type") in ("tool_use", "toolCall") or node.get(
                "toolName"
            )
            name = node.get("name") or node.get("toolName")
            if is_call and name in SUBAGENT_NAMES:
                sub = True
            if is_call and name in QUESTION_NAMES:
                asked_tool = True
                if payload := node.get("arguments") or node.get("input"):
                    question_texts.append(json.dumps(payload, ensure_ascii=False))
        if kind == "cc" and ev.get("type") in ("assistant", "user"):
            msg = ev.get("message") or {}
            if ev["type"] == "user":
                content = msg.get("content")
                tool_errors += sum(
                    1 for b in (content if isinstance(content, list) else [])
                    if isinstance(b, dict) and b.get("type") == "tool_result" and b.get("is_error")
                )  # fmt: skip
            elif (mid := str(msg.get("id") or len(seen))) not in seen:
                seen.add(mid)
                turns += 1
                if u := _usage(msg.get("usage"), kind):
                    used.append(u)
        if kind == "cc" and ev.get("type") == "result":
            total = _usage(ev.get("usage"), kind)
            cost = float(ev.get("total_cost_usd") or 0.0)
            final = str(ev.get("result") or "")
            if ev.get("is_error"):
                err = str(ev.get("subtype") or "error")
        if kind == "pi" and ev.get("type") == "compaction_end":
            # The summary call is paid outside the messages; count it, or compacting more looks cheaper.
            summary = (ev.get("result") or {}).get("usage") or {}
            cost += float((summary.get("cost") or {}).get("total") or 0.0)
            if u := _usage(summary, kind):
                extra.append(u)
        if kind == "pi" and ev.get("type") == "message_end":
            msg = ev.get("message") or {}
            if msg.get("role") == "toolResult" and msg.get("isError"):
                tool_errors += 1
            cost += pi_msg_cost(msg)
            if msg.get("role") == "assistant":
                turns += 1
                if u := _usage(msg.get("usage"), kind):
                    used.append(u)
                final = _text_of(msg.get("content")) or final
                if msg.get("stopReason") == "error":
                    err = str(msg.get("errorMessage") or "provider error")[:200]
                    if _RATE_LIMIT.search(str(msg.get("errorMessage"))):
                        err = RATE_LIMIT_ERR  # pi in -p waited for the reset until the timeout (gate #28)
                elif err == RATE_LIMIT_ERR:
                    err = None  # a later good reply: the limit passed
    if not events:
        err = "no events"
    first = used[0] if used else None
    return {
        "cost": cost, "final": final, "subagents": sub, "asked_tool": asked_tool,
        "question_text": "\n".join(question_texts), "error": err,
        "tokens": total or ({k: sum(u[k] for u in used + extra) for k in _USAGE} if used else None),
        "turns": turns or None,
        "tool_errors": tool_errors if turns else None,
        "first_request_tokens": first and first["input"] + first["cache_read"] + first["cache_write"],
    }  # fmt: skip
