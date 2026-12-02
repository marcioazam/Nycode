"""Where `harbor run` reads a suite's tasks from.

A registry dataset is `name@version` (`harbor run -d`). A dataset the registry does not carry is a git tree pinned by
commit, `git+https://host/owner/repo@<40-hex commit>#<subdir>`, cloned once into DATASETS_DIR and passed as a local
path (`harbor run -p`). The commit pins the content (git objects are content-addressed), so a moved tag or a
force-push upstream cannot change what a suite runs. First user: SWE-bench Pro V2, which Scale ships as Harbor task
directories in github.com/scaleapi/SWE-bench_Pro-os (quality audit 2026-12-01, B4).
"""

import os
import re
import shutil
import subprocess
from pathlib import Path

DATASETS_DIR = Path(
    os.environ.get("BENCH_DATASETS_DIR", Path.home() / ".cache/nycode-bench/datasets")
)
# file:// only in tests: a suite must name a remote anyone can fetch.
_GIT_URL_SCHEMES: tuple[str, ...] = ("https://",)
_GIT = re.compile(
    r"git\+(?P<url>[a-z]+://[^\s@#]+)@(?P<sha>[0-9a-f]{40})#(?P<sub>[\w.-]+(?:/[\w.-]+)*)"
)


def _parse(dataset: str) -> tuple[str, str, str] | None:
    if not dataset.startswith("git+"):
        return None
    m = _GIT.fullmatch(dataset)
    if (
        not m
        or not m["url"].startswith(_GIT_URL_SCHEMES)
        or ".." in m["sub"].split("/")
    ):
        raise ValueError(
            f"dataset {dataset!r}: expected git+https://host/repo@<40-hex commit>#<subdir>"
        )
    return m["url"], m["sha"], m["sub"]


def dataset_args(dataset: str) -> list[str]:
    """`harbor run` flags naming the dataset; pure (no clone), so dry runs stay offline."""
    git = _parse(dataset)
    return (
        ["-d", dataset] if git is None else ["-p", str(DATASETS_DIR / git[1] / git[2])]
    )


def fetch_dataset(dataset: str) -> Path | None:
    """Clone a pinned git dataset once (None for a registry dataset); returns the task directory."""
    git = _parse(dataset)
    if git is None:
        return None
    url, sha, sub = git
    root = DATASETS_DIR / sha
    if not root.is_dir():
        DATASETS_DIR.mkdir(parents=True, exist_ok=True)
        tmp = DATASETS_DIR / f".{sha}.{os.getpid()}"
        shutil.rmtree(tmp, ignore_errors=True)
        steps = (
            ["git", "init", "-q", str(tmp)],
            ["git", "-C", str(tmp), "fetch", "-q", "--depth", "1", url, sha],
            ["git", "-C", str(tmp), "checkout", "-q", "FETCH_HEAD"],
        )
        try:
            for step in steps:
                # argv list without a shell; url and sha are validated by _GIT above
                subprocess.run(step, check=True, timeout=1800)  # nosemgrep
            try:
                tmp.rename(root)  # atomic: a concurrent run sees the whole tree or none
            except OSError:
                # Another run won the race: its tree is the same commit.
                if not root.is_dir():
                    raise
        finally:
            shutil.rmtree(tmp, ignore_errors=True)
    path = root / sub
    if not path.is_dir():
        raise FileNotFoundError(f"dataset {dataset!r}: {sub} not found at commit {sha}")
    return path
