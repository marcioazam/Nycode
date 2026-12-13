#!/usr/bin/env python3
"""Diff-coverage gate for first-party TypeScript sources (ADR-0053).

Measures V8 coverage of the `packages/*/src/**/*.ts` lines a change touches and fails under 80% of them, the rule
`scripts/ci/run-static.sh` applies to Python. Coverage is collected by running each changed package's own `test`
script with coverage flags spliced in (vitest: the V8 provider; node:test: `--experimental-test-coverage`), both
writing LCOV, which `diff-cover` reads.

Subcommands (base: --base, else $BASE_SHA, else the merge-base with origin/main, else HEAD~1):
  packages [--only P | --except P]   packages whose in-scope sources changed, one per line
  run PKG...                         run those packages' tests with coverage, LCOV in OUT/<pkg>/lcov.info
  gate [PKG...]                      merge the LCOV and run diff-cover (default: every changed package)

The changed files are the list of scripts/ci/changed-files.sh: a file whose content is exactly the upstream rename
image's is upstream content as published and is not measured. A change that carries such an image (a commit with an
`Upstream-Commit:` trailer) has no retroactive coverage rule: `run` and `gate` only report, whatever the branch name.
"""

from __future__ import annotations

import argparse
import os
import re
import shlex
import subprocess
import sys
from pathlib import Path

THRESHOLD = 80
SOURCE_RE = re.compile(r"^packages/([^/]+)/src/.+\.ts$")
EXCLUDED = {"packages/ai/src/models.generated.ts"}
ZERO_SHA = "0" * 40
CHANGED_FILES = Path(__file__).resolve().parents[1] / "changed-files.sh"
# Coverage flags spliced after the runner of a package's `test` script. Vitest 4 reports an untested file of
# `include` as 0%; node:test reports only the files a test loads, so the gate adds the missing changed files itself.
VITEST_RUNNER = re.compile(r"\bvitest (--run|run)\b")
NODE_RUNNER = "node --test"
# Switches off a package's own vitest coverage thresholds (codemode: 80% in every file) for a report-only run.
VITEST_NO_THRESHOLDS = (
    "--coverage.thresholds.perFile=false --coverage.thresholds.lines=0 --coverage.thresholds.functions=0 "
    "--coverage.thresholds.branches=0 --coverage.thresholds.statements=0"
)


def git(*args: str) -> str:
    return subprocess.run(
        ["git", *args], check=True, capture_output=True, text=True
    ).stdout


def root() -> Path:
    return Path(git("rev-parse", "--show-toplevel").strip())


def resolve_base(explicit: str | None) -> str:
    base = explicit or os.environ.get("BASE_SHA", "")
    if base and base != ZERO_SHA:
        return base
    for cmd in (
        ["merge-base", "origin/main", "HEAD"],
        ["rev-parse", "--verify", "--quiet", "HEAD~1"],
    ):
        done = subprocess.run(
            ["git", *cmd], check=False, capture_output=True, text=True
        )
        if done.returncode == 0 and done.stdout.strip():
            return done.stdout.strip()
    # Same last resort as scripts/ci/changed-files.sh: a history without HEAD~1 is all change.
    return git("hash-object", "-t", "tree", os.devnull).strip()


def require_commit(base: str) -> None:
    """The empty-tree fallback of resolve_base is a tree: `base...HEAD` is invalid for diff-cover and git log."""
    done = subprocess.run(
        ["git", "rev-parse", "--verify", "--quiet", f"{base}^{{commit}}"],
        check=False,
        capture_output=True,
        text=True,
    )
    if done.returncode != 0:
        sys.exit(
            f"ts-diff-coverage: base {base} is not a commit (no origin/main and no HEAD~1: shallow history?); "
            "fetch the history (fetch-depth: 0) or pass --base"
        )


def carries_upstream_image(base: str) -> bool:
    """Same test as scripts/ci/changed-files.sh: a commit in base..HEAD with an `Upstream-Commit:` trailer."""
    return bool(
        git(
            "log", "-1", "--format=%H", "--grep=^Upstream-Commit: ", f"{base}..HEAD"
        ).strip()
    )


def in_scope(path: str) -> bool:
    return (
        bool(SOURCE_RE.match(path))
        and not path.endswith(".d.ts")
        and path not in EXCLUDED
    )


def changed_sources(base: str) -> list[str]:
    # BASE_SHA is the contract of changed-files.sh; its NUL list leaves out upstream content as published.
    listed = subprocess.run(
        ["bash", str(CHANGED_FILES)],
        check=True,
        capture_output=True,
        text=True,
        env={**os.environ, "BASE_SHA": base},
    ).stdout
    return sorted(p for p in listed.split("\0") if p and in_scope(p))


def packages_of(files: list[str]) -> list[str]:
    found = {m.group(1) for f in files if (m := SOURCE_RE.match(f))}
    return sorted(found)


def added_lines(base: str, path: str) -> list[int]:
    """Line numbers a change adds to `path` that hold code (not blank, not comment-only)."""
    lines = git("show", f"HEAD:{path}").split("\n")
    numbers: list[int] = []
    for hunk in re.finditer(
        r"^@@ -\S+ \+(\d+)(?:,(\d+))? @@",
        git("diff", "-U0", base, "HEAD", "--", path),
        re.MULTILINE,
    ):
        start, count = int(hunk.group(1)), int(hunk.group(2) or 1)
        numbers.extend(range(start, start + count))
    code = re.compile(r"^\s*(?!//|/\*|\*|$)")
    return [n for n in numbers if n <= len(lines) and code.match(lines[n - 1])]


def read_lcov(path: Path, package_dir: str, repo: Path) -> dict[str, dict[int, int]]:
    """LCOV file -> {repo-relative source path: {line: hits}}; relative paths are relative to the package."""
    files: dict[str, dict[int, int]] = {}
    current: dict[int, int] | None = None
    for raw in path.read_text().splitlines():
        if raw.startswith("SF:"):
            source = Path(raw[3:])
            rel = (
                source.relative_to(repo)
                if source.is_absolute()
                else Path(package_dir) / source
            )
            current = files.setdefault(rel.as_posix(), {})
        elif raw.startswith("DA:") and current is not None:
            line, hits = raw[3:].split(",")[:2]
            current[int(line)] = max(current.get(int(line), 0), int(hits))
        elif raw == "end_of_record":
            current = None
    return files


def combined_lcov(base: str, packages: list[str], out: Path, repo: Path) -> Path:
    """One LCOV with every changed in-scope file of `packages`; a file no test loaded is all-uncovered."""
    wanted = [
        f
        for f in changed_sources(base)
        if (m := SOURCE_RE.match(f)) and m.group(1) in packages
    ]
    coverage: dict[str, dict[int, int]] = {}
    for pkg in packages:
        lcov = out / pkg / "lcov.info"
        if not lcov.is_file():
            sys.exit(f"ts-diff-coverage: {lcov} is missing; run `run {pkg}` first")
        for name, lines in read_lcov(lcov, f"packages/{pkg}", repo).items():
            coverage.setdefault(name, {}).update(lines)
    records = []
    for name in wanted:
        report = coverage.get(name)
        if report is None:
            report = dict.fromkeys(added_lines(base, name), 0)
            print(
                f"ts-diff-coverage: {name} is in no coverage report (no test loads it): counted uncovered"
            )
        records.append(
            f"SF:{name}\n"
            + "".join(f"DA:{n},{h}\n" for n, h in sorted(report.items()))
            + "end_of_record\n"
        )
    merged = out / "lcov-changed.info"
    merged.write_text("".join(records))
    return merged


def coverage_command(repo: Path, pkg: str, out: Path, report_only: bool = False) -> str:
    """The package's `test` script with coverage flags added to its test runner.

    `report_only` also switches off the package's own vitest coverage thresholds, so only the tests can fail the run."""
    script = subprocess.run(
        ["node", "-p", "require('./package.json').scripts.test"],
        cwd=repo / "packages" / pkg,
        check=True,
        capture_output=True,
        text=True,
    ).stdout.strip()
    target = out / pkg
    include = shlex.quote("src/**/*.ts")
    exclude = shlex.quote("src/**/*.d.ts")
    if VITEST_RUNNER.search(script):
        flags = (
            f"--coverage.enabled --coverage.provider=v8 --coverage.reporter=lcovonly --coverage.include={include} "
            f"--coverage.exclude={exclude} --coverage.reportsDirectory={shlex.quote(str(target))}"
        )
        if report_only:
            flags += f" {VITEST_NO_THRESHOLDS}"
        return VITEST_RUNNER.sub(
            lambda m: f"vitest {m.group(1)} {flags}", script, count=1
        )
    if NODE_RUNNER in script:
        flags = (
            f"--experimental-test-coverage --test-coverage-include={include} --test-coverage-exclude={exclude} "
            f"--test-reporter=lcov --test-reporter-destination={shlex.quote(str(target / 'lcov.info'))}"
        )
        # A reporter pair already in the script (dot, stdout) is kept: Node runs every pair given.
        return script.replace(NODE_RUNNER, f"{NODE_RUNNER} {flags}", 1)
    sys.exit(
        f"ts-diff-coverage: packages/{pkg} test script has no vitest or `node --test` runner: {script}"
    )


def cmd_packages(args: argparse.Namespace) -> int:
    found = packages_of(changed_sources(resolve_base(args.base)))
    if args.only:
        found = [p for p in found if p == args.only]
    if args.exclude:
        found = [p for p in found if p != args.exclude]
    if found:
        print("\n".join(found))
    return 0


def cmd_run(args: argparse.Namespace) -> int:
    repo, out = root(), Path(args.out).resolve()
    base = resolve_base(args.base)
    require_commit(base)
    report_only = carries_upstream_image(base)
    bin_dir = repo / "node_modules" / ".bin"
    for pkg in args.packages:
        (out / pkg).mkdir(parents=True, exist_ok=True)
        (out / pkg / "lcov.info").unlink(
            missing_ok=True
        )  # a stale report must never pass for this run's
        command = coverage_command(repo, pkg, out, report_only)
        print(f"ts-diff-coverage: packages/{pkg}: {command}", flush=True)
        env = {**os.environ, "PATH": f"{bin_dir}{os.pathsep}{os.environ['PATH']}"}
        # nosemgrep: python.lang.security.audit.subprocess-shell-true.subprocess-shell-true -- the package's own scripts.test from the repo (CI runs it via npm, which uses sh -c, in this job) needs a shell for env prefixes and && chains; the spliced paths are shlex-quoted
        done = subprocess.run(command, check=False, shell=True, cwd=repo / "packages" / pkg, env=env)  # fmt: skip
        if done.returncode != 0:
            print(
                f"ts-diff-coverage: packages/{pkg}: its tests or its own coverage thresholds failed "
                f"(exit {done.returncode}); the runner output above says which",
                file=sys.stderr,
            )
            return done.returncode
    return 0


def cmd_gate(args: argparse.Namespace) -> int:
    repo, out = root(), Path(args.out).resolve()
    base = resolve_base(args.base)
    require_commit(base)
    packages = args.packages or packages_of(changed_sources(base))
    if not packages:
        print(
            "ts-diff-coverage: no first-party TypeScript source changed; nothing to measure"
        )
        return 0
    merged = combined_lcov(base, packages, out, repo)
    cmd = ["diff-cover", str(merged), f"--compare-branch={base}"]
    if carries_upstream_image(base):
        print(
            "ts-diff-coverage: the change carries an upstream rename image (Upstream-Commit: trailer): "
            "upstream code has no retroactive coverage rule; report only"
        )
    else:
        cmd += ["--fail-under", str(THRESHOLD)]
    return subprocess.run(cmd, check=False, cwd=repo).returncode


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("--base", help="base commit of the change")
    parser.add_argument(
        "--out", default=os.environ.get("TS_COVERAGE_DIR", ".artifacts/ts-coverage")
    )
    sub = parser.add_subparsers(dest="command", required=True)
    packages = sub.add_parser("packages")
    packages.add_argument("--only")
    packages.add_argument("--except", dest="exclude")
    packages.set_defaults(func=cmd_packages)
    run = sub.add_parser("run")
    run.add_argument("packages", nargs="+")
    run.set_defaults(func=cmd_run)
    gate = sub.add_parser("gate")
    gate.add_argument("packages", nargs="*")
    gate.set_defaults(func=cmd_gate)
    args = parser.parse_args(argv)
    return int(args.func(args))


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
