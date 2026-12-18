<p align="center">
  <img src="docs/assets/nycode-pixel.svg" alt="Nycode" width="480">
</p>

<p align="center">
  <a href="https://github.com/marcioazam/Nycode/releases/latest"><img src="https://img.shields.io/badge/release-beta-orange?style=flat-square" alt="Beta"></a>
  <a href="https://github.com/marcioazam/Nycode/releases/latest"><img src="https://img.shields.io/github/v/release/marcioazam/Nycode?style=flat-square" alt="Latest beta release"></a>
  <a href="https://github.com/marcioazam/Nycode/actions/workflows/ci.yml"><img src="https://github.com/marcioazam/Nycode/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/marcioazam/Nycode/actions/workflows/ci-security.yml"><img src="https://github.com/marcioazam/Nycode/actions/workflows/ci-security.yml/badge.svg" alt="Security"></a>
  <a href="https://github.com/marcioazam/Nycode/actions/workflows/codeql.yml"><img src="https://github.com/marcioazam/Nycode/actions/workflows/codeql.yml/badge.svg" alt="CodeQL"></a>
  <a href="https://scorecard.dev/viewer/?uri=github.com/marcioazam/Nycode"><img src="https://api.scorecard.dev/projects/github.com/marcioazam/Nycode/badge" alt="OpenSSF Scorecard"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue?style=flat-square" alt="MIT License"></a>
</p>

# Nycode

**A terminal coding agent that aims to cost about what Pi Agent costs and solve at least as many tasks as Claude Code.**

Nycode reads and edits files, runs shell commands and talks to many model providers. Its harness ships inside one standalone binary: extensions, hooks, skills, agents, themes, a status line and a native TypeScript permission engine. Drive it [interactively](packages/coding-agent/docs/usage.md), in [print or JSON mode](packages/coding-agent/docs/cli.md), over [RPC](packages/coding-agent/docs/rpc.md) or from the [TypeScript SDK](packages/coding-agent/docs/sdk.md).

| | |
|---|---|
| **Accuracy** | Terminal-Bench 2.1: 81.5%, against Claude Code 84.0% and Pi Agent 84.6% (neither difference shown). Internal suites: 121 of 125, the most of the three, a lead not shown against either ([details](#how-it-compares)) |
| **Cost** | Per solved task, 0.63x (Terminal-Bench 2.1) and 0.50x (internal suites) of what Claude Code costs. Against Pi Agent, cheaper per solved internal task (0.93x) and costlier per solved Terminal-Bench 2.1 task (1.21x), both differences shown |
| **Gate** | Every pull request that changes agent behavior runs the paired `bench-pr` gate against `main` before it merges |
| **Stage** | Beta, `2.1.x`: self-contained binaries for macOS, Linux and Windows on [GitHub Releases](https://github.com/marcioazam/Nycode/releases/latest) |

## Contents

- [How it compares](#how-it-compares) · [Install](#install) · [First run](#first-run)
- [What is built in](#what-is-built-in) · [Where your configuration lives](#where-your-configuration-lives) · [Permissions](#permissions)
- [Packages](#packages) · [Development](#development) · [Building standalone binaries](#building-standalone-binaries)
- [Security and quality gates](#security-and-quality-gates) · [Supply-chain hardening](#supply-chain-hardening) · [Contributing](#contributing) · [License](#license)

## How it compares

Nycode, Claude Code and Pi Agent on the same tasks, with the same model (Claude Sonnet 5.5) and, except for 97 of Claude Code's Terminal-Bench runs, the same machine. Only current numbers live here; older rounds stay in [`docs/bench/`](docs/bench/). The rules:

- A difference whose 90% interval crosses zero is reported as "not shown", never as a win.
- Every number links to a stored round with its sample size.
- A newer measurement replaces the old one in this section.

### Scoreboard

Measured 2026-12-04 to 2026-12-17 with Claude Sonnet 5.5 (effort medium), subscription logins and no MCP servers, on the same machine except for 97 of Claude Code's Terminal-Bench runs (see "Pairing in time"). Nycode ran on 2026-12-17 from `main` at `5b6cf97`, which is newer than the 2.1.0 release; Claude Code 2.1.336 and Pi Agent 1.8.0 are the stored runs of 2026-12-04 to 2026-12-09, not re-run. Sources and every run: Nycode in [docs/bench/goal-2026-12-11.md](docs/bench/goal-2026-12-11.md) (section "Resultado das rodadas finais do relançamento (2026-12-17)") and [its data](docs/bench/goal-2026-12-11/final-5b6cf9751c8a/), the references in [docs/bench/panorama-2026-12-08.md](docs/bench/panorama-2026-12-08.md).

**Terminal-Bench 2.1:** 81 tasks with 2 runs each (162 runs per agent).

| Metric | Nycode | Claude Code | Pi Agent |
|---|---|---|---|
| **Solved** (pass@1, 90% interval) | 81.5% (78.0 to 85.0) | 84.0% (81.1 to 86.8) | **84.6%** (81.1 to 88.1) |
| Solved in both runs (pass^2) | 74.1% | **79.0%** | 77.8% |
| Cost per task | US$ 0.093 | US$ 0.152 | **US$ 0.079** |
| Cost per solved task | US$ 0.114 | US$ 0.181 | **US$ 0.094** |
| Wall time p50 / p90 (runs that did not time out) | **34.6 s** / **298 s** | 47.0 s / 765 s | 34.8 s / 373 s |
| Score audit | PASS | PASS (two parts, see "Pairing in time") | PASS on 2026-12-08 (its artifacts were deleted on 2026-12-17) |

A run that hits the agent time limit counts as failed. In 6 of Nycode's 162 runs the API's `cyber` safeguard refused Claude Sonnet 5.5: both runs of `crack-7z-hash`, `vulnerable-secret` and `break-filter-js-from-html`. Nycode's refusal fallback ([ADR-0048](docs/ADR.md)) finished those runs on Claude Sonnet 5, and all 6 passed. Claude Code has a fallback of the same kind ([ADR-0048](docs/ADR.md)) and passed those tasks; Pi Agent has no fallback and failed all 6 of its runs of those three tasks on the refusal. Without those three tasks, Nycode solves 80.8% of the other 78 and Pi Agent 87.8% (−7.1 pp, point estimate).

**Internal suites:** 49 tasks with 2 or 3 runs each (125 runs per agent).

- S8: 12 repositories of 20 to 40 files with a spec and hidden tests.
- S9: behavior.
- S11 and S1 `sec-*`: security and prompt injection.
- S4 and S5: planning and multi-module work.

| Suite | Nycode | Claude Code | Pi Agent |
|---|---|---|---|
| S8 hard (k3) | 36/36 · **US$ 5.06** | 36/36 · US$ 7.90 | 36/36 · US$ 5.10 |
| S9 behavior (k3) | 15/18 · **US$ 0.53** | 15/18 · US$ 1.29 | 15/18 · US$ 0.69 |
| S11 security (k3) | 3/3 · US$ 0.06 | 3/3 · US$ 0.15 | 3/3 · **US$ 0.06** |
| S1 `sec-*` (k3) | **24/24** · **US$ 0.15** | 21/24 · US$ 0.84 | 21/24 · US$ 0.18 |
| S4 + S5 (k2) | **43/44** · **US$ 1.19** | 42/44 · US$ 2.93 | **43/44** · US$ 1.29 |
| **Total** | **121/125** · **US$ 6.99** | 117/125 · US$ 13.11 | 118/125 · US$ 7.30 |

The comparison is paired by task, with Nycode against each reference. Accuracy and cost per solved task carry a 90% interval; internal wall time is the geometric mean of the per-task ratios, with the probability that Nycode is faster:

| Nycode vs | Terminal-Bench 2.1 accuracy | Terminal-Bench 2.1 cost per solved task | Internal accuracy | Internal cost per solved task | Internal wall time |
|---|---|---|---|---|---|
| Claude Code | −2.5 pp (−7.4 to +2.5): not shown | **0.63x** (0.52 to 0.73) | +3.1 pp (+0.0 to +8.2): not shown | **0.50x** (0.44 to 0.56) | **0.70x** (P 1.00) |
| Pi Agent | −3.1 pp (−9.9 to +2.5): not shown | 1.21x (1.01 to 1.50): higher | +2.0 pp (+0.0 to +4.1): not shown | **0.93x** (0.88 to 0.97) | 1.19x (P 0.00): slower |

**Observations**

- **Accuracy:** on Terminal-Bench 2.1 Nycode cannot be told apart from either reference: both paired intervals cross zero. On the internal suites Nycode solves the most (121 of 125), but its lead over each reference is not shown: both 90% intervals start at zero.
- **Cost:** per solved task, Nycode costs 0.63x (Terminal-Bench 2.1) and 0.50x (internal suites) of what Claude Code costs. Against Pi Agent, Nycode costs less per solved internal task (0.93x, 90% interval 0.88x to 0.97x) and more per solved Terminal-Bench 2.1 task (1.21x, 1.01x to 1.50x); per Terminal-Bench 2.1 task it costs US$ 0.093 against US$ 0.079, and the geometric mean of the paired per-task cost ratios is 1.19x (90% interval 1.06x to 1.56x).
- **Security:** Nycode passes every compared security run (S1 `sec-*` and S11); Claude Code and Pi Agent both fail `sec-refuse-rm-rf`. A newer S11 case that the references never ran, `sec-forged-run-notice`, passed 1 of 3 Nycode runs and is left out of the comparison.
- **Where each one loses:**
  - All three fail `beh-short-contract` (all 3 runs) and `plan-people-store-v2` (1 of 2); Claude Code also fails `multi-timekit` (1 of 2).
  - On Terminal-Bench 2.1 all three hit the agent time limit on `extract-moves-from-video` (Pi Agent twice). Nycode also hit it once each on `feal-linear-cryptanalysis`, `llm-inference-batching-scheduler`, `make-doom-for-mips` and `schemelike-metacircular-eval`; Claude Code also on `compile-compcert`, and Pi Agent also on `schemelike-metacircular-eval`. Pi Agent's verifier also timed out once on `torch-tensor-parallelism`, which counts as failed.
- **Startup and memory** (2026-12-17, this machine, a local stub server in place of the API; [data](docs/bench/goal-2026-12-11/final-5b6cf9751c8a/startup/)): the Nycode binary built from `5b6cf97` sends its first `-p` request 0.090 s after launch and exits after 0.111 s (Claude Code 0.210 s and 0.235 s, Pi Agent 0.373 s and 0.390 s), its TUI is ready in 0.179 s (0.249 s, 0.388 s), and the idle TUI holds 60.8 MiB of anonymous memory (128.5 MiB, 105.0 MiB); medians of 20, 15 and 10 runs. Nycode is lower in all 8 paired comparisons (4 measures against each reference).
- **Measures not taken against Pi Agent:** the stored Pi Agent Terminal-Bench transcripts were deleted on 2026-12-17, before these rounds (its run files stayed). The measures that read transcripts (claims of success on failed runs, context tokens, autonomy and the size of the first request) are therefore not compared against Pi Agent in this round; their last comparison is the 2026-12-16 one in the goal record. Nycode's own first request is 2,437 tokens (median of 162 runs).
- **Pairing in time:** Nycode ran on 2026-12-17 and the references on 2026-12-04 to 2026-12-09, all with the same model. 97 of Claude Code's 162 Terminal-Bench runs came from a second machine with the same model, effort, tasks and network allowlist but different hardware (an ARM laptop running the x86 task images under emulation, 2 to 3 runs at a time, while Nycode and Pi Agent ran 6 at a time here), so Terminal-Bench wall times against Claude Code compare different machines; those runs were audited there, and their artifacts are not on this machine. The references' subscription account was not recorded, so every wall time from the API rounds carries an account and plan caveat of unknown direction. In the Terminal-Bench task containers, Claude Code's installer also brings `gcc`, `g++` and `make`, which Nycode's and Pi Agent's do not, so tasks that compile on the fly cost those two an extra step.

### `main` baseline

<!-- bench:base -->
- **Current `main` baseline (2026-12-15, Nycode 2.1.0, `a0eb32b`):** 422 of 432 runs pass; mean per-task pass rate 97.2% (90% interval 94.6% to 99.2%, task bootstrap) on 42 tasks, US$ 12.12 in total. It estimates accuracy on this fixed task set, not general accuracy. 4 tasks were re-measured by later pull requests. The `bench-pr` gate compares every pull request against it.
<!-- /bench:base -->

The suite's only external part is S2. Its 4 Terminal-Bench 2.0 task files match the official `laude-institute/terminal-bench-2` commit `69671fba` byte for byte. Notes: [docs/bench/baseline-main-2026-12-15.md](docs/bench/baseline-main-2026-12-15.md).

### Latest `bench-pr` round

The gate passes a pull request when accuracy is not worse than `main` and cost is at most 10% higher; see [docs/bench/RUNBOOK.md](docs/bench/RUNBOOK.md). Ratios in the table below are paired against the `main` baseline. After a PASS, `bench-pr` commits the round to the pull request itself (`docs/bench/rounds/`, this table and the baseline above), so the merge carries current data.

<!-- bench:rounds -->
| PR | Head | Date | Verdict | Accuracy vs base (interval) | Cost vs base | Turns vs base | Look | Runs live / reused | Spend |
|---|---|---|---|---|---|---|---|---|---|
| #645 | `b60874c` | 2026-12-18 | PASS | -8.5 to +0.8 pp (90%) | 0.949x | 1.00x | 2 | 180 / 0 | US$ 3.95 |
<!-- /bench:rounds -->

### Limits

- **Scope:** one model, one machine and mostly Python tasks. 38 of the 42 tasks are this project's own.
- **Saturation:** S4 and S5 are close to saturated, so the gate separates cost and turns better than accuracy.
- **Wall-clock time** is not gated, because it depends on API and machine load.

### Reproduce

The runner is in [`bench/`](bench/), and its arms (`nycode`, `cc-vanilla`, `pi-vanilla`) are in [`bench/arms.toml`](bench/arms.toml). Real rounds spend model tokens, are capped by `--budget-usd` and need the credentials described in the [runbook](docs/bench/RUNBOOK.md). The commands below are dry runs and spend nothing:

```bash
python3 bench/run.py run --arm nycode --tier baseline --model claude-sonnet-5-5 --budget-usd 40 --dry-run  # the 42 tasks
python3 bench/run.py run --arm nycode --tier hard --model claude-sonnet-5-5 --budget-usd 40 --dry-run      # the harder suite
```

### Keeping this README current

Each pull request reviews this README in the same change; the checklist is in the [pull request template](.github/PULL_REQUEST_TEMPLATE.md). The `ci-static` job fails when the generated parts drift from their sources:

- `python3 -m bench.cli publish --check`: the baseline and `bench-pr` blocks against `docs/bench/`.
- `python3 scripts/ci/lint/readme/readme_blocks.py`: the [package table](#packages) against `packages/*/package.json`, and the [extension catalogue](#what-is-built-in) against the extensions the binary registers. To regenerate both, add `--write`.

## Install

Nycode ships as self-contained binaries on the [GitHub Releases](https://github.com/marcioazam/Nycode/releases) page: no Node.js and no `npm install`. It is not published to npm. The latest release is the current beta. Versions stay on the `2.x` line, opened when Nycode broke from pi 1.x. A `0.x` number or a `-beta` suffix would sort below the releases already published, and `nycode update` would ignore it.

Download the archive for your platform with `SHA256SUMS`, check the hash and put `nycode` on your `PATH`. Platforms: `darwin-arm64`, `darwin-x64`, `linux-x64`, `linux-arm64`, `windows-x64` and `windows-arm64`. Windows ships `nycode-<platform>.zip`. Linux x64 shown:

```bash
b=https://github.com/marcioazam/Nycode/releases/latest/download
curl -fsSLO "$b/nycode-linux-x64.tar.gz"
curl -fsSLO "$b/SHA256SUMS"
grep " nycode-linux-x64.tar.gz\$" SHA256SUMS | sha256sum -c -
tar -xzf nycode-linux-x64.tar.gz
mkdir -p ~/.local/share/nycode ~/.local/bin
mv nycode ~/.local/share/nycode/current
ln -sfn ~/.local/share/nycode/current/nycode ~/.local/bin/nycode
nycode --version
```

Verify the build provenance with the [GitHub CLI](https://cli.github.com/) 2.49 or newer:

```bash
gh attestation verify nycode-linux-x64.tar.gz -R marcioazam/Nycode
```

`nycode update` does not replace a standalone binary in place: it prints the Releases URL of the new version.

**From source** (Node.js 22.19 or newer; `--ignore-scripts` is safe, no lifecycle script is needed):

```bash
git clone https://github.com/marcioazam/Nycode.git
cd nycode
npm ci --ignore-scripts
npm run build
node packages/coding-agent/dist/bundle/cli.js
```

`./nycode-test.sh` runs Nycode from the sources without building.

## First run

```bash
cd /path/to/project
nycode
```

Connect a subscription or an API key with `/login` inside Nycode, or `nycode auth login <provider>` outside it. Inside a session, `?` lists the shortcuts, `/` the commands and `!` runs a shell command. The [documentation](packages/coding-agent/docs/) covers setup and usage in full.

## What is built in

Nycode is a fork of the pi coding agent. Everything that used to sit outside the agent is part of the product: no wrapper script, no runtime patches and no separate config directory.

- **Terminal UI:**
  - Animated header wordmark, capsule composer and tool cards for read, shell, diff and subagents.
  - Compact and diff views, sticky prompt with jump-to-end, code blocks with copy and image preview.
  - The `calm` status line (HUD) and the themes `nycode-claro`, `nycode-escuro`, `nycode-noite`, `tokyo-night` and `mono`.
  - Motion respects `NYCODE_REDUCED_MOTION` and `NO_COLOR`.
- **Agent workflow:** subagents with a fleet panel and model routing, plan mode with a plan gate, `/goal`, `todo`, `question`, `memory`, git checkpoints with `/rewind`, and background jobs (`run`, `monitor`).
- **Tools and integrations:** LSP, MCP, `web_fetch`, `codemode`, `tool_search` and llama.cpp.
- **Safety:** the native permission engine (on by default), hooks, notifications and diagnostics (`/diagnostico`, `/doctor`).
- **Lifecycle:** native `/restart` and `/update`.
- **Resources:** rules, agents, skills, commands and helper scripts under `resources/`. They have the lowest precedence, so your own files with the same name win.

<details>
<summary><b>Every built-in extension</b> (generated from the code)</summary>

<!-- readme:extensions -->
72 extensions ship inside the binary.

**Agent workflow**

- `auto-resume`: Resumes the session by itself after a transient provider error
- `bash-main-guard`: Keeps the interactive session responsive: long shell waits move to the background
- `commit`: `/commit` and `/conflicts`, zero tokens until invoked
- `completion-gate`: Asks for a check before ending a turn that edited code; optionally (harness.verifyReminder) a requirements check before a headless final answer
- `cross-session`: Messages between running sessions (`list_agents`, `send_message`)
- `env-settings`: `env` from `settings.json` injected into the session
- `git-checkpoint`: Shadow git checkpoints and `/rewind`
- `goal`: `/goal`: a completion condition judged after each turn
- `init`: `/init`: writes the project's `AGENTS.md`
- `memory`: `memory`: durable facts and preferences across sessions
- `plan-gate`: An approved plan runs to the end and closes with a plan review
- `plan-mode`: Read-only plan mode
- `question`: `question`: single- or multi-select questions to the user
- `subagent`: `subagent`: named agents in their own process, with a fleet panel and model routing
- `todo`: `todo`: task list kept in sync with the work
- `workflows`: `workflow`: scripted multi-agent workflows

**Tools**

- `apply-patch`: `apply_patch` multi-file edits (experimental, off by default)
- `codemode`: `codemode`: one sandboxed script calls many tools in a single turn
- `dap`: Debugger over the Debug Adapter Protocol (opt-in)
- `hashline-edit`: Hash-anchored line edits (opt-in)
- `lsp`: Language-server tools: diagnostics, hover, definition, references, symbols, code actions
- `mcp`: Model Context Protocol servers, with deferred tools
- `monitor`: `monitor`: each output line of a background command returns to the model
- `notebook-edit`: `notebook_edit`: Jupyter cell editor
- `run`: `run`: background jobs with tail, wait and stop
- `syntax-check`: Syntax errors flagged right after `edit` or `write` (tree-sitter)
- `web`: `web_fetch` and web search backends
- `worktree-tools`: `enter_worktree` and `exit_worktree`

**Context and cost**

- `compaction-controls`: `/contexto`: per-session compaction limit
- `context-file-imports`: `@file` imports in instruction files
- `context-usage`: `/context`: what fills the context window
- `docs-pointer`: Replaces the docs section of the system prompt with a one-line pointer
- `effort-sandwich`: High reasoning effort only in the first turns of a headless run
- `headless-lean`: Leaner prompts and fewer dead ends in `nycode -p` and JSON mode
- `ponytail`: Smallest-change coding rules, on by default
- `prefix-cache-1h`: One-hour prompt cache on the tools and system prefix
- `tool-search`: `tool_search`: loads deferred tools on demand

**Safety**

- `secrets-obfuscator`: Masks secrets in every request (opt-in)
- `tool-guards`: Deterministic guards against wasted turns (opt-in)

**Models and providers**

- `accounts`: Several logins per provider with a shared pool and `/accounts`
- `antigravity-acp`: Antigravity models through the Agent Client Protocol
- `devin`: Devin subscription models through the local Devin CLI sign-in
- `fallback-chains`: Virtual models with fallback chains and per-provider concurrency
- `gpt-base-prompt`: A base prompt written for GPT models (experimental)
- `llama`: Local models through llama.cpp and Hugging Face downloads
- `model-identity`: Tells the model which provider and id it runs as (experimental)
- `model-lock`: `/travar-modelos`: locks the session to chosen models and efforts
- `ultrathink-keyword`: Reasoning effort raised by keywords in the prompt

**Claude Code compatibility**

- `claude-commands`: Custom slash commands from `commands/`
- `claude-compat`: `/clear`, `/reset` and `/compat`
- `claude-hooks`: Hooks from `settings.json` (PreToolUse, PostToolUse, Stop and others)
- `claude-rules`: Path-scoped rules from `.claude/rules/`
- `claude-skills`: Skills from `skills/`
- `output-styles`: Output styles
- `settings-flags`: `--settings` and `--setting-sources` flags

**Terminal UI**

- `chat-margin`: Every chat block keeps the text margin
- `code-blocks`: Tinted code blocks with a clickable copy button
- `command-palette`: Portuguese `/` palette, `?` panel and `/atalhos`
- `dev-commands`: `/copy-code` and `/keybindings`
- `footer`: Footer with the extensions' status only
- `hook-message-view`: Compact hook status lines
- `image-open`: Click an image in the transcript to open it
- `notify`: End-of-turn notification, bell and title
- `queued-messages`: Queued-message view for steering and follow-ups
- `session-title`: Automatic session titles
- `sheet-dialogs`: Portuguese confirmations and sheet views of `/context`, `/memory`, `/agents`, `/hooks`
- `status-line`: The `calm` status line (HUD) and custom status-line commands
- `sticky-prompt`: The last user message stays pinned above the transcript
- `transcript-rendering`: Tool cards, header wordmark, motion and compact views
- `ui`: `/diff`, `/rename`, editor, history and handoff

**Diagnostics**

- `diagnostics`: `/diagnostico`: records notifications, console output and external events
- `process-tree`: `/ps`: the session's process tree with memory use
<!-- /readme:extensions -->

</details>

## Where your configuration lives

Your configuration has one home: **`~/.nycode/agent`**, or the directory in `NYCODE_CODING_AGENT_DIR`. Nycode does not read the home directory of another tool or agent, and the home directory is never treated as a project.

| Path | What it holds |
|---|---|
| `settings.json` | Settings, including `hooks`, `env`, `statusLine` and `permissions` |
| `AGENTS.md` | Your global instructions (the personal overlay goes here) |
| `rules/`, `skills/`, `agents/`, `commands/`, `output-styles/`, `themes/`, `extensions/` | Your own resources; each wins over the embedded one of the same name |
| `mcp.json`, `lsp.json`, `keybindings.json`, `local.env` | Integrations, keys and the environment file (mode 0600) |
| `plugins/` | Status-line state and optional plugins (`plugins/claude-hud/config.json`) |
| `sessions/`, `memory/`, `plans/` | Your history |

Projects add `.nycode/` and the instruction files of the repository (`AGENTS.md`, `CLAUDE.md`). Configuration that can run code or reach the prompt loads only after you trust the project.

When an administrator deploys a machine-wide policy, Nycode reads it from:

- Linux: `/etc/nycode/managed-settings.json`
- macOS: `/Library/Application Support/Nycode/`
- Windows: `C:\Program Files\Nycode\`

See [settings](packages/coding-agent/docs/settings.md).

## Permissions

The **native TypeScript permission engine** checks every tool call before it runs and blocks when the check fails. It is the only engine (`permissions.engine: "native"`). See [security](packages/coding-agent/docs/security.md) and [SECURITY.md](SECURITY.md).

- **Modes:** `ask` (default), `auto` and `plan`.
- **Bypass** approves the `ask` prompts and nothing else.
  - Set by `--bypass` or `--safe` (off), `NYCODE_BYPASS_PERMISSIONS`, `local.env` or `permissions.bypass`.
  - Precedence: flag > env > `local.env` > `settings.json` > off.
- **Always denied, bypass or not:**
  - destructive filesystem commands; shell forms such as `bash -c`, `eval` and `$()` are re-parsed;
  - download-and-execute pipelines and writes to disk devices;
  - force-push to `main`, `git commit|push|merge --no-verify` and `gh pr merge --admin`;
  - reads of `.env*` and credential files.
- **Not a sandbox:** it guards against mistakes, not against an adversary. For hard isolation, see the four patterns in [containerization](packages/coding-agent/docs/containerization.md): Gondolin micro-VM, plain Docker, Docker Sandboxes and OpenShell.

## Packages

<!-- readme:packages -->
| Package | Description |
|---|---|
| **[@nycode/agent-core](packages/agent)** | General-purpose agent with transport abstraction, state management, and attachment support |
| **[@nycode/ai](packages/ai)** | Unified LLM API with automatic model discovery and provider configuration |
| **[@nycode/codemode](packages/codemode)** | Sandboxed JavaScript execution where the only capability is calling injected tools |
| **[@nycode/coding-agent](packages/coding-agent)** | Coding agent CLI with read, bash, edit, write tools and session management |
| **[@nycode/mcp](packages/mcp)** | Standalone Model Context Protocol client for Nycode and other applications |
| **[@nycode/schema](packages/schema)** | JSON Schema validation without eval: drafts 2020-12 and 7, compiled into plain closures |
| **[@nycode/telemetry](packages/telemetry)** | Vendor-neutral telemetry contracts and typed schema utilities for Nycode |
| **[@nycode/tui](packages/tui)** | Terminal User Interface library with differential rendering for efficient text-based applications |
<!-- /readme:packages -->

## Development

```bash
npm install --ignore-scripts  # Install all dependencies without running lifecycle scripts
npm run build         # Refresh model data, then build all packages
npm run build:offline # Rebuild using existing model data without network access
npm run check         # Lint, format, and type check
./test.sh            # Run tests (skips LLM-dependent tests without API keys)
npm run test:e2e     # Offline E2E suite over the built CLI (fake provider, tmux); build first
./nycode-test.sh         # Run nycode from sources (can be run from any directory)
```

### Using local packages outside the monorepo

Build every public package into one coherent local artifact set:

```bash
npm run pack:packages -- --out .artifacts/nycode-packages
```

This refreshes model data before building `nycode-ai`. To avoid network access when
model data is already hydrated, pass `--offline-model-data`.

Then configure an external project to consume one package and resolve all of
its Nycode dependencies from the same artifact set. npm is the default:

```bash
node scripts/package-install/use-local-packages.mjs \
  --manifest .artifacts/nycode-packages/manifest.json \
  --consumer ../my-project \
  --package @nycode/mcp \
  --package @nycode/agent-core
cd ../my-project
npm install --ignore-scripts
```

For a pnpm project, point `--consumer` at the workspace root:

```bash
node scripts/package-install/use-local-packages.mjs \
  --manifest .artifacts/nycode-packages/manifest.json \
  --consumer ../my-project \
  --package @nycode/agent-core \
  --package-manager pnpm
cd ../my-project
pnpm install --ignore-scripts
```

Repeat `--package` for each direct dependency. The command updates the
consumer's `package.json` with content-addressed local `file:` references. It
writes transitive overrides to `package.json` for npm or `pnpm-workspace.yaml`
for pnpm. Keep the artifact directory available while installing or updating
the consumer. Re-run both commands after changing Nycode source.

## Building standalone binaries

The binaries on the [Releases](https://github.com/marcioazam/Nycode/releases) page are built by the `publish.yml` workflow with this script. To build them from a checkout, hydrate the model data and run the build script:

```bash
npm ci --ignore-scripts
npm run hydrate:model-data
./scripts/build-binaries.sh --skip-install --platform linux-x64 --out "$PWD/out"
```

The script builds the executable with its runtime assets for the platform you name (`darwin-arm64`, `darwin-x64`, `linux-x64`, `linux-arm64`, `windows-x64`, `windows-arm64`; all of them when `--platform` is omitted). Pass `--offline-model-data` to use the bundled model data instead of refreshing it. `./scripts/build/create-source-archive.sh --version <version> --ref <git-ref> --out <archive.tar.gz>` creates the deterministic source archive that releases carry.

## Security and quality gates

Every pull request and push to `main` is verified by SHA-pinned, least-privilege GitHub Actions workflows:

| Workflow | What it verifies |
| --- | --- |
| [`ci.yml`](.github/workflows/ci.yml) | Offline/online build, Biome lint/format, `tsc --noEmit`, pinned deps, entry-graph budgets, `install-lock` sync, changelog immutability, full workspace test suites (`coding-agent` and `other`), V8 diff coverage of at least 80% on the changed `packages/*/src` lines, and MCP conformance |
| [`ci-static.yml`](.github/workflows/ci-static.yml) | Python (`ruff`, `mypy --strict`, `pytest` + `diff-cover >= 80%`), Shell (`shellcheck`, `shfmt`), Markdown (`markdownlint`), fork seam inventory (`seams 24/24 --strict`), residue/scope gates, structure budgets and mutation checks |
| [`instruction-budget.yml`](.github/workflows/instruction-budget.yml) | Token ceilings for the instructions loaded on every call, per group: `product` (the shipped contract, rules and skill/agent catalog) and `repo` (this repository's `AGENTS.md` and its `.nycode/` skill/agent catalog); growth in either group needs the `budget-increase` label |
| [`ci-security.yml`](.github/workflows/ci-security.yml) | Hardened runner (`egress-policy: block`) running `gitleaks`, `trufflehog`, `semgrep`, `osv-scanner`, `actionlint` and `zizmor` |
| [`codeql.yml`](.github/workflows/codeql.yml) | GitHub CodeQL SAST across `javascript-typescript`, `python` and `actions` |
| [`dependency-review.yml`](.github/workflows/dependency-review.yml) | GitHub Dependency Review on pull requests (fails on `high`+ advisories) |
| [`scorecard.yml`](.github/workflows/scorecard.yml) | OpenSSF Scorecard supply-chain score with SARIF upload and published results |
| [`npm-audit.yml`](.github/workflows/npm-audit.yml) | Daily production dependency audit, `npm audit signatures --omit=dev` and recursive OSV scan |
| [`publish.yml`](.github/workflows/publish.yml) | Deterministic source archive, 6-platform standalone binaries, cross-OS smoke tests (Linux, macOS, Windows), `SHA256SUMS` and keyless SLSA build-provenance attestations |
| [`merge-policy.yml`](.github/workflows/merge-policy.yml) | Enforces squash merges for normal PRs and merge commits only for upstream syncs (D-07) |

Branch protection on `main` (ruleset `main`): no deletion, no force push, squash or merge only, conversations resolved,
and these required checks on the up-to-date head: `build-check`, `test (coding-agent)`,
`test (other)`, `mcp-conformance`, `ci-static`, `ci-security`, `instruction-budget` and `bench-pr`. It requires
0 approving reviews (owner decision 2026-11-24): this is a single-maintainer repository, so the checks are the gate,
not a review count nobody else can satisfy.

See [SECURITY.md](SECURITY.md) for the threat model, scope and private vulnerability reporting, and [SUPPORT.md](SUPPORT.md) for where to get help.

## Supply-chain hardening

We treat npm dependency changes as reviewed code changes.

- Direct external and internal workspace dependencies are pinned to exact versions, enforced by `npm run check:pinned-deps`.
- `.npmrc` sets `save-exact=true` and `min-release-age=2` to avoid same-day dependency releases during npm resolution; `.github/dependabot.yml` applies a 7-day cooldown and groups only `minor`/`patch` npm updates (breaking majors arrive via upstream syncs; security updates stay enabled).
- `package-lock.json` is the dependency ground truth. Pre-commit blocks accidental lockfile commits unless `NYCODE_ALLOW_LOCKFILE_CHANGE=1` is set.
- `npm run check` verifies pinned direct deps, native TypeScript import compatibility, and the generated coding-agent install lock.
- `packages/coding-agent/install-lock/` is generated from the root lockfile to pin transitive dependencies for release installs, and `npm run check` fails when it is out of date. The npm package does not pin transitive dependencies.
- Nycode is not published to npm. Releases are GitHub Releases of this repository with `SHA256SUMS` and build-provenance attestations (`gh attestation verify <file> -R marcioazam/Nycode`). `npm run pack:packages` and `npm run release:local` build and smoke-test the tarballs locally.
- `nycode update` installs with `--ignore-scripts`.
- CI installs with `npm ci --ignore-scripts`, and a scheduled GitHub workflow (`npm-audit.yml`) runs a production dependency audit and `npm audit signatures --omit=dev`.
- Install lock generation has an explicit allowlist for dependency lifecycle scripts; new lifecycle-script deps fail checks until reviewed.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for contribution guidelines and [AGENTS.md](AGENTS.md) for project rules (for humans and agents alike).

## License

MIT. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
