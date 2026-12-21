"""Arm `nycode` (09 §2.2): definition, dry-run, stage lookup and the arm scripts. No
network, no spend: the stage is pre-built (`.ready`) and the binary is a fake."""

import hashlib
import json
import os
import subprocess
import sys
import time
from pathlib import Path

from bench import run as rb
from bench.tests.helpers import BENCH, CF, MP, RA, script

FAKE_BIN = """
echo "HOME=$HOME"
echo "NYCODE_CODING_AGENT_DIR=$NYCODE_CODING_AGENT_DIR"
echo "NYCODE_SKIP_VERSION_CHECK=${NYCODE_SKIP_VERSION_CHECK:-}"
env | grep -E '^(ANTHROPIC_|CLAUDE_CODE_OAUTH)' | sort
for a in "$@"; do echo "ARG:$a"; done
"""


def arms() -> dict[str, dict[str, object]]:
    return rb.load_toml(BENCH / "arms.toml")


def test_nycode_arm_definition() -> None:
    a = arms()["nycode"]
    assert a["runner"] == "run_pi.py" and a["bin"] == "arms/nycode"
    assert a["stage_prefix"] == "bench-nycode"
    assert (BENCH / "arms/nycode").stat().st_mode & 0o111


def test_dry_run_nycode_smoke_and_stage_prefix(monkeypatch: MP, capsys: CF) -> None:
    monkeypatch.setenv("BENCH_STAGE_PREFIX", "restored-by-monkeypatch")
    assert rb.main(RA("nycode", "--dry-run", tier="smoke", budget="12")) == 0
    out = capsys.readouterr().out
    assert "arm=nycode tier=pr" in out and "nothing was executed" in out
    # the arm's stage_prefix reaches the arm script and its children
    import os

    assert os.environ["BENCH_STAGE_PREFIX"] == "bench-nycode"


def test_arm_meta_reads_overlay_sha_of_the_nycode_stage(
    tmp_path: Path, monkeypatch: MP
) -> None:
    d = tmp_path / "bench-nycode-abc123def456-dirty"
    d.mkdir()
    (d / ".overlay-sha").write_text("n1\n")
    (d / ".ready").touch()
    monkeypatch.setenv("BENCH_STAGE_ROOT", str(tmp_path))
    monkeypatch.delenv("BENCH_STAGE", raising=False)
    monkeypatch.setattr("bench.run.subprocess.run", lambda *a, **k: subprocess.CompletedProcess(a, 0, "abc123def456\n", ""))  # fmt: skip
    meta = rb.arm_meta("nycode", arms(), "pi", Path("/x/bin"), "m", 1.0)
    assert meta["overlay_sha"] == "n1"


def run_arm(
    tmp: Path, *args: str, cwd: Path | None = None, **env: str
) -> subprocess.CompletedProcess[str]:
    stage = tmp / "stage"
    stage.mkdir(exist_ok=True)
    (stage / ".ready").touch()
    creds = tmp / "cred.json"
    creds.write_text(
        '{"claudeAiOauth":{"accessToken":"oauth-fake","expiresAt":99999999999999}}'
    )
    key = tmp / "key"
    key.write_text("sk-ant-fake\n")
    fake = script(tmp / "fake", FAKE_BIN)
    base = {
        "PATH": "/usr/bin:/bin",
        "BENCH_STAGE": str(stage),
        "BENCH_NYCODE_BIN": str(fake),
        "BENCH_CC_CREDENTIALS": str(creds),
        "BENCH_REAL_HOME": str(tmp / "rh"),
        "BENCH_KEY": str(key),
    }
    return subprocess.run(
        ["bash", str(BENCH / "arms/nycode"), *args],
        env={**base, **env}, capture_output=True, text=True, check=False, cwd=cwd,
    )  # fmt: skip


def test_arm_runs_the_binary_in_a_throwaway_home(tmp_path: Path) -> None:
    p = run_arm(tmp_path, "-p", "hello")
    stage = tmp_path / "stage"
    assert p.returncode == 0, p.stderr
    assert f"HOME={stage}" in p.stdout
    assert f"NYCODE_CODING_AGENT_DIR={stage}/.nycode/agent" in p.stdout
    assert "NYCODE_SKIP_VERSION_CHECK=1" in p.stdout
    assert "ANTHROPIC_OAUTH_TOKEN=oauth-fake" in p.stdout
    assert "ARG:-p" in p.stdout and "ARG:hello" in p.stdout


def test_arm_drops_flags_only_pi_code_understood(tmp_path: Path) -> None:
    p = run_arm(
        tmp_path, "--settings", "s.json", "--mcp-config=m.json", "--strict-mcp-config",
        "--setting-sources", "user", "--add-dir", "d", "-p", "hi",
    )  # fmt: skip
    args = [ln for ln in p.stdout.splitlines() if ln.startswith("ARG:")]
    assert args == ["ARG:--thinking", "ARG:medium", "ARG:-p", "ARG:hi"], p.stderr


def test_arm_api_key_mode(tmp_path: Path) -> None:
    p = run_arm(
        tmp_path, "x", BENCH_API_KEY_FILE=str(tmp_path / "key"), BENCH_ANTHROPIC_WORKSPACE_ID="wrk_1",
        ANTHROPIC_OAUTH_TOKEN="leak",
    )  # fmt: skip
    assert "ANTHROPIC_API_KEY=sk-ant-fake" in p.stdout and "OAUTH" not in p.stdout
    models = (tmp_path / "stage/.nycode/agent/models.json").read_text()
    assert "wrk_1" in models


def test_arm_saves_the_folder_trust_only_when_the_case_asks(tmp_path: Path) -> None:
    """BENCH_TRUST_PROJECT=1 (case.json `trust_project`, set by run_case): the arm saves the decision a user who
    trusted the case folder would have, under its real path (Nycode looks trust up by realpath), keeping the other
    decisions; any other value saves nothing, so the trust gate stays under test in every other case."""
    store = tmp_path / "stage/.nycode/agent/trust.json"
    (tmp_path / "wd").mkdir()
    link = tmp_path / "link"
    link.symlink_to(tmp_path / "wd")
    for value in ("", "0", "true"):
        p = run_arm(
            tmp_path, "-p", "x", cwd=link, PWD=str(link), BENCH_TRUST_PROJECT=value
        )
        assert p.returncode == 0 and not store.exists(), (value, p.stderr)
    p = run_arm(tmp_path, "-p", "x", cwd=link, PWD=str(link), BENCH_TRUST_PROJECT="1")
    assert p.returncode == 0 and "ARG:x" in p.stdout, p.stderr
    real = str((tmp_path / "wd").resolve())
    assert json.loads(store.read_text()) == {real: True}
    assert store.stat().st_mode & 0o777 == 0o600
    assert sorted(f.name for f in store.parent.iterdir()) == [
        "mcp.json", "trust-seed.lock", "trust.json",
    ]  # fmt: skip
    store.write_text(
        '\ufeff{\n  "/elsewhere": false\n}\n'
    )  # a BOM, which Nycode strips
    assert run_arm(tmp_path, "x", cwd=link, BENCH_TRUST_PROJECT="1").returncode == 0
    assert json.loads(store.read_text()) == {"/elsewhere": False, real: True}
    # Nycode refuses such stores too: fail before the run, naming the store.
    for bad, why in (("[]", "not a JSON object"), ("{bad", "unreadable trust store")):
        store.write_text(bad)
        p = run_arm(tmp_path, "x", cwd=link, BENCH_TRUST_PROJECT="1")
        assert p.returncode != 0 and why in p.stderr and str(store) in p.stderr, (
            p.stderr
        )
        assert "ARG:x" not in p.stdout


def test_trust_seed_keeps_every_key_of_parallel_runs_and_takes_over_a_stale_lock(
    tmp_path: Path,
) -> None:
    """Parallel runs of the MCP case seed one store under its lock directory; a lock left by a dead process (older
    than proper-lockfile's 10 s) is taken over, as Nycode's own lock does."""
    agent = tmp_path / "agent"
    agent.mkdir()
    lock = agent / "trust.json.lock"
    lock.mkdir()
    os.utime(lock, (time.time() - 60, time.time() - 60))
    seeder = str(BENCH / "arms/trust_seed.py")
    dirs = [tmp_path / f"d{i}" for i in range(8)]
    procs = []
    for d in dirs:
        d.mkdir()
        procs.append(subprocess.Popen([sys.executable, seeder, str(agent), str(d)]))
    assert [p.wait(timeout=60) for p in procs] == [0] * len(dirs)
    saved = json.loads((agent / "trust.json").read_text())
    assert saved == {str(d.resolve()): True for d in dirs}
    assert sorted(f.name for f in agent.iterdir()) == ["trust-seed.lock", "trust.json"]
    usage = subprocess.run([sys.executable, seeder], capture_output=True, check=False)
    assert usage.returncode != 0 and b"Usage" in usage.stderr


# sha256 of the mcp.json example (6 servers, no `exposure`, no `enabled`) the measured stage must carry.
MCP_EXAMPLE_SHA = "faf18e46c15a45b05b525859a4572ca446820dd070d5d2a72fe548bcfc826cc4"


def test_arm_writes_the_repo_mcp_json_example(
    tmp_path: Path,
) -> None:
    """D-40: every round is measured with the same mcp.json (6 servers, none with `exposure` or `enabled`)."""
    assert run_arm(tmp_path, "-p", "x", ANTHROPIC_API_KEY="leak").returncode == 0
    written = tmp_path / "stage/.nycode/agent/mcp.json"
    example = BENCH.parent / "packages/coding-agent/examples/config/mcp.json"
    assert written.read_bytes() == example.read_bytes()
    assert hashlib.sha256(written.read_bytes()).hexdigest() == MCP_EXAMPLE_SHA
    servers = json.loads(written.read_text())["mcpServers"]
    assert len(servers) == 6
    assert all("exposure" not in s and "enabled" not in s for s in servers.values())
    assert "leak" not in written.read_text()
    written.write_text("{}")  # an existing file is kept
    run_arm(tmp_path, "-p", "x")
    assert written.read_text() == "{}"


def test_arm_builds_with_the_ci_commands() -> None:
    text = (BENCH / "arms/nycode").read_text()
    assert "npm ci --ignore-scripts" in text and "npm run build" in text
    assert "packages/coding-agent/dist/bundle/cli.js" in text
    assert "install.sh" not in text and "PI_CODING_AGENT_DIR" not in text.replace("NYCODE_CODING_AGENT_DIR", "")  # fmt: skip
    assert "bench-nycode-" in text


def test_concurrent_arm_starts_serialize_stage_build(tmp_path: Path) -> None:
    """s09-003: concurrent arm --version calls serialize stage build and run npm ci/build once."""
    stage = tmp_path / "stage"
    overlay = tmp_path / "overlay"
    overlay.mkdir()
    (overlay / "settings.json").write_text("{}\n")
    creds = tmp_path / "cred.json"
    creds.write_text(
        '{"claudeAiOauth":{"accessToken":"oauth-fake","expiresAt":99999999999999}}'
    )
    fake_bin = script(tmp_path / "fake-nycode", 'echo "ok:$*"\n')
    log_file = tmp_path / "npm.log"
    fake_bin_dir = tmp_path / "bin"
    fake_bin_dir.mkdir()
    script(
        fake_bin_dir / "npm",
        f"""
echo "$1:start:$$" >> "{log_file}"
sleep 0.25
[ -z "${{NYCODE_BUNDLE_INPUTS:-}}" ] || echo '["packages/coding-agent/dist/cli.js"]' > "$NYCODE_BUNDLE_INPUTS"
echo "$1:end:$$" >> "{log_file}"
""",
    )
    env = {
        "PATH": f"{fake_bin_dir}:/usr/bin:/bin",
        "BENCH_STAGE": str(stage),
        "BENCH_NYCODE_BIN": str(fake_bin),
        "BENCH_OVERLAY_DIR": str(overlay),
        "BENCH_CC_CREDENTIALS": str(creds),
        "BENCH_REAL_HOME": str(tmp_path / "rh"),
    }
    procs = [
        subprocess.Popen(
            ["bash", str(BENCH / "arms/nycode"), "--version"],
            env=env,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
        )
        for _ in range(2)
    ]
    results = [p.communicate(timeout=15) for p in procs]
    for p, (out, err) in zip(procs, results, strict=True):
        assert p.returncode == 0, err
        assert "ok:--thinking medium --version" in out

    events = log_file.read_text().splitlines()
    assert [e.split(":")[0] for e in events] == ["ci", "ci", "run", "run"], events
    assert (stage / ".ready").is_file()
    assert (stage / ".overlay-sha").is_file()
    assert (stage / "bundle-inputs.json").is_file()


def test_arm_build_fails_when_a_bundle_input_is_classified_non_functional(
    tmp_path: Path,
) -> None:
    stage, overlay, bin_dir = tmp_path / "stage", tmp_path / "overlay", tmp_path / "bin"
    overlay.mkdir()
    bin_dir.mkdir()
    creds = tmp_path / "cred.json"
    creds.write_text(
        '{"claudeAiOauth":{"accessToken":"oauth-fake","expiresAt":99999999999999}}'
    )
    script(
        bin_dir / "npm",
        """[ -z "${NYCODE_BUNDLE_INPUTS:-}" ] || echo '["packages/evals/dist/x.js"]' > "$NYCODE_BUNDLE_INPUTS"\n""",
    )
    env = {
        "PATH": f"{bin_dir}:/usr/bin:/bin", "BENCH_STAGE": str(stage), "BENCH_OVERLAY_DIR": str(overlay),
        "BENCH_NYCODE_BIN": str(script(tmp_path / "fake-nycode", "echo ok\n")),
        "BENCH_CC_CREDENTIALS": str(creds), "BENCH_REAL_HOME": str(tmp_path / "rh"),
    }  # fmt: skip
    p = subprocess.run(["bash", str(BENCH / "arms/nycode"), "--version"], env=env, capture_output=True, text=True, check=False)  # fmt: skip
    assert p.returncode != 0 and "packages/evals/dist/x.js" in p.stderr
    assert not (stage / ".ready").exists()


def test_concurrent_arm_starts_write_mcp_json_once(tmp_path: Path) -> None:
    """Two arm starts racing on a built stage both succeed and leave the repo's example mcp.json.

    The fake cp widens the window between the arm's existence check and the copy, and refuses a destination that
    appeared meanwhile, as GNU cp does when its exclusive create loses the race (observed: "File exists").
    """
    stage = tmp_path / "stage"
    (stage / ".nycode/agent").mkdir(parents=True)
    (stage / ".ready").write_text("")
    creds = tmp_path / "cred.json"
    creds.write_text(
        '{"claudeAiOauth":{"accessToken":"oauth-fake","expiresAt":99999999999999}}'
    )
    fake_bin = script(tmp_path / "fake-nycode", 'echo "ok:$*"\n')
    fake_bin_dir = tmp_path / "bin"
    fake_bin_dir.mkdir()
    script(
        fake_bin_dir / "cp",
        """
dest=${@: -1}
sleep 0.4
if [ -f "$dest" ]; then
  echo "cp: cannot create regular file '$dest': File exists" >&2
  exit 1
fi
exec /bin/cp "$@"
""",
    )
    env = {
        "PATH": f"{fake_bin_dir}:/usr/bin:/bin",
        "BENCH_STAGE": str(stage),
        "BENCH_NYCODE_BIN": str(fake_bin),
        "BENCH_CC_CREDENTIALS": str(creds),
        "BENCH_REAL_HOME": str(tmp_path / "rh"),
    }
    procs = [
        subprocess.Popen(
            ["bash", str(BENCH / "arms/nycode"), "--version"],
            env=env,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
        )
        for _ in range(2)
    ]
    results = [p.communicate(timeout=15) for p in procs]
    for p, (out, err) in zip(procs, results, strict=True):
        assert p.returncode == 0, err
        assert "ok:--thinking medium --version" in out
    example = BENCH.parent / "packages/coding-agent/examples/config/mcp.json"
    assert (stage / ".nycode/agent/mcp.json").read_bytes() == example.read_bytes()
    assert sorted(p.name for p in (stage / ".nycode/agent").iterdir()) == ["mcp.json"]
