"""Round metadata of an arm: version string, git sha, and the stage's overlay hash for the staged arms."""

import os
import subprocess
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from bench.stage import STAGE_PREFIX, STAGED_ARMS, overlay_sha

REPO = Path(__file__).resolve().parent.parent.parent


def arm_meta(
    arm: str, arms: dict[str, Any], kind: str, bin_: Path, model: str, budget: float
) -> dict[str, Any]:
    ver = arms[arm].get("version", "")
    err = ""
    try:
        p = subprocess.run(
            [str(bin_), "--version"],
            capture_output=True,
            text=True,
            timeout=120,
            env={k: v for k, v in os.environ.items() if k != "BENCH_API_BASE_URL"},
            check=False,
        )
        if p.returncode == 0 and p.stdout.strip():
            ver = p.stdout.strip().splitlines()[0]
        err = p.stderr.strip()[-400:]
    except (OSError, subprocess.TimeoutExpired) as e:
        err = str(e)
    sha = subprocess.run(
        ["git", "-C", str(REPO), "rev-parse", "HEAD"],
        capture_output=True,
        text=True,
        check=False,
    ).stdout.strip()
    meta: dict[str, Any] = {
        "arm": arm, "arm_version": ver, "model": model, "git_sha": sha,
        "started": datetime.now(UTC).isoformat(timespec="seconds"), "budget_usd": budget,
    }  # fmt: skip
    if arm in STAGED_ARMS:
        meta["overlay_sha"] = overlay_sha(
            sha[:12], arms[arm].get("stage_prefix", STAGE_PREFIX)
        )
        if meta["overlay_sha"] is None:
            # --version builds the stage; without .ready every parallel run would rebuild it.
            raise RuntimeError(f"{arm} stage not built: {err or 'no .ready'}")
    return meta
