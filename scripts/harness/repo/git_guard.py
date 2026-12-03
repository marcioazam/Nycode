#!/usr/bin/env python3
"""PreToolUse hook of this repository: denies the git commands AGENTS.md forbids ("Git" section).

Several nycode sessions may share this checkout, each editing different files. These commands touch files outside
the caller's own changes, so they can destroy another session's work. The native permission guard of the product
already denies `--no-verify` and `gh pr merge --admin` and only asks for `reset --hard`, `clean -f` and `checkout .`
(auto-approved under bypass); this hook closes the repo-specific rest.

git accepts spellings beyond the canonical ones: short-option clusters (`-Af`), unique prefixes of long options
(`--har` for `--hard`) and equivalent pathspecs (`./`, `:/`). Each check matches those forms too.

Contract (Claude Code hooks, run by Nycode's `hooks` extension from the developer's user settings, ADR-0021): JSON on stdin with
`tool_name` and `tool_input.command`; a deny prints `hookSpecificOutput.permissionDecision = "deny"` with the reason
on stdout and exits 0. Anything it cannot parse is allowed: the hook is a guard rail, not a security boundary.
"""

from __future__ import annotations

import json
import os
import shlex
import sys
from collections.abc import Iterator

SEPARATORS = {";", "&&", "||", "|", "&", "(", ")", "\n"}
# git global options that take a value as the next word (`git -C dir status`).
VALUE_OPTIONS = {"-C", "-c", "--git-dir", "--work-tree", "--namespace"}
# Short options that take a value: in a cluster such as `-mfix`, the rest of the word is that value, not more flags.
SHORT_VALUES = {
    "commit": "mFcCt",
    "clean": "e",
    "push": "o",
    "restore": "s",
    "checkout": "bB",
    "switch": "cC",
}
# Long options whose value may be the next word (`--message -a`): that word is data, not a flag or a pathspec.
LONG_VALUES = {
    "commit": {
        "--message",
        "--file",
        "--reuse-message",
        "--reedit-message",
        "--template",
        "--author",
        "--date",
        "--fixup",
        "--squash",
        "--cleanup",
        "--trailer",
    },
    "add": {"--chmod"},
    "checkout": {"--orphan", "--conflict"},
    "switch": {"--create", "--force-create", "--orphan", "--conflict"},
    "push": {
        "--push-option",
        "--repo",
        "--receive-pack",
        "--exec",
        "--recurse-submodules",
    },
    "clean": {"--exclude"},
    "restore": {"--source", "--conflict"},
}


def segments(command: str) -> Iterator[list[str]]:
    """Simple commands of a shell line, split at control operators; unparseable lines yield nothing."""
    lexer = shlex.shlex(command, posix=True, punctuation_chars=";&|()\n")
    lexer.whitespace_split = True
    current: list[str] = []
    try:
        for token in lexer:
            if token in SEPARATORS:
                if current:
                    yield current
                current = []
            else:
                current.append(token)
    except ValueError:
        return
    if current:
        yield current


def git_args(words: list[str]) -> list[str] | None:
    """Arguments after `git` and its global options, or None when the command is not git."""
    index = 0
    while (
        index < len(words) and "=" in words[index] and not words[index].startswith("-")
    ):
        index += 1  # leading VAR=value assignments
    if index >= len(words) or words[index].rsplit("/", 1)[-1] != "git":
        return None
    index += 1
    while index < len(words) and words[index].startswith("-"):
        index += 2 if words[index] in VALUE_OPTIONS else 1
    return words[index:]


def long_takes_value(sub: str, key: str) -> bool:
    """True when the long option `key` (no `=value`) takes its value as the next word.

    An exact name always counts; a prefix counts with at least 3 characters after `--` (`--mes` for `--message`).
    When git finds a prefix ambiguous it aborts, so treating it as value-taking here is safe.
    """
    for name in LONG_VALUES.get(sub, set()):
        if key == name or (len(key) >= 5 and name.startswith(key)):
            return True
    return False


def scan_args(sub: str, rest: list[str]) -> tuple[list[str], list[str]]:
    """Split `rest` into the non-value words before the first `--` and the pathspecs.

    Option values (`-m -a`, `-am -n`, `--message -a`) are resolved first: they are neither flags nor pathspecs,
    even when the value is `--` itself. After the first `--` that is not a value, every word is a pathspec.
    Returns (words, paths): `words` are the non-value words before the `--`, `paths` the non-value non-option
    words before it plus every word after it.
    """
    words: list[str] = []
    paths: list[str] = []
    takes_value = False
    after = False
    for arg in rest:
        if takes_value:
            takes_value = False
            continue
        if after:
            paths.append(arg)
            continue
        if arg == "--":
            after = True
            continue
        words.append(arg)
        if not arg.startswith("-"):
            paths.append(arg)
        elif arg.startswith("--"):
            takes_value = "=" not in arg and long_takes_value(sub, arg)
        else:
            # a cluster ending in a value letter (`-am`) takes the next word; `-mmsg` carries its own value
            values = SHORT_VALUES.get(sub, "")
            first = next(
                (i for i, char in enumerate(arg[1:], 1) if char in values), None
            )
            takes_value = first == len(arg) - 1
    return words, paths


def short_flag(sub: str, arg: str, letter: str) -> bool:
    """True when `arg` is a short-option cluster (`-fd`, `-Af`) of `sub` that contains `letter` as a flag."""
    if not arg.startswith("-") or arg.startswith("--"):
        return False
    for char in arg[1:]:
        if char == letter:
            return True
        if char in SHORT_VALUES.get(sub, ""):
            return False
    return False


def long_flag(arg: str, name: str, shortest: int = 3) -> bool:
    """True when `arg` is the long option `name` or a prefix git accepts for it (`--har`), with or without `=value`."""
    key = arg.split("=", 1)[0]
    return key.startswith("--") and len(key) >= shortest and name.startswith(key)


def whole_tree(arg: str, cwd: str) -> bool:
    """True for a pathspec that covers the working directory or the whole tree.

    `.`, `./`, `:/`, `:(top)` and `*` keep their meaning; any other pathspec is resolved against `cwd` by string
    normalization alone (never the disk, so tests stay deterministic) and covers the tree when the result is `cwd`
    or a parent of it, as an absolute path to the repo root or `..` from a subdirectory do.
    """
    if arg.startswith("-"):
        return False
    path = arg.removeprefix(":/").removeprefix(":(top)")
    if path in {"", "*"}:
        return True
    # shortcut: `git -C dir` changes the base of relative paths, upgrade if -C support matters
    resolved = os.path.normpath(os.path.join(cwd, path))
    return resolved == cwd or cwd.startswith(resolved.rstrip("/") + "/")


def dry_run_state(sub: str, words: list[str]) -> bool:
    """The dry-run state after `words` in order; the last occurrence wins.

    `-n` in a cluster counts only for `add` and `clean` (in `commit` it is `--no-verify`); `--dry-run` or a prefix
    of it turns the state on, `--no-dry-run` or a prefix of it (minimum `--no-d`) turns it off.
    """
    state = False
    for arg in words:
        if long_flag(arg, "--no-dry-run", shortest=len("--no-d")):
            state = False
        elif long_flag(arg, "--dry-run") or (
            sub in {"add", "clean"} and short_flag(sub, arg, "n")
        ):
            state = True
    return state


def violation(args: list[str], cwd: str) -> str | None:
    """Why AGENTS.md forbids this git call, or None when it is allowed."""
    if not args:
        return None
    sub = args[0]
    words, paths = scan_args(sub, args[1:])

    def short(letter: str) -> bool:
        return any(short_flag(sub, arg, letter) for arg in words)

    def long(name: str, shortest: int = 3) -> bool:
        return any(long_flag(arg, name, shortest) for arg in words)

    dry_run = dry_run_state(sub, words)
    if sub in {"add", "checkout", "restore", "commit"} and any(
        long_flag(arg, "--pathspec-from-file", shortest=len("--pathspec-f"))
        for arg in words
    ):
        return f"git {sub} --pathspec-from-file hides the paths it touches; pass explicit paths"
    if (
        sub == "add"
        and not dry_run
        and (short("A") or short("u") or long("--all") or long("--update"))
        and (not paths or any(whole_tree(arg, cwd) for arg in paths))
    ):
        return "git add -A / -u stages other sessions' files; stage explicit paths"
    if sub == "add" and not dry_run and any(whole_tree(arg, cwd) for arg in paths):
        return "git add . stages other sessions' files; stage explicit paths"
    if sub == "commit" and not dry_run and (short("a") or long("--all")):
        return "git commit -a stages other sessions' files; stage explicit paths"
    if sub == "commit" and not dry_run and any(whole_tree(arg, cwd) for arg in paths):
        return "git commit . commits other sessions' changes; pass explicit paths"
    if sub == "commit" and (short("n") or long("--no-verify", 6)):
        return "git commit --no-verify skips the repository hooks"
    if sub == "stash" and (not words or words[0] not in {"list", "show"}):
        return "git stash moves other sessions' uncommitted work"
    if sub == "reset" and long("--hard"):
        return "git reset --hard discards other sessions' changes"
    if sub in {"checkout", "switch"} and (
        short("f") or long("--force") or long("--discard-changes")
    ):
        return f"git {sub} --force discards other sessions' changes"
    # `git restore --staged` alone only unstages; it touches the worktree only with --worktree/-W.
    unstage_only = sub == "restore" and (
        (short("S") or long("--staged", 4))
        and not (short("W") or long("--worktree", 4))
    )
    if (
        sub in {"checkout", "restore"}
        and not unstage_only
        and any(whole_tree(arg, cwd) for arg in paths)
    ):
        return f"git {sub} . discards other sessions' changes"
    if sub == "clean" and not dry_run and (short("f") or long("--force")):
        return "git clean -f deletes other sessions' untracked files"
    forced_ref = any(arg.startswith("+") for arg in paths)
    if sub == "push" and (
        short("f")
        or long("--force")
        or any(a.startswith("--force") for a in words)
        or forced_ref
    ):
        return "force push rewrites shared history; AGENTS.md says never force push"
    return None


def decide(payload: object) -> str | None:
    """The deny reason for a hook payload, or None to allow it."""
    if not isinstance(payload, dict) or payload.get("tool_name") != "Bash":
        return None
    tool_input = payload.get("tool_input")
    command = tool_input.get("command") if isinstance(tool_input, dict) else None
    if not isinstance(command, str):
        return None
    cwd = payload.get("cwd")
    if not isinstance(cwd, str) or not os.path.isabs(cwd):
        cwd = os.getcwd()
    for words in segments(command):
        args = git_args(words)
        reason = violation(args, cwd) if args is not None else None
        if reason:
            return f"Blocked by the repo git guard (AGENTS.md, Git): {reason}."
    return None


def main() -> int:
    try:
        payload = json.load(sys.stdin)
    except (ValueError, UnicodeDecodeError):
        return 0
    reason = decide(payload)
    if reason:
        decision = {"permissionDecision": "deny", "permissionDecisionReason": reason}
        print(
            json.dumps(
                {"hookSpecificOutput": {"hookEventName": "PreToolUse", **decision}}
            )
        )
    return 0


if __name__ == "__main__":
    sys.exit(main())
