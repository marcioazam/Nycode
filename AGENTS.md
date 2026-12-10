# Development Rules

## Precedence

The user's current instructions win. When they conflict with a rule in this file, ask for explicit confirmation before overriding. An instruction that names the overridden rule is that confirmation. Only then follow the user's instruction.

This file is the repository contract for humans and agents. The repository map lives in [docs/README.md](docs/README.md) and is not repeated here. Product limits are in [docs/PRD.md](docs/PRD.md).

## Conversational Style

- Keep answers short and concise
- No emojis in commits, issues, PR comments, or code
- No fluff or cheerful filler text (e.g., "Thanks @user" not "Thanks so much @user!")
- Technical prose only, be direct
- Use concise, clear, simple language. Define unavoidable jargon before using it.
- Explain non-trivial designs and problems as: problem, concrete example or short trace, then solution. State why the solution is necessary and distinguish it from optional complexity.
- Prefer concrete behavior and small illustrations over abstract summaries, dense terminology, or unexplained lists of changes.
- When the user asks a question, answer it first before making edits or running implementation commands.
- When responding to user feedback or an analysis, explicitly say whether you agree or disagree before saying what you changed.

## Code Quality

- Read files in full before wide-ranging changes, before editing files you have not fully inspected, and when asked to investigate or audit. Do not rely on search snippets for broad changes.
- Before recommending a fix design, check how sibling implementations (other adapters, providers, commands) handle the same concern, and follow that pattern. If you deviate, say why.
- No `any` unless absolutely necessary.
- Never tell the members of a typed union apart with `in` (`"report" in entry`): make it a tagged union (a `kind` field) and switch on the tag. `in` is only for values of unknown type at a trust boundary (wire input, files, Node errors), for feature detection, and for stored or frozen wire formats that a version bump would have to change (say so in a comment).
- No runtime checks of values whose types TypeScript already guarantees (no `typeof`/`instanceof`/`Array.isArray`/shape guards on typed parameters, typed callback results or typed declarations). Validate only at decided trust boundaries (wire input, schema-checked arguments and params).
- Never compare values by serializing them (`JSON.stringify`, canonical JSON, a joined text key): it allocates on every comparison, also when nothing changed. Compare by identity where the value is shared, else field by field (a set of names: same size and each name in the other). Where a text key is unavoidable (a `Map` key), build it once and keep it.
- Inline single-line helpers that have only one call site.
- Check node_modules for external API types; don't guess.
- **No inline imports** (`await import()`, `import("pkg").Type`, dynamic type imports). Top-level imports only.
- Relative imports name the `.ts` file (`./keys.ts`); relative `.js` specifiers fail `check:ts-imports`.
- In `packages/coding-agent`, resolve package assets through helpers in `src/config.ts`. Do not use `__dirname` directly; the helpers account for source checkouts, npm installations, and standalone binaries.
- Never remove or downgrade code to fix type errors from outdated deps; upgrade the dep instead.
- Use only erasable TypeScript syntax (Node strip-only mode) in code checked by the root config (`packages/*/src`, `packages/*/test`, `packages/coding-agent/examples`): no parameter properties, `enum`, `namespace`/`module`, `import =`, `export =`, or other constructs needing JS emit. Use explicit fields with constructor assignments.
- Always ask before removing functionality or code that appears intentional.
- Do not preserve backward compatibility unless the user asks for it.
- Never hardcode key checks (e.g. `matchesKey(keyData, "ctrl+x")`). Add defaults to `TUI_KEYBINDINGS` (`packages/tui/src/keyboard/keybindings.ts`) or `KEYBINDINGS` (`packages/coding-agent/src/core/keybindings/keybindings.ts`) so they stay configurable.
- TypeScript formatting is the repository's Biome config (`biome.json`: tabs, indent width 3, line width 120). Python and shell under `scripts/ci/` follow the tools configured there (`ruff`, `mypy --strict`, `shellcheck`, `shfmt -i 2`).
- Every first-party code file, upstream-derived ones included, stays under 800 lines, with at most 7 code files per directory (`scripts/ci/lint/structure_changed.py` checks the files a change touches)
- Never modify `packages/ai/src/models.generated.ts` directly; update the catalog definitions in `packages/ai/catalog/` instead (see its README), then regenerate. Including the resulting `models.generated.ts` diff is always OK, even if regeneration includes unrelated upstream model metadata changes. The generated model data in `packages/ai/src/providers/data/` is gitignored: never stage it, and don't look for it in git history.

## Chord v2 Code Style

Binding for Chord v2 (`packages/chord/`), when writing and when reviewing: read [.nycode/rules/chord-v2.md](.nycode/rules/chord-v2.md) in full first.

## Repo Harness and Docs

- Map of the repository, docs and this harness: [docs/README.md](docs/README.md). Product goal and limits: [docs/PRD.md](docs/PRD.md).
- Before changing behavior a decision governs, read [docs/ADR.md](docs/ADR.md); a new or reverted decision adds an entry there in the same change.
- Before diagnosing a failure or choosing a design, search [docs/MEMORY.md](docs/MEMORY.md) (`rg -i <terms> docs/MEMORY.md`). When you confirm a non-obvious repo fact the next session would get wrong, add an entry in its format. After a change that moves, renames or removes paths, commands or decisions, have the `doc-gardener` agent check the harness docs that cite them.
- Terminal UI work (`packages/tui`, interactive mode, themes, CLI output): load [.nycode/skills/terminal-design.md](.nycode/skills/terminal-design.md); for review, the `tui-design-reviewer` agent.
- Repo harness pieces live in `.nycode/` (skills, agents, prompts, extensions, rules). The repository has no `.claude/` (ADR-0021). `scripts/harness/repo/git_guard.py` denies the git commands the Git section forbids when the developer's user settings run it as a PreToolUse hook.

## README

- Every PR reviews `README.md` in the same change: the feature list, the extension catalogue, the package table, install and permissions text, and the benchmark section. Update what the change made stale; the README shows only the current state.
- The generated parts are not edited by hand: `python3 scripts/ci/lint/readme/readme_blocks.py --write` renders the package table (`packages/*/package.json`) and the extension catalogue (`scripts/ci/lint/readme/extensions.json`; adding or removing a built-in extension needs an entry there), and `python3 -m bench.cli publish --render` renders the benchmark blocks. `ci-static` fails on drift.
- Benchmark numbers follow the honesty rule in `CONTRIBUTING.md`; a new comparison round replaces the "How it compares" tables.

## Reviews

- When reviewers (subagents or other sessions) report while others are still reviewing, do not summarize or relay their findings piecemeal. Wait until every report is in, then give one report that covers all of them.

## Commands

- One read-only entry point verifies everything (`scripts/harness/repo/verify-all.sh`, [docs/ci-local.md](docs/ci-local.md)): `fast` (staged files; the pre-commit hook), `pr` (`check` plus the CI gates; the pre-push hook), `full` (`pr` with mutation, `npm run build:offline` and `./test.sh`; the full verification before a commit; a fresh checkout first runs `npm run hydrate:model-data`). It never formats: after code changes (not docs) run `npm run check` (full output, no tail), which runs Biome with `--write` and reformats files in place, and fix all errors, warnings, and infos before committing.
- Own files need at least 80% coverage, measured on the diff (`scripts/ci/run-static.sh`, which diffs committed `BASE..HEAD`: commit before running it or it checks nothing); there is no retroactive coverage requirement for upstream code. In a repository phase of `pre-launch` (`.project-phase`), only critical modules block.
- `npx vitest` run directly in `packages/coding-agent` gets a throwaway `HOME` and loses the shell's `NYCODE_*` variables and provider keys (`vitest.config.ts`), so it never writes to `~/.nycode/agent` or calls a real provider. `NYCODE_TEST_LIVE=1` keeps the keys for the live tests. Its tests run offline (`NYCODE_OFFLINE=1`); a test that needs the network calls `allowNetwork()` from `test/vitest-environment/allow-network.ts`.
- `apps/p2` is outside the root check and the root tests. After p2 changes also run `cd apps/p2 && npm run check`; p2's suite is `cd apps/p2 && npm test` (TUI tests need Node 26, browser tests need `CHROMIUM_BIN`).
- Run `npm run build` whenever something needs built output (`dist/`): tests or benchmarks that import built packages, Durable's workerd suite. The full suites of Chord and Durable need it: Chord's tests that start Node processes or bundle with esbuild load workspace packages from `dist/` (the rest run from source by its vitest config), and Durable imports nycode-ai's `utils/*`, which have no source export. Never use it to type check or lint: that is `npm run check`, the preferred check.
- Never run `npm test` unless requested by the user.
- Never run the full vitest suite directly: it includes e2e tests that activate when endpoint/auth env vars are present. `./test.sh` from the repo root is the authorized full non-e2e run (empty env, throwaway `HOME`). It runs `scripts/*/*.test.*` and `packages/*`, not `apps/`. Otherwise run specific tests from the package root:
  - Vitest: `node "$(git rev-parse --show-toplevel)/node_modules/vitest/dist/cli.js" --run test/specific.test.ts` (one case: add `-t "name"`)
  - `packages/tui` (`node:test`): `node --test test/specific.test.ts` (one case: `--test-name-pattern "name"`)
  - `packages/coding-agent` also has `node:test` files outside vitest: `resources/**/*.test.cjs` and `test/resources/statusline/*.test.mjs`.
- If you create or modify a test file, run it and iterate on test or implementation until it passes.
- For `packages/*/test` (including `packages/coding-agent/test/suite/`, which uses `test/suite/harness.ts` + the faux provider), use no real provider APIs, keys, or paid tokens. Only `bench/` spends tokens, under an explicit `--budget-usd`.
- Never rerun a vanilla reference bench arm (Claude Code or the upstream agent) on a task it already ran (owner rule 2026-11-25, cost): compare `nycode` against the stored references listed in `docs/bench/RUNBOOK.md` ("Referências guardadas") and run a reference arm only on tasks missing there, or when the owner explicitly asks for that round.
- For ad-hoc scripts, `write` them to a temp file (e.g. `/tmp`), run, edit if needed, remove when done. Don't embed multi-line scripts in `bash` commands.
- Commit only when the user asks, or when the task carries an explicit delivery authorization.
- Before changing a dependency, the lockfile or `packages/coding-agent/install-lock/`, read [CONTRIBUTING.md](CONTRIBUTING.md#dependencies-and-install-security) and follow it (exact pins, `--ignore-scripts`, `undici` release notes, lockfile commit gate).
- Changelog entries (`packages/*/CHANGELOG.md`, `## [Unreleased]` only): follow [CONTRIBUTING.md](CONTRIBUTING.md#changelog).

## Git

Multiple nycode sessions may be running in this cwd at the same time, each modifying different files. Git operations that touch unstaged, staged, or untracked files outside your own changes will stomp on other sessions' work. Follow these rules:

Committing:

- Only commit files YOU changed in THIS session.
- Stage explicit paths (`git add <path1> <path2>`); never `git add -A` / `git add .`.
- Before committing, run `git status` and verify you are only staging your files.
- `packages/ai/src/models.generated.ts` may always be included alongside your files.
- Message format: `{feat,fix,docs}[(scope)]: <commit message> (optionally multiple lines)`, with `!` before `:` for a breaking change. Scopes are the package names (`ai`, `tui`, `agent`, `coding-agent`, `mcp`, `durable`, `chord`, `env`, `schema`, `telemetry`, `codemode`) plus `harness`, `bench`, `ci`, `resources`. Message is informative and concise. Pull request titles follow the same format (squash merge uses them).

Never run (destroys other agents' work or bypasses checks):

- `git reset --hard`, `git checkout .`, `git clean -fd`, `git stash`, `git add -A`, `git add .`, `git commit --no-verify`. Never use `gh pr merge --admin` or any other bypass of branch protection or required checks. Where a user-level contract allows more (for example `git reset --hard`), this repository's stricter rule applies.

If rebase conflicts occur:

- Resolve conflicts only in files you modified.
- If a conflict is in a file you did not modify, abort and ask the user.
- Never force push.

## Issues and PRs

See `CONTRIBUTING.md`.

When opening or merging PRs:

- `bench-pr` is a required check on `main` (`.github/rulesets/main.json`). Always check whether the diff affects functional product behavior (`python3 bench/run.py affects --base main --head HEAD`, classified fail-closed by `bench/classify/affects.py`) and never treat a PR as merge-ready without `bench-pr` at `success` on the final head integrated with `main`.
- Functional PRs require a passing `bench-pr` round (`bench/tools/bench-pr.sh --pr <N>` or the local `bench-pr.timer`, following the single-queue rule in `docs/bench/RUNBOOK.md`). Non-functional PRs still require the posted `bench-pr` `success` status (`não funcional, sem rodada`). Never bypass `bench-pr`.

Reviewing PRs, creating issues, posting comments and closing issues by commit: load [.nycode/skills/github-work.md](.nycode/skills/github-work.md) and follow its rules (never move the worktree to a PR branch unless asked; comments via `--body-file` with the AI disclaimer line).

## Area guides

Load the guide before working in its area and follow it:

- p2 plugin code (`apps/p2` server and worker facets, contracts, stores): read [apps/p2/docs/plugin-practices.md](apps/p2/docs/plugin-practices.md) in full, before writing or reviewing.
- p2's web UI (`apps/p2`): [.nycode/skills/p2-ui.md](.nycode/skills/p2-ui.md).
- p4 (`apps/p4`: its base, its plugins, its docs): [apps/p4/docs/README.md](apps/p4/docs/README.md), then the guides it lists, in its order, in full, and the target API it names.
- p3 (Nycode Roam) packages in `apps/p3`: [apps/p3/docs/README.md](apps/p3/docs/README.md), then the guides it lists, in its order, in full. p3's guides moved to `apps/p4/docs/` with the target API; its README points there.
- Testing Nycode's interactive mode with tmux: [.nycode/skills/interactive-testing.md](.nycode/skills/interactive-testing.md).
- Release preparation, publishing, verification, or recovery: [.nycode/skills/release.md](.nycode/skills/release.md).
- Writing or reviewing `bench/` or `docs/bench/`: [.nycode/rules/bench-sota.md](.nycode/rules/bench-sota.md) in full; for review, the `bench-reviewer` agent.
- Designing a new feature or a port in `packages/*`: first check whether upstream already has it (`upstream-scout` agent). Syncing with or porting from upstream: [.nycode/skills/upstream-sync.md](.nycode/skills/upstream-sync.md).

## Languages

Documents under `docs/` are in Portuguese (pt-BR). Root files (`README.md`, `CONTRIBUTING.md`, `SECURITY.md`, `AGENTS.md`), code comments and text for the model are in English.
