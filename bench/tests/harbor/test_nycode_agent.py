"""NycodeAgent (bench/harbor/nycode_agent.py) without Harbor or network: the generated install/run commands and env."""

import asyncio
import importlib
import json
import shutil
import subprocess
import sys
import types
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest

from bench.tests.helpers import BENCH, MP

# Bundle root in the container. It is not the agent's HOME: the agent keeps the container user's HOME, as
# Harbor's Pi and Claude Code agents do (parity of the reference rounds).
ROOT = "/opt/nycode-home"
CLI = f"{ROOT}/.local/lib/nycode/dist/bundle/cli.js"
HARBOR_NVM = (
    "curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.2/install.sh | env -u NODE_VERSION bash && "
    'export NVM_DIR="$HOME/.nvm" && \\. "$NVM_DIR/nvm.sh" || true && '
    "command -v nvm &>/dev/null || { echo 'Error: NVM failed to load' >&2; exit 1; } && "
    "nvm install 22 && nvm alias default 22 && npm -v"
)


class _Pi:
    """Stand-in for harbor's Pi: records exec calls; run() builds the command line the real base builds."""

    def __init__(self) -> None:
        self.calls: list[tuple[str, str, dict[str, str] | None]] = []

    async def exec_as_agent(
        self,
        environment: Any,
        command: str,
        env: Any = None,
        cwd: Any = None,
        timeout_sec: Any = None,
    ) -> None:
        self.calls.append(("agent", command, env))

    async def exec_as_root(self, environment: Any, command: str) -> None:
        self.calls.append(("root", command, None))

    async def run(self, instruction: str, environment: Any, context: Any) -> None:
        import shlex

        await self.exec_as_agent(
            environment,
            command=(
                ". ~/.nvm/nvm.sh; mkdir -p /logs/pi/sessions && "
                "pi --print --mode json --session-dir /logs/pi/sessions "
                f"--provider anthropic --model m {shlex.quote(instruction)} "
                "2>&1 </dev/null | tee /logs/pi.txt"
            ),
            env={"ANTHROPIC_OAUTH_TOKEN": "tok"},
        )


class _Env:
    def __init__(self) -> None:
        self.uploads: list[tuple[Path, str]] = []

    async def upload_file(self, src: Path, dst: str) -> None:
        self.uploads.append((src, dst))


@pytest.fixture(scope="module")
def na() -> Iterator[Any]:
    """The module under test, imported against stubbed harbor modules; nothing leaks into sys.modules."""
    with pytest.MonkeyPatch.context() as mp:
        for n in (
            "harbor",
            "harbor.agents",
            "harbor.agents.installed",
            "harbor.environments",
        ):
            mp.setitem(sys.modules, n, types.ModuleType(n))
        stubs: dict[str, dict[str, Any]] = {
            "harbor.agents.installed.pi": {"Pi": _Pi},
            "harbor.agents.installed.node_install": {
                "nvm_node_install_snippet": lambda: "NVM"
            },
            "harbor.environments.base": {"BaseEnvironment": object},
        }
        for n, attrs in stubs.items():
            m = types.ModuleType(n)
            m.__dict__.update(attrs)
            mp.setitem(sys.modules, n, m)
        mp.syspath_prepend(str(BENCH / "harbor"))
        sys.modules.pop("nycode_agent", None)
        yield importlib.import_module("nycode_agent")
    sys.modules.pop("nycode_agent", None)


@pytest.fixture(autouse=True)
def _no_arm_env(monkeypatch: MP) -> None:
    """The host's arm switches must not leak into the exact-env assertions."""
    for k in (
        "NYCODE_TODO_SYNC_V2",
        "NYCODE_BASH_PIPE_CRASH",
        "NYCODE_BASH_ARG_NOTE",
        "NYCODE_HEADLESS_LEFT_RUNNING",
        "NYCODE_HEADLESS_LONG_RUN",
        "NYCODE_HEADLESS_RUN_CLOCK",
        "NYCODE_MCP_TOOL_SEARCH",
        "NYCODE_MCP_AUTO_CODEMODE",
        "NYCODE_HEADLESS_TRIM",
        "NYCODE_HEADLESS_VERIFY",
        "PONYTAIL_HEADLESS_MODE",
        "NYCODE_VERIFY_REMINDER",
        "NYCODE_TYPED_RESULT_CHECK",
        "NYCODE_HEADLESS_REGRESSION_TEST",
        "NYCODE_SHELL_CPU_LIMIT",
        "NYCODE_SECRET_TOKEN",
    ):
        monkeypatch.delenv(k, raising=False)


def _install(na: Any, tmp_path: Path, monkeypatch: MP, **env: str) -> tuple[Any, _Env]:
    bundle = tmp_path / "b.tgz"
    bundle.write_bytes(b"x")
    monkeypatch.setenv("NYCODE_BUNDLE", str(bundle))
    monkeypatch.delenv("ANTHROPIC_WORKSPACE_ID", raising=False)
    for k, v in env.items():
        monkeypatch.setenv(k, v)
    agent, e = na.NycodeAgent(), _Env()
    asyncio.run(agent.install(e))
    return agent, e


def test_name_is_nycode(na: Any) -> None:
    assert (
        na.NycodeAgent.name() == "nycode"
        and na.NycodeAgent().get_version_command() is None
    )


def test_install_ships_the_bundle_to_opt_nycode_home(
    na: Any, tmp_path: Path, monkeypatch: MP
) -> None:
    agent, env = _install(na, tmp_path, monkeypatch)
    assert env.uploads == [(tmp_path / "b.tgz", "/tmp/nycode-bundle.tgz")]
    kinds = [k for k, _, _ in agent.calls]
    assert kinds == ["root", "root", "agent"]  # deps, extract, then node as the agent
    deps, extract = agent.calls[0][1], agent.calls[1][1]
    assert "curl tar" in deps and "python3" not in deps and "patch" not in deps
    assert f"tar -xzf /tmp/nycode-bundle.tgz -C {ROOT}" in extract
    assert extract.endswith(f"chmod -R a+rwX {ROOT}")


def test_install_agent_command_and_env(
    na: Any, tmp_path: Path, monkeypatch: MP
) -> None:
    agent, _ = _install(na, tmp_path, monkeypatch)
    _, cmd, env = agent.calls[2]
    assert cmd.startswith("set -euo pipefail; NVM")
    assert cmd.index("NVM") < cmd.index(f"node {CLI} --version")
    assert cmd.index("--version") < cmd.index(f"node {CLI} --help >/dev/null")
    assert env == {
        "NYCODE_CODING_AGENT_DIR": f"{ROOT}/.nycode/agent",
        "NYCODE_SKIP_VERSION_CHECK": "1",
    }
    assert "models.json" not in cmd
    # Parity (ADR-0057): no install step sets HOME, in the env or inline in the command.
    assert not any("HOME=" in c or "HOME" in (e or {}) for _, c, e in agent.calls)


def test_install_without_bundle_fails_loudly(
    na: Any, tmp_path: Path, monkeypatch: MP
) -> None:
    monkeypatch.setenv("NYCODE_BUNDLE", str(tmp_path / "missing.tgz"))
    with pytest.raises(FileNotFoundError, match="bundle.sh"):
        asyncio.run(na.NycodeAgent().install(_Env()))


def test_install_merges_workspace_header_in_agent_after_nvm(
    na: Any, tmp_path: Path, monkeypatch: MP
) -> None:
    agent, _ = _install(
        na, tmp_path, monkeypatch, ANTHROPIC_WORKSPACE_ID="wrkspc_x'; rm -rf /"
    )
    assert not any("workspace-id" in c for k, c, _ in agent.calls if k == "root")
    cmd = agent.calls[2][1]
    assert cmd.index("NVM") < cmd.index("anthropic-workspace-id")
    assert f"{ROOT}/.nycode/agent/models.json" in cmd
    assert "'wrkspc_x'\"'\"'; rm -rf /'" in cmd  # shlex-quoted, never bare


def test_models_merge_snippet_preserves_existing(na: Any, tmp_path: Path) -> None:
    f = tmp_path / "models.json"
    f.write_text('{"providers": {"anthropic": {"baseUrl": "u"}, "x": {}}}')
    script = na._models_merge(str(f), "w1")
    assert "python3" not in script
    assert subprocess.run(["bash", "-c", script], check=False).returncode == 0
    d = json.loads(f.read_text())
    assert d["providers"]["anthropic"] == {
        "baseUrl": "u",
        "headers": {"anthropic-workspace-id": "w1"},
    }
    assert "x" in d["providers"]


def test_run_invokes_the_bundled_cli_with_the_agent_env(na: Any) -> None:
    agent = na.NycodeAgent()
    asyncio.run(agent.run("fix the bug", _Env(), None))
    _, cmd, env = agent.calls[0]
    assert f"node {CLI} --print --mode json --session-dir /logs/pi/sessions" in cmd
    assert "pi --print" not in cmd and cmd.startswith(". ~/.nvm/nvm.sh;")
    assert env == {
        "ANTHROPIC_OAUTH_TOKEN": "tok",
        "NYCODE_CODING_AGENT_DIR": f"{ROOT}/.nycode/agent",
        "NYCODE_SKIP_VERSION_CHECK": "1",
    }


ARM_ENV = {
    "NYCODE_TODO_SYNC_V2": "1",
    "NYCODE_BASH_PIPE_CRASH": "0",
    "NYCODE_BASH_ARG_NOTE": "0",
    "NYCODE_HEADLESS_LEFT_RUNNING": "0",
    "NYCODE_HEADLESS_LONG_RUN": "0",
    "NYCODE_HEADLESS_RUN_CLOCK": "0",
    "NYCODE_MCP_TOOL_SEARCH": "1",
    "NYCODE_MCP_AUTO_CODEMODE": "0",
    "NYCODE_HEADLESS_TRIM": "0",
    "NYCODE_HEADLESS_VERIFY": "0",
    "PONYTAIL_HEADLESS_MODE": "off",
    "NYCODE_VERIFY_REMINDER": "0",
    "NYCODE_TYPED_RESULT_CHECK": "0",
    "NYCODE_HEADLESS_REGRESSION_TEST": "0",
    "NYCODE_SHELL_CPU_LIMIT": "0",
}


def test_arm_env_is_forwarded_to_install_and_run(
    na: Any, tmp_path: Path, monkeypatch: MP
) -> None:
    for k in ARM_ENV:
        monkeypatch.delenv(k, raising=False)
    plain, _ = _install(na, tmp_path, monkeypatch)
    assert not set(ARM_ENV) & set(plain.calls[2][2])
    plain_run = na.NycodeAgent()
    asyncio.run(plain_run.run("x", _Env(), None))
    assert not set(ARM_ENV) & set(plain_run.calls[0][2])
    for k, v in ARM_ENV.items():
        monkeypatch.setenv(k, v)
    agent, _ = _install(na, tmp_path, monkeypatch)
    assert ARM_ENV.items() <= agent.calls[2][2].items()
    run_agent = na.NycodeAgent()
    asyncio.run(run_agent.run("x", _Env(), None))
    assert ARM_ENV.items() <= run_agent.calls[0][2].items()


def test_only_the_allowlisted_arm_env_is_forwarded(
    na: Any, tmp_path: Path, monkeypatch: MP
) -> None:
    monkeypatch.setenv("NYCODE_SECRET_TOKEN", "s3")
    monkeypatch.setenv("NYCODE_TODO_SYNC_V2", "1")
    agent, _ = _install(na, tmp_path, monkeypatch)
    assert "NYCODE_SECRET_TOKEN" not in agent.calls[2][2]
    assert agent.calls[2][2]["NYCODE_TODO_SYNC_V2"] == "1"


def test_run_ends_options_before_an_instruction_starting_with_a_dash(na: Any) -> None:
    agent = na.NycodeAgent()
    asyncio.run(agent.run("-rf is not an option", _Env(), None))
    assert " -- '-rf is not an option' " in agent.calls[0][1]


@pytest.mark.parametrize("instruction", ["json", "--mode", "m"])
def test_run_inserts_dashdash_only_before_trailing_instruction(
    na: Any, instruction: str
) -> None:
    import shlex

    agent = na.NycodeAgent()
    asyncio.run(agent.run(instruction, _Env(), None))
    cmd = agent.calls[0][1]
    assert "--print --mode json --session-dir" in cmd
    assert f"--model m -- {shlex.quote(instruction)} 2>&1 </dev/null" in cmd
    assert cmd.count(" -- ") == 1


def test_non_run_commands_are_untouched(na: Any) -> None:
    agent = na.NycodeAgent()
    asyncio.run(agent.exec_as_agent(_Env(), "echo hi", {"A": "b"}))
    assert agent.calls == [("agent", "echo hi", {"A": "b"})]


def test_nvm_download_retries_and_fails_closed(na: Any, monkeypatch: MP) -> None:
    monkeypatch.setattr(na, "nvm_node_install_snippet", lambda: HARBOR_NVM)
    s = na._resilient_nvm_snippet()
    assert "curl -fsSL --retry 5 --retry-delay 3 $(case" in s
    assert "curl -o-" not in s
    assert (
        s.count("nvm install 22") == 3
    )  # node download retried; last failure propagates
    assert "| env -u NODE_VERSION bash" in s  # pipefail fails the pipe when curl does


def test_retry_runs_once_on_success_and_fails_after_three(na: Any) -> None:
    s = na._retry_cmd("nvm install 22")
    ok = subprocess.run(
        ["bash", "-c", f"nvm() {{ echo x; }}; {s}"],
        capture_output=True, text=True, check=False,
    )  # fmt: skip
    assert ok.stdout == "x\n"
    bad = subprocess.run(["bash", "-c", f"nvm() {{ return 1; }}; {s}"], check=False)
    assert bad.returncode != 0


@pytest.mark.parametrize("supported", [True, False])
def test_retry_all_errors_only_when_curl_supports_it(na: Any, supported: bool) -> None:
    """curl < 7.71 (Ubuntu 20.04 ships 7.68) rejects --retry-all-errors: TB 4.1 wdm-design failed every install."""
    help_text = (
        "--retry-all-errors Retry all errors"
        if supported
        else "--retry <num> Retry request"
    )
    fake = f'curl() {{ if [ "$1" = --help ]; then echo "{help_text}"; else printf "%s\\n" "$@"; fi; }}'
    out = subprocess.run(
        ["bash", "-c", f"set -euo pipefail; {fake}; {na._CURL_RETRY} URL"],
        capture_output=True, text=True, check=True,
    ).stdout.split()  # fmt: skip
    assert ("--retry-all-errors" in out) is supported
    assert out[-1] == "URL" and "--retry" in out and "--max-time" in out


@pytest.mark.parametrize(
    "drifted_command",
    [
        ". ~/.nvm/nvm.sh; pi --print --mode=json --provider anthropic --model m 'hi'",
        ". ~/.nvm/nvm.sh; pi --mode json --print --provider anthropic --model m 'hi'",
        None,  # Pi.run bypassed exec_as_agent completely
    ],
)
def test_run_fails_closed_when_harbor_pi_command_drifts(
    na: Any, monkeypatch: MP, drifted_command: str | None
) -> None:
    """If Harbor's Pi.run changes flags or skips exec_as_agent, NycodeAgent must fail loudly rather than run raw pi."""

    async def drifted_run(
        self: _Pi, instruction: str, environment: Any, context: Any
    ) -> None:
        if drifted_command is not None:
            await self.exec_as_agent(
                environment,
                command=drifted_command,
                env={"ANTHROPIC_OAUTH_TOKEN": "tok"},
            )

    monkeypatch.setattr(_Pi, "run", drifted_run)
    agent = na.NycodeAgent()
    with pytest.raises(RuntimeError, match="pi --print --mode json"):
        asyncio.run(agent.run("hi", _Env(), None))
    assert agent.calls == []


def _harbor_python() -> str | None:
    """Return a Python interpreter that can import the installed Harbor package, or None if unavailable."""
    candidates: list[str] = [sys.executable]
    harbor_bin = shutil.which("harbor")
    if harbor_bin:
        try:
            first_line = (
                Path(harbor_bin)
                .read_text(encoding="utf-8", errors="ignore")
                .splitlines()[0]
            )
        except (OSError, IndexError):
            first_line = ""
        if first_line.startswith("#!"):
            interp = first_line[2:].strip().split()[0]
            if Path(interp).is_file() and interp not in candidates:
                candidates.append(interp)
    for interp in candidates:
        probe = subprocess.run(
            [interp, "-c", "import harbor.agents.installed.pi"],
            capture_output=True,
            check=False,
        )
        if probe.returncode == 0:
            return interp
    return None


def test_real_harbor_pi_contract(tmp_path: Path) -> None:
    """Verify NycodeAgent against the real installed Harbor Pi class and nvm snippet (no stubbed Pi)."""
    interp = _harbor_python()
    if interp is None:
        pytest.skip("harbor package is not installed in this environment")
        return

    script = tmp_path / "check_harbor_contract.py"
    script.write_text(
        "\n".join(
            [
                "import asyncio, json, os, sys",
                "from pathlib import Path",
                f"sys.path.insert(0, {str(BENCH / 'harbor')!r})",
                "from harbor.agents.installed.pi import Pi",
                "from harbor.agents.installed.node_install import nvm_node_install_snippet",
                "import nycode_agent as na",
                "",
                "assert issubclass(na.NycodeAgent, Pi)",
                "raw_nvm = nvm_node_install_snippet()",
                "resilient_nvm = na._resilient_nvm_snippet()",
                "assert 'curl -o-' in raw_nvm and 'curl -o-' not in resilient_nvm",
                "assert resilient_nvm.count('nvm install') == 3",
                "",
                "recorded = []",
                "async def fake_base_exec(self, environment, command, env=None, cwd=None, timeout_sec=None):",
                "    recorded.append((command, env))",
                "Pi.exec_as_agent = fake_base_exec",
                "os.environ['ANTHROPIC_OAUTH_TOKEN'] = 'contract-tok'",
                f"agent = na.NycodeAgent(logs_dir=Path({str(tmp_path / 'logs')!r}), model_name='anthropic/claude-sonnet-4-6')",
                "asyncio.run(agent.run('fix the bug', object(), object()))",
                "print(json.dumps(recorded))",
            ]
        )
        + "\n",
        encoding="utf-8",
    )
    proc = subprocess.run(
        [interp, str(script)], capture_output=True, text=True, check=False
    )
    assert proc.returncode == 0, (
        f"Harbor contract check failed:\nSTDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}"
    )
    recorded = json.loads(proc.stdout)
    assert len(recorded) == 1
    cmd, env = recorded[0]
    assert f"node {CLI} --print --mode json" in cmd
    assert "pi --print" not in cmd
    assert env["ANTHROPIC_OAUTH_TOKEN"] == "contract-tok"
    assert "HOME" not in env  # the container user's HOME, as for Harbor's Pi
    assert env["NYCODE_CODING_AGENT_DIR"] == f"{ROOT}/.nycode/agent"
    assert env["NYCODE_SKIP_VERSION_CHECK"] == "1"


def test_thinking_flag_of_the_pi_agent_survives_the_rewrite(na: Any) -> None:
    """`--ak thinking=medium` makes Harbor's Pi emit `--thinking medium` (bench/pins); the bundled CLI must get it."""
    agent = na.NycodeAgent()
    cmd = ". ~/.nvm/nvm.sh; pi --print --mode json --session-dir /l --model m --thinking medium hi 2>&1 </dev/null | tee /o"  # fmt: skip
    asyncio.run(agent.exec_as_agent(_Env(), command=cmd))
    out = agent.calls[0][1]
    assert "--print --mode json" in out and "--model m --thinking medium -- hi 2>&1" in out  # fmt: skip
    assert out.count("--thinking") == 1
