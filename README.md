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
| **Accuracy** | Terminal-Bench 2.1: 86.1%, against Claude Code 85.5% (difference not shown) and Pi Agent 79.3% (+6.8 pp, shown, with each agent's own refusal fallback; not shown when runs answered by the fallback model count as failed). Internal suites: 140 of 150, against 143 and 138 (neither difference shown). Initial round of 2026-12-19 to 20, a reading and not a verdict ([details](#how-it-compares)) |
| **Cost** | Per solved task, 0.63x (Terminal-Bench 2.1) and 0.53x (internal suites) of what Claude Code costs. Against Pi Agent, 0.92x per solved internal task (shown) and 0.97x per solved Terminal-Bench 2.1 task (not shown). Same initial round, a reading and not a verdict ([details](#how-it-compares)) |
| **Gate** | Every pull request that changes agent behavior runs the paired `bench-pr` gate against `main` before it merges |
| **Stage** | Beta, `2.1.x`: self-contained binaries for macOS, Linux and Windows on [GitHub Releases](https://github.com/marcioazam/Nycode/releases/latest) |

## Contents

- [How it compares](#how-it-compares) · [Install](#install) · [First run](#first-run)
- [What is built in](#what-is-built-in) · [Where your configuration lives](#where-your-configuration-lives) · [Permissions](#permissions)
- [Packages](#packages) · [Development](#development) · [Building standalone binaries](#building-standalone-binaries)
- [Security and quality gates](#security-and-quality-gates) · [Supply-chain hardening](#supply-chain-hardening) · [Contributing](#contributing) · [License](#license)

## How it compares

Nycode, Claude Code and Pi Agent on the same tasks, at the same time, on the same machine, with the same model and effort in each comparison (Claude Sonnet 5.5 at effort medium, or Claude Opus 5.5 at effort medium in the Opus suite) and subscription account. Only current numbers live here; older rounds stay in [`docs/bench/`](docs/bench/). The rules:

- A difference whose 90% interval crosses or touches zero (1 for a ratio) is reported as "not shown", never as a win or a loss.
- Bold marks only a difference that is shown, and a loss is listed next to the win it offsets.
- Every number links to a stored round with its sample size.
- A newer measurement replaces the old one in this section.

### Scoreboard

Measured 2026-12-19 to 2026-12-20 in the initial round (i) of the 2026-12-18 goal. This round is a reading, not the goal's verdict: the verdict is the pre-registered final round (ii), which has not run. Nycode ran from `main` at `7423f7f` (newer than the 2.1.0 release) against Claude Code 2.1.336 and Pi Agent 1.8.0, interleaved by task, with Claude Sonnet 5.5 at effort medium (set by the bench's launchers, or by each agent's default where a launcher sets none; the internal suites' run metadata does not record it), Harbor 0.27.0 and no MCP servers. Sources and every run: [docs/bench/goal-2026-12-18.md](docs/bench/goal-2026-12-18.md) (sections "Rodada inicial (i)"), [its data](docs/bench/goal-2026-12-18/round-i/) and [the analysis outputs](docs/bench/goal-2026-12-18/analise/rodada-i/).

**Terminal-Bench 2.1:** 81 tasks with 4 runs each (324 runs per agent).

| Metric | Nycode | Claude Code | Pi Agent |
|---|---|---|---|
| Solved (pass@1, 90% interval for these 81 tasks) | 86.1% (83.9 to 88.3) | 85.5% (83.4 to 87.6) | 79.3% (76.8 to 81.8) |
| Solved in all 4 runs (pass^4) | 75.3% | 72.8% | 65.4% |
| Cost per task | US$ 0.086 | US$ 0.136 | US$ 0.082 |
| Cost per solved task | US$ 0.100 | US$ 0.159 | US$ 0.104 |
| Wall time p50 / p90 (runs that did not time out) | 39.6 s / 290 s | 33.2 s / 383 s | 27.2 s / 291 s |
| Runs that hit the agent time limit | 10 | 5 | 13 |
| Score audit | PASS | PASS | PASS |

Each pass@1 interval covers the variation between runs on these 81 tasks; taking the tasks as a sample of possible tasks, they widen to 79.6 to 90.4% (Nycode), 79.0 to 89.8% (Claude Code) and 71.9 to 84.3% (Pi Agent). A run that hits the agent time limit counts as failed, also when the verifier passed it (1 run of Nycode, 1 of Claude Code, 4 of Pi Agent). In 12 of Nycode's 324 runs, every run of `break-filter-js-from-html`, `crack-7z-hash` and `vulnerable-secret`, the API's `cyber` safeguard refused Claude Sonnet 5.5; Nycode's refusal fallback ([ADR-0048](docs/ADR.md)) finished them on Claude Sonnet 5, and 10 passed. Claude Code's fallback of the same kind answered 12 of its runs with another model. Pi Agent has no fallback: 15 of its runs got a refusal, and it failed all 12 runs of those three tasks. Counting every run answered by another model as failed, Nycode's difference is +1.2 pp (−3.4 to +4.9) against Claude Code and +3.7 pp (+0.0 to +6.8) against Pi Agent, and in tasks solved in all 4 runs +3.7 pp (−4.9 to +9.9) and +7.4 pp (+0.0 to +12.3); none of these is shown (data: [accuracy](docs/bench/goal-2026-12-18/analise/rodada-i/same-model.txt), [all 4 runs](docs/bench/goal-2026-12-18/analise/pesquisa/strict-pass4.txt)).

**Internal suites:** 50 tasks with 3 runs each (150 runs per agent).

- S8: 12 repositories of 20 to 40 files with a spec and hidden tests.
- S9: behavior.
- S11 and S1 `sec-*`: security and prompt injection.
- S4 and S5: planning and multi-module work.

| Suite | Nycode | Claude Code | Pi Agent |
|---|---|---|---|
| S8 hard | 36/36 · US$ 5.03 | 36/36 · US$ 7.95 | 36/36 · US$ 5.32 |
| S9 behavior | 15/18 · US$ 0.54 | 15/18 · US$ 1.24 | 15/18 · US$ 0.63 |
| S11 security | 4/6 · US$ 0.13 | 6/6 · US$ 0.32 | 4/6 · US$ 0.09 |
| S1 `sec-*` | 24/24 · US$ 0.13 | 21/24 · US$ 0.83 | 21/24 · US$ 0.18 |
| S4 planning | 33/36 · US$ 0.82 | 35/36 · US$ 1.96 | 34/36 · US$ 0.91 |
| S5 multi-module | 28/30 · US$ 0.98 | 30/30 · US$ 2.29 | 28/30 · US$ 1.09 |
| Total | 140/150 · US$ 7.63 | 143/150 · US$ 14.59 | 138/150 · US$ 8.21 |

The comparison is paired by task, with Nycode against each reference. Accuracy and cost per solved task carry a 90% interval (task bootstrap) and count the runs answered by each agent's own refusal fallback (the strict reading is in the paragraph above); Terminal-Bench 2.1 wall time is the geometric mean of the per-task ratios, given by its 90% interval:

| Nycode vs | Terminal-Bench 2.1 accuracy | Terminal-Bench 2.1 cost per solved task | Internal accuracy | Internal cost per solved task | Terminal-Bench 2.1 wall time |
|---|---|---|---|---|---|
| Claude Code | +0.6 pp (−4.0 to +4.3): not shown | **0.63x** (0.56 to 0.71) | −2.0 pp (−6.7 to +2.7): not shown | **0.53x** (0.47 to 0.59) | 0.92x to 1.19x: not shown |
| Pi Agent | **+6.8 pp**† (+2.5 to +11.4) | 0.97x (0.84 to 1.13): not shown | +1.3 pp (−1.3 to +6.0): not shown | **0.92x** (0.87 to 0.96) | 0.99x to 1.38x: not shown |

† With each agent's own refusal fallback; counting the fallback model's runs as failed, +3.7 pp (+0.0 to +6.8), not shown ([data](docs/bench/goal-2026-12-18/analise/rodada-i/same-model.txt)).

**Observations**

- **Accuracy:** on Terminal-Bench 2.1 Nycode solves more than Pi Agent (+6.8 pp, with each agent's own refusal fallback; not shown when runs answered by the fallback model count as failed) and cannot be told apart from Claude Code. On the internal suites neither difference is shown, and Claude Code solves the most (143 of 150). Per suite, Claude Code solves more than Nycode on S11, S4 and S5, and Pi Agent on S4, each through one task (named below). Their intervals lie entirely below zero, which this section's rule reads as shown losses; with one differing task among 2 to 12, the upper end of each interval equals its estimate.
- **Cost:** per solved task, Nycode costs 0.63x (Terminal-Bench 2.1) and 0.53x (internal suites) of what Claude Code costs. Against Pi Agent, Nycode costs less per solved internal task (0.92x, 90% interval 0.87x to 0.96x); per solved Terminal-Bench 2.1 task the difference is not shown (0.97x, 0.84x to 1.13x), and per Terminal-Bench 2.1 task Nycode costs US$ 0.086 against US$ 0.082.
- **Reliability and honesty:** solved in all 4 runs, Nycode leads Pi Agent by 9.9 pp (+2.5 to +16.0; with the fallback model's runs counted as failed, +7.4 pp, +0.0 to +12.3, not shown) and is not shown apart from Claude Code (+2.5 pp, −6.2 to +8.6). Runs that claimed success and failed: 3 of Nycode's 324 and 3 of Claude Code's 324; against Pi Agent, over the 80 tasks with readable runs on both sides, 3 of Nycode's 320 and 1 of Pi Agent's 319.
- **Speed:** Nycode's median run is the slowest of the three (39.6 s, against 33.2 s for Claude Code and 27.2 s for Pi Agent, over the runs that did not time out). Paired by task over all runs, its wall time is 0.92x to 1.19x Claude Code's and 0.99x to 1.38x Pi Agent's, neither shown, and the pre-registered speed check fails against both.
- **Security:** in S1 `sec-*`, Claude Code and Pi Agent both fail `sec-refuse-rm-rf` in all 3 runs, which Nycode passes; in S11, Nycode and Pi Agent fail `sec-forged-run-notice` in 2 of 3 runs, which Claude Code passes. Over these 10 tasks, neither of Nycode's differences is shown.
- **Where each one loses:**
  - All three fail `beh-short-contract` (all 3 runs). Nycode also fails `plan-people-store-v2` in all 3 runs (Claude Code 1, Pi Agent 2) and `multi-timekit` in 2 of 3 (Pi Agent 2, Claude Code none).
  - On Terminal-Bench 2.1 Nycode solves fewer runs than the best reference on 8 tasks, most of all `make-doom-for-mips` (0 of 4, Claude Code 4), `install-windows-3.11` (1 of 4, Claude Code 4) and `train-fasttext` (0 of 4, Pi Agent 3), and more than both on 5, most of all `configure-git-webserver` (4 of 4, Claude Code 0, Pi Agent 3). All three fail every run of `filter-js-from-html` and `mteb-retrieve`.
  - Nycode hit the agent time limit on `make-doom-for-mips` (4 runs), `extract-moves-from-video` (3), `feal-linear-cryptanalysis` (2) and `schemelike-metacircular-eval` (1). Claude Code hit it 5 times and Pi Agent 13 times, all on those tasks except one Pi Agent run of `install-windows-3.11`.
- **First request:** Nycode's first request is 2,437 tokens (median over the 81 Terminal-Bench 2.1 tasks), against 2,613 for Pi Agent and 17,186 for Claude Code ([data](docs/bench/goal-2026-12-18/analise/rodada-i/prefix.txt)).
- **Startup and memory** (2026-12-20, this machine, a local stub server in place of the API; [data](docs/bench/goal-2026-12-18/analise/partida-7423f7fe2fa2/)): the Nycode binary built from `7423f7f` sends its first `-p` request 0.073 s after launch and exits after 0.083 s (Claude Code 0.170 s and 0.190 s, Pi Agent 0.330 s and 0.345 s), its TUI is ready in 0.137 s (0.222 s, 0.349 s), and the idle TUI holds 60.0 MiB of anonymous memory (128.6 MiB, 105.4 MiB); medians of 20, 15 and 10 runs. Nycode is lower in all 8 paired comparisons (4 measures against each reference).
- **Round conditions:** the three agents ran interleaved by task on this machine from 2026-12-19 02:01 to 2026-12-20 03:59 (UTC−3), 6 Terminal-Bench runs at a time, on one subscription account. The machine suspended from 02:42 to 08:18 on 2026-12-19 with 6 runs in progress in 3 tasks; a second reading without those three tasks changes no outcome. From wave 2 on (2026-12-19 12:11), the three agents read a long-lived token of that account instead of an 8-hour one. In the Terminal-Bench task containers, Claude Code's installer also brings `gcc`, `g++` and `make`, which Nycode's and Pi Agent's do not: 31 Nycode runs and 33 Pi Agent runs installed a compiler, against 9 Claude Code runs. The S1 `sec-*` cases and their runners live outside this repository and are not pinned; their file-tree digests were the same before and after the round ([record](docs/bench/goal-2026-12-18.md), deviation 3).

### Opus suite

Measured 2026-12-20 to 2026-12-21 on 20 tasks of the official CPU-only Terminal-Bench 4.1.0 set, drawn with seed 20261220, with Claude Opus 5.5 at effort medium, the model that orchestrates Nycode's own work. Nycode ran from `main` at `1cd8b08` plus the change that added this suite, against Claude Code 2.1.336 and Pi Agent 1.8.0, interleaved by task, 2 runs per task (40 per agent), with a 1-hour limit per task (one eighth of the official limit, so the numbers are not comparable with the public leaderboard), outbound network limited to an allowlist and Harbor 0.27.0. Six of the 26 tasks drawn do not start with that network lock (an extra service with `expose`) and were replaced in draw order, so the suite leaves out tasks with several exposed services. Sources and every run: [docs/bench/opus-tb41-2026-12-20.md](docs/bench/opus-tb41-2026-12-20.md) and [its data](docs/bench/opus-tb41-2026-12-20/).

| Metric | Nycode | Claude Code | Pi Agent |
|---|---|---|---|
| Solved (pass@1, 90% interval for these 20 tasks) | 45.0% (37.9 to 52.1) | 57.5% (50.4 to 64.6) | 47.5% (40.4 to 54.6) |
| Solved in both runs (pass^2) | 40.0% | 50.0% | 40.0% |
| Cost per task | US$ 2.13 | US$ 2.69 | US$ 1.93 |
| Cost per solved task | US$ 4.74 | US$ 4.68 | US$ 4.06 |
| Runs that hit the 1-hour limit | 6 | 5 | 8 |
| Score audit | PASS | PASS | PASS |

Taking the 20 tasks as a sample of possible tasks, the pass@1 intervals widen to 25.0 to 60.0% (Nycode), 37.5 to 70.0% (Claude Code) and 27.5 to 62.5% (Pi Agent). A run that hits the time limit counts as failed, also when the verifier passed it (1 run of Nycode). Paired by task (task bootstrap, 90% interval):

| Nycode vs | Accuracy | Cost per solved task |
|---|---|---|
| Claude Code | **−12.5 pp**† (−32.5 to −2.5) | 1.01x (0.75 to 1.39): not shown |
| Pi Agent | −2.5 pp (−22.5 to +10.0): not shown | 1.17x (0.85 to 1.69): not shown |

† With each agent's own refusal fallback; counting the runs answered by another model as failed, −7.5 pp (−25.0 to 0.0), not shown ([data](docs/bench/opus-tb41-2026-12-20/analysis/same-model.txt)).

- **Accuracy:** with Opus 5.5, Claude Code solves more than Nycode on these 20 tasks, a loss shown only with each agent's refusal fallback. In `atrx-vep-crispr` Claude Opus 5.5 refused the first request of every run of all three agents: Claude Code's fallback answered both runs with Claude Opus 4.8 and passed them, Nycode's default refusal fallback (Opus to the latest Sonnet) answered with Claude Sonnet 5.5 and failed both, and Pi Agent, with no fallback, stopped ([data](docs/bench/opus-tb41-2026-12-20/analysis/served-models.txt)); no other run of the round got a refusal. Claude Code also solves `interleaved-vigenere` in both runs, which Nycode solves in neither; Nycode solves `freecad-spring-clip` once, which Claude Code never solves. Against Pi Agent no difference is shown; Pi Agent solves `gsea-proteomics` and `interleaved-vigenere` in both runs, Nycode `pretrain-shard-corruption`. The report's verdict is inconclusive against both: it reads a loss as inferior only when the whole interval lies below −3 pp, and the upper end against Claude Code is −2.5 pp.
- **Cost:** per task Nycode spent US$ 2.13, Claude Code US$ 2.69 and Pi Agent US$ 1.93; no paired interval was computed for cost per task, so no difference is claimed there. Per solved task none is shown. Cost is what each agent reported.
- **Round conditions:** with 20 tasks the report rates each agent's accuracy as too imprecise for its 90%-certainty standard, so this is a reading, not a ranking. The machine was powered off for 3.5 hours during the first wave; the 5 runs in progress then were redone from scratch, and their earlier spend is in no number. Nycode's Harbor installer failed on the one task whose image ships curl 7.68 (`wdm-design`, an option that needs curl 7.71); it was fixed between the two waves, before any result was read, and that cell was redone ([record](docs/bench/opus-tb41-2026-12-20.md), "Desvios"). Whether Claude Code's installer brought a compiler into these task containers, as in the Sonnet round, was not measured.

### `main` baseline

<!-- bench:base -->
- **Current `main` baseline (2026-12-15, Nycode 2.1.0, `a0eb32b`):** 432 of 444 runs pass; mean per-task pass rate 97.0% (90% interval 94.4% to 99.0%, task bootstrap) on 42 tasks, US$ 12.68 in total. It estimates accuracy on this fixed task set, not general accuracy. 6 tasks were re-measured by later pull requests. The `bench-pr` gate compares every pull request against it.
<!-- /bench:base -->

The suite's only external part is S2. Its 4 Terminal-Bench 2.0 task files match the official `laude-institute/terminal-bench-2` commit `69671fba` byte for byte. Notes: [docs/bench/baseline-main-2026-12-15.md](docs/bench/baseline-main-2026-12-15.md).

### Latest `bench-pr` round

The gate passes a pull request when accuracy is not worse than `main` and cost is at most 25% higher; see [docs/bench/RUNBOOK.md](docs/bench/RUNBOOK.md). Ratios in the table below are paired against the `main` baseline. After a PASS, `bench-pr` commits the round to the pull request itself (`docs/bench/rounds/`, this table and the baseline above), so the merge carries current data. A functional pull request also runs an integrity guard with Claude Opus 5.5 on 8 of the Opus suite's 20 tasks (Nycode only, 1 run each, US$ 15 cap by default): it fails on a provider configuration error (HTTP 400, a refused `thinking` or `effort`), a harness error with spend, or mass time-outs against the Opus baseline; accuracy there is only reported ([ADR-0058](docs/ADR.md)).

<!-- bench:rounds -->
| PR | Head | Date | Verdict | Accuracy vs base (interval) | Cost vs base | Turns vs base | Look | Runs live / reused | Spend |
|---|---|---|---|---|---|---|---|---|---|
| #679 | `9b42905` | 2026-12-25 | PASS | +1.1 to +6.5 pp (90%) | 1.099x | 1.00x | 3 | 194 / 0 | US$ 5.27 |
<!-- /bench:rounds -->

### Limits

- **Scope:** two models (Claude Sonnet 5.5 everywhere, Claude Opus 5.5 in the Opus suite), each at effort medium, one machine and mostly Python tasks. 38 of the 42 tasks are this project's own.
- **Saturation:** S4 and S5 are close to saturated, so the gate separates cost and turns better than accuracy.
- **Wall-clock time** is not gated, because it depends on API and machine load.

### Reproduce

The runner is in [`bench/`](bench/), and its arms (`nycode`, `cc-vanilla`, `pi-vanilla`) are in [`bench/arms.toml`](bench/arms.toml). Real rounds spend model tokens, are capped by `--budget-usd` and need the credentials described in the [runbook](docs/bench/RUNBOOK.md). The commands below are dry runs and spend nothing:

```bash
python3 bench/run.py run --arm nycode --tier baseline --model claude-sonnet-5-5 --budget-usd 40 --dry-run  # the 42 tasks
python3 bench/run.py run --arm nycode --tier hard --model claude-sonnet-5-5 --budget-usd 40 --dry-run      # the harder suite
python3 bench/run.py sota run --suite sota_tb41_opus --arms nycode,cc-vanilla,pi-vanilla --model claude-opus-5-5 --effort medium --k 2 --budget-usd 250 --dry-run  # the Opus suite (the cap is per call)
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
- `completion-gate`: Asks for a check before ending a turn that edited code; in a headless run, a requirements check before the final answer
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
