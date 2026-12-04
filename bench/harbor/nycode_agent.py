"""Harbor agent that runs the nycode build of this checkout (+ the owner layer) in the task container (09 §2.2).

Subclasses Harbor's built-in Pi agent, so the CLI flags, the session-dir
trajectory and the cost parsing are inherited (nycode keeps pi's `--print --mode json` contract and session format).
Only install() (ships the bundle of bundle.sh instead of `npm i -g pi`) and the final invocation differ: the bundled
`cli.js` runs under Node from nvm, with HOME and NYCODE_CODING_AGENT_DIR inside /opt/nycode-home.
Build the bundle first with bundle.sh. The OAuth token (ANTHROPIC_OAUTH_TOKEN) comes from the harbor process env.
"""

import io
import os
import re
import shlex
from pathlib import Path
from typing import Any, override

from harbor.agents.installed.node_install import nvm_node_install_snippet  # type: ignore[import-not-found]
from harbor.agents.installed.pi import Pi  # type: ignore[import-not-found]
from harbor.environments.base import BaseEnvironment  # type: ignore[import-not-found]

_HOME = "/opt/nycode-home"  # fixed in-container home; independent of the host user
_AGENT_DIR = f"{_HOME}/.nycode/agent"  # NYCODE_CODING_AGENT_DIR: the owner layer
_CLI = f"{_HOME}/.local/lib/nycode/dist/bundle/cli.js"
_REMOTE_BUNDLE = "/tmp/nycode-bundle.tgz"
_AGENT_ENV = {
    "HOME": _HOME,
    "NYCODE_CODING_AGENT_DIR": _AGENT_DIR,
    "NYCODE_SKIP_VERSION_CHECK": "1",  # same as bench/arms/nycode: no update check in a measured run
}
# Arm switches (bench/arms.toml `env`): run.py sets them in its own env, the container only sees what is forwarded here.
# Allowlist, never a blanket copy of os.environ: the host env holds secrets.
_ARM_ENV = (
    "NYCODE_TODO_SYNC_V2",
    "NYCODE_MCP_TOOL_SEARCH",
    "NYCODE_HEADLESS_TRIM",
    "NYCODE_REASONING_EFFORT",
    "NYCODE_SOTA_EXPORT_DIFF",
)


def _agent_env() -> dict[str, str]:
    """Container env of an agent command: the fixed one plus the arm switches set on the host."""
    return {**_AGENT_ENV, **{k: os.environ[k] for k in _ARM_ENV if k in os.environ}}


# curl and tar for nvm and the bundle (the bundle needs no python3 or patch,); fails loudly.
_ROOT_DEPS = r"""
set -e
need=""
for c in curl tar; do command -v $c >/dev/null 2>&1 || need="$need $c"; done
[ -z "$need" ] && exit 0
if command -v apt-get >/dev/null 2>&1; then
  export DEBIAN_FRONTEND=noninteractive; apt-get update -qq && apt-get install -y -qq --no-install-recommends ca-certificates $need
elif command -v dnf >/dev/null 2>&1; then dnf install -y $need
elif command -v yum >/dev/null 2>&1; then yum install -y $need
elif command -v apk >/dev/null 2>&1; then apk add --no-cache $need
else echo "no supported package manager to install:$need" >&2; exit 1; fi
"""

# node, not python3: task images may lack python3. Same API-key workspace header as bench/arms/oauth-token.sh.
_MERGE_JS = (
    "const fs=require('fs');const p=process.argv[1];"
    "const d=fs.existsSync(p)?JSON.parse(fs.readFileSync(p,'utf8')):{};"
    "d.providers=d.providers||{};d.providers.anthropic=d.providers.anthropic||{};"
    "d.providers.anthropic.headers=d.providers.anthropic.headers||{};"
    "d.providers.anthropic.headers['anthropic-workspace-id']=process.env.WS;"
    "fs.writeFileSync(p,JSON.stringify(d,null,2))"
)


def _models_merge(path: str, workspace: str) -> str:
    """Shell snippet: add the workspace header to the anthropic provider, keeping the rest of models.json."""
    return (
        "( [ -s ~/.nvm/nvm.sh ] && . ~/.nvm/nvm.sh; "
        f"WS={shlex.quote(workspace)} node -e {shlex.quote(_MERGE_JS)} {shlex.quote(path)} )"
    )


_CURL_RETRY = "curl -fsSL --retry 5 --retry-delay 3 --retry-all-errors --connect-timeout 10 --max-time 120"


def _retry_cmd(cmd: str) -> str:
    """Run cmd up to 3 times (2 s apart); the group's status is the last attempt's, so a final failure still aborts."""
    return f"{{ {cmd} || {{ sleep 2; {cmd}; }} || {{ sleep 2; {cmd}; }}; }}"


def _resilient_nvm_snippet() -> str:
    """Harbor's nvm snippet with bounded retries: a transient `curl: (7)` once failed a whole gate.

    The nvm installer curl gets retry/timeouts (-f: an HTTP error must not be piped into bash; the pipe still fails
    under pipefail). `nvm install` downloads node via its own curl, so the whole command is retried instead.
    """
    s = nvm_node_install_snippet().replace("curl -o- ", f"{_CURL_RETRY} ", 1)
    return re.sub(r"nvm install \d+", lambda m: _retry_cmd(m.group()), s, count=1)


_PRINT = "pi --print --mode json "
_TAIL = " 2>&1 </dev/null"


def _dashdash(command: str) -> str:
    """Put `-- ` before the trailing quoted instruction of the `pi --print` command (one linear shlex pass)."""
    if _PRINT not in command or _TAIL not in command:
        return command
    head, sep, rest = command.rpartition(_TAIL)
    head = head.rstrip()
    src = io.StringIO(head)
    lex = shlex.shlex(src, posix=True)
    lex.whitespace_split = True
    start = -1
    try:
        while True:
            pos = src.tell()
            if lex.get_token() is None:
                break
            start = pos
    except ValueError:
        return command
    if start < 0:
        return command
    start += len(head[start:]) - len(head[start:].lstrip())
    return f"{head[:start]}-- {head[start:]} {sep.lstrip()}{rest}"


class NycodeAgent(Pi):  # type: ignore[misc]
    @staticmethod
    @override
    def name() -> str:
        return "nycode"

    @override
    def get_version_command(self) -> str | None:
        return None

    @override
    async def install(self, environment: BaseEnvironment) -> None:
        bundle = Path(os.environ.get("NYCODE_BUNDLE", "/tmp/nycode-bundle.tgz"))
        if not bundle.is_file():
            raise FileNotFoundError(f"{bundle} missing; run bundle.sh first")
        await self.exec_as_root(environment, _ROOT_DEPS)
        await environment.upload_file(bundle, _REMOTE_BUNDLE)
        # The bundle is rooted at a fixed container home, whatever user runs the task; chmod a+rwX lets the agent
        # user write sessions and caches there.
        await self.exec_as_root(
            environment,
            f"mkdir -p {_HOME} && tar -xzf {_REMOTE_BUNDLE} -C {_HOME} && rm {_REMOTE_BUNDLE} "
            f"&& chmod -R a+rwX {_HOME}",
        )
        # API-key mode (bench): a user key without workspace needs the header on every call.
        ws = os.environ.get("ANTHROPIC_WORKSPACE_ID")
        merge = f"{_models_merge(f'{_AGENT_DIR}/models.json', ws)} && " if ws else ""
        await self.exec_as_agent(
            environment,
            command=(
                "set -euo pipefail; "
                f"{_resilient_nvm_snippet()} && "
                f"{merge}"
                f"node {_CLI} --version && "
                # --help warms Node's compile cache (best effort, never fails the install).
                f"(node {_CLI} --help >/dev/null 2>&1 || true)"
            ),
            env=_agent_env(),
        )

    @override
    async def run(
        self, instruction: str, environment: BaseEnvironment, context: Any
    ) -> None:
        self._in_run = True
        self._rewrote_run_command = False
        try:
            await super().run(instruction, environment, context)
            if not self._rewrote_run_command:
                raise RuntimeError(
                    "Harbor Pi.run() did not invoke expected 'pi --print --mode json' command via exec_as_agent"
                )
            if os.environ.get("NYCODE_SOTA_EXPORT_DIFF") == "1":
                await self._export_agent_diff(environment)
        finally:
            self._in_run = False

    async def _export_agent_diff(self, environment: BaseEnvironment) -> None:
        """Best-effort diff/status snapshot into /logs/agent before verifier runs."""
        cmd = (
            "if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then "
            "  mkdir -p /logs/agent && "
            "  git diff HEAD > /logs/agent/agent.diff 2>/dev/null || true; "
            "  git status --porcelain > /logs/agent/agent.status 2>/dev/null || true; "
            "fi"
        )
        try:
            await super().exec_as_agent(
                environment, cmd, env=_agent_env(), timeout_sec=30
            )
        except (OSError, RuntimeError, TimeoutError):
            return

    @override
    async def exec_as_agent(
        self,
        environment: BaseEnvironment,
        command: str,
        env: dict[str, str] | None = None,
        cwd: str | None = None,
        timeout_sec: int | None = None,
    ) -> Any:
        # The base run() builds `... pi --print --mode json ...`; point it at the bundled cli.js under nvm's node.
        if "pi --print --mode json" in command:
            # An instruction starting with "-" is parsed as an option: end options before the trailing instruction.
            command = _dashdash(command)
            effort = os.environ.get("NYCODE_REASONING_EFFORT", "").strip()
            thinking_flag = (
                f" --thinking {shlex.quote(effort)}"
                if effort and "--thinking" not in command
                else ""
            )
            command = command.replace(
                "pi --print --mode json",
                f"node {shlex.quote(_CLI)} --print --mode json{thinking_flag}",
                1,
            )
            env = {**(env or {}), **_agent_env()}
            self._rewrote_run_command = True
        elif getattr(self, "_in_run", False) and re.search(
            r"(?:^|[;&|]\s*|\s)pi\s+.*(?:--print|--mode\b)", command
        ):
            raise RuntimeError(
                f"Harbor Pi.run() emitted unexpected pi invocation without 'pi --print --mode json': {command}"
            )
        return await super().exec_as_agent(environment, command, env, cwd, timeout_sec)
