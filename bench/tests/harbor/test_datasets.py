"""bench/harbor/datasets.py: registry datasets and git trees pinned by commit (quality audit 2026-12-01, B4)."""

import subprocess
from pathlib import Path

import pytest

from bench import runners as rn
from bench.harbor import datasets as ds
from bench.tests.helpers import MP

SHA = "66f92766bba642462d4bbe5479e83f91f9211862"
GIT_DS = f"git+https://github.com/scaleapi/SWE-bench_Pro-os@{SHA}#v2/tasks"


def test_dataset_args_registry_name_or_pinned_git_tree(
    monkeypatch: MP, tmp_path: Path
) -> None:
    # Quality audit 2026-12-01, B4: SWE-bench Pro V2 is not in the Harbor registry, only in a pinned git tree.
    monkeypatch.setattr(ds, "DATASETS_DIR", tmp_path)
    assert ds.dataset_args("swebenchpro@1.0") == ["-d", "swebenchpro@1.0"]
    assert ds.dataset_args(GIT_DS) == ["-p", str(tmp_path / SHA / "v2/tasks")]
    monkeypatch.setenv("BENCH_HARBOR", "/h/harbor")
    cmd = rn.harbor_cmd(GIT_DS, [], "j", Path("/o"), ["t1"])
    assert cmd[2:4] == ["-p", str(tmp_path / SHA / "v2/tasks")] and "-d" not in cmd
    for bad in (
        "git+https://github.com/o/r@abc123#v2",  # not a full commit: a tag or branch can move
        f"git+https://github.com/o/r@{SHA}#../../etc",
        f"git+http://github.com/o/r@{SHA}#v2",
        f"git+https://github.com/o/r@{SHA}",
    ):
        with pytest.raises(ValueError):
            ds.dataset_args(bad)


def test_fetch_dataset_clones_the_pinned_commit_once(
    monkeypatch: MP, tmp_path: Path
) -> None:
    src = tmp_path / "src"
    (src / "v2/tasks/t1").mkdir(parents=True)
    (src / "v2/tasks/t1/task.toml").write_text("[agent]\n")
    git = ["git", "-C", str(src), "-c", "user.email=a@b", "-c", "user.name=a"]
    for args in (["init", "-q"], ["add", "."], ["commit", "-qm", "v2"]):
        subprocess.run([*git, *args], check=True)
    sha = subprocess.run(
        [*git, "rev-parse", "HEAD"], check=True, capture_output=True, text=True
    ).stdout.strip()
    monkeypatch.setattr(ds, "DATASETS_DIR", tmp_path / "cache")
    monkeypatch.setattr(ds, "_GIT_URL_SCHEMES", ("https://", "file://"))
    spec = f"git+file://{src}@{sha}#v2/tasks"
    path = ds.fetch_dataset(spec)
    assert (
        path == tmp_path / "cache" / sha / "v2/tasks"
        and (path / "t1/task.toml").is_file()
    )
    (src / "v2/tasks/t1/task.toml").write_text("changed upstream\n")
    assert (
        ds.fetch_dataset(spec) == path
        and (path / "t1/task.toml").read_text() == "[agent]\n"
    )
    assert ds.fetch_dataset("swebenchpro@1.0") is None
    with pytest.raises(subprocess.CalledProcessError):
        ds.fetch_dataset(f"git+file://{src}@{'0' * 40}#v2/tasks")
    assert not (tmp_path / "cache" / ("0" * 40)).exists()
    with pytest.raises(FileNotFoundError):
        ds.fetch_dataset(f"git+file://{src}@{sha}#v2/missing")
