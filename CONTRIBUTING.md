# Contributing to Nycode

This guide exists to save both sides time.

Nycode is in beta. The latest GitHub Release is the current beta.

## Philosophy

First things first: **Nycode's core is minimal**.

If your feature does not belong in the core, it should be an extension. PRs that bloat the core will likely be rejected.

Nycode's core exists to be minimal and to be extensible so that it can be influenced and manipulated by extensions.  Even hook points for extensions however should be well considered and discussed to avoid adding unmaintainable bloat and complex interactions.

The Nycode product ships a coding harness on top of that core. The harness is built from built-in extensions (`builtin:<name>`) and bundled resources, not from core changes: a built-in extension is still an extension, and the core changes only where a documented core change point requires it.

## The One Rule

**You must understand your code.** If you cannot explain what your changes do and how they interact with the rest of the system, your PR will be closed.

Using AI to write code is fine. Submitting AI-generated slop without understanding it is not.

If you use an agent, run it from the `nycode` root directory so it picks up `AGENTS.md` automatically. Your agent must follow the rules and guidelines in that file.

## Quality Bar For Issues

If you open an issue, you must use one of the two GitHub issue templates.

If you open an issue, keep it short, concrete, and worth reading.

- Keep it concise. If it does not fit on one screen, it is too long.
- Write in your own voice (do not use an LLM to generate text, if you must, follow up with a clearly AI labeled comment).
- State the bug or request clearly.
- Explain why it matters.
- If you want to implement the change yourself, say so.

If the issue is real and written well, a maintainer will triage it. Issues that do not meet this bar may be closed without a reply.

## Blocking

If you ignore this document twice, spam the tracker with agent-generated issues, or send a large volume of issues through automation, your GitHub account will be permanently blocked.

## Before Submitting a PR

Before submitting a PR:

```bash
bash scripts/harness/repo/verify-all.sh full
```

It must pass. It runs `npm run check` without rewriting files, the CI gates of `scripts/ci/local.sh` (with mutation), `npm run build:offline`, `./test.sh` and `npm run test:e2e`; `fast` and `pr` are the subsets the git hooks run ([docs/ci-local.md](docs/ci-local.md)). A fresh checkout runs `npm run hydrate:model-data` once first: the type check reads that gitignored model data.

Pull requests targeting `main` also require the `bench-pr` status check (`.github/rulesets/main.json`). Whenever a PR changes functional product behavior (classified fail-closed by `bench/classify/affects.py`), `bench-pr` must run and pass on the PR head integrated with `main` before merging; non-functional PRs still require the posted `bench-pr` status (without spending a benchmark round). See `docs/bench/RUNBOOK.md`.

Changelog rules are in [Changelog](#changelog). External contributors do not edit any `CHANGELOG.md`; the maintainer records the entry under `## [Unreleased]` when merging.

If you are adding a new provider to `packages/ai`, see `AGENTS.md` for required tests.

## Repository rules

- Never commit secrets, personal identifiers, sessions, `auth*.json`, `mcp.json` or `local.env`. The leak checks in `scripts/ci/` and the pre-commit hook must pass.
- The pre-commit hook (`.husky/pre-commit`) runs `scripts/harness/repo/verify-all.sh fast`: the lockfile policy, `scripts/check-leaks.sh --staged` and Biome on the staged files. The leak scan needs `gitleaks`, `rg` and `trufflehog` (downloaded on first use on Linux x86_64) and an identifiers file at `~/.config/nycode/identifiers`, or `NYCODE_IDENTIFIERS` pointing at one; the file may be empty, but without it the hook fails closed. The pre-push hook (`.husky/pre-push`) runs `verify-all.sh pr` and then `git lfs pre-push`.
- Third-party code enters in one of three ways: an exact-version dependency, an optional package pinned to a full commit SHA, or imported code recorded in `NOTICE` with its origin, commit and license. Never patch a third-party component at run time.
- Every shipped skill, agent, extension, hook, command or plugin has a class: `core`, `ui` or `optional`, listed in [`docs/specs/0005-core-scope.md`](docs/specs/0005-core-scope.md). `core` serves coding in any language, project type and domain, works with the shipped tools and the model provider alone (no specific MCP, SaaS, account or personal setup), is not a personal preference, and passed the cost x benefit rule against Claude Code and plain Nycode. Terminal-only pieces are `ui`; everything else is `optional` (kept out of the model's context by default) or stays out of the repository (narrow domains such as marketing, visual design or one cloud).
- Text for the model follows [`docs/specs/0006-instruction-format.md`](docs/specs/0006-instruction-format.md): Markdown for instructions and skills, an XML tag around pasted material (documents, logs, examples, inputs) with long material before the task, JSON only where code parses it, and no format migration without the gate.
- Code files created by Nycode stay within the size limits in [AGENTS.md](AGENTS.md).
- Claims in the README and in pull request descriptions follow the honesty rule: every number points to a measurement in this repository with its sample size and interval, and numbers about Nycode come only from a measurement of the `nycode` arm (until then the text says "measured as pre-migration Nycode on upstream 1.5.2"); a loss is written next to the win it offsets; an interval that crosses zero is "not shown", never a win; what was not measured is called unmeasured; a newer measurement replaces the old number.
- Every pull request reviews the README in the same change (rules in [AGENTS.md](AGENTS.md#readme)); its generated parts (package table, extension catalogue, benchmark blocks) are checked by `ci-static`.

## Dependencies and install security

- Treat npm dep and lockfile changes as reviewed code. Direct registry deps, including internal workspace deps, stay pinned to exact versions.
- When updating `undici`, you MUST read its changelog/release notes for the target version and evaluate whether any changes may affect functionality before applying the update.
- Hydrate/update locally with `npm install --ignore-scripts`; clean/CI-style with `npm ci --ignore-scripts`. Don't run lifecycle scripts unless the user asks.
- If dep metadata changes, refresh `package-lock.json` with `npm install --package-lock-only --ignore-scripts`.
- If `packages/coding-agent/install-lock/` needs regen, run `node scripts/package-artifacts/generate-coding-agent-install-lock.mjs` (verify with `--check` or `npm run check`). New deps with lifecycle scripts require review and an explicit allowlist entry in that script; never add one silently.
- Pre-commit blocks lockfile commits unless `NYCODE_ALLOW_LOCKFILE_CHANGE=1`. Don't bypass unless the user wants the lockfile change committed.

## Changelog

Location: `packages/*/CHANGELOG.md` (one per package). Maintainers and agents edit `## [Unreleased]`; external contributors do not (the maintainer records the entry on merge). There is no root `CHANGELOG.md`.

Sections under `## [Unreleased]`: `### Breaking Changes` (API changes requiring migration), `### Added`, `### Changed`, `### Fixed`, `### Removed`.

- All new entries go under `## [Unreleased]`. Read the full section first and append to existing subsections; never duplicate them.
- Released version sections (e.g. `## [0.12.2]`) are immutable; never modify them.
- Do not create changelog entries when the work targets a branch other than `main`.
- Internal (from issues): `Fixed foo bar ([#123](https://github.com/OWNER/REPO/issues/123))`
- External contributions: `Added feature X ([#456](https://github.com/OWNER/REPO/pull/456) by [@username](https://github.com/username))`

## Questions?

Open an issue using one of the templates.

## FAQ

### Why do some issues get no reply?

A reply is maintenance work too. Low-signal issues, unclear reports, duplicates, and issues that do not follow this guide may be closed without discussion. This keeps time available for reproducible bugs, thoughtful requests, and contributors who have done the work to make their report actionable.

### Why not let AI triage everything?

AI can help group duplicates, summarize reports, and spot missing information. It is not trusted to make final maintainer decisions. Polished AI-generated issues can still be wrong, misleading, or expensive to investigate. Human review remains the final gate.

### Is this hostile to contributors?

No. It is a guardrail against burnout and tracker spam. Short, concrete, reproducible issues are welcome. Thoughtful contributions are welcome. Automated slop, entitlement, and large volumes of low-effort reports are not.
