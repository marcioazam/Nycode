#!/usr/bin/env python3
"""Report skills, agents, repo-local paths and broken Markdown links/anchors cited by shipped files.

A reference passes when the target exists in the repo, its line or bullet is marked optional,
or it is listed in scripts/refs-allow.txt. Output: path:line: missing <kind> <name>; exit 1 on any.
"""

from __future__ import annotations

import re
import sys
import unicodedata
from collections.abc import Iterator
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parent.parent
RES = "packages/coding-agent/resources"
SCAN = (RES, "packages/coding-agent/src/extensions", "scripts/harness", "docs")
SKIP_PARTS = ("__pycache__", "node_modules", ".git")
# docs/migration/: the plan cites pre-migration Nycode paths and targets that do not exist yet; docs/specs/: historical specs;
# docs/harness/: dated records that cite the pieces moved out of the package (2026-11-24 core/harness/personal split).
SKIP_PREFIX = (
    "docs/specs/",
    "docs/migration/",
    "docs/harness/",
    f"{RES}/hooks/fixtures/",
)
TEST_FILE = (
    re.compile(  # tests cite synthetic names; patches are third-party diff context
        r"(^|/)(tests?/|test_[^/]*$|[^/]*\.test\.[a-z]+$)|\.patch$"
    )
)
MAX_BYTES = 2_000_000
NAME = r"[a-z][a-z0-9]*(?:-[a-z0-9]+)+"  # hyphenated: single words are too ambiguous in prose
OPTIONAL = re.compile(r"\(optional\)|optional:", re.IGNORECASE)

SKILL_PATTERNS = [
    re.compile(r"(?<![\w./-])skills/([a-z][a-z0-9-]*)/"),
    re.compile(r"(?<![\w-])skill:([a-z][a-z0-9-]*)"),
    re.compile(rf"`({NAME})` skills?\b"),
    re.compile(rf"\bskills? `({NAME})`"),
    re.compile(rf"\b[Ll]oad `({NAME})`"),
]
AGENT_PATTERNS = [
    re.compile(r"\bagent: *[\"']([A-Za-z][\w-]*)[\"']"),
    re.compile(r"\{agent: *([A-Za-z][\w-]*)\}"),
    re.compile(r"`([A-Za-z][\w-]*)` (?:agent|subagent)\b"),
]
# ${NYCODE_RESOURCES} is the marker the loader resolves to the embedded resources directory (02, section 6).
PATH_PATTERN = re.compile(
    r"(?:\$NYCODE_RESOURCES|\$\{NYCODE_RESOURCES\}|(?<![\w./-])"
    + re.escape(RES)
    + r")(/[^\s`'\")\]>,;|]*)?"
)
PLACEHOLDER = re.compile(r"[<*{$\[]")
FENCE_OPEN_RE = re.compile(r"^ {0,3}(`{3,}|~{3,})")
HEADING_RE = re.compile(r"^ {0,3}#{1,6}[ \t]+(.+?)(?:[ \t]+#+[ \t]*)?$")
HTML_ID_RE = re.compile(
    r"<[a-zA-Z][^>]*\b(?:id|name)=[\"']([^\"']+)[\"']", re.IGNORECASE
)
MD_LINK_RE = re.compile(
    r"(?<!\\)!?\[(?:[^\[\]\\]|\\.|\[[^\]]*\])*(?<!\\)\]\(\s*(?:<([^>\n]+)>|((?:[^()\s]|\([^()\s]*\))+))(?:\s+[\"'][^\"']*[\"'])?\s*\)"
)
EXTERNAL_SCHEME_RE = re.compile(r"^[a-zA-Z][a-zA-Z0-9+.-]*:")
LINE_SUFFIX_RE = re.compile(r":L?\d+(?:-L?\d+)?$")
LINE_ANCHOR_RE = re.compile(r"^L\d+(?:-L?\d+)?$")


def load_allow(path: Path) -> set[str]:
    names: set[str] = set()
    if path.is_file():
        for raw in path.read_text(encoding="utf-8").splitlines():
            entry = raw.split("#", 1)[0].strip()
            if entry:
                names.add(entry)
    return names


def allowed(name: str, allow: set[str]) -> bool:
    """Exact entry, or a directory entry ending in '/' covering everything below it."""
    return name in allow or any(
        a.endswith("/") and (name + "/").startswith(a) for a in allow
    )


def shipped_files(root: Path) -> Iterator[tuple[str, list[str]]]:
    for top in SCAN:
        top_dir = root / top
        if not top_dir.exists():
            continue
        for p in sorted(top_dir.rglob("*")):
            rel = p.relative_to(root).as_posix()
            if (
                not p.is_file()
                or p.is_symlink()
                or any(s in p.parts for s in SKIP_PARTS)
            ):
                continue
            if (
                rel.startswith(SKIP_PREFIX)
                or TEST_FILE.search(rel)
                or p.stat().st_size > MAX_BYTES
            ):
                continue
            try:
                yield rel, p.read_text(encoding="utf-8").splitlines()
            except (UnicodeDecodeError, OSError):
                continue


def bullet_marked(lines: list[str], i: int) -> bool:
    """True when the bullet or paragraph holding line i carries an optional marker."""

    def starts_item(k: int) -> bool:
        return bool(re.match(r"\s*([-*]|\d+\.) |\s*\|", lines[k]))

    lo = i
    while lo > 0 and lines[lo].strip() and not starts_item(lo):
        lo -= 1
    hi = i
    while hi + 1 < len(lines) and lines[hi + 1].strip() and not starts_item(hi + 1):
        hi += 1
    return any(OPTIONAL.search(lines[k]) for k in range(lo, hi + 1) if lines[k].strip())


def repo_path(match: re.Match[str]) -> str:
    """Map a matched marker+tail to a repo-relative path under the resources directory."""
    tail = match.group(1) or ""
    tail = re.sub(r":[\d-]+$", "", tail).rstrip(".:!?}")
    placeholder = PLACEHOLDER.search(tail)
    if placeholder:
        tail = tail[: placeholder.start()].rsplit("/", 1)[0]
    return "/".join(p for p in (RES, tail.strip("/")) if p)


def strip_inline_code(line: str) -> str:
    """Replace Markdown inline code spans (`...`) with spaces."""
    out: list[str] = []
    i = 0
    n = len(line)
    while i < n:
        if line[i] != "`":
            out.append(line[i])
            i += 1
            continue
        ticks = 0
        while i + ticks < n and line[i + ticks] == "`":
            ticks += 1
        end = line.find("`" * ticks, i + ticks)
        if end != -1:
            span_len = end + ticks - i
            out.append(" " * span_len)
            i = end + ticks
        else:
            out.append("`" * ticks)
            i += ticks
    return "".join(out)


def iter_non_fenced_lines(lines: list[str]) -> Iterator[tuple[int, str]]:
    """Yield (line_index, line) outside Markdown fenced code blocks."""
    fence_char = ""
    fence_len = 0
    for idx, line in enumerate(lines):
        if fence_char:
            stripped = line.lstrip(" ")
            lead = len(line) - len(stripped)
            if (
                lead <= 3
                and stripped.startswith(fence_char * fence_len)
                and stripped.rstrip(" \t") == fence_char * len(stripped.rstrip(" \t"))
            ):
                fence_char = ""
                fence_len = 0
            continue
        m = FENCE_OPEN_RE.match(line)
        if m:
            marker = m.group(1)
            fence_char = marker[0]
            fence_len = len(marker)
            continue
        yield idx, line


def github_slug(heading: str) -> str:
    """Compute GitHub-compatible heading anchor slug."""
    text = re.sub(r"!?\[([^\]]*)\]\([^)]*\)", r"\1", heading)
    text = re.sub(r"<[^>]+>", "", text)
    text = text.replace("`", "").strip().lower()
    chars: list[str] = []
    for ch in text:
        if ch == " ":
            chars.append("-")
        elif ch in ("-", "_"):
            chars.append(ch)
        else:
            cat = unicodedata.category(ch)
            if cat[0] in ("L", "N", "M"):
                chars.append(ch)
    return "".join(chars)


def markdown_anchors(path: Path, cache: dict[Path, set[str]]) -> set[str]:
    cached = cache.get(path)
    if cached is not None:
        return cached
    anchors: set[str] = set()
    counts: dict[str, int] = {}
    try:
        lines = path.read_text(encoding="utf-8").splitlines()
    except (UnicodeDecodeError, OSError):
        cache[path] = anchors
        return anchors
    for _, line in iter_non_fenced_lines(lines):
        for id_match in HTML_ID_RE.finditer(line):
            anchors.add(id_match.group(1).strip().lower())
        hm = HEADING_RE.match(line)
        if not hm:
            continue
        base = github_slug(hm.group(1))
        if not base:
            continue
        seen = counts.get(base, 0)
        counts[base] = seen + 1
        anchors.add(base if seen == 0 else f"{base}-{seen}")
    cache[path] = anchors
    return anchors


def check_markdown_links(
    rel: str,
    lines: list[str],
    root: Path,
    allow: set[str],
    anchor_cache: dict[Path, set[str]],
) -> list[str]:
    out: list[str] = []
    resolved_root = root.resolve()
    src_file = (resolved_root / rel).resolve()
    for i, raw_line in iter_non_fenced_lines(lines):
        clean = strip_inline_code(raw_line)
        found: list[tuple[str, str, str]] = []
        for m in MD_LINK_RE.finditer(clean):
            raw_target = (m.group(1) or m.group(2) or "").strip()
            if (
                not raw_target
                or EXTERNAL_SCHEME_RE.match(raw_target)
                or PLACEHOLDER.search(raw_target)
            ):
                continue
            path_part, has_hash, frag_part = raw_target.partition("#")
            decoded_path = LINE_SUFFIX_RE.sub("", unquote(path_part.split("?", 1)[0]))
            if decoded_path == "":
                target = src_file
            elif decoded_path.startswith("/"):
                target = (resolved_root / decoded_path.lstrip("/")).resolve()
            else:
                target = (src_file.parent / decoded_path).resolve()
            if not target.is_relative_to(resolved_root) or not target.exists():
                rel_key = (
                    target.relative_to(resolved_root).as_posix()
                    if target.is_relative_to(resolved_root)
                    else raw_target
                )
                found.append(("link", raw_target, rel_key))
                continue
            if has_hash and frag_part:
                decoded_frag = unquote(frag_part).strip()
                if target.is_file() and target.suffix.lower() == ".md":
                    anchors = markdown_anchors(target, anchor_cache)
                    if decoded_frag.lower() not in anchors:
                        label = (
                            f"{path_part}#{frag_part}" if path_part else f"#{frag_part}"
                        )
                        found.append(("anchor", label, label))
                elif target.is_file() and not LINE_ANCHOR_RE.match(decoded_frag):
                    label = f"{path_part}#{frag_part}"
                    found.append(("anchor", label, label))
        for kind, display, allow_key in dict.fromkeys(found):
            if (
                allowed(display, allow)
                or allowed(allow_key, allow)
                or bullet_marked(lines, i)
            ):
                continue
            out.append(f"{rel}:{i + 1}: missing {kind} {display}")
    return out


def check_line(
    rel: str, lines: list[str], i: int, root: Path, allow: set[str]
) -> list[str]:
    line = lines[i]
    found: list[tuple[str, str]] = []
    for pat in SKILL_PATTERNS:
        for m in pat.finditer(line):
            name = m.group(1)
            if (root / RES / "skills" / name).is_dir():
                continue
            found.append(("skill", name))
    for pat in AGENT_PATTERNS:
        for m in pat.finditer(line):
            name = m.group(1)
            if not (root / RES / "agents" / f"{name}.md").is_file():
                found.append(("agent", name))
    for m in PATH_PATTERN.finditer(line):
        target = repo_path(m)
        if not (root / target).exists():
            found.append(("path", target))
    out = []
    for kind, name in dict.fromkeys(found):
        if allowed(name, allow) or bullet_marked(lines, i):
            continue
        out.append(f"{rel}:{i + 1}: missing {kind} {name}")
    return out


def check(root: Path) -> list[str]:
    allow = load_allow(root / "scripts/refs-allow.txt")
    anchor_cache: dict[Path, set[str]] = {}
    problems: list[str] = []
    for rel, lines in shipped_files(root):
        for i in range(len(lines)):
            problems.extend(check_line(rel, lines, i, root, allow))
        if rel.endswith(".md"):
            problems.extend(check_markdown_links(rel, lines, root, allow, anchor_cache))
    return problems


def main() -> int:
    problems = check(ROOT)
    for line in problems:
        print(line)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
