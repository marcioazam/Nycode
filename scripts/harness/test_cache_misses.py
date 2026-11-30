from __future__ import annotations

import json
import os
import stat
import subprocess
from pathlib import Path

SCRIPT = Path(__file__).resolve().parent / "cache-misses.sh"


def _parse_json_after(output: str, header: str) -> dict[str, object]:
    lines = output.splitlines()
    idx = next(i for i, line in enumerate(lines) if line.startswith(header))
    buf: list[str] = []
    for line in lines[idx + 1 :]:
        if line.startswith("== "):
            break
        buf.append(line)
    parsed = json.loads("\n".join(buf))
    assert isinstance(parsed, dict)
    return parsed


def _run_script(
    agent_dir: Path,
    since: str = "2026-11-01",
    env_extra: dict[str, str] | None = None,
) -> subprocess.CompletedProcess[str]:
    env = {**os.environ, "NYCODE_CODING_AGENT_DIR": str(agent_dir)}
    if env_extra:
        env.update(env_extra)
    return subprocess.run(
        ["bash", str(SCRIPT), since],
        env=env,
        capture_output=True,
        text=True,
        check=False,
    )


def test_succeeds_without_cache_warm_and_reports_numeric_zeros(tmp_path: Path) -> None:
    sessions = tmp_path / "agent" / "sessions" / "proj"
    sessions.mkdir(parents=True)
    entry1 = {
        "timestamp": "2026-11-12T10:00:00.000Z",
        "message": {
            "role": "assistant",
            "usage": {
                "cacheRead": 100,
                "cacheWrite": 0,
                "cost": {
                    "total": 0.5,
                    "cacheRead": 0.1,
                    "cacheWrite": 0.0,
                    "output": 0.4,
                },
            },
        },
    }
    entry2 = {
        "timestamp": "2026-11-12T10:10:00.000Z",
        "message": {
            "role": "assistant",
            "usage": {
                "cacheRead": 0,
                "cacheWrite": 200,
                "cost": {
                    "total": 1.25,
                    "cacheRead": 0.0,
                    "cacheWrite": 0.75,
                    "output": 0.5,
                },
            },
        },
    }
    (sessions / "s1.jsonl").write_text(
        json.dumps(entry1, separators=(",", ":"))
        + "\n"
        + json.dumps(entry2, separators=(",", ":"))
        + "\n",
        encoding="utf-8",
    )

    res = _run_script(tmp_path / "agent", "2026-11-01")
    assert res.returncode == 0, res.stderr
    assert "== custo por componente" in res.stdout
    assert "== aquecimento (cache_warm)" in res.stdout
    assert "== perdas totais no meio da sessão" in res.stdout

    costs = _parse_json_after(res.stdout, "== custo por componente")
    assert costs == {
        "calls": 2,
        "total": 1.75,
        "read": 0.1,
        "write": 0.75,
        "output": 0.9,
    }

    warm = _parse_json_after(res.stdout, "== aquecimento (cache_warm)")
    assert warm == {"n": 0, "cost": 0, "cacheWrite": 0}

    loss_lines = res.stdout.split("== perdas totais no meio da sessão")[1].splitlines()[
        1:
    ]
    assert len(loss_lines) == 1
    assert json.loads(loss_lines[0]) == {
        "bucket": "b:3-30m",
        "n": 1,
        "cost": 0.75,
        "with_warm": 0,
    }


def test_succeeds_with_empty_sessions_dir_and_reports_zeros(tmp_path: Path) -> None:
    (tmp_path / "agent" / "sessions").mkdir(parents=True)

    res = _run_script(tmp_path / "agent", "2026-11-01")
    assert res.returncode == 0, res.stderr
    assert "== perdas totais no meio da sessão" in res.stdout

    costs = _parse_json_after(res.stdout, "== custo por componente")
    assert costs == {"calls": 0, "total": 0, "read": 0, "write": 0, "output": 0}

    warm = _parse_json_after(res.stdout, "== aquecimento (cache_warm)")
    assert warm == {"n": 0, "cost": 0, "cacheWrite": 0}


def test_propagates_ripgrep_operational_errors(tmp_path: Path) -> None:
    (tmp_path / "agent" / "sessions").mkdir(parents=True)
    fake_bin = tmp_path / "bin"
    fake_bin.mkdir()
    fake_rg = fake_bin / "rg"
    fake_rg.write_text(
        "#!/usr/bin/env bash\necho 'rg: io error' >&2\nexit 2\n", encoding="utf-8"
    )
    fake_rg.chmod(fake_rg.stat().st_mode | stat.S_IXUSR)

    res = _run_script(
        tmp_path / "agent",
        "2026-11-01",
        env_extra={"PATH": f"{fake_bin}:{os.environ.get('PATH', '')}"},
    )
    assert res.returncode == 2
