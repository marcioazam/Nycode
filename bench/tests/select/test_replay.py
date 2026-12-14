"""Record/replay proxy, per-task replay verdicts and the audit that gates skipping (bench/select). No model."""

import json
import os
import stat
import subprocess
import textwrap
from pathlib import Path
from typing import Any

import pytest

from bench import runners as rn
from bench.contract.fake_api import FakeApi
from bench.select import audit, proxy, replay
from bench.tests.helpers import make_case

SECRET = "sk-test-never-stored"
# The arm is a real interpreter plus an HTTP round trip; the timeout is not under test, so leave load headroom.
# The run ends when the arm exits, so a high ceiling costs nothing on an idle host.
ARM_TIMEOUT_S = 120
ARM = textwrap.dedent(
    f"""\
    #!/usr/bin/env python3
    import json, os, sys, urllib.error, urllib.request
    body = {{
        "model": "m",
        "system": f"cwd: {{os.getcwd()}} today 2026-12-01 10:11:12" + os.environ.get("FAKE_PROMPT", ""),
        "messages": [{{"role": "user", "content": sys.argv[-1]}}],
        "metadata": {{"user_id": str(os.getpid())}},
    }}
    req = urllib.request.Request(
        os.environ["BENCH_API_BASE_URL"] + "/v1/messages", data=json.dumps(body).encode(),
        headers={{"content-type": "application/json", "x-api-key": "{SECRET}"}},
    )
    try:
        resp = json.load(urllib.request.urlopen(req))
    except urllib.error.HTTPError:
        sys.exit(1)
    open("out.txt", "w").write(resp["content"][0]["text"])
    if os.environ.get("FAKE_EXTRA"):
        open("extra.txt", "w").write("x")
    """
)


def body(wd: str, text: str = "hi", date: str = "2026-12-01", **kw: Any) -> bytes:
    return json.dumps(
        {
            "system": f"cwd {wd} on {date}",
            "messages": [{"role": "user", "content": text}],
            **kw,
        }
    ).encode()


def test_normalize_ignores_run_dir_dates_and_metadata() -> None:
    a = proxy.normalize(body("/tmp/bench-s4.x-y-abcd_123", metadata={"user_id": "1"}))
    b = proxy.normalize(
        body(
            "/var/tmp/bench-s4.x-y-zz9_0000",
            date="2027-01-31",
            metadata={"user_id": "2"},
        )
    )
    assert a[0] == b[0] == "s4.x-y" and a[2] == b[2] and a[3] is True
    assert a[1] == "/tmp/bench-s4.x-y-abcd_123"
    assert proxy.normalize(body("/tmp/bench-s4.x-y-abcd_123", "other"))[2] != a[2]
    turn2 = json.dumps(
        {
            "messages": [
                {"role": "user", "content": "x"},
                {"role": "assistant", "content": "y"},
            ]
        }
    )
    assert proxy.normalize(turn2.encode())[3] is False
    assert proxy.normalize(b"not json")[0] == proxy.UNROUTED
    # The suffix is exactly 8 chars; a longer token and a body of `/-` are not run directories.
    assert proxy.run_dirs("/tmp/bench-a-abcd1234.txt") == [
        (0, len("/tmp/bench-a-abcd1234"), "a")
    ]
    # The 8-char suffix is the last hyphen. `validkit` is 8 letters and is part of the case id.
    name = "/tmp/bench-multi-validkit-abcd1234"
    assert proxy.run_dirs(name) == [(0, len(name), "multi-validkit")]
    assert (
        proxy.normalize(json.dumps({"system": "/-/" * 20000}).encode())[0]
        == proxy.UNROUTED
    )


def test_store_dedups_variants_and_keeps_files_private(tmp_path: Path) -> None:
    s = proxy.Store(tmp_path / "st")
    s.add("h", 200, "application/json", b"one")
    s.add("h", 200, "application/json", b"one")
    s.add("h", 200, "application/json", b"two")
    assert len(s.variants("h")) == 2
    s.note_case("c", "/tmp/bench-c-aaaaaaaa", "h", True)
    s.note_case("c", "/tmp/bench-c-bbbbbbbb", "h2", False)
    assert s.trajectories("c") == 2 and s.trajectories("x") == 0
    for f in (s.root / "responses" / "h.json", s.root / "cases.json"):
        assert stat.S_IMODE(f.stat().st_mode) == 0o600
    assert stat.S_IMODE((s.root / "responses").stat().st_mode) == 0o700


def test_replay_answers_by_variant_and_counts_misses(tmp_path: Path) -> None:
    s = proxy.Store(tmp_path)
    _, _, h, _ = proxy.normalize(body("/tmp/bench-c-aaaaaaaa"))
    s.add(h, 200, "application/json", b"A")
    s.add(h, 200, "application/json", b"B")
    p = proxy.Proxy(s, "replay")
    assert p.answer(body("/tmp/bench-c-11111111"))[2] == b"A"
    assert p.answer(body("/tmp/bench-c-22222222"))[2] == b"B"
    assert p.answer(body("/tmp/bench-c-11111111"))[2] == b"A"
    status, _, _ = p.answer(body("/tmp/bench-c-11111111", "new"))
    assert status == 400 and p.misses == {"c": 1} and p.hits == {"c": 3}
    p.answer(body("/nowhere"))
    assert p.unrouted == 1


@pytest.fixture
def arm(tmp_path: Path) -> Path:
    f = tmp_path / "arm.py"
    f.write_text(ARM)
    f.chmod(0o755)
    return f


def _record(tmp_path: Path, arm: Path, case: dict[str, Any], reps: int) -> proxy.Store:
    store = proxy.Store(tmp_path / "rec")
    rnd = tmp_path / "round"
    with (
        FakeApi({}) as up,
        proxy.Proxy(store, "record", f"http://127.0.0.1:{up.port}") as px,
    ):
        runs = [
            rn.run_case(
                case,
                "s4",
                r,
                "pi",
                arm,
                "m",
                {"BENCH_API_BASE_URL": px.url},
                None,
                rnd / "artifacts",
            )
            for r in range(reps)
        ]
        assert px.unrouted == 0
    assert all(r["passed"] for r in runs), [
        (r["passed"], r.get("error"), r.get("wall_s")) for r in runs
    ]
    store.add_diffs(replay.round_diffs(rnd, runs))
    return store


def test_record_then_replay_end_to_end(
    tmp_path: Path, arm: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    case = make_case(tmp_path / "cases", "a", timeout_s=ARM_TIMEOUT_S)
    store = _record(tmp_path, arm, case, 2)
    stored = "".join(p.read_text() for p in store.root.rglob("*.json"))
    assert SECRET not in stored and "x-api-key" not in stored
    todo = [("s4/a", case)]
    res = replay.run(store, todo, "pi", arm, "m", tmp_path / "out")
    assert (
        res["s4/a"]["runs"] == 2 and res["s4/a"]["hits"] == 2
    )  # message ids differ: two recorded trajectories
    assert replay.verdicts(store, todo, res, False) == {"s4/a": "unreproducible"}
    assert replay.verdicts(store, todo, res, False, aa=True) == {"s4/a": "same"}
    store.set_aa({"a": True})
    assert replay.verdicts(store, todo, res, False) == {"s4/a": "same"}
    assert replay.verdicts(store, todo, res, True) == {"s4/a": "deps"}
    monkeypatch.setenv("FAKE_EXTRA", "1")
    res = replay.run(store, todo, "pi", arm, "m", tmp_path / "out2")
    assert res["s4/a"]["misses"] == 0
    assert replay.verdicts(store, todo, res, False) == {"s4/a": "diverged"}
    monkeypatch.delenv("FAKE_EXTRA")
    monkeypatch.setenv("FAKE_PROMPT", " changed")
    res = replay.run(store, todo, "pi", arm, "m", tmp_path / "out3")
    assert res["s4/a"]["misses"] == 2
    assert replay.verdicts(store, todo, res, False) == {"s4/a": "diverged"}
    other = make_case(tmp_path / "cases", "b")
    assert replay.verdicts(store, [("s4/b", other)], {"s4/b": {"runs": 0}}, False) == {
        "s4/b": "absent"
    }


def test_cases_and_deps(tmp_path: Path) -> None:
    cs = [make_case(tmp_path / "c", i) for i in ("a", "b")]
    steps: list[dict[str, Any]] = [
        {"suite": "s4", "cases": cs},
        {"suite": "s1", "tasks": ["q"]},
    ]
    assert [i for i, _ in replay.cases(steps)] == ["s4/a", "s4/b"]
    assert [i for i, _ in replay.cases(steps, {"s4/b"})] == ["s4/b"]
    repo = tmp_path / "repo"
    repo.mkdir()
    git = ["git", "-C", str(repo), "-c", "user.email=b@l", "-c", "user.name=b"]
    subprocess.run([*git, "init", "-q"], check=True)
    (repo / "package-lock.json").write_text("{}")
    subprocess.run([*git, "add", "-A"], check=True)
    subprocess.run([*git, "commit", "-qm", "a"], check=True)
    sha = subprocess.run(
        [*git, "rev-parse", "HEAD"], check=True, capture_output=True, text=True
    ).stdout.strip()
    (repo / "x").write_text("1")
    subprocess.run([*git, "add", "-A"], check=True)
    subprocess.run([*git, "commit", "-qm", "b"], check=True)
    assert not replay.deps_changed(repo, sha)
    assert replay.deps_changed(repo, "0" * 40)
    (repo / "package-lock.json").write_text('{"a":1}')
    subprocess.run([*git, "commit", "-qam", "c"], check=True)
    assert replay.deps_changed(repo, sha)


def test_root_follows_state_env(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.delenv("BENCH_REPLAY_DIR", raising=False)
    monkeypatch.setenv("BENCH_STATE", str(tmp_path))
    assert replay.root("abcdef1234567890") == tmp_path / "replay" / "abcdef123456"
    monkeypatch.setenv("BENCH_REPLAY_DIR", str(tmp_path / "r"))
    assert replay.state() == tmp_path / "r"


def run_(t: str, r: int, ok: bool = True, **kw: Any) -> dict[str, Any]:
    return rn.make_run("s4", t, r, ok, cost_usd=1.0, wall_s=1.0, turns=1, **kw)


def sel(*ids: str) -> dict[str, Any]:
    return {
        "tasks": {
            f"s4/{i}": {"key": f"k{i}", "reps": 2, "source": "live", "reused": 0}
            for i in ids
        }
    }


def test_enabled_needs_46_clean_audits() -> None:
    rows = [{"error": False}] * 45
    assert audit.enabled(rows)[0] is False
    assert audit.enabled([*rows, {"error": False}])[0] is True
    assert audit.enabled([*rows, {"error": False}, {"error": True}])[0] is False


def test_apply_shadow_audits_every_same_task() -> None:
    base = [run_(t, r) for t in ("a", "b") for r in range(2)] + [
        run_("c", 0, False),
        run_("c", 1),
    ]
    v = {"s4/a": "same", "s4/b": "diverged", "s4/c": "same"}
    out = audit.apply(sel("a", "b", "c"), v, base, "shadow", [], "seed")
    assert [t["source"] for t in out["tasks"].values()] == ["live"] * 3
    assert (
        out["replay"]["audit"] == ["s4/a", "s4/c"]
        and out["replay"]["skipping"] is False
    )
    assert (
        out["tasks"]["s4/a"]["audit"] is True and out["tasks"]["s4/c"]["audit"] is False
    )


def test_apply_on_skips_unaudited_same_tasks() -> None:
    ids = [f"t{i}" for i in range(8)]
    base = [run_(t, r) for t in ids for r in range(2)]
    v = {f"s4/{t}": "same" for t in ids}
    clean = [{"error": False}] * audit.MIN_AUDITS
    out = audit.apply(sel(*ids), v, base, "on", clean, "seed")
    assert out["replay"]["skipping"] is True and len(out["replay"]["audit"]) == 2
    assert (
        out["replay"]["audit"]
        == audit.apply(sel(*ids), v, base, "on", clean, "seed")["replay"]["audit"]
    )
    srcs = {i: t["source"] for i, t in out["tasks"].items()}
    assert sorted(i for i, s in srcs.items() if s == "live") == out["replay"]["audit"]
    assert all(out["tasks"][i]["reused"] == 2 for i, s in srcs.items() if s == "base")
    off = audit.apply(sel(*ids), v, base, "on", clean[:-1], "seed")
    assert off["replay"]["skipping"] is False and all(
        t["source"] == "live" for t in off["tasks"].values()
    )


def test_record_appends_once_per_round(tmp_path: Path) -> None:
    cand = tmp_path / "cand"
    cand.mkdir()
    s = sel("a", "b", "c")
    s["tasks"]["s4/a"]["audit"] = True
    s["tasks"]["s4/b"]["audit"] = True
    (cand / "selection.json").write_text(json.dumps(s))
    (cand / "gate-key").write_text("gk\n")
    rows = [
        run_("a", 0),
        run_("a", 1),
        run_("b", 0),
        run_("b", 1, False),
        run_("c", 0, False),
    ]
    rows.append(run_("a", 2, False, error="infra: no model spend", source=None))
    (cand / "runs.jsonl").write_text("".join(json.dumps(r) + "\n" for r in rows))
    led = tmp_path / "audits.jsonl"
    assert audit.record(cand, led) == 2
    assert audit.record(cand, led) == 0
    got = {r["task"]: r["error"] for r in audit.load(led)}
    assert got == {"s4/a": False, "s4/b": True}
    assert stat.S_IMODE(led.stat().st_mode) == 0o600
    assert audit.record(tmp_path / "missing", led) == 0


def test_mode_defaults_to_shadow(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("BENCH_REPLAY", raising=False)
    assert audit.mode() == "shadow"
    monkeypatch.setenv("BENCH_REPLAY", "bogus")
    assert audit.mode() == "shadow"
    monkeypatch.setenv("BENCH_REPLAY", "on")
    assert audit.mode() == "on"


def test_arm_base_url_set_and_removed(tmp_path: Path) -> None:
    f = tmp_path / "agent" / "models.json"
    sh = Path(__file__).resolve().parents[2] / "arms" / "oauth-token.sh"
    cmd = f'. "{sh}"; bench_pi_base_url "{f}"'
    env = {k: v for k, v in os.environ.items() if k != "BENCH_API_BASE_URL"}
    subprocess.run(["bash", "-c", cmd], env=env, check=True)
    assert not f.exists()
    subprocess.run(
        ["bash", "-c", cmd],
        env=env | {"BENCH_API_BASE_URL": "http://127.0.0.1:9"},
        check=True,
    )
    assert (
        json.loads(f.read_text())["providers"]["anthropic"]["baseUrl"]
        == "http://127.0.0.1:9"
    )
    subprocess.run(["bash", "-c", cmd], env=env, check=True)
    assert "baseUrl" not in json.loads(f.read_text())["providers"]["anthropic"]


def test_offline_env_child_sees_dummy_secrets_and_proxy(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    for k, v in {
        "ANTHROPIC_OAUTH_TOKEN": "real",
        "OPENAI_API_KEY": "real",
        "GOOGLE_APPLICATION_CREDENTIALS": "real",
        "MY_SERVICE_SECRET_KEY": "real",
        "HOME_TOKEN": "real",
        "ANTHROPIC_MODEL": "claude-keep",
        "ANTHROPIC_BASE_URL": "http://real.example",
        "OPENAI_ORG": "keep",
        "GEMINI_REGION": "keep",
        "PATH_X": "keep",
    }.items():
        monkeypatch.setenv(k, v)
    monkeypatch.delenv("CLAUDE_CODE_OAUTH_TOKEN", raising=False)
    names = [
        "ANTHROPIC_OAUTH_TOKEN",
        "OPENAI_API_KEY",
        "GOOGLE_APPLICATION_CREDENTIALS",
        "MY_SERVICE_SECRET_KEY",
        "HOME_TOKEN",
        "ANTHROPIC_API_KEY",
        "CLAUDE_CODE_OAUTH_TOKEN",
        "ANTHROPIC_BASE_URL",
        "BENCH_API_BASE_URL",
        "BENCH_REPLAY_OFFLINE",
        "ANTHROPIC_MODEL",
        "OPENAI_ORG",
        "GEMINI_REGION",
        "PATH_X",
    ]
    url = "http://127.0.0.1:1"
    # Same merge and spawn helper run_case uses.
    out, rc, _, _ = rn._run_in_pgrp(
        [
            "python3",
            "-c",
            "import json,os,sys;print(json.dumps({k:os.environ.get(k) for k in sys.argv[1:]}))",
            *names,
        ],
        tmp_path,
        30,
        {**os.environ, **replay.offline_env(url)},
    )
    assert rc == 0
    seen = json.loads(out)
    assert {seen[k] for k in names[:7]} == {replay.DUMMY}
    assert seen["ANTHROPIC_BASE_URL"] == seen["BENCH_API_BASE_URL"] == url
    assert seen["BENCH_REPLAY_OFFLINE"] == "1"
    assert seen["ANTHROPIC_MODEL"] == "claude-keep"
    assert seen["OPENAI_ORG"] == seen["GEMINI_REGION"] == seen["PATH_X"] == "keep"
    assert "real" not in out


def test_replay_deadline_cuts_runs(
    tmp_path: Path, arm: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    case = make_case(tmp_path / "cases", "a", timeout_s=ARM_TIMEOUT_S)
    store = _record(tmp_path, arm, case, 2)
    store.set_aa({"a": True})
    monkeypatch.setenv("BENCH_REPLAY_DEADLINE_S", "-1")
    todo = [("s4/a", case)]
    res = replay.run(store, todo, "pi", arm, "m", tmp_path / "out")
    assert res["s4/a"]["cut"] == 2 and res["s4/a"]["diffs"] == []
    assert replay.verdicts(store, todo, res, False) == {"s4/a": "deadline"}


def test_no_request_is_infra_not_diverged(
    tmp_path: Path, arm: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    case = make_case(tmp_path / "cases", "a", timeout_s=ARM_TIMEOUT_S)
    store = _record(tmp_path, arm, case, 1)
    store.set_aa({"a": True})
    res = {
        "s4/a": {
            "runs": 1,
            "misses": 0,
            "hits": 0,
            "unrouted": 0,
            "diffs": [""],
            "cut": 0,
        }
    }
    assert replay.verdicts(store, [("s4/a", case)], res, False) == {"s4/a": "infra"}
