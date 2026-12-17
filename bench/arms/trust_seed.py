"""Save a trusted decision for one folder in a bench stage's Nycode agent dir.

Usage: trust_seed.py <agent dir> <folder>

Writes `<agent dir>/trust.json` the way Nycode's ProjectTrustStore does (an object of real path -> decision,
sorted keys, mode 0600, atomic replace) under the same lock, proper-lockfile's `trust.json.lock` directory, so two
runs seeding at once keep both keys. Only bench/arms/nycode calls it, for a case with `trust_project`.
"""

import contextlib
import fcntl
import json
import os
import sys
import tempfile
import time
from pathlib import Path

STALE_S = (
    10  # proper-lockfile's default: a lock older than this was left by a dead process
)
LOCK_TRIES = 750  # x 20 ms = 15 s, past STALE_S; Nycode holds the lock a few milliseconds per read
LOCK_WAIT_S = 0.02


def take_lock(lock: Path) -> None:
    """Take proper-lockfile's directory lock, taking over a stale one as Nycode's own lock does."""
    for _ in range(LOCK_TRIES):
        try:
            lock.mkdir()
            return
        except FileExistsError:
            with contextlib.suppress(FileNotFoundError):  # released meanwhile
                if time.time() - lock.stat().st_mtime > STALE_S:
                    lock.rmdir()
                    continue
            time.sleep(LOCK_WAIT_S)
    sys.exit(f"bench: trust store locked for {LOCK_TRIES * LOCK_WAIT_S:g} s: {lock}")


def seed(agent_dir: Path, folder: Path) -> None:
    agent_dir.mkdir(parents=True, exist_ok=True)
    store = agent_dir / "trust.json"
    lock = agent_dir / "trust.json.lock"
    # Seeders queue on a kernel lock, which a dying process releases, so two of them never take over the same stale
    # directory lock (one could remove the other's fresh lock).
    with open(agent_dir / "trust-seed.lock", "w") as queue:
        fcntl.flock(queue, fcntl.LOCK_EX)
        take_lock(lock)
        try:
            try:
                text = store.read_text(encoding="utf-8-sig") if store.exists() else "{}"
                data = json.loads(text)  # utf-8-sig: Nycode strips a BOM too
            except ValueError as e:
                sys.exit(f"bench: unreadable trust store {store}: {e}")
            if not isinstance(data, dict):
                sys.exit(f"bench: trust store {store} is not a JSON object")
            data[str(folder.resolve())] = True  # Nycode looks trust up by realpath
            fd, tmp = tempfile.mkstemp(
                dir=agent_dir, prefix="trust.json.tmp."
            )  # mode 0600
            try:
                with os.fdopen(fd, "w") as f:
                    f.write(json.dumps(dict(sorted(data.items())), indent=2) + "\n")
                os.replace(tmp, store)
            except BaseException:
                os.unlink(tmp)
                raise
        finally:
            lock.rmdir()


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    seed(Path(sys.argv[1]), Path(sys.argv[2]))
