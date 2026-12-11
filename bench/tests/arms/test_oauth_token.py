"""bench/arms/oauth-token.sh `bench_oauth_token`: fresh token, retry inside the <30 min window. Stubbed claude and sleep."""

import json
import subprocess
import time
from pathlib import Path

from bench.tests.helpers import BENCH, script

SH = BENCH / "arms/oauth-token.sh"


def _creds(path: Path, ttl_s: int, token: str) -> None:
    path.write_text(
        json.dumps(
            {
                "claudeAiOauth": {
                    "accessToken": token,
                    "expiresAt": (time.time() + ttl_s) * 1000,
                }
            }
        )
    )


def _run(tmp: Path, creds: Path, wait_s: str = "") -> subprocess.CompletedProcess[str]:
    bindir = tmp / "bin"
    bindir.mkdir(exist_ok=True)
    script(bindir / "sleep", 'echo "$1" >>"$STUB_LOG"\n')
    # stub claude: "refreshes" the credentials file the first time it is called
    script(
        bindir / "claude",
        'echo claude >>"$STUB_LOG"\ncp "$REFRESHED" "$BENCH_CC_CREDENTIALS"\n',
    )
    env = {
        "PATH": f"{bindir}:/usr/bin:/bin",
        "HOME": str(tmp),
        "BENCH_CC_CREDENTIALS": str(creds),
        "STUB_LOG": str(tmp / "log"),
        "REFRESHED": str(tmp / "fresh.json"),
    }
    if wait_s:
        env["BENCH_OAUTH_WAIT_S"] = wait_s
    return subprocess.run(
        ["bash", "-c", f'. "{SH}"; bench_oauth_token'],
        env=env,
        capture_output=True,
        text=True,
        check=False,
        timeout=30,
    )


def test_fresh_token_prints_without_refresh(tmp_path: Path) -> None:
    creds = tmp_path / "c.json"
    _creds(creds, 7200, "tok-ok")
    r = _run(tmp_path, creds)
    assert r.returncode == 0 and r.stdout.strip() == "tok-ok"
    assert not (tmp_path / "log").exists()


def test_near_expiry_token_is_refreshed_by_claude_then_printed(tmp_path: Path) -> None:
    creds = tmp_path / "c.json"
    _creds(creds, 600, "tok-old")
    _creds(tmp_path / "fresh.json", 7200, "tok-new")
    r = _run(tmp_path, creds)
    assert r.returncode == 0 and r.stdout.strip() == "tok-new"
    assert (tmp_path / "log").read_text().split() == ["claude", "60"]


def test_never_refreshed_token_fails_after_40_attempts(tmp_path: Path) -> None:
    creds = tmp_path / "c.json"
    _creds(creds, 600, "tok-old")
    _creds(tmp_path / "fresh.json", 600, "tok-old")
    r = _run(tmp_path, creds)
    assert r.returncode != 0 and "expires in <30 min" in r.stderr
    assert (tmp_path / "log").read_text().split().count("claude") == 40


def test_wait_is_capped_by_wall_clock_and_announced(tmp_path: Path) -> None:
    creds = tmp_path / "c.json"
    _creds(creds, 600, "tok-old")
    _creds(tmp_path / "fresh.json", 600, "tok-old")
    r = _run(tmp_path, creds, wait_s="0")
    assert r.returncode != 0 and "expires in <30 min" in r.stderr
    assert "waiting for Claude Code to refresh" in r.stderr
    assert not (tmp_path / "log").exists()  # past the deadline: no refresh call


def _base_url(tmp: Path, url: str | None) -> dict[str, object]:
    """Run ``bench_pi_base_url`` on a models.json that redirects anthropic; return the providers.anthropic dict."""
    models = tmp / "models.json"
    models.write_text('{"providers":{"anthropic":{"baseUrl":"http://127.0.0.1:1"}}}')
    env = {"PATH": "/usr/bin:/bin", **({"BENCH_API_BASE_URL": url} if url else {})}
    subprocess.run(
        ["bash", "-c", f'. "{SH}"; bench_pi_base_url "{models}"'],
        env=env,
        check=True,
    )
    anthropic: dict[str, object] = json.loads(models.read_text())["providers"][
        "anthropic"
    ]
    return anthropic


def test_pi_base_url_keeps_the_redirect_only_when_the_variable_is_set(
    tmp_path: Path,
) -> None:
    # the nycode arm calls it on every start, so a meter must export BENCH_API_BASE_URL to keep its fake server
    assert _base_url(tmp_path, "http://127.0.0.1:2")["baseUrl"] == "http://127.0.0.1:2"
    assert "baseUrl" not in _base_url(tmp_path, None)
