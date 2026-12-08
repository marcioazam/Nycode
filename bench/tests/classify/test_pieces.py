"""Harness-piece telemetry and the file -> piece -> task maps of the adaptive bench-pr (spec B6.1, B6.2)."""

import json
from pathlib import Path

from bench.classify import pieces
from bench.metrics import trace


def _cc_line(name: str, args: dict[str, object], cid: str) -> str:
    msg = {"type": "assistant", "message": {"id": "m" + cid, "content": [{"type": "tool_use", "id": cid, "name": name, "input": args}]}}  # fmt: skip
    return json.dumps(msg)


def test_fired_normalizes_tool_names_and_detects_skills_and_mcp() -> None:
    text = "\n".join(
        [
            _cc_line("Bash", {"command": "ls"}, "1"),
            _cc_line("MultiEdit", {"file_path": "a.py"}, "2"),
            _cc_line("Read", {"file_path": "/x/resources/skills/tdd/SKILL.md"}, "3"),
            _cc_line("mcp__exa__web_search", {}, "4"),
            _cc_line("TodoWrite", {}, "5"),
            _cc_line("Task", {}, "6"),
        ]
    )
    got = pieces.fired(trace.parse(text))
    assert got == {
        "tool:bash",
        "tool:edit",
        "tool:read",
        "skill:tdd",
        "tool:mcp",
        "tool:todo",
        "tool:subagent",
    }


def test_fired_empty_trace() -> None:
    assert pieces.fired(trace.parse("")) == set()


def test_extension_tools_resolves_literal_and_constant_names(tmp_path: Path) -> None:
    ext = tmp_path / "packages/coding-agent/src/extensions"
    (ext / "todo").mkdir(parents=True)
    (ext / "todo/index.ts").write_text(
        'const TOOL_NAME = "todo";\nnycode.registerTool({\n\tname: TOOL_NAME,\n});\n'
    )
    (ext / "web").mkdir()
    (ext / "web/fetch.ts").write_text(
        'nycode.registerTool({ name: "web_fetch", label: "x" });\n'
    )
    (ext / "footer").mkdir()
    (ext / "footer/index.ts").write_text("export const x = 1;\n")
    assert pieces.extension_tools(tmp_path) == {"todo": ["todo"], "web": ["web_fetch"]}


def test_owners_cover_core_tools_extensions_and_skills(tmp_path: Path) -> None:
    src = tmp_path / "packages/coding-agent/src"
    (src / "core/tools").mkdir(parents=True)
    for f in ("bash.ts", "bash-exit.ts", "edit.ts", "truncate.ts", "index.ts"):
        (src / "core/tools" / f).write_text("")
    (src / "extensions/todo").mkdir(parents=True)
    (src / "extensions/todo/index.ts").write_text('registerTool({ name: "todo" })')
    (tmp_path / "packages/coding-agent/resources/skills/tdd").mkdir(parents=True)
    (tmp_path / "packages/coding-agent/resources/skills/tdd/SKILL.md").write_text("")
    own = pieces.owners(tmp_path)
    assert own["tool:bash"] == [
        "packages/coding-agent/src/core/tools/bash-exit.ts",
        "packages/coding-agent/src/core/tools/bash.ts",
    ]
    assert own["tool:edit"] == ["packages/coding-agent/src/core/tools/edit.ts"]
    assert own["tool:todo"] == ["packages/coding-agent/src/extensions/todo/index.ts"]
    assert own["skill:tdd"] == ["packages/coding-agent/resources/skills/tdd/SKILL.md"]
    assert not any("truncate.ts" in f for fs in own.values() for f in fs)


def test_file_pieces_follows_imports_and_marks_shared_files() -> None:
    graph = {
        "a/bash.ts": ["a/util.ts", "a/shared.ts"],
        "a/edit.ts": ["a/shared.ts"],
        "a/todo.ts": ["a/shared.ts"],
        "a/web.ts": ["a/shared.ts"],
        "a/util.ts": ["a/deep.ts"],
    }
    own = {
        "tool:bash": ["a/bash.ts"],
        "tool:edit": ["a/edit.ts"],
        "tool:todo": ["a/todo.ts"],
        "tool:web_fetch": ["a/web.ts"],
    }
    fp = pieces.file_pieces(graph, own, core_fanout=3)
    assert fp["a/bash.ts"] == ["tool:bash"]
    assert fp["a/deep.ts"] == ["tool:bash"]  # reached only through bash
    assert fp["a/shared.ts"] == [pieces.CORE]  # four pieces > fan-out 3
    assert "a/other.ts" not in fp


def test_graph_from_metafile_maps_dist_to_source() -> None:
    meta = {
        "inputs": {
            "packages/coding-agent/dist/core/tools/bash.js": {
                "imports": [
                    {"path": "packages/coding-agent/dist/core/tools/truncate.js"},
                    {"path": "node:fs"},
                ]
            },
            "node_modules/x/index.js": {"imports": []},
        }
    }
    g = pieces.graph_from_metafiles([meta])
    assert g == {
        "packages/coding-agent/src/core/tools/bash.ts": [
            "packages/coding-agent/src/core/tools/truncate.ts"
        ]
    }


def test_piece_tasks_shares_and_uncovered() -> None:
    fired_runs = [
        ("s4/plan-a", {"tool:bash"}),
        ("s4/plan-a", {"tool:bash", "tool:read"}),
        ("s8/hard-b", {"tool:edit"}),
    ]
    pt = pieces.piece_tasks(fired_runs)
    assert pt == {
        "tool:bash": {"s4/plan-a": 1.0},
        "tool:read": {"s4/plan-a": 0.5},
        "tool:edit": {"s8/hard-b": 1.0},
    }
    assert pieces.uncovered({"tool:bash": [], "tool:dap": []}, pt) == ["tool:dap"]


def test_document_hash_is_stable_and_detects_edits() -> None:
    doc = pieces.seal({"version": 1, "file_pieces": {"a": ["tool:bash"]}})
    assert pieces.verify(doc)
    doc["file_pieces"]["a"] = ["tool:edit"]
    assert not pieces.verify(doc)
