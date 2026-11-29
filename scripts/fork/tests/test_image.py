from __future__ import annotations

import hashlib
import os
import shutil
import stat
import subprocess
from pathlib import Path

IMAGE_SH = Path(__file__).resolve().parents[1] / "image.sh"


def _git(repo: Path, *args: str) -> str:
    env = {
        **os.environ,
        "GIT_AUTHOR_NAME": "test",
        "GIT_AUTHOR_EMAIL": "test@example.invalid",
        "GIT_COMMITTER_NAME": "test",
        "GIT_COMMITTER_EMAIL": "test@example.invalid",
    }
    res = subprocess.run(
        ["git", *args],
        cwd=repo,
        env=env,
        capture_output=True,
        text=True,
        check=True,
    )
    return res.stdout.strip()


def _make_fixture(tmp_path: Path) -> tuple[Path, Path, str, str]:
    repo = tmp_path / "repo"
    fork_dir = repo / "scripts" / "fork"
    biome_bin = repo / "node_modules" / ".bin" / "biome"
    fork_dir.mkdir(parents=True)
    biome_bin.parent.mkdir(parents=True)

    shutil.copy2(IMAGE_SH, fork_dir / "image.sh")
    (fork_dir / "all.sh").write_text("#!/usr/bin/env bash\nexit 0\n", encoding="utf-8")
    (fork_dir / "biome.sh").write_text("# biome\n", encoding="utf-8")
    (fork_dir / "post.sh").write_text("# post\n", encoding="utf-8")
    (fork_dir / "post2.sh").write_text("# post2\n", encoding="utf-8")
    (fork_dir / "rename.py").write_text("# rename\n", encoding="utf-8")
    (fork_dir / "update-lock.mjs").write_text("// lock v1\n", encoding="utf-8")

    biome_bin.write_text(
        "#!/usr/bin/env bash\necho 'Version: 2.0.0-test'\n", encoding="utf-8"
    )
    biome_bin.chmod(biome_bin.stat().st_mode | stat.S_IXUSR)

    _git(repo, "init", "-q")
    (repo / "README.md").write_text("prev\n", encoding="utf-8")
    _git(repo, "add", "README.md")
    _git(repo, "commit", "-q", "-m", "prev")
    prev = _git(repo, "rev-parse", "HEAD")

    (repo / "README.md").write_text("upstream\n", encoding="utf-8")
    _git(repo, "add", "README.md")
    _git(repo, "commit", "-q", "-m", "upstream")
    upstream = _git(repo, "rev-parse", "HEAD")
    return repo, fork_dir, prev, upstream


def _pipeline_trailer(repo: Path, ref: str) -> str:
    msg = _git(repo, "log", "-1", "--format=%B", ref)
    for line in msg.splitlines():
        if line.startswith("Rename-Pipeline: "):
            return line.split(": ", 1)[1]
    raise AssertionError(f"missing Rename-Pipeline trailer in:\n{msg}")


def test_pipeline_hash_includes_update_lock_in_stable_order(tmp_path: Path) -> None:
    repo, fork_dir, prev, upstream = _make_fixture(tmp_path)

    subprocess.run(
        [
            "bash",
            str(fork_dir / "image.sh"),
            "--upstream",
            upstream,
            "--prev",
            prev,
            "--branch",
            "img-v1",
        ],
        cwd=repo,
        check=True,
        capture_output=True,
        text=True,
    )
    hash_v1 = _pipeline_trailer(repo, "img-v1")

    expected = hashlib.sha256()
    for name in (
        "all.sh",
        "biome.sh",
        "post.sh",
        "post2.sh",
        "rename.py",
        "update-lock.mjs",
    ):
        expected.update((fork_dir / name).read_bytes())
    expected.update(b"Version: 2.0.0-test\n")
    assert hash_v1 == expected.hexdigest()

    (fork_dir / "update-lock.mjs").write_text("// lock v2\n", encoding="utf-8")
    subprocess.run(
        [
            "bash",
            str(fork_dir / "image.sh"),
            "--upstream",
            upstream,
            "--prev",
            prev,
            "--branch",
            "img-v2",
        ],
        cwd=repo,
        check=True,
        capture_output=True,
        text=True,
    )
    hash_v2 = _pipeline_trailer(repo, "img-v2")
    assert hash_v2 != hash_v1
