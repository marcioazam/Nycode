"""Harness pieces of the Nycode arm and the maps the adaptive bench-pr selects tasks with (spec B6.1, B6.2).

piece    something an agent run can be seen using: a tool (`tool:<name>`, core or registered by an extension) or a
         skill (`skill:<name>`). Behavior with no tool call (prompts, hooks, guards, compaction) has no piece: a
         change there is core or security and never selects tasks by map (bench/classify/select.py).
file -> piece   the esbuild import graph of the arm bundle (scripts/build-coding-agent-bundle.mjs writes it when
         NYCODE_BUNDLE_GRAPH is set): a file belongs to every piece whose own files reach it. A file reached by
         more than `core_fanout` pieces is CORE (fail closed: it changes too much to target).
piece -> task   observed use: the share of a task's stored runs in which the piece fired (Predictive Test
         Selection, arXiv 1810.05286, with coverage taken from the agent trace instead of an instrumented test).
Documents are sealed with a sha256 over their canonical JSON so a hand edit without resealing is detected.
"""

from __future__ import annotations

import hashlib
import json
import re
from collections import defaultdict
from collections.abc import Iterable
from pathlib import Path
from typing import Any

from bench import evidence
from bench.classify import affects
from bench.metrics import trace
from bench.sota import official

CORE = "core"
AGENT = "packages/coding-agent"
CORE_TOOLS = ("bash", "read", "edit", "write", "grep", "find", "ls", "powershell")
# Tool names other arms (and Nycode's S1 transcripts, recorded in Claude Code's format) use for the same piece.
ALIASES = {
    "multiedit": "edit",
    "glob": "find",
    "todowrite": "todo",
    "task": "subagent",
    "agent": "subagent",
    "notebookedit": "notebook_edit",
    "webfetch": "web_fetch",
    "websearch": "web_search",
}
_SKILL_PATH = re.compile(r"(?:^|/)skills/([A-Za-z0-9_.-]+?)(?:/SKILL)?\.md$")
_REGISTER = re.compile(
    r"registerTool\(\s*\{.*?\bname:\s*([A-Za-z_][\w]*|\"[^\"]+\")", re.DOTALL
)
_CONST = r"(?:const|let)\s+{}\s*=\s*\"([^\"]+)\""


def tool_piece(name: str) -> str:
    n = name.lower()
    if n.startswith("mcp__"):
        return "tool:mcp"
    return "tool:" + ALIASES.get(n, n)


def fired(tr: trace.Trace) -> set[str]:
    """Pieces one run used: every tool it called, plus the skill whose SKILL.md it read or named."""
    out: set[str] = set()
    for c in tr.calls:
        piece = tool_piece(c.name)
        out.add(piece)
        path = str(c.args.get("path") or c.args.get("file_path") or "")
        if piece == "tool:read" and (m := _SKILL_PATH.search(path)):
            out.add("skill:" + m.group(1))
        if piece == "tool:skill" and (s := c.args.get("skill") or c.args.get("name")):
            out.add(f"skill:{s}")
    return out


def extension_tools(repo: Path) -> dict[str, list[str]]:
    """Extension directory -> the tool names it registers (literal names or a same-directory string constant)."""
    root = repo / AGENT / "src/extensions"
    out: dict[str, list[str]] = {}
    for d in sorted(p for p in root.iterdir() if p.is_dir()) if root.is_dir() else []:
        text = "\n".join(f.read_text(errors="replace") for f in sorted(d.rglob("*.ts")))
        names: set[str] = set()
        for m in _REGISTER.finditer(text):
            raw = m.group(1)
            if raw.startswith('"'):
                names.add(raw.strip('"'))
            elif c := re.search(_CONST.format(re.escape(raw)), text):
                names.add(c.group(1))
        if names:
            out[d.name] = sorted(names)
    return out


def owners(repo: Path) -> dict[str, list[str]]:
    """Piece -> its own repo-relative files: core tool files (`bash.ts`, `bash-exit.ts`), every file of an extension
    that registers the tool, and a skill's files. Shared tool helpers (truncate.ts, index.ts) own no piece."""
    own: dict[str, set[str]] = defaultdict(set)
    tools = repo / AGENT / "src/core/tools"
    for f in sorted(tools.glob("*.ts")) if tools.is_dir() else []:
        stem = f.stem.split("-")[0]
        if stem in CORE_TOOLS:
            own["tool:" + stem].add(f.relative_to(repo).as_posix())
    for ext, names in extension_tools(repo).items():
        files = {
            f.relative_to(repo).as_posix()
            for f in (repo / AGENT / "src/extensions" / ext).rglob("*.ts")
        }
        for n in names:
            own[tool_piece(n)] |= files
    skills = repo / AGENT / "resources/skills"
    for s in sorted(skills.iterdir()) if skills.is_dir() else []:
        name = s.stem if s.is_file() else s.name
        sfiles = [s] if s.is_file() else [f for f in s.rglob("*") if f.is_file()]
        own["skill:" + name] |= {f.relative_to(repo).as_posix() for f in sfiles}
    return {p: sorted(fs) for p, fs in sorted(own.items())}


def graph_from_metafiles(metafiles: Iterable[dict[str, Any]]) -> dict[str, list[str]]:
    """Source import graph of the bundle: compiled workspace output is mapped back to its .ts source
    (affects._sources); inputs outside packages/ (node_modules, builtins) are dropped."""
    g: dict[str, set[str]] = defaultdict(set)

    def src(p: str) -> str | None:
        return affects._sources(p)[-1] if p.startswith("packages/") else None

    for meta in metafiles:
        for inp, d in (meta.get("inputs") or {}).items():
            if (a := src(inp)) is None:
                continue
            for imp in d.get("imports") or []:
                if (b := src(str(imp.get("path", "")))) is not None:
                    g[a].add(b)
    return {a: sorted(bs) for a, bs in sorted(g.items())}


def file_pieces(
    graph: dict[str, list[str]], own: dict[str, list[str]], core_fanout: int = 3
) -> dict[str, list[str]]:
    """File -> pieces whose own files reach it through imports; more than `core_fanout` pieces -> [CORE]."""
    hit: dict[str, set[str]] = defaultdict(set)
    for piece, files in own.items():
        seen, stack = set(files), list(files)
        while stack:
            for nxt in graph.get(stack.pop(), []):
                if nxt not in seen:
                    seen.add(nxt)
                    stack.append(nxt)
        for f in seen:
            hit[f].add(piece)
    return {
        f: ([CORE] if len(ps) > core_fanout else sorted(ps))
        for f, ps in sorted(hit.items())
    }


def piece_tasks(
    fired_runs: Iterable[tuple[str, set[str]]],
) -> dict[str, dict[str, float]]:
    """(task, pieces fired in one run) -> piece -> task -> share of that task's runs where the piece fired."""
    runs: dict[str, int] = defaultdict(int)
    hits: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    for task, ps in fired_runs:
        runs[task] += 1
        for p in ps:
            hits[p][task] += 1
    return {
        p: {t: round(n / runs[t], 4) for t, n in sorted(ts.items())}
        for p, ts in hits.items()
    }


def uncovered(own: dict[str, list[str]], pt: dict[str, dict[str, float]]) -> list[str]:
    return sorted(p for p in own if not pt.get(p))


def round_fired(round_dir: Path, arm: str = "nycode") -> list[tuple[str, set[str]]]:
    """(suite/task, pieces) for every valid run of one stored round: a bench round (runs.jsonl at the top) or an
    arm directory of a SOTA round (arms/<arm>/runs.jsonl with Harbor trials). Runs without a transcript are skipped."""
    sota = (round_dir / "arms" / arm / "runs.jsonl").is_file()
    adir = round_dir / "arms" / arm if sota else round_dir
    f = adir / "runs.jsonl"
    rows = (
        [json.loads(x) for x in f.read_text().splitlines() if x.strip()]
        if f.is_file()
        else []
    )
    trials_s = official.harbor_trials(adir) if sota else {}
    trials_b = {} if sota else evidence.harbor_trials(round_dir)
    out: list[tuple[str, set[str]]] = []
    for r in rows:
        if r.get("error"):
            continue
        logs = (
            official.trial_logs(adir, arm, r, trials_s)
            if sota
            else evidence.logs_of(round_dir, arm, r, trials_b)
        )
        ev = logs.get("events")
        if ev is None or not ev.is_file():
            continue
        task = str(r["task_id"]).split("/")[-1]
        out.append(
            (
                f"{r.get('suite') or 'sota_tb21'}/{task}",
                fired(trace.parse(ev.read_text(errors="replace"))),
            )
        )
    return out


def _digest(doc: dict[str, Any]) -> str:
    body = {k: v for k, v in doc.items() if k != "sha256"}
    return hashlib.sha256(
        json.dumps(body, sort_keys=True, separators=(",", ":")).encode()
    ).hexdigest()


def seal(doc: dict[str, Any]) -> dict[str, Any]:
    return {**doc, "sha256": _digest(doc)}


def verify(doc: dict[str, Any]) -> bool:
    return doc.get("sha256") == _digest(doc)
