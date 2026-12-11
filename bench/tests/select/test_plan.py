"""Impact selection (bench/select): fingerprints, run and verdict cache, prefill of reused runs. No model."""

import json
from pathlib import Path
from typing import Any

import pytest

from bench import cli, gate, run, stats
from bench import runners as rn
from bench.select import cache, fingerprint, plan
from bench.tests.helpers import MP, make_case


def row(
    suite: str, t: str, r: int, ok: bool = True, cost: float = 1.0, **kw: Any
) -> dict[str, Any]:
    return rn.make_run(suite, t, r, ok, cost_usd=cost, wall_s=1.0, turns=10, **kw)


def steps(
    tmp: Path, ids: tuple[str, ...] = ("a", "b"), k: int = 1
) -> list[dict[str, Any]]:
    cases = [make_case(tmp / "cases", i) for i in ids]
    return [
        {
            "suite": "s4",
            "kind": "case",
            "k": k,
            "cases": cases,
            "cfg": {"kind": "case", "dir": "suites/plan"},
        }
    ]


def test_tree_hashes_content_and_skips_noise(tmp_path: Path) -> None:
    (tmp_path / "d").mkdir()
    (tmp_path / "d/a.js").write_text("1")
    first = fingerprint.tree(tmp_path, ["d", "absent"])
    (tmp_path / "d/a.js.map").write_text("map")
    (tmp_path / "d/__pycache__").mkdir()
    (tmp_path / "d/__pycache__/x.pyc").write_text("c")
    assert fingerprint.tree(tmp_path, ["d", "absent"]) == first
    (tmp_path / "d/a.js").write_text("2")
    assert fingerprint.tree(tmp_path, ["d", "absent"]) != first
    (tmp_path / "absent").write_text("now here")
    assert fingerprint.tree(tmp_path, ["d", "absent"]) != first


def test_artifact_covers_bundle_resources_and_externals(tmp_path: Path) -> None:
    (tmp_path / "packages/coding-agent/dist/bundle").mkdir(parents=True)
    (tmp_path / "packages/coding-agent/dist/bundle/cli.js").write_text("a")
    one = fingerprint.artifact(tmp_path, "v22")
    assert fingerprint.artifact(tmp_path, "v22") == one
    assert fingerprint.artifact(tmp_path, "v24") != one
    (tmp_path / "node_modules/jiti").mkdir(parents=True)
    (tmp_path / "node_modules/jiti/package.json").write_text('{"version":"2"}')
    two = fingerprint.artifact(tmp_path, "v22")
    assert two != one
    (tmp_path / "packages/coding-agent/resources/rules").mkdir(parents=True)
    (tmp_path / "packages/coding-agent/resources/rules/r.md").write_text("rule")
    assert fingerprint.artifact(tmp_path, "v22") != two


def test_task_fingerprint_ignores_cost_estimate_only(
    tmp_path: Path, monkeypatch: MP
) -> None:
    case = make_case(tmp_path, "a")
    d, cfg = Path(case["_dir"]), {"kind": "case", "dir": "x", "est_cost_usd": 0.1}
    one = fingerprint.task("s4", "a", cfg, d)
    assert fingerprint.task("s4", "a", cfg | {"est_cost_usd": 9.0}, d) == one
    assert fingerprint.task("s4", "a", cfg | {"timeout_s": 9}, d) != one
    (d / "hidden" / "hidden.txt").write_text("other oracle")
    assert fingerprint.task("s4", "a", cfg, d) != one
    h = {"kind": "harbor", "dataset": "terminal-bench@2.0"}
    assert fingerprint.task("s2", "t", h) != fingerprint.task(
        "s2", "t", h | {"dataset": "terminal-bench@2.1"}
    )
    # ADR-0051: a new Harbor pin re-keys harbor tasks, so no base or cached run of another version is reused
    before = fingerprint.task("s2", "t", h)
    monkeypatch.setattr(rn, "HARBOR_VERSION", "9.9.9")
    assert fingerprint.task("s2", "t", h) != before


def test_run_key_changes_with_every_declared_input() -> None:
    base = fingerprint.run_key("art", "task", "m", "ov", 6, "h")
    for args in (("art2", "task", "m", "ov", 6, "h"), ("art", "task2", "m", "ov", 6, "h"),
                 ("art", "task", "m2", "ov", 6, "h"), ("art", "task", "m", None, 6, "h"),
                 ("art", "task", "m", "ov", 4, "h"), ("art", "task", "m", "ov", 6, "h2")):  # fmt: skip
        assert fingerprint.run_key(*args) != base
    assert fingerprint.run_key("art", "task", "m", "ov", 6, "h", {"A": "1"}) != base
    assert fingerprint.run_key(
        "art", "task", "m", "ov", 6, "h", {"A": "1"}
    ) != fingerprint.run_key("art", "task", "m", "ov", 6, "h", {"A": "2"})


def test_cache_keeps_only_measured_valid_runs(tmp_path: Path) -> None:
    rs = [
        row("s4", "a", 0),
        row("s4", "a", 1, error="infra: x"),
        dict(row("s4", "a", 2), source="cache"),
    ]
    assert cache.store_runs({"k1": rs}, tmp_path) == 1
    assert [r["rep"] for r in cache.load_runs("k1", tmp_path)] == [0]
    with pytest.raises(ValueError):
        cache.load_runs("../x", tmp_path)


def test_only_final_verdicts_are_cached(tmp_path: Path) -> None:
    assert not cache.store_verdict("g1", {"verdict": "NOT_VERIFIED"}, "s", tmp_path)
    assert not cache.store_verdict("g1", {"verdict": "INCONCLUSIVE"}, "s", tmp_path)
    assert cache.load_verdict("g1", tmp_path) is None
    assert cache.store_verdict(
        "g1", {"verdict": "FAIL"}, "## bench-pr: FAIL\n", tmp_path
    )
    assert cache.load_verdict("g1", tmp_path) == {
        "verdict": {"verdict": "FAIL"},
        "summary": "## bench-pr: FAIL\n",
    }


def test_select_prefers_base_then_cache_then_live(tmp_path: Path) -> None:
    st = steps(tmp_path, ("a", "b", "c"), k=3)
    ck = {"s4/a": "ka", "s4/b": "kb", "s4/c": "kc"}
    base = [row("s4", t, r) for t in "abc" for r in range(12)]
    cache.store_runs({"kb": [row("s4", "b", r) for r in range(5)]}, tmp_path)
    sel = plan.select(
        st, ck, base, {"s4/a": "ka", "s4/b": "old", "s4/c": "old"}, tmp_path
    )
    t = sel["tasks"]
    assert (t["s4/a"]["source"], t["s4/a"]["reused"]) == ("base", 12)
    assert (t["s4/b"]["source"], t["s4/b"]["reused"]) == ("cache", 3)
    assert (t["s4/c"]["source"], t["s4/c"]["reused"]) == ("live", 0)
    out = tmp_path / "round"
    rows = plan.prefill(out, sel, base, tmp_path)
    assert sum(r["source"] == "base" for r in rows) == 12
    assert [r["rep"] for r in rows if r["source"] == "cache"] == [0, 1, 2]
    assert json.loads((out / "cache-used.json").read_text()) == {"kb": 3}
    # the extension takes the cached runs after the three the main round used, never base tasks
    ext = plan.prefill_extension(out, out / "ext", ["a", "b"], 3, tmp_path)
    assert [(r["task_id"], r["rep"]) for r in ext] == [("b", 0), ("b", 1)]
    assert json.loads((out / "cache-used.json").read_text()) == {"kb": 5}
    assert plan.prefill_extension(out, out / "ext-2", ["b"], 3, tmp_path) == []


def test_measured_returns_only_new_runs_by_key(tmp_path: Path) -> None:
    out = tmp_path / "r"
    plan.prefill(
        out,
        {"tasks": {"s4/a": {"key": "ka", "reps": 1, "source": "live", "reused": 0}}},
        [],
        tmp_path,
    )
    with (out / "runs.jsonl").open("a") as f:
        f.write(
            json.dumps(row("s4", "a", 0)) + "\n" + json.dumps(row("s4", "zz", 0)) + "\n"
        )
    (out / "runs.ext.jsonl").write_text(
        json.dumps(dict(row("s4", "a", 0), source="cache")) + "\n"
    )
    assert {k: len(v) for k, v in plan.measured(out).items()} == {"ka": 1}


def test_gate_key_moves_with_base_and_keys(tmp_path: Path) -> None:
    b = tmp_path / "base"
    b.mkdir()
    (b / "runs.jsonl").write_text("{}\n")
    one = plan.gate_key({"s4/a": "k"}, b)
    assert plan.gate_key({"s4/a": "k"}, b) == one
    assert plan.gate_key({"s4/a": "k2"}, b) != one
    (b / "runs.jsonl").write_text("{}\n{}\n")
    assert plan.gate_key({"s4/a": "k"}, b) != one


def test_gate_never_extends_tasks_carried_from_the_base() -> None:
    base = [row("s4", f"t{i}", r) for i in range(20) for r in range(12)]
    cand = [dict(r, source="base") for r in base if r["task_id"] != "t0"] + [
        row("s4", "t0", 0, False)
    ]
    asked: list[list[str]] = []

    def grow(tasks: list[str], reps: int) -> list[dict[str, Any]]:
        asked.append(tasks)
        return cand + [row("s4", t, 1 + i) for t in tasks for i in range(reps)]

    meta = {"model": "m", "arm_version": "v", "overlay_sha": "o"}
    gate.decide(base, cand, meta, meta, grow, sequential=True)
    assert asked and all(t == ["t0"] for t in asked)


def test_reused_runs_do_not_spend_the_budget(tmp_path: Path, monkeypatch: MP) -> None:
    out = tmp_path / "r"
    out.mkdir()
    (out / "runs.jsonl").write_text(
        json.dumps(dict(row("s4", "a", 0, cost=50.0), source="base")) + "\n"
    )
    monkeypatch.setattr(run, "arm_meta", lambda *a, **k: {"arm": "nycode"})
    monkeypatch.setattr(rn, "run_case", lambda *a, **k: row("s4", "b", 0, cost=0.5))
    st = steps(tmp_path, ("a", "b"))
    rc = run.execute(
        "nycode",
        "pr",
        "m",
        1.0,
        st,
        {"nycode": {"runner": "x", "bin": "x"}},
        out,
        resume=True,
    )
    meta = json.loads((out / "meta.json").read_text())
    assert rc == 0 and meta["cost_usd"] == 0.5 and not meta["not_verified"]


def test_select_cli_prefills_then_reposts_a_cached_verdict(
    tmp_path: Path, monkeypatch: MP
) -> None:
    monkeypatch.setenv("BENCH_CACHE_DIR", str(tmp_path / "cache"))
    st = steps(tmp_path, ("a",))
    monkeypatch.setattr(run, "build_plan", lambda *a, **k: st)
    monkeypatch.setattr(run, "arm_meta", lambda *a, **k: {"overlay_sha": "ov"})
    monkeypatch.setattr(fingerprint, "artifact", lambda *a, **k: "art")
    base = tmp_path / "base"
    base.mkdir()
    (base / "runs.jsonl").write_text(json.dumps(row("s4", "a", 0)) + "\n")
    (base / "meta.json").write_text("{}")
    out = tmp_path / "out"
    args = ["select", "--model", "m", "--base", str(base), "--out", str(out)]
    assert cli.main(args) == 0
    sel = json.loads((out / "selection.json").read_text())
    assert sel["tasks"]["s4/a"]["source"] == "live" and sel["artifact"] == "art"
    (out / "verdict.json").write_text(json.dumps({"verdict": "PASS", "n": 1}))
    (out / "summary.md").write_text("## bench-pr: PASS\n")
    with (out / "runs.jsonl").open("a") as f:
        f.write(json.dumps(row("s4", "a", 0)) + "\n")
    assert cli.main(["cache-store", "--out", str(out)]) == 0
    again = tmp_path / "again"
    assert cli.main([*args[:-1], str(again)]) == cli.CACHED_EXIT + stats.EXIT["PASS"]
    assert "Veredito reutilizado" in (again / "summary.md").read_text()
    # the same key with the verdict ignored reuses the stored run instead of running it again
    fresh = tmp_path / "fresh"
    assert cli.main([*args[:-1], str(fresh), "--no-cache"]) == 0
    assert (
        json.loads((fresh / "selection.json").read_text())["tasks"]["s4/a"]["source"]
        == "cache"
    )
    # recording a new base: nothing reused, no verdict reposted, and its selection keys the next rounds
    new = tmp_path / "new-base"
    assert cli.main([*args[:-1], str(new), "--fresh"]) == 0
    sel = json.loads((new / "selection.json").read_text())["tasks"]
    assert sel["s4/a"]["source"] == "live" and (new / "runs.jsonl").read_text() == ""
    (new / "runs.jsonl").write_text(json.dumps(row("s4", "a", 0)) + "\n")
    (new / "meta.json").write_text("{}")
    keyed = tmp_path / "keyed"
    assert (
        cli.main(["select", "--model", "m", "--base", str(new), "--out", str(keyed)])
        == 0
    )
    assert (
        json.loads((keyed / "selection.json").read_text())["tasks"]["s4/a"]["source"]
        == "base"
    )


def test_bundle_guard(tmp_path: Path) -> None:
    f = tmp_path / "inputs.json"
    f.write_text(json.dumps(["packages/coding-agent/dist/a.js"]))
    assert cli.main(["bundle-guard", "--inputs", str(f)]) == 0
    f.write_text(json.dumps(["packages/coding-agent/examples/x.js"]))
    assert cli.main(["bundle-guard", "--inputs", str(f)]) == 1


def test_unknown_commands_go_to_bench_run(monkeypatch: MP) -> None:
    seen: list[list[str]] = []

    def fake(argv: list[str]) -> int:
        seen.append(argv)
        return 7

    monkeypatch.setattr(run, "main", fake)
    assert cli.main(["affects", "--base", "a", "--head", "b"]) == 7
    assert seen == [["affects", "--base", "a", "--head", "b"]]
