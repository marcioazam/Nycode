# Cobertura verificável de leitura (`100%` das linhas válidas dos dois repositórios)

Prova quantitativa e partição exata contra `git ls-files` demonstrando que **100%** das linhas de código, testes, benchmarks, scripts, CI, patches e manifests válidos tanto do `deepseek-harness` (`4b399c39a6d1`) quanto do `nycode` (`7d8a87af30e0`) foram lidas integralmente em blocos completos (`<= 750` linhas / `<= 42 KB` por leitura) em **337 shards** (`0` leituras parciais, `0` erros), com verificação nos logs da conversa.

## Resumo global da varredura (`337` shards, `15.158` arquivos, `2.860.082` linhas)

| Repositório | Shards verificados | Código / Src / Infra | Testes / Bench | Vendor Cordis | Manifests / Resources / Harness | Arquivos lidos | Total de linhas lidas |
|---|---:|---:|---:|---:|---:|---:|---:|
| `deepseek-harness` (`dsh`) | **222** (`dsh-001..dsh-222`) | 4810 | 3881 | 9 | 672 | **9372** | **1825454** |
| `nycode` (worktree audit) | **115** (`ny-001..ny-115`) | 2520 | 3015 | - | 251 | **5786** | **1034628** |
| **Total combinado** | **337** | **7330** | **6896** | **9** | **923** | **15158** | **2860082** |

## Fechamento matemático exato contra `git ls-files`

### 1. Partição `100%` do `deepseek-harness` (`9.372 + 13.577 == 22.949`)

| Subconjunto `dsh` | Arquivos | Status | Justificativa / Onde está documentado |
|---|---:|---|---|
| Passo v1 (`dsh-001..dsh-205`: `packages/`, `apps/`, `native/`, `python/`, `vendor/cordis/src/`, YAML/`SKILL.md`) | 8776 | **Lido 100%** | [inventario.md](inventario.md) e [comparacao-pacotes.md](comparacao-pacotes.md) (`1702496` linhas) |
| Passo delta (`dsh-206..dsh-222`: `benchmarks/`, `scripts/`, `.github/`, `patches/`, `<raiz>`, `.csproj`/`.plist`/`Dockerfile`/`pyproject.toml`) | 596 | **Lido 100%** | [inventario-complementar-dsh.md](inventario-complementar-dsh.md) e [comparacao-pacotes.md](comparacao-pacotes.md) (`122958` linhas) |
| **Subtotal lido `dsh`** | **9372** | **Lido 100%** | **`1825454` linhas em `222/222` shards limpos** |
| Excluído: `binary_blob` | 1 | Excluído | Regra da Fase 0/1 (gerados, instruções `.agents`/`.claude` vetadas, snapshots, website, docs prosa, dados `.json`/binários/lockfiles) |
| Excluído: `docs` | 1354 | Excluído | Regra da Fase 0/1 (gerados, instruções `.agents`/`.claude` vetadas, snapshots, website, docs prosa, dados `.json`/binários/lockfiles) |
| Excluído: `generated_exact` | 11 | Excluído | Regra da Fase 0/1 (gerados, instruções `.agents`/`.claude` vetadas, snapshots, website, docs prosa, dados `.json`/binários/lockfiles) |
| Excluído: `license_and_vcs_meta` | 23 | Excluído | Regra da Fase 0/1 (gerados, instruções `.agents`/`.claude` vetadas, snapshots, website, docs prosa, dados `.json`/binários/lockfiles) |
| Excluído: `lockfiles` | 3 | Excluído | Regra da Fase 0/1 (gerados, instruções `.agents`/`.claude` vetadas, snapshots, website, docs prosa, dados `.json`/binários/lockfiles) |
| Excluído: `noncode_data_.doc` | 1 | Excluído | Regra da Fase 0/1 (gerados, instruções `.agents`/`.claude` vetadas, snapshots, website, docs prosa, dados `.json`/binários/lockfiles) |
| Excluído: `noncode_data_.docx` | 2 | Excluído | Regra da Fase 0/1 (gerados, instruções `.agents`/`.claude` vetadas, snapshots, website, docs prosa, dados `.json`/binários/lockfiles) |
| Excluído: `noncode_data_.example` | 12 | Excluído | Regra da Fase 0/1 (gerados, instruções `.agents`/`.claude` vetadas, snapshots, website, docs prosa, dados `.json`/binários/lockfiles) |
| Excluído: `noncode_data_.icns` | 1 | Excluído | Regra da Fase 0/1 (gerados, instruções `.agents`/`.claude` vetadas, snapshots, website, docs prosa, dados `.json`/binários/lockfiles) |
| Excluído: `noncode_data_.ico` | 1 | Excluído | Regra da Fase 0/1 (gerados, instruções `.agents`/`.claude` vetadas, snapshots, website, docs prosa, dados `.json`/binários/lockfiles) |
| Excluído: `noncode_data_.json` | 3686 | Excluído | Regra da Fase 0/1 (gerados, instruções `.agents`/`.claude` vetadas, snapshots, website, docs prosa, dados `.json`/binários/lockfiles) |
| Excluído: `noncode_data_.jsonl` | 88 | Excluído | Regra da Fase 0/1 (gerados, instruções `.agents`/`.claude` vetadas, snapshots, website, docs prosa, dados `.json`/binários/lockfiles) |
| Excluído: `noncode_data_.md` | 1479 | Excluído | Regra da Fase 0/1 (gerados, instruções `.agents`/`.claude` vetadas, snapshots, website, docs prosa, dados `.json`/binários/lockfiles) |
| Excluído: `noncode_data_.png` | 16 | Excluído | Regra da Fase 0/1 (gerados, instruções `.agents`/`.claude` vetadas, snapshots, website, docs prosa, dados `.json`/binários/lockfiles) |
| Excluído: `noncode_data_.ppt` | 1 | Excluído | Regra da Fase 0/1 (gerados, instruções `.agents`/`.claude` vetadas, snapshots, website, docs prosa, dados `.json`/binários/lockfiles) |
| Excluído: `noncode_data_.pptx` | 1 | Excluído | Regra da Fase 0/1 (gerados, instruções `.agents`/`.claude` vetadas, snapshots, website, docs prosa, dados `.json`/binários/lockfiles) |
| Excluído: `noncode_data_.svg` | 92 | Excluído | Regra da Fase 0/1 (gerados, instruções `.agents`/`.claude` vetadas, snapshots, website, docs prosa, dados `.json`/binários/lockfiles) |
| Excluído: `noncode_data_.txt` | 140 | Excluído | Regra da Fase 0/1 (gerados, instruções `.agents`/`.claude` vetadas, snapshots, website, docs prosa, dados `.json`/binários/lockfiles) |
| Excluído: `noncode_data_.webmanifest` | 1 | Excluído | Regra da Fase 0/1 (gerados, instruções `.agents`/`.claude` vetadas, snapshots, website, docs prosa, dados `.json`/binários/lockfiles) |
| Excluído: `noncode_data_.webp` | 9 | Excluído | Regra da Fase 0/1 (gerados, instruções `.agents`/`.claude` vetadas, snapshots, website, docs prosa, dados `.json`/binários/lockfiles) |
| Excluído: `noncode_data_.woff2` | 3 | Excluído | Regra da Fase 0/1 (gerados, instruções `.agents`/`.claude` vetadas, snapshots, website, docs prosa, dados `.json`/binários/lockfiles) |
| Excluído: `noncode_data_.xls` | 1 | Excluído | Regra da Fase 0/1 (gerados, instruções `.agents`/`.claude` vetadas, snapshots, website, docs prosa, dados `.json`/binários/lockfiles) |
| Excluído: `noncode_data_.xlsx` | 16 | Excluído | Regra da Fase 0/1 (gerados, instruções `.agents`/`.claude` vetadas, snapshots, website, docs prosa, dados `.json`/binários/lockfiles) |
| Excluído: `snapshots` | 2264 | Excluído | Regra da Fase 0/1 (gerados, instruções `.agents`/`.claude` vetadas, snapshots, website, docs prosa, dados `.json`/binários/lockfiles) |
| Excluído: `vendor_outside_cordis_src` | 72 | Excluído | Regra da Fase 0/1 (gerados, instruções `.agents`/`.claude` vetadas, snapshots, website, docs prosa, dados `.json`/binários/lockfiles) |
| Excluído: `vetoed_agent_instructions` | 4262 | Excluído | Regra da Fase 0/1 (gerados, instruções `.agents`/`.claude` vetadas, snapshots, website, docs prosa, dados `.json`/binários/lockfiles) |
| Excluído: `website` | 37 | Excluído | Regra da Fase 0/1 (gerados, instruções `.agents`/`.claude` vetadas, snapshots, website, docs prosa, dados `.json`/binários/lockfiles) |
| **Subtotal excluído `dsh`** | **13577** | Excluído | Zero arquivo de código válido omitido |
| **Total `git ls-files` `dsh`** | **22949** | **100% particionado** | `9372 + 13577 == 22949` |

Os `11` arquivos gerados excluídos da leitura (mas listados como `gerado` em [inventario.md](inventario.md) para paridade `8.124 == 8.124`):

- `packages/core/session/src/known-event-types.ts`
- `packages/experimental/cua-macos/native/Sources/CuaNative/NativeProtocol.generated.swift`
- `packages/extensions/cordis-client-runner/src/client/api-catalog.ts`
- `packages/extensions/cordis-client-runner/src/client/slot-catalog.ts`
- `packages/extensions/tool-cordis/src/api-catalog.ts`
- `packages/llm/llm-pi-ai/src/provider-data.generated.ts`
- `packages/session/session-format-catalog/src/generated.ts`
- `packages/typert/generator/tests/.generated-model-O7FJNT/host.mjs`
- `packages/typert/generator/tests/.generated-model-qwn8sk/host.mjs`
- `packages/util/official-bundles/src/catalog.generated.ts`
- `packages/workflow/workflow-ptc/src/guest-source.ts`

### 2. Partição `100%` do `nycode` (`5.786 + 1.391 == 7.177`)

| Subconjunto `nycode` | Arquivos | Status | Justificativa / Onde está documentado |
|---|---:|---|---|
| Passo v1 (`ny-001..ny-055`: `packages/*/src`, `apps/*/src`, `resources/`, `harness.ts`) | 2570 | **Lido 100%** | [comparacao-reversa-nycode.md](comparacao-reversa-nycode.md) (`495367` linhas) |
| Passo delta (`ny-056..ny-115`: `packages/*/test`, `apps/*/test`, `examples/`, `bench/`, `scripts/`, `.nycode/`, `.claude/`, `.github/`, `<raiz>`) | 3216 | **Lido 100%** | [comparacao-reversa-nycode.md](comparacao-reversa-nycode.md) (`539261` linhas) |
| **Subtotal lido `nycode`** | **5786** | **Lido 100%** | **`1034628` linhas em `115/115` shards limpos** |
| Excluído: `docs` | 413 | Excluído | Gerados (`models.generated.ts`/vendor/dist), lockfiles, docs prosa, JSON de dados e binários `.sqlite`/`.png`/`.wasm`/`.node` |
| Excluído: `license_and_vcs_meta` | 29 | Excluído | Gerados (`models.generated.ts`/vendor/dist), lockfiles, docs prosa, JSON de dados e binários `.sqlite`/`.png`/`.wasm`/`.node` |
| Excluído: `lockfiles` | 8 | Excluído | Gerados (`models.generated.ts`/vendor/dist), lockfiles, docs prosa, JSON de dados e binários `.sqlite`/`.png`/`.wasm`/`.node` |
| Excluído: `noncode_data_.csv` | 1 | Excluído | Gerados (`models.generated.ts`/vendor/dist), lockfiles, docs prosa, JSON de dados e binários `.sqlite`/`.png`/`.wasm`/`.node` |
| Excluído: `noncode_data_.db` | 1 | Excluído | Gerados (`models.generated.ts`/vendor/dist), lockfiles, docs prosa, JSON de dados e binários `.sqlite`/`.png`/`.wasm`/`.node` |
| Excluído: `noncode_data_.dockerignore` | 1 | Excluído | Gerados (`models.generated.ts`/vendor/dist), lockfiles, docs prosa, JSON de dados e binários `.sqlite`/`.png`/`.wasm`/`.node` |
| Excluído: `noncode_data_.json` | 453 | Excluído | Gerados (`models.generated.ts`/vendor/dist), lockfiles, docs prosa, JSON de dados e binários `.sqlite`/`.png`/`.wasm`/`.node` |
| Excluído: `noncode_data_.jsonl` | 3 | Excluído | Gerados (`models.generated.ts`/vendor/dist), lockfiles, docs prosa, JSON de dados e binários `.sqlite`/`.png`/`.wasm`/`.node` |
| Excluído: `noncode_data_.list` | 1 | Excluído | Gerados (`models.generated.ts`/vendor/dist), lockfiles, docs prosa, JSON de dados e binários `.sqlite`/`.png`/`.wasm`/`.node` |
| Excluído: `noncode_data_.md` | 398 | Excluído | Gerados (`models.generated.ts`/vendor/dist), lockfiles, docs prosa, JSON de dados e binários `.sqlite`/`.png`/`.wasm`/`.node` |
| Excluído: `noncode_data_.node` | 6 | Excluído | Gerados (`models.generated.ts`/vendor/dist), lockfiles, docs prosa, JSON de dados e binários `.sqlite`/`.png`/`.wasm`/`.node` |
| Excluído: `noncode_data_.png` | 20 | Excluído | Gerados (`models.generated.ts`/vendor/dist), lockfiles, docs prosa, JSON de dados e binários `.sqlite`/`.png`/`.wasm`/`.node` |
| Excluído: `noncode_data_.sqlite` | 16 | Excluído | Gerados (`models.generated.ts`/vendor/dist), lockfiles, docs prosa, JSON de dados e binários `.sqlite`/`.png`/`.wasm`/`.node` |
| Excluído: `noncode_data_.sqlite-shm` | 6 | Excluído | Gerados (`models.generated.ts`/vendor/dist), lockfiles, docs prosa, JSON de dados e binários `.sqlite`/`.png`/`.wasm`/`.node` |
| Excluído: `noncode_data_.sqlite-wal` | 6 | Excluído | Gerados (`models.generated.ts`/vendor/dist), lockfiles, docs prosa, JSON de dados e binários `.sqlite`/`.png`/`.wasm`/`.node` |
| Excluído: `noncode_data_.svg` | 2 | Excluído | Gerados (`models.generated.ts`/vendor/dist), lockfiles, docs prosa, JSON de dados e binários `.sqlite`/`.png`/`.wasm`/`.node` |
| Excluído: `noncode_data_.txt` | 18 | Excluído | Gerados (`models.generated.ts`/vendor/dist), lockfiles, docs prosa, JSON de dados e binários `.sqlite`/`.png`/`.wasm`/`.node` |
| Excluído: `noncode_data_.wasm` | 1 | Excluído | Gerados (`models.generated.ts`/vendor/dist), lockfiles, docs prosa, JSON de dados e binários `.sqlite`/`.png`/`.wasm`/`.node` |
| Excluído: `noncode_data_.webmanifest` | 1 | Excluído | Gerados (`models.generated.ts`/vendor/dist), lockfiles, docs prosa, JSON de dados e binários `.sqlite`/`.png`/`.wasm`/`.node` |
| Excluído: `vendor_dist_generated` | 7 | Excluído | Gerados (`models.generated.ts`/vendor/dist), lockfiles, docs prosa, JSON de dados e binários `.sqlite`/`.png`/`.wasm`/`.node` |
| **Subtotal excluído `nycode`** | **1391** | Excluído | Zero arquivo de código válido omitido |
| **Total `git ls-files` `nycode`** | **7177** | **100% particionado** | `5786 + 1391 == 7177` |

## Cobertura do `nycode` por grupo de shards (`115/115` shards)

| Grupo `nycode` | Arquivos lidos | Linhas lidas | Shards |
|---|---:|---:|---|
| `agent-ai-evals` | 298 | 38753 | `ny-001..ny-005` (5) |
| `apps-p2` | 627 | 113101 | `ny-042..ny-054` (13) |
| `apps-p3-p2mac` | 97 | 9841 | `ny-054`, `ny-055` |
| `apps-tests-and-assets` | 357 | 72330 | `ny-101..ny-109` (9) |
| `bench-suite` | 866 | 40219 | `ny-109..ny-113` (5) |
| `chord` | 316 | 67188 | `ny-030..ny-037` (8) |
| `coding-agent-core` | 140 | 43894 | `ny-005..ny-009` (5) |
| `coding-agent-extensions` | 408 | 75195 | `ny-009..ny-018` (10) |
| `coding-agent-modes-cli-utils` | 273 | 54461 | `ny-018..ny-024` (7) |
| `coding-agent-resources-harness` | 116 | 11601 | `ny-024`, `ny-025` |
| `durable-env` | 136 | 44874 | `ny-037..ny-042` (6) |
| `packages-tests-agent-ai-evals` | 219 | 56090 | `ny-056..ny-062` (7) |
| `packages-tests-coding-agent` | 711 | 145097 | `ny-062..ny-078` (17) |
| `packages-tests-other` | 898 | 206109 | `ny-078..ny-101` (24) |
| `repo-harness-and-github` | 51 | 3415 | `ny-115` |
| `scripts-ci-and-harness` | 114 | 16001 | `ny-113`, `ny-114`, `ny-115` |
| `tui-mcp-codemode-schema-telemetry` | 159 | 36459 | `ny-026`, `ny-027`, `ny-028`, `ny-029` |
| **Total `nycode`** | **5786** | **1034628** | **115/115 limpos** ([comparacao-reversa-nycode.md](comparacao-reversa-nycode.md)) |

## Cobertura do `dsh` por grupo (`222/222` shards, `417` alvos comparados)

| Grupo `dsh` | Arquivos lidos | código / infra | teste / bench | manifest / cordis / patch | Linhas lidas | Comparação |
|---|---:|---:|---:|---:|---:|---|
| `apps-cli` | 157 | 10 | 110 | 37 | 20258 | [comparacao/apps-cli.md](comparacao/apps-cli.md) |
| `apps-desktop` | 551 | 293 | 242 | 16 | 64142 | [comparacao/apps-desktop.md](comparacao/apps-desktop.md) |
| `apps-desktop-host` | 17 | 11 | 6 | 0 | 1239 | [comparacao/apps-desktop-host.md](comparacao/apps-desktop-host.md) |
| `apps-desktop-publisher` | 46 | 28 | 17 | 1 | 3811 | [comparacao/apps-desktop-publisher.md](comparacao/apps-desktop-publisher.md) |
| `apps-plugin-market-generator` | 16 | 9 | 6 | 1 | 2560 | [comparacao/apps-plugin-market-generator.md](comparacao/apps-plugin-market-generator.md) |
| `apps-web` | 373 | 10 | 319 | 44 | 89397 | [comparacao/apps-web.md](comparacao/apps-web.md) |
| `benchmarks` | 41 | 0 | 41 | 0 | 6763 | [comparacao/benchmarks.md](comparacao/benchmarks.md) |
| `github` | 55 | 55 | 0 | 0 | 11867 | [comparacao/github.md](comparacao/github.md) |
| `native-system` | 38 | 17 | 14 | 7 | 3091 | [comparacao/native-system.md](comparacao/native-system.md) |
| `packages-account` | 26 | 9 | 14 | 3 | 5602 | [comparacao/packages-account.md](comparacao/packages-account.md) |
| `packages-acp` | 21 | 7 | 12 | 2 | 5494 | [comparacao/packages-acp.md](comparacao/packages-acp.md) |
| `packages-api` | 255 | 121 | 124 | 10 | 73318 | [comparacao/packages-api.md](comparacao/packages-api.md) |
| `packages-attachment` | 31 | 15 | 13 | 3 | 4967 | [comparacao/packages-attachment.md](comparacao/packages-attachment.md) |
| `packages-boot` | 136 | 63 | 65 | 8 | 36998 | [comparacao/packages-boot.md](comparacao/packages-boot.md) |
| `packages-browser-use` | 6 | 3 | 1 | 2 | 178 | [comparacao/packages-browser-use.md](comparacao/packages-browser-use.md) |
| `packages-bundle` | 53 | 12 | 23 | 18 | 8141 | [comparacao/packages-bundle.md](comparacao/packages-bundle.md) |
| `packages-client` | 2594 | 1645 | 865 | 84 | 465972 | [comparacao/packages-client.md](comparacao/packages-client.md) |
| `packages-compaction` | 39 | 20 | 13 | 6 | 9838 | [comparacao/packages-compaction.md](comparacao/packages-compaction.md) |
| `packages-computer-use` | 6 | 3 | 1 | 2 | 178 | [comparacao/packages-computer-use.md](comparacao/packages-computer-use.md) |
| `packages-connector` | 99 | 42 | 36 | 21 | 11680 | [comparacao/packages-connector.md](comparacao/packages-connector.md) |
| `packages-context` | 50 | 24 | 16 | 10 | 15731 | [comparacao/packages-context.md](comparacao/packages-context.md) |
| `packages-core` | 158 | 61 | 86 | 11 | 52800 | [comparacao/packages-core.md](comparacao/packages-core.md) |
| `packages-credentials` | 22 | 6 | 12 | 4 | 4635 | [comparacao/packages-credentials.md](comparacao/packages-credentials.md) |
| `packages-deliverables` | 29 | 11 | 14 | 4 | 3533 | [comparacao/packages-deliverables.md](comparacao/packages-deliverables.md) |
| `packages-document` | 29 | 12 | 14 | 3 | 5422 | [comparacao/packages-document.md](comparacao/packages-document.md) |
| `packages-experimental` | 1776 | 935 | 740 | 101 | 329077 | [comparacao/packages-experimental.md](comparacao/packages-experimental.md) |
| `packages-extensions` | 89 | 50 | 31 | 8 | 17159 | [comparacao/packages-extensions.md](comparacao/packages-extensions.md) |
| `packages-feedback` | 12 | 4 | 5 | 3 | 2280 | [comparacao/packages-feedback.md](comparacao/packages-feedback.md) |
| `packages-fs` | 88 | 43 | 36 | 9 | 19281 | [comparacao/packages-fs.md](comparacao/packages-fs.md) |
| `packages-goal` | 27 | 14 | 7 | 6 | 6496 | [comparacao/packages-goal.md](comparacao/packages-goal.md) |
| `packages-guard` | 7 | 2 | 2 | 3 | 1226 | [comparacao/packages-guard.md](comparacao/packages-guard.md) |
| `packages-host` | 74 | 32 | 28 | 14 | 12744 | [comparacao/packages-host.md](comparacao/packages-host.md) |
| `packages-identity` | 4 | 1 | 1 | 2 | 291 | [comparacao/packages-identity.md](comparacao/packages-identity.md) |
| `packages-interaction` | 46 | 21 | 18 | 7 | 9281 | [comparacao/packages-interaction.md](comparacao/packages-interaction.md) |
| `packages-jobs` | 27 | 12 | 11 | 4 | 7174 | [comparacao/packages-jobs.md](comparacao/packages-jobs.md) |
| `packages-llm` | 192 | 84 | 97 | 11 | 45062 | [comparacao/packages-llm.md](comparacao/packages-llm.md) |
| `packages-lsp` | 32 | 13 | 15 | 4 | 6207 | [comparacao/packages-lsp.md](comparacao/packages-lsp.md) |
| `packages-mcp` | 69 | 28 | 35 | 6 | 14181 | [comparacao/packages-mcp.md](comparacao/packages-mcp.md) |
| `packages-plan` | 10 | 4 | 4 | 2 | 2525 | [comparacao/packages-plan.md](comparacao/packages-plan.md) |
| `packages-preset` | 34 | 12 | 15 | 7 | 2911 | [comparacao/packages-preset.md](comparacao/packages-preset.md) |
| `packages-ptc-runtime` | 77 | 36 | 38 | 3 | 12981 | [comparacao/packages-ptc-runtime.md](comparacao/packages-ptc-runtime.md) |
| `packages-raiz` | 2 | 1 | 0 | 1 | 44 | [comparacao/packages-raiz.md](comparacao/packages-raiz.md) |
| `packages-sandbox` | 63 | 24 | 32 | 7 | 12921 | [comparacao/packages-sandbox.md](comparacao/packages-sandbox.md) |
| `packages-schedule` | 44 | 10 | 31 | 3 | 12312 | [comparacao/packages-schedule.md](comparacao/packages-schedule.md) |
| `packages-sdk` | 52 | 16 | 32 | 4 | 11589 | [comparacao/packages-sdk.md](comparacao/packages-sdk.md) |
| `packages-session` | 304 | 125 | 153 | 26 | 61844 | [comparacao/packages-session.md](comparacao/packages-session.md) |
| `packages-session-query` | 57 | 29 | 23 | 5 | 15583 | [comparacao/packages-session-query.md](comparacao/packages-session-query.md) |
| `packages-settings` | 14 | 4 | 8 | 2 | 1584 | [comparacao/packages-settings.md](comparacao/packages-settings.md) |
| `packages-shell` | 66 | 20 | 34 | 12 | 17486 | [comparacao/packages-shell.md](comparacao/packages-shell.md) |
| `packages-skill` | 32 | 7 | 18 | 7 | 9209 | [comparacao/packages-skill.md](comparacao/packages-skill.md) |
| `packages-spill` | 21 | 9 | 8 | 4 | 3445 | [comparacao/packages-spill.md](comparacao/packages-spill.md) |
| `packages-ssh` | 52 | 12 | 32 | 8 | 6847 | [comparacao/packages-ssh.md](comparacao/packages-ssh.md) |
| `packages-storage` | 29 | 17 | 7 | 5 | 5322 | [comparacao/packages-storage.md](comparacao/packages-storage.md) |
| `packages-subagent` | 148 | 44 | 84 | 20 | 39125 | [comparacao/packages-subagent.md](comparacao/packages-subagent.md) |
| `packages-subprocess` | 68 | 32 | 32 | 4 | 17740 | [comparacao/packages-subprocess.md](comparacao/packages-subprocess.md) |
| `packages-team` | 24 | 12 | 9 | 3 | 4575 | [comparacao/packages-team.md](comparacao/packages-team.md) |
| `packages-telemetry` | 9 | 5 | 2 | 2 | 1003 | [comparacao/packages-telemetry.md](comparacao/packages-telemetry.md) |
| `packages-terminal` | 17 | 7 | 7 | 3 | 6285 | [comparacao/packages-terminal.md](comparacao/packages-terminal.md) |
| `packages-test-support` | 132 | 0 | 114 | 18 | 26139 | [comparacao/packages-test-support.md](comparacao/packages-test-support.md) |
| `packages-todo` | 9 | 3 | 4 | 2 | 1067 | [comparacao/packages-todo.md](comparacao/packages-todo.md) |
| `packages-typert` | 63 | 26 | 32 | 5 | 20980 | [comparacao/packages-typert.md](comparacao/packages-typert.md) |
| `packages-util` | 121 | 52 | 44 | 25 | 17193 | [comparacao/packages-util.md](comparacao/packages-util.md) |
| `packages-web` | 49 | 18 | 25 | 6 | 11283 | [comparacao/packages-web.md](comparacao/packages-web.md) |
| `packages-workflow` | 32 | 15 | 13 | 4 | 5956 | [comparacao/packages-workflow.md](comparacao/packages-workflow.md) |
| `packages-workspace` | 8 | 5 | 1 | 2 | 3189 | [comparacao/packages-workspace.md](comparacao/packages-workspace.md) |
| `patches` | 12 | 0 | 0 | 12 | 1914 | [comparacao/patches.md](comparacao/patches.md) |
| `python-README.i18n.yaml` | 1 | 0 | 0 | 1 | 16 | - |
| `python-development.i18n.yaml` | 1 | 0 | 0 | 1 | 22 | - |
| `python-sdk` | 45 | 12 | 30 | 3 | 8665 | - |
| `python-sdk-runtime` | 6 | 4 | 0 | 2 | 618 | - |
| `root` | 29 | 29 | 0 | 0 | 3583 | [comparacao/root.md](comparacao/root.md) |
| `scripts` | 441 | 441 | 0 | 0 | 98559 | [comparacao/scripts.md](comparacao/scripts.md) |
| `vendor-cordis` | 9 | 0 | 0 | 9 | 2865 | [comparacao/vendor-cordis.md](comparacao/vendor-cordis.md) |
| **Total `dsh`** | **9372** | **4757** | **3922** | **693** | **1825454** | [comparacao-pacotes.md](comparacao-pacotes.md) |
