# Comparação reversa `nycode` -> `dsh`: `repo-harness-and-github`

- **Escopo no `nycode`**: `.nycode/`, `.claude/`, `.github/`, `.husky/` e `<raiz>` — **51** arquivos (**3415** linhas) nesta página (de **51** arquivos / **3415** linhas no subsistema).
- **Contraparte no `dsh`**: `.github/*`, `lefthook.yml`, `<raiz>` (`.agents/`/`.claude/` vetados no `dsh`).
- **Síntese arquitetural**: `nycode` vence em supply-chain (`100%` SHA-pinning 40 hex, `permissions: {}`, `harden-runner`, proibição de `pull_request_target`, atestação SLSA OIDC, `erasableSyntaxOnly: true` e Husky leve).

| Arquivo `nycode` | LOC | Contraparte `dsh` | Papel verificado (símbolos e linhas) |
|---|---:|---|---|
| `.github/DISCUSSION_TEMPLATE/ideas.yml` | 20 | `.github/*` | GitHub Discussion form template for feature ideas. |
| `.github/DISCUSSION_TEMPLATE/q-a.yml` | 21 | `.github/*` | GitHub Discussion form template for Q&A support questions. |
| `.github/ISSUE_TEMPLATE/bug.yml` | 70 | `.github/*` | GitHub Issue form template for structured bug reports. |
| `.github/ISSUE_TEMPLATE/config.yml` | 8 | `.github/ISSUE_TEMPLATE/config.yml`, `github/workflows` | GitHub issue chooser routing questions and private security advisories. |
| `.github/ISSUE_TEMPLATE/feature_request.yml` | 35 | `.github/*` | GitHub Issue form template for feature requests and cost impact. |
| `.github/VULNERABILITY_REPORT.yml` | 50 | `.github/*` | GitHub private security vulnerability report form template. |
| `.github/codeql/codeql-config.yml` | 3 | `.github/*` | CodeQL config ignoring `apps/p3/docs/archive/**` static mockups. |
| `.github/dependabot.yml` | 51 | `.github/dependabot.yml`, `github/workflows` | Weekly Dependabot config for Actions and minor/patch npm updates. |
| `.github/release.yml` | 17 | `.github/*` | GitHub Release auto-generated changelog categories by PR label. |
| `.github/workflows/ci-security.yml` | 64 | `github/workflows` | Egress-hardened GitHub Actions workflow (`ci-security`L16-L64) installing hash-verified Python/binary scanners (`actionlint`,`gitleaks`,`trufflehog`,`osv-scanner`,`shellcheck`) and running`scripts/ci/run-security.sh`. |
| `.github/workflows/ci-static.yml` | 104 | `github/workflows` | Egress-hardened GitHub Actions workflow running `ci-static`(`scripts/ci/run-static.sh`L16-L64) and informational Python mutation testing`ci-mutation`(`run-static.sh mutation` L68-L104). |
| `.github/workflows/ci.yml` | 161 | `.github/workflows/ci-master.yml`, `.github/workflows/ci.yml` (+7) | Primary CI workflow running cacheless Node 22 `build-check`with changelog gates (L21-L73), 4-shard matrix`test`(`coding-agent`,`durable`,`chord`,`other`, L75-L136), and`mcp-conformance` (L137-L161). |
| `.github/workflows/codeql.yml` | 50 | `.github/*` | Buildless CodeQL SAST workflow (`analyze`matrix for`python`,`javascript-typescript`,`actions`, L22-L50) running on`main`, PRs, and weekly cron. |
| `.github/workflows/dependency-review.yml` | 41 | `github/workflows` | Egress-hardened PR workflow (`dependency-review`L13-L41) running`actions/dependency-review-action` failing on high-severity advisories. |
| `.github/workflows/instruction-budget.yml` | 38 | `.github/*` | Egress-hardened CI workflow (`instruction-budget`L17-L38) running`scripts/ci/instruction_budget.py`to gate always-loaded prompt growth unless labeled`budget-increase`. |
| `.github/workflows/merge-policy.yml` | 43 | `.github/issue-management/lifecycle.mjs`, `github/workflows` (+2) | Post-push `main`audit workflow (`merge-policy`L16-L43) running`scripts/ci/merge-policy/merge-policy.sh`against`registro-privado-works/adaptador-legado` and opening an issue on non-upstream merge commits. |
| `.github/workflows/npm-audit.yml` | 55 | `.github/*` | Daily scheduled supply-chain workflow (`audit`L15-L55) running`scripts/npm-audit.mjs`,`npm audit signatures --omit=dev`, and recursive`osv-scanner` failing on CVSS &gt;= 7 or unscored groups. |
| `.github/workflows/publish.yml` | 293 | `.github/workflows/build-exe-for-python-sdk.yml`, `github/workflows` (+7) | Tag release workflow (`build`L29-L119, 3-OS`smoke`L121-L205,`release`L207-L293) building offline-hydrated source and 6 Bun binaries, running`smoke-test-codemode-binary.mjs`, signing SLSA provenance via`actions/attest`, and publishing the GitHub Release. |
| `.github/workflows/scorecard.yml` | 45 | `.github/*` | OpenSSF Scorecard workflow (`analysis` L19-L45) scanning git objects with LFS disabled and uploading SARIF results to GitHub code scanning. |
| `.github/zizmor.yml` | 6 | `.github/*` | Zizmor policy enforcing hash-pinned GitHub Actions (`unpinned-uses`). |
| `.gitleaks.toml` | 51 | `root/toolchain` (`package.json` / `tsconfig*.json` / `vitest*.ts`) | Gitleaks config extending default rules with narrow test-fixture allowlists. |
| `.gitleaksignore` | 27 | `root/toolchain` (`package.json` / `tsconfig*.json` / `vitest*.ts`) | Gitleaks fingerprint ignore list for historical benign test tokens. |
| `.husky/pre-commit` | 73 | `lefthook.yml`, `root/toolchain` (+3) | Husky pre-commit hook running `check-lockfile-commit.mjs`(L6-L9), staged`check-leaks.sh`(L12-L19),`npm run check`(L23-L27), conditional`apps/p2`check (L31-L45) and`check:browser-smoke` (L47-L64), and restaging formatted files (L67-L71). |
| `.leak-allow` | 73 | `root/toolchain` (`package.json` / `tsconfig*.json` / `vitest*.ts`) | Path-and-regex allowlist of benign public identifiers for `scripts/check-leaks.sh`. |
| `.npmrc` | 3 | `pnpm-workspace.yaml`, `root/toolchain` | npm config enforcing exact versions and two-day minimum release age. |
| `.nycode/extensions/import-repro.ts` | 365 | `exclusivo do nycode` (skills/agents do repo) | Nycode extension (`default`export L293-L365) registering`/ir`to import sessions from gists, share/issue/`.jsonl`URLs, or`.html`/`.jsonl`files (`parseRef`L60-L88,`decodeExportedHtml`L106-L128,`fetchGistSession`L273-L291), rewrite CI/cross-OS cwds (`rewriteSessionCwd` L208-L230), and switch sessions. |
| `.nycode/extensions/prompt-url-widget.ts` | 270 | `exclusivo do nycode` (skills/agents do repo) | Nycode extension (`promptUrlWidgetExtension`L172-L270) detecting PR, issue, and security advisory prompts (`extractPromptMatch`L42-L59), fetching metadata via`gh`or draft frontmatter (`fetchGhMetadata`L138-L160), and updating a clickable TUI`prompt-url` widget and session title. |
| `.nycode/extensions/redraws.ts` | 24 | `exclusivo do nycode` (skills/agents do repo) | Nycode extension (`default`export L10-L24) registering`/tui`to inspect`tui.fullRedraws`via`ctx.ui.custom` and notify TUI full-redraw count. |
| `.nycode/extensions/tps.ts` | 47 | `exclusivo do nycode` (skills/agents do repo) | Nycode extension (`default`export L10-L47) subscribing to`agent_start`/`agent_end`to compute wall-clock throughput and notify output tok/s plus input/cache token totals (`isAssistantMessage` L4-L8). |
| `.nycode/prompts/cl.md` | 54 | `exclusivo do nycode` (skills/agents do repo) | Prompt template `/cl`for auditing package`[Unreleased]` changelogs before release. |
| `.nycode/prompts/deslop.md` | 67 | `exclusivo do nycode` (skills/agents do repo) | Prompt template `/deslop` for post-workpackage code simplification with approval gates. |
| `.nycode/prompts/dup.md` | 18 | `exclusivo do nycode` (skills/agents do repo) | Prompt template `/dup` for finding duplicate GitHub issues and PRs. |
| `.nycode/prompts/is.md` | 28 | `exclusivo do nycode` (skills/agents do repo) | Prompt template `/is` for independent GitHub issue root-cause analysis. |
| `.nycode/prompts/pr.md` | 37 | `exclusivo do nycode` (skills/agents do repo) | Prompt template `/pr` for branchless GitHub PR code review. |
| `.nycode/prompts/sa.md` | 163 | `exclusivo do nycode` (skills/agents do repo) | Prompt template `/sa`defining the`gh api` workflow, CVSS review, YAML frontmatter markdown draft format, and PATCH/CVE application rules for GitHub security advisories (L18-L163). |
| `.nycode/prompts/wr.md` | 41 | `exclusivo do nycode` (skills/agents do repo) | Prompt template `/wr` for changelog, final comment, commit, push, close. |
| `.nycode/skills/add-llm-provider.md` | 56 | `exclusivo do nycode` (skills/agents do repo) | Skill checklist for adding new LLM providers to `packages/ai`. |
| `.nycode/skills/github-work.md` | 21 | `exclusivo do nycode` (skills/agents do repo) | Skill routing GitHub issue and PR workflows to `.nycode/prompts/`. |
| `.nycode/skills/interactive-testing.md` | 19 | `exclusivo do nycode` (skills/agents do repo) | Skill guide for testing `nycode`interactive TUI mode inside`tmux`. |
| `.nycode/skills/p2-ui.md` | 122 | `exclusivo do nycode` (skills/agents do repo) | Skill guide covering `apps/p2`web UI building blocks, CSS tokens, route layer back-navigation, mobile input rules, plugin`ToolActivities`, and CDP browser tests (L10-L122). |
| `.nycode/skills/release.md` | 82 | `exclusivo do nycode` (skills/agents do repo) | Skill runbook for lockstep `nycode`release preparation, local Node/Bun smoke tests,`release/*` PR + tag flow, SLSA attestation verification, and recovery (L10-L82). |
| `.pre-commit-config.yaml` | 29 | `root/toolchain` (`package.json` / `tsconfig*.json` / `vitest*.ts`) | Pre-commit hook pins for `ruff`,`shellcheck`,`shfmt`,`actionlint`, and`gitleaks`. |
| `biome.json` | 46 | `.oxlintrc.json`, `.oxlintrc.staged.json` (+2) | Root Biome linter, tab formatter, includes, and GritQL plugin config. |
| `nycode-test.bat` | 14 | `root/toolchain` (`package.json` / `tsconfig*.json` / `vitest*.ts`) | Windows batch wrapper delegating CLI test execution to `nycode-test.ps1` (L4-L14). |
| `nycode-test.ps1` | 68 | `root/toolchain` (`package.json` / `tsconfig*.json` / `vitest*.ts`) | PowerShell launcher running `packages/coding-agent/src/cli.ts`from source via`source-resolver.ts`(`--import`L62-L68) with optional`--no-env` provider API key scrubbing (L15-L59). |
| `nycode-test.sh` | 85 | `root/toolchain` (`package.json` / `tsconfig*.json` / `vitest*.ts`) | Bash launcher running `packages/coding-agent/src/cli.ts`from source via`source-resolver.ts`(`--import`L84-L85) with optional`--no-env` scrubbing of 61 provider/cloud credential env vars (L17-L81). |
| `package.json` | 73 | `patches/dependencies`, `package.json` (+5) | Root monorepo manifest defining workspaces, topological build/check/test/release scripts, and pinned devDependencies (L5-L72). |
| `test.sh` | 87 | `root/toolchain`, `scripts/ci-and-checks` (+3) | Hermetic test runner (`cleanup`L16-L36,`test_env`L40-L85) provisioning an ownership-marked temp`HOME`/cache and running`env -i ... npm test` without ambient credentials (L87). |
| `tsconfig.base.json` | 23 | `tsconfig.base.client.json`, `tsconfig.base.json` (+2) | Shared TypeScript ES2024/Node16 base config enabling `strict`and`erasableSyntaxOnly`. |
| `tsconfig.json` | 78 | `tsconfig.client.json`, `tsconfig.host.json` (+4) | Root `noEmit`TypeScript config mapping`@nycode/*` workspace source paths (L7-L77). |
| `vitest.base.ts` | 96 | `vitest.shared.ts`, `root/toolchain` (+3) | Shared Vitest base config exporting `workspaceSourcePaths`(L4-L43) and`resolve.alias`regex rules (`default`export L45-L96) mapping`@nycode/*`imports directly to`.ts` sources. |
