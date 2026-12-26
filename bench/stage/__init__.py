"""Stage helpers of the staged Nycode arms (arms/nycode builds the stage from this checkout)."""

import os
from pathlib import Path

# Arms that build a stage from this checkout (arms.toml `stage_prefix` names it; `bench-nycode` is the default).
STAGED_ARMS = (
    "nycode",
    "nycode-todo-v1",
    "nycode-todo-v2",
    "nycode-mcp-hybrid",
    "nycode-exp-audit",
    "nycode-pipe-crash-off",
    "nycode-arg-note-off",
    "nycode-left-running-off",
    "nycode-run-clock-off",
    "nycode-ponytail-off",
    "nycode-missing-tool-off",
    "nycode-verify-off",
    "nycode-verify-reminder-off",
    "nycode-typed-result-off",
    "nycode-regression-off",
    "nycode-cpu-limit-off",
)
STAGE_PREFIX = "bench-nycode"


def stage_root() -> Path:
    """Where arms/nycode builds its stage; never /tmp (the eval sandbox hides it behind a private tmpfs)."""
    return Path(os.environ.get("BENCH_STAGE_ROOT", Path.home() / ".cache/bench"))


def harness_stage(short: str, prefix: str = STAGE_PREFIX) -> Path | None:
    """The stage built from this checkout by arms/nycode (`prefix` = the arm's stage_prefix),
    identified by its .overlay-sha. Only a complete one counts (.ready): a build that failed halfway leaves
    .overlay-sha behind."""
    stage = os.environ.get("BENCH_STAGE")
    cands = [Path(stage)] if stage else sorted(stage_root().glob(f"{prefix}-{short}*"))
    return next(
        (
            c
            for c in reversed(cands)
            if (c / ".ready").exists() and (c / ".overlay-sha").exists()
        ),
        None,
    )


def overlay_sha(short: str, prefix: str = STAGE_PREFIX) -> str | None:
    stage = harness_stage(short, prefix)
    return (stage / ".overlay-sha").read_text().strip() if stage else None
