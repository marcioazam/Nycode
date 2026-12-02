"""Per-task base, round files and generated README blocks (bench/ledger, bench/publish, `bench.cli publish`)."""

import json
from pathlib import Path
from typing import Any

import pytest

from bench import cli
from bench.ledger import base as ledger
from bench.publish import readme, rounds
from bench.tests.test_rounds import mk, write_round

README = """# x

<!-- bench:base -->
old
<!-- /bench:base -->

text

<!-- bench:rounds -->
old
<!-- /bench:rounds -->
"""


def repo(tmp: Path, reps: int = 12) -> Path:
    write_round(
        tmp / readme.BASE,
        [mk(f"t{i}", r, True, suite="s4", cost=0.5) for i in range(3) for r in range(reps)],
        started="2026-11-30T06:00:00+00:00", git_sha="a58854f914ef",
    )  # fmt: skip
    (tmp / readme.README).write_text(README)
    return tmp


def cand(tmp: Path, rows: list[dict[str, Any]], verdict: str = "PASS") -> Path:
    d = write_round(tmp / "cand", rows, tier="pr")
    sel = {f"s4/t{i}": {"key": f"k{i}", "source": "live"} for i in range(3)}
    (d / "selection.json").write_text(json.dumps({"tasks": sel}))
    v = {"verdict": verdict, "look": 2, "alpha": 0.1, "n": 3, "ci": [-0.02, 0.01], "cost_ratio": 1.01,
         "turns_ratio": 1.0, "wall_ratio": 1.0, "score": 99.0, "task_regressions": [], "security_regressions": [],
         "excluded": 0}  # fmt: skip
    (d / "verdict.json").write_text(json.dumps(v))
    return d


def rows(task: str, n: int, **kw: Any) -> list[dict[str, Any]]:
    return [mk(task, r, True, suite="s4", cost=0.25, **kw) for r in range(n)]


def test_base_replaces_only_tasks_with_enough_valid_reps(tmp_path: Path) -> None:
    r = repo(tmp_path)
    infra = rows("t2", 12)
    infra[0]["error"] = "infra: provider rate limit (429)"
    infra[0]["cost_usd"] = None
    c = cand(tmp_path, rows("t0", 18) + rows("t1", 4) + infra + [dict(mk("t1", 9, True, suite="s4"), source="base")])  # fmt: skip
    done = ledger.update(r / readme.BASE, c, 42, "f" * 40)
    assert done == ["s4/t0"]
    base, meta = (
        r / readme.BASE / "runs.jsonl",
        json.loads((r / readme.BASE / "meta.json").read_text()),
    )
    by = [json.loads(x) for x in base.read_text().splitlines()]
    t0 = [x for x in by if x["task_id"] == "t0"]
    assert len(t0) == 18 and [x["rep"] for x in t0] == list(range(18)) and all("source" not in x for x in t0)  # fmt: skip
    assert len([x for x in by if x["task_id"] == "t1"]) == 12
    assert [x["task_id"] for x in by][:1] == ["t0"]  # the base keeps its task order
    assert ledger.load_keys(r / readme.BASE) == {"s4/t0": "k0"}
    assert meta["tasks_updated"] == {"s4/t0": {"pr": 42, "git_sha": "f" * 40}}


def test_base_untouched_when_no_task_qualifies(tmp_path: Path) -> None:
    r = repo(tmp_path)
    before = (r / readme.BASE / "runs.jsonl").read_text()
    assert (
        ledger.update(r / readme.BASE, cand(tmp_path, rows("t0", 4)), 1, "a" * 40) == []
    )
    assert (r / readme.BASE / "runs.jsonl").read_text() == before
    assert not (r / readme.BASE / "keys.json").exists()


def test_load_keys_reads_the_selection_of_a_recorded_base(tmp_path: Path) -> None:
    assert ledger.load_keys(tmp_path) == {}
    (tmp_path / "selection.json").write_text(
        json.dumps({"tasks": {"s1/a": {"key": "x"}}})
    )
    assert ledger.load_keys(tmp_path) == {"s1/a": "x"}
    (tmp_path / "keys.json").write_text(json.dumps({"s1/a": "y"}))
    assert ledger.load_keys(tmp_path) == {"s1/a": "y"}


def test_round_record_counts_live_and_reused_runs(tmp_path: Path) -> None:
    c = cand(
        tmp_path, rows("t0", 2) + [dict(mk("t1", 0, True, suite="s4"), source="cache")]
    )
    rec = rounds.record(c, 7, "b" * 40, "2026-12-01", "a58854f")
    assert (rec["runs_live"], rec["runs_reused"], rec["spend_usd"]) == (
        2,
        {"base": 0, "cache": 1},
        0.5,
    )
    assert (
        rec["tasks_live"] == ["s4/t0"]
        and rec["verdict"] == "PASS"
        and rec["arm"] == "nycode"
    )
    f = rounds.write(tmp_path, rec)
    assert f.name == "2026-12-01-pr7-bbbbbbbbbbbb.json"
    rounds.write(tmp_path, rec | {"pr": 9, "sha": "c" * 40})
    rounds.write(tmp_path, rec | {"pr": 3, "sha": "d" * 40, "date": "2026-11-29"})
    assert [x["pr"] for x in rounds.load(tmp_path)] == [9, 7, 3]
    assert rounds.load(tmp_path / "none") == []


def test_readme_blocks_render_check_and_fail_without_markers(tmp_path: Path) -> None:
    r = repo(tmp_path)
    assert readme.check(r) == ["base", "rounds"]
    assert readme.write(r) and not readme.write(r) and readme.check(r) == []
    text = (r / readme.README).read_text()
    assert (
        "36 of 36 runs pass; mean per-task pass rate 100.0% (90% interval 100.0% to 100.0%"
        in text
    )
    assert (
        "US$ 18.00 in total" in text
        and "No round recorded" in text
        and "\ntext\n" in text
    )
    rec = rounds.record(cand(tmp_path, rows("t0", 2)), 5, "e" * 40, "2026-12-01", None)
    rounds.write(r, rec | {"cost_ratio": None, "ci": None})
    assert readme.check(r) == ["rounds"]
    readme.write(r)
    assert "| #5 | `eeeeeee` | 2026-12-01 | PASS | n/a | n/a | 1.00x | 2 | 2 / 0 | US$ 0.50 |" in (r / readme.README).read_text()  # fmt: skip
    # The README shows the current state of main only: a newer round replaces the row, history stays in docs/bench.
    rounds.write(r, rec | {"pr": 6, "sha": "f" * 40, "date": "2026-12-02"})
    readme.write(r)
    text = (r / readme.README).read_text()
    assert "| #6 | `fffffff` | 2026-12-02 |" in text and "| #5 |" not in text
    (r / readme.README).write_text("# no blocks\n")
    with pytest.raises(ValueError, match="bench:base"):
        readme.check(r)


def test_task_interval_is_stable_and_brackets_the_mean() -> None:
    runs = [
        mk(f"t{i}", r, r < (i % 4), suite="s4") for i in range(20) for r in range(3)
    ]
    a, b = readme.task_ci(runs), readme.task_ci(runs)
    assert a == b and a[1] <= a[0] <= a[2] and a[3] == 20


def test_cli_publish_writes_the_data_commit_files(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:  # fmt: skip
    r = repo(tmp_path)
    c = cand(tmp_path, rows("t0", 12))
    args = [
        "publish",
        "--repo",
        str(r),
        "--cand",
        str(c),
        "--pr",
        "4",
        "--sha",
        "9" * 40,
        "--date",
        "2026-12-01",
    ]
    assert cli.main(args) == 0
    out = capsys.readouterr().out.split()
    assert out == [
        "docs/bench/rounds/2026-12-01-pr4-999999999999.json", "README.md",
        "docs/bench/baseline-main/runs.jsonl", "docs/bench/baseline-main/keys.json", "docs/bench/baseline-main/meta.json",
    ]  # fmt: skip
    assert cli.main(["publish", "--repo", str(r), "--check"]) == 0
    (r / readme.README).write_text((r / readme.README).read_text().replace("#4", "#5"))
    assert cli.main(["publish", "--repo", str(r), "--check"]) == 1
    assert "block `rounds` differs" in capsys.readouterr().err
    assert cli.main(["publish", "--repo", str(r), "--render"]) == 0
    assert cli.main(["publish", "--repo", str(r), "--check"]) == 0


def test_cli_publish_refuses_a_non_pass_and_missing_arguments(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:  # fmt: skip
    r = repo(tmp_path)
    c = cand(tmp_path, rows("t0", 12), verdict="FAIL")
    assert (
        cli.main(
            [
                "publish",
                "--repo",
                str(r),
                "--cand",
                str(c),
                "--pr",
                "4",
                "--sha",
                "9" * 40,
            ]
        )
        == 1
    )
    assert "only a PASS" in capsys.readouterr().err
    assert cli.main(["publish", "--repo", str(r), "--pr", "4"]) == 2
    assert not (r / rounds.ROUNDS).exists()
