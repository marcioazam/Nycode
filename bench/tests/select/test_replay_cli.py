"""bench.cli wiring of the replay: select in shadow/on mode, record, replay-aa. No model."""

import json
import sys
import textwrap
from pathlib import Path
from typing import Any

from bench import cli, run
from bench import runners as rn
from bench.contract.fake_api import FakeApi
from bench.select import audit, fingerprint, proxy, replay
from bench.tests.helpers import MP, make_case

SHA = "ab" * 20


def row(t: str, r: int, ok: bool = True) -> dict[str, Any]:
    return rn.make_run("s4", t, r, ok, cost_usd=1.0, wall_s=1.0, turns=1)


def setup(tmp: Path, mp: MP, ids: tuple[str, ...]) -> tuple[list[str], dict[str, Any]]:
    mp.setenv("BENCH_CACHE_DIR", str(tmp / "cache"))
    mp.setenv("BENCH_REPLAY_DIR", str(tmp / "replay"))
    cases = [make_case(tmp / "cases", i) for i in ids]
    st = [
        {
            "suite": "s4",
            "kind": "case",
            "k": 2,
            "cases": cases,
            "cfg": {"kind": "case", "dir": "x"},
        }
    ]
    mp.setattr(run, "build_plan", lambda *a, **k: st)
    mp.setattr(run, "arm_meta", lambda *a, **k: {"overlay_sha": "ov"})
    mp.setattr(fingerprint, "artifact", lambda *a, **k: "art")
    mp.setattr(replay, "deps_changed", lambda *a: False)
    base = tmp / "base"
    base.mkdir()
    (base / "runs.jsonl").write_text(
        "".join(json.dumps(row(i, r)) + "\n" for i in ids for r in range(2))
    )
    (base / "meta.json").write_text(json.dumps({"git_sha": SHA}))
    store = proxy.Store(replay.root(SHA))
    store.add_diffs({i: ["d"] for i in ids})
    store.set_aa(dict.fromkeys(ids, True))
    res = {
        f"s4/{i}": {"runs": 1, "misses": 0, "hits": 1, "unrouted": 0, "diffs": ["d"]}
        for i in ids
    }
    mp.setattr(replay, "run", lambda *a, **k: res)
    return ["select", "--model", "m", "--base", str(base), "--out"], res


def tasks(out: Path) -> dict[str, Any]:
    return dict(json.loads((out / "selection.json").read_text()))


def test_select_shadow_records_verdicts_and_runs_everything(
    tmp_path: Path, monkeypatch: MP
) -> None:
    args, _ = setup(tmp_path, monkeypatch, ("a", "b"))
    monkeypatch.delenv("BENCH_REPLAY", raising=False)
    assert cli.main([*args, str(tmp_path / "out")]) == 0
    sel = tasks(tmp_path / "out")
    assert sel["replay"]["verdicts"] == {"s4/a": "same", "s4/b": "same"}
    assert sel["replay"]["mode"] == "shadow" and all(
        t["source"] == "live" for t in sel["tasks"].values()
    )


def test_select_on_skips_after_clean_audits(tmp_path: Path, monkeypatch: MP) -> None:
    args, _ = setup(tmp_path, monkeypatch, ("a", "b"))
    monkeypatch.setenv("BENCH_REPLAY", "on")
    led = replay.state() / "audits.jsonl"
    led.write_text(
        "".join(
            json.dumps({"error": False, "round": str(n)}) + "\n"
            for n in range(audit.MIN_AUDITS)
        )
    )
    out = tmp_path / "out"
    assert cli.main([*args, str(out)]) == 0
    srcs = sorted(t["source"] for t in tasks(out)["tasks"].values())
    assert srcs == ["base", "live"]
    assert (
        len((out / "runs.jsonl").read_text().splitlines()) == 2
    )  # the skipped task's base runs, prefilled
    (out / "runs.jsonl").write_text(
        "".join(
            json.dumps(row(i.split("/")[1], 0)) + "\n"
            for i in tasks(out)["replay"]["audit"]
        )
    )
    assert cli.main(["cache-store", "--out", str(out)]) == 0
    assert len(audit.load()) == audit.MIN_AUDITS + 1


def test_select_without_recording_or_with_new_deps(
    tmp_path: Path, monkeypatch: MP
) -> None:
    args, _ = setup(tmp_path, monkeypatch, ("a",))
    monkeypatch.setenv("BENCH_REPLAY_DIR", str(tmp_path / "empty"))
    assert cli.main([*args, str(tmp_path / "o1")]) == 0
    assert tasks(tmp_path / "o1")["replay"]["why"] == "no recording of the base"
    monkeypatch.setenv("BENCH_REPLAY_DIR", str(tmp_path / "replay"))
    monkeypatch.setattr(replay, "deps_changed", lambda *a: True)
    assert cli.main([*args, str(tmp_path / "o2")]) == 0
    assert tasks(tmp_path / "o2")["replay"]["verdicts"] == {"s4/a": "deps"}
    monkeypatch.setenv("BENCH_REPLAY", "off")
    assert cli.main([*args, str(tmp_path / "o3")]) == 0
    assert "replay" not in tasks(tmp_path / "o3")


ROUND = textwrap.dedent(
    """\
    import json, os, sys, urllib.request
    rnd = sys.argv[1]
    wd = "/tmp/bench-a-abcd1234"
    body = {"system": f"cwd {wd}", "messages": [{"role": "user", "content": "go"}]}
    req = urllib.request.Request(os.environ["BENCH_API_BASE_URL"] + "/v1/messages",
        data=json.dumps(body).encode(), headers={"content-type": "application/json"})
    urllib.request.urlopen(req).read()
    os.makedirs(f"{rnd}/artifacts", exist_ok=True)
    open(f"{rnd}/artifacts/s4-a-0.diff", "w").write("diff")
    run = {"suite": "s4", "task_id": "a", "rep": 0, "passed": True}
    open(f"{rnd}/runs.jsonl", "w").write(json.dumps(run) + "\\n")
    open(f"{rnd}/meta.json", "w").write("{}")
    """
)


def test_record_and_replay_aa(tmp_path: Path, monkeypatch: MP) -> None:
    monkeypatch.setenv("BENCH_REPLAY_DIR", str(tmp_path / "replay"))
    monkeypatch.setattr(cli, "_head", lambda: SHA)
    script, rnd = tmp_path / "round.py", tmp_path / "rnd"
    script.write_text(ROUND)
    assert cli.main(["record", "--round", str(rnd)]) == 2
    with FakeApi({}) as up:
        monkeypatch.setenv("BENCH_REPLAY_UPSTREAM", f"http://127.0.0.1:{up.port}")
        assert (
            cli.main(
                [
                    "record",
                    "--round",
                    str(rnd),
                    "--",
                    sys.executable,
                    str(script),
                    str(rnd),
                ]
            )
            == 0
        )
    store = proxy.Store(replay.root(SHA))
    assert list(store.cases()) == ["a"] and store.diffs() == {
        "a": [replay.diff_hash("diff")]
    }
    case = make_case(tmp_path / "cases", "a")
    monkeypatch.setattr(
        cli, "_arm", lambda a: ("pi", Path("x"), [{"suite": "s4", "cases": [case]}])
    )
    good = {
        "runs": 1,
        "misses": 0,
        "hits": 1,
        "unrouted": 0,
        "diffs": [replay.diff_hash("diff")],
    }
    monkeypatch.setattr(replay, "run", lambda *a, **k: {"s4/a": good})
    aa = ["replay-aa", "--model", "m", "--out", str(tmp_path / "aa")]
    assert cli.main(aa) == 0 and store.aa() == {"a": True}
    monkeypatch.setattr(replay, "run", lambda *a, **k: {"s4/a": good | {"misses": 1}})
    assert cli.main(aa) == 0 and store.aa() == {"a": False}
    monkeypatch.setattr(cli, "_head", lambda: "cd" * 20)
    assert cli.main(aa) == 2


def test_shadow_replay_failure_never_fails_select(
    tmp_path: Path, monkeypatch: MP
) -> None:
    args, _ = setup(tmp_path, monkeypatch, ("a",))
    monkeypatch.delenv("BENCH_REPLAY", raising=False)
    (replay.state() / "audits.jsonl").write_text("{not json\n")
    assert cli.main([*args, str(tmp_path / "o1")]) == 0
    rp = tasks(tmp_path / "o1")["replay"]
    assert "replay failed" in rp["why"] and rp["skipping"] is False
    assert all(t["source"] == "live" for t in tasks(tmp_path / "o1")["tasks"].values())
    (replay.state() / "audits.jsonl").unlink()
    (replay.root(SHA) / "diffs.json").write_text("{corrupt")
    assert cli.main([*args, str(tmp_path / "o2")]) == 0
    assert "replay failed" in tasks(tmp_path / "o2")["replay"]["why"]
    monkeypatch.setenv("BENCH_REPLAY", "on")  # only shadow is fail-safe
    try:
        cli.main([*args, str(tmp_path / "o3")])
        raise AssertionError("mode on must raise")
    except ValueError:
        pass
