# Environment Variables

Nycode uses environment variables in three ways:

- Variables such as `NYCODE_OFFLINE` configure the Nycode process.
- Nycode sets process markers so child processes can identify Nycode as the launching agent.
- Commands run by the LLM-callable shell tools receive `PI_*` variables describing the current session.

Provider API-key variables are documented separately in [Providers](providers.md#use-an-api-key-from-the-environment).

## Process Marker

The CLI and RPC entry points set two process markers:

- `AI_AGENT=nycode` is a generic marker that lets tooling identify Nycode as the agent that launched the process.
- `NYCODE_CODING_AGENT=true` is Nycode-specific and lets child processes detect that they run inside Nycode.

Child processes inherit both markers. They are not session-specific and are not set automatically when Nycode is embedded through the SDK.

## Shell Tool Session Environment

Commands run by the `bash` and `powershell` tools receive the current Nycode session state:

| Variable | Description |
|----------|-------------|
| `NYCODE_SESSION_ID` | Current session ID |
| `NYCODE_SESSION_FILE` | Absolute path to the current session JSONL file; unset for ephemeral sessions |
| `NYCODE_PROVIDER` | Currently selected model provider |
| `NYCODE_MODEL` | Currently selected model ID |
| `NYCODE_REASONING_LEVEL` | Current effective reasoning level: `off`, `minimal`, `low`, `medium`, `high`, `xhigh`, or `max` |

The values are resolved when each command starts. Switching models or changing the reasoning level therefore affects the next shell command without restarting Nycode. `NYCODE_PROVIDER` and `NYCODE_MODEL` identify the selected Nycode model, not a different upstream model that a router may choose internally.

When asked which model or provider is running, inspect these variables instead of inferring the answer from the system prompt:

```bash
printf '%s/%s\n' "$NYCODE_PROVIDER" "$NYCODE_MODEL"
printf 'reasoning=%s session=%s\n' "$NYCODE_REASONING_LEVEL" "$NYCODE_SESSION_ID"
```

The session file can be inspected directly when the session is persistent:

```bash
if [ -n "$NYCODE_SESSION_FILE" ]; then
  tail -n 1 "$NYCODE_SESSION_FILE"
fi
```

These variables are injected into the LLM-callable `bash` and `powershell` tools. They are not injected into user-entered `!` or `!!` commands.

With diagnostics on (the default), these commands also get `TRACEPARENT`, the W3C trace context of their own `execute_tool` span, so programs that read it join the session's trace. See [Observability](observability.md#context-propagation).

When the process has fewer CPUs available than the machine shows (a container CPU quota or a CPU affinity), every command Nycode runs in a shell (`bash`, `powershell`, `!` and `!!`, `run`, `monitor`, the sandbox) also gets `OMP_NUM_THREADS` and `OMP_THREAD_LIMIT`, both set to the available count. A quota limits CPU time, not the visible CPUs, so `nproc` and OpenMP programs would otherwise plan for the whole machine; GNU `nproc` prints `OMP_NUM_THREADS` when it is set, and the limit also caps a program that asks for a fixed team (Tesseract asks for 4). The pair is added only when neither variable is set in Nycode's own environment (an empty string counts as set), because a limit next to your own `OMP_NUM_THREADS=4` would undo that choice; a count set later (in the command, in `shellCommandPrefix` or in a hook's env file) is still capped, so set `OMP_THREAD_LIMIT` there too. Nothing is added when the two counts are equal. The count is read once, at the first command; a fractional quota is rounded down, and one below 1 CPU may not be seen. Known effect: a program that asks for more threads than the limit gets the limit; the LLVM and Intel OpenMP runtimes print a warning, and a few programs refuse or misbehave (`kraken2 --threads 8`). Set `OMP_THREAD_LIMIT` yourself or `NYCODE_SHELL_CPU_LIMIT=0` to avoid it.

### Custom Shell Tools

Tools created with `createBashTool()` or `createPowerShellTool()` expose the session environment by default when registered with Nycode. Injection happens before `spawnHook`, so a hook receives the variables in `ctx.env`:

```typescript
const bashTool = createBashTool(cwd, {
  spawnHook: (ctx) => ({
    ...ctx,
    env: { ...ctx.env, CI: "1" },
  }),
});
```

Disable session metadata independently of the spawn hook:

```typescript
const powershellTool = createPowerShellTool(cwd, {
  exposeSessionEnvironment: false,
  spawnHook: (ctx) => ctx,
});
```

When disabled, Nycode removes inherited values for these variables so nested Nycode processes do not expose stale parent-session metadata.

## Nycode Process Configuration

These variables are read by Nycode itself:

| Variable | Description |
|----------|-------------|
| `NYCODE_CODING_AGENT_DIR` | Override the config directory; default is `~/.nycode/agent`; overridden by `--agent-dir` |
| `NYCODE_CODING_AGENT_SESSION_DIR` | Override session storage; overridden by `--session-dir` |
| `NYCODE_PACKAGE_DIR` | Override the package directory, useful for Nix/Guix store paths |
| `NYCODE_OFFLINE` | Disable automatic startup network requests, including both latest-version checks and model catalog refreshes |
| `NYCODE_SKIP_VERSION_CHECK` | Disable the GitHub Releases latest-version check on interactive start (does not stop model catalog refreshes) |
| `NYCODE_SHELL_CPU_LIMIT` | Set to `0` so shell commands are not told the container CPU limit (see [Shell Tool Session Environment](#shell-tool-session-environment)); read at each command, no settings key |
| `NYCODE_SELF_UPDATE_COMMAND` | Command `nycode update` runs to update Nycode itself, split on whitespace, with `{packageName}`, `{version}`, and `{installSpec}` placeholders. Takes precedence over the `selfUpdateCommand` setting. See [Custom update command](cli.md#custom-update-command) |
| `NYCODE_BASH_ARG_NOTE` | Set to `0` so a `bash` result with Python's `TypeError: f() missing 1 required … argument` does not get the note that tells the model to read what the argument does before it picks a value; read at each command, no settings key |
| `NYCODE_CODEMODE_MAX_WORKERS` | Maximum codemode workers alive at once across all sessions in the process; default `2`. Each worker's script may use up to 256 MB. Raise it when one process runs several sessions, such as in-process subagents. Further scripts wait for a free worker. See [Codemode](codemode.md) |
| `NYCODE_BASH_PIPE_CRASH` | Set to `0` so Bash commands with a pipeline do not report a command killed by a signal (see [Configure shell commands](shell-aliases.md#understand-which-shell-nycode-uses)); read at each command, no settings key |
| `NYCODE_AGENT_PERMISSIONS` | Per-agent permission layer, written by the subagent extension from an agent's `permissions:` frontmatter into its child's environment: a JSON object or an array of objects `{allow, ask, deny, mode}` with `mode` `default`, `dontAsk` or `plan`. It only narrows the session; an unreadable value fails closed. See [Settings](settings.md#per-agent-permissions-nycode_agent_permissions) |
| `NYCODE_SUBAGENT_MAX_TURNS`, `NYCODE_SUBAGENT_MAX_TURNS_SUMMARY` | Set by the parent on a subagent child whose agent has `maxTurns` and asks for the final summary (`summarizeOnMaxTurns: true` or `experimental.subagentMaxTurnsSummary`): the cap `N` and `1`. Turn N+1 then has tools disabled and writes a done / pending / next steps summary. Not meant to be set by hand |
| `NYCODE_CACHE_AFFINITY_KEY` | Set by the parent on subagent children with `experimental.subagentCacheAffinity`: the root session id the child sends as its prompt cache key instead of its own session id |
| `NYCODE_MCP_AUTO_CODEMODE` | Set to `0` to turn `autoEnableCodemode` off over the MCP config files for one run; with `NYCODE_MCP_TOOL_SEARCH=1` it gives the `tool_search`-only arm. Any other value leaves the setting as it is. See [MCP](mcp.md) |
| `NYCODE_CACHE_RETENTION` | Set to `long` for extended provider prompt caching where supported |
| `NYCODE_STREAM_IDLE_MS` | Abort an Anthropic or OpenAI-completions response stream that sends nothing for this many ms; the error is retried like other timeouts. Off by default |
| `NYCODE_LEAK_HEAL` | Set to `1` to retry an empty or failed response before any content and to move leaked `<think>`/DSML markup out of the answer text, for providers other than `anthropic` and `openai`. Off by default |
| `NYCODE_BASH_MINIMIZE` | Set to `1` to condense verbose output of test runners, `cargo`, package installs, builds and `git` (passing and progress lines dropped, failure lines always kept, repeated lines collapsed) before the model sees it; the raw output is saved and its path shown. Commands with a pipe or redirect are left alone. Off by default |
| `NYCODE_READ_SUPERSEDE` | Set to `1` to replace, before each prompt, `read` results whose lines a later read of the same file covers with a short notice, when the 5-minute message cache has expired or the saving outweighs rewriting the cached suffix. The session file keeps the original results. Off by default |
| `NYCODE_SHAKE` | Set to `1` so threshold compaction first moves old text tool results of 1500+ estimated tokens (outside `keepRecentTokens`) to output files and points to them; when that brings the context under the threshold, no summary is requested. Off by default |
| `NYCODE_LSP_LEDGER` | Set to `1` so the post-edit LSP text reports only errors not already shown for that file; a fixed error is forgotten and reported again if it returns. Off by default |
| `NYCODE_LSP_SYMBOL` | Set to `1` to add an optional `symbol` parameter to `lsp_hover`, `lsp_definition` and `lsp_references`: the symbol's offset on the given line replaces `character`. Off by default |
| `NYCODE_SUBAGENT_TYPED` | Set to `1` to add `isolated` (run that call in a git worktree) and `outputSchema` (JSON Schema the final answer must match; the result becomes that JSON or a failure) to the `subagent` tool, in single mode and per `tasks[]` item. Off by default |
| `NYCODE_WEB_SEARCH_BACKEND` | `searxng`, `brave`, `tavily` or `exa`: registers `web_search` on that REST API instead of DuckDuckGo, when its key is set (`BRAVE_API_KEY`, `TAVILY_API_KEY`, `EXA_API_KEY`) or, for SearXNG, `NYCODE_SEARXNG_URL` (a public instance: private addresses stay blocked). Unset by default |
| `NYCODE_WEB_ALLOWED_DOMAINS` | Comma-separated allowlist for `web_fetch` and `web_search`, intersected with `web.allowedDomains` (see [settings](settings.md#network-and-retries)) |
| `NYCODE_WEB_BLOCKED_DOMAINS` | Comma-separated hosts joined to `web.blockedDomains` |
| `NYCODE_WEB_ALTERNATE` | Set to `1` so `web_fetch` reads the markdown a page links with `<link rel="alternate" type="text/markdown">`, and the site's `/llms.txt` when the page renders to an empty shell. Off by default |
| `NYCODE_SECRETS_OBFUSCATE` | Set to `1` so requests to the model carry `«secret:…»` placeholders instead of secrets (long random values of sensitive-looking environment variables, collected once per session, plus `sk-…`, `ghp_…`, `github_pat_…`, `xox…-`, `AKIA…`, `AIza…`, private key blocks and URL passwords) and tool arguments get the real values back before the tool runs. Placeholders are keyed by `<agent dir>/secret-placeholder.key`. Off by default |
| `NYCODE_STRUCTURED_READ` | Set to `1` so `read` understands `db.sqlite` (schema and row counts) and `db.sqlite:<table>` (rows, paged by offset/limit, read-only through `node:sqlite`), `data.json?q=.a[0].b` (the value at that path; a JSON file over the read limit without `?q=` gets an outline), and `pkg.zip` / `x.tar(.gz)` (member list) or `pkg.zip:<member>` (that member's text). Off by default |
| `NYCODE_EDIT_MODE` | Set to `hashline` so `read` shows each line as `N#TAG\|text` (line number and a 4-hex hash) and an `edit_lines` tool replaces a line range checked against those tags; tags copied into `edit` text are stripped. Unset by default (the `edit` tool's oldText/newText) until `npm run eval:edit -w packages/evals` shows the extra input pays off |
| `NYCODE_DAP` | Set to `1` to register the `debug` tool (Debug Adapter Protocol: launch, breakpoints, step, stack, variables, evaluate). It is `deferred`, so it costs no tokens until `tool_search` loads it. Adapters: `python` (`python3 -m debugpy.adapter`), `lldb` (`lldb-dap`) and those in `<agent dir>/dap.json` (`{"adapters": {name: {command, args, launch}}}`); project files cannot add adapters. Off by default |
| `NYCODE_STREAM_EDIT_GUARD` | Set to `1` to stop an `edit` while it streams once a complete `oldText` is absent from the file, then restart the turn with the reason (twice per user turn). Off by default |
| `NYCODE_GENERATED_GUARD` | Set to `1` to refuse the first `edit`/`write` of a file whose first lines carry a generated-file banner (`@generated`, `DO NOT EDIT`); repeating the call proceeds. Off by default |
| `NYCODE_MODEL_CATALOG_URL` | Base URL of a model catalog server (`/api/models/providers/<provider>`). Unset by default: Nycode uses only the bundled model data and requests no remote catalog |
| `NYCODE_SHARE_VIEWER_URL` | Viewer base URL for `/share`; unset by default, so `/share` returns only the gist link |
| `NYCODE_RADIUS_GATEWAY` | Origin of the Radius gateway. There is no default gateway: without it the built-in `radius` provider does not exist and `/bug` offers only the zip export. Custom gateways can also be configured in `models.json` |
| `NYCODE_CLEAR_ON_SHRINK` | Set to `1` to clear empty rows when rendered content shrinks; the `terminal.clearOnShrink` setting takes precedence. See [Settings](settings.md) |
| `NYCODE_HARDWARE_CURSOR` | Set to `1` to show the hardware cursor; see [Terminal setup](terminal-setup.md) |
| `NYCODE_CLIPBOARD_OSC52` | Set to `1` to also send copied text to the terminal with OSC 52 after the local clipboard write, as Nycode does over SSH. Use it when a remote client reaches Nycode without SSH variables, such as a multiplexer attached from another machine or a remote IDE daemon |
| `NYCODE_HYPERLINKS` | Override OSC 8 hyperlink detection with `1`, `0`, or `auto` |
| `NYCODE_PROGRAM_STATUS` | Override OSC 7501 program status detection: `1` always reports, `0` never reports; otherwise Nycode reports only after the terminal confirms support. See [Terminal setup](terminal-setup.md#program-status) |
| `OSC7577_TOKEN` | Set by terminals that support OSC 7577 program resume, not by you. Nycode reports how to resume the session and removes the variable from the environment of every process it starts. See [Terminal setup](terminal-setup.md#program-resume) |
| `NYCODE_IMAGE_PROTOCOL` | Override inline image detection with `kitty`, `iterm2`, `none`, or `auto` |
| `NYCODE_TRUE_COLOR` | Override truecolor detection with `1`, `0`, or `auto` |
| `NYCODE_TUI_ESC_TIMEOUT` | How long to wait after a lone ESC before treating it as Escape, in milliseconds; defaults to `100` over SSH and `10` otherwise. Increase if Alt-key input is misread as Escape |
| `VISUAL`, `EDITOR` | External editor fallback when `externalEditor` is unset |
| `HTTP_PROXY`, `HTTPS_PROXY` | Proxy outbound HTTP requests. HTTP, HTTPS and SOCKS5 (`socks5://`, `socks5h://`) proxy URLs are supported; SOCKS4 and PAC are not. `NO_PROXY` applies to every proxy type |

### Nycode Settings Variables

Every variable below overrides the `settings.json` key in the second column; the variable wins over the file. Switches accept `1`/`true` and `0`/`false`. A value that does not parse is ignored and the file value applies. Defaults are in [Settings](settings.md#permissions-harness-and-integrations). The extensions that use these keys are built in; the variables exist so automation can override a file.

| Variable | Setting |
|----------|---------|
| `NYCODE_BYPASS_PERMISSIONS` | `permissions.bypass`; `--bypass`, `--dangerously-skip-permissions`, `--safe`, and `--no-bypass` take precedence |
| `NYCODE_COMPACT_AT` | `compaction.maxContextTokens` |
| `NYCODE_EFFORT_SANDWICH`, `NYCODE_EFFORT_SANDWICH_TURNS` | `harness.effortSandwich.enabled`, `harness.effortSandwich.turns` |
| `NYCODE_SUBAGENT_RESPAWN` | `subagent.respawn` |
| `NYCODE_HEADLESS_LEAN`, `NYCODE_HEADLESS_TRIM`, `NYCODE_HEADLESS_TOOLS`, `NYCODE_HEADLESS_FLOOR`, `NYCODE_HEADLESS_PARITY`, `NYCODE_HEADLESS_VERIFY`, `NYCODE_HEADLESS_MISSING_TOOL`, `NYCODE_HEADLESS_LEFT_RUNNING`, `NYCODE_HEADLESS_LONG_RUN`, `NYCODE_HEADLESS_RUN_CLOCK`, `NYCODE_HEADLESS_REGRESSION_TEST` | `harness.headless.lean`, `.trim`, `.tools`, `.floor`, `.parity`, `.verify`, `.missingTool`, `.leftRunning`, `.longRun`, `.runClock`, `.regressionTest` |
| `NYCODE_BASH_TIMEOUT_BG` | `tools.bash.backgroundOnTimeout` |
| `NYCODE_TODO_SYNC` | `todo.staleReminder` |
| `NYCODE_PREFIX_CACHE_1H` | `harness.prefixCache1h` |
| `NYCODE_AUTO_RESUME` | `harness.autoResume` |
| `NYCODE_PLAN_GATE` | `plan.gate` |
| `NYCODE_COMPLETION_GATE` | `harness.completionGate` |
| `NYCODE_VERIFY_REMINDER` | `harness.verifyReminder` |
| `NYCODE_TYPED_RESULT_CHECK` | `harness.typedResultCheck` |
| `NYCODE_SOUND_NOTIFY` | `notify.sound` |
| `NYCODE_UI_STATE`, `NYCODE_REDUCED_MOTION`, `NYCODE_NERD_FONT`, `NYCODE_ASCII_ICONS` | `terminal.uiState`, `.reducedMotion`, `.nerdFont`, `.asciiIcons` |
| `NYCODE_MCP_CONFIG` | `mcp.configPath` |

Experimental flags (all off by default; the variable wins over the file; described in [Settings](settings.md#experimental-flags)):

| Variable | Setting |
|----------|---------|
| `NYCODE_EXP_PRUNE_TOOL_RESULTS` | `experimental.pruneToolResults` |
| `NYCODE_EXP_FREEZE_MEMORY` | `experimental.freezeMemorySnapshot` |
| `NYCODE_EXP_IMAGE_OFFLOAD` | `experimental.imageOffloadOnOverflow` |
| `NYCODE_EXP_LOOP_GUARD` | `experimental.loopGuard` |
| `NYCODE_EXP_EMPTY_RETRY` | `experimental.emptyResponseRetry` |
| `NYCODE_EXP_SESSION_SEARCH` | `experimental.sessionSearch` |
| `NYCODE_EXP_CONTEXT_DELTA` | `experimental.anchoredContextDelta` |
| `NYCODE_EXP_SUBAGENT_FORK` | `experimental.subagentForkContext` |
| `NYCODE_EXP_SUBAGENT_SCHEMA` | `experimental.subagentOutputSchema` |
| `NYCODE_EXP_CHECKPOINT_SHELL` | `experimental.checkpointShellChanges` |
| `NYCODE_EXP_COMPACT_PRECOMPUTE` | `experimental.compactPrecompute` |
| `NYCODE_EXP_GOAL_SESSION_JUDGE` | `experimental.goalSessionJudge` |
| `NYCODE_EXP_GOAL_STALL` | `experimental.goalStallOnRepeat` |
| `NYCODE_EXP_OUTPUT_CONTINUE` | `experimental.outputTokenContinue` |
| `NYCODE_EXP_MAXTURNS_SUMMARY` | `experimental.subagentMaxTurnsSummary` |
| `NYCODE_EXP_EDIT_MISS_HINT` | `experimental.editMissHint` |
| `NYCODE_EXP_RUN_WAIT_HANDOFF` | `experimental.runWaitHandoff` |
| `NYCODE_EXP_HIDE_DENIED_TOOLS` | `experimental.hideDeniedTools` |
| `NYCODE_EXP_OPENAI_LOW_VERBOSITY` | `experimental.openaiLowVerbosity` |
| `NYCODE_EXP_GPT_PROMPT` | `experimental.gptPrompt` |
| `NYCODE_EXP_APPLY_PATCH` | `experimental.applyPatch` |
| `NYCODE_EXP_FORK_NOTICE` | `experimental.forkNotice` |
| `NYCODE_EXP_MODEL_IDENTITY` | `experimental.modelIdentity` |
| `NYCODE_EXP_COMPACT_RUNS` | `experimental.compactRunsCheckpoint` |
| `NYCODE_EXP_SUBAGENT_CACHE_AFFINITY` | `experimental.subagentCacheAffinity` |
| `NYCODE_EXP_INSTRUCTION_DIFF` | `experimental.instructionDiff` |

`NYCODE_DISABLE_TERMINAL_TITLE`, `NYCODE_SUBAGENT`, `NYCODE_SUBAGENT_DEPTH` and `NYCODE_PLAN_READONLY` have no settings key: the first is a switch for automation and the others mark child processes (`NYCODE_PLAN_READONLY=1`: spawned from plan mode, so bash keeps the plan allowlist and edit/write are blocked).

## Diagnostics and OpenTelemetry

`NYCODE_DIAG=0` turns diagnostics, tracing and export off. The standard OpenTelemetry exporter variables (`OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_PROTOCOL`, `OTEL_EXPORTER_OTLP_TIMEOUT`, `OTEL_EXPORTER_OTLP_COMPRESSION`, `OTEL_EXPORTER_OTLP_HEADERS` and their per-signal forms, `OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE`, `OTEL_METRIC_EXPORT_INTERVAL`, `OTEL_SDK_DISABLED`, `OTEL_SERVICE_NAME`, `OTEL_RESOURCE_ATTRIBUTES`), an inherited `TRACEPARENT` and the `NYCODE_DIAG_*` and `NYCODE_OTEL_RAW_API_BODIES*` variables are described in [Observability](observability.md).

Provider credentials such as `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, and provider-specific configuration are listed in [Providers](providers.md#use-an-api-key-from-the-environment).
