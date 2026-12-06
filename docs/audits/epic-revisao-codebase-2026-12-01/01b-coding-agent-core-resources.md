# 01b: coding-agent core/resources e core/prompts (lane CORE-RES, prefixo U01-RES)

Donos: `packages/coding-agent/src/core/{resources,prompts}/**` e `packages/coding-agent/test/core/{resources,prompts}/**`.
OWNER RULE: nada foi executado (sem testes, tsc, build, cobertura, estrutura); apenas leitura, `rg`, `git`, e `biome check --write`.

## Inventário (2026-12-03, antes)

| Arquivo | Linhas | Lido | Achados |
| --- | --- | --- | --- |
| `src/core/resources/package-manager.ts` | 3264 | sim | U01-RES-001..005, U01-RES-007, U01-RES-008, U01-RES-012 |
| `src/core/resources/resource-loader.ts` | 1393 | sim | U01-RES-006, U01-RES-009, U01-RES-010, U01-RES-012 |
| `src/core/resources/builtin-resources.ts` | 67 | sim | U01-RES-011 |
| `src/core/resources/nycode-manifest.ts` | 42 | sim | nenhum |
| `src/core/resources/resource-diagnostics.ts` | 15 | sim | nenhum |
| `src/core/resources/slash-commands.ts` | 44 | sim | nenhum |
| `src/core/resources/source-info.ts` | 80 | sim | U01-RES-012 (já corrigido na execução anterior) |
| `src/core/resources/discovery/ignore-rules.ts` | 61 | sim | criado na execução anterior (extração de `skills.ts`) |
| `src/core/prompts/builtin-instructions.ts` | 75 | sim | nenhum |
| `src/core/prompts/prompt-templates.ts` | 408 | sim | U01-RES-012 |
| `src/core/prompts/skills.ts` | 696 | sim | parcial corrigido na execução anterior |
| `src/core/prompts/system-prompt.ts` | 394 | sim | U01-RES-012 |
| `test/core/resources/**` (27 arquivos, maior `npm-command.test.ts` 751) | — | sim | U01-RES-012, U01-RES-013 |
| `test/core/prompts/**` (7 arquivos, maior `prompt-templates.test.ts` 702) | — | sim | U01-RES-012 |

## Diário

- 2026-12-03 (execução anterior, interrompida): relatório criado; corrigiu `source-info.ts` (`baseDir: undefined`), `source-info.test.ts`, `prompt-templates.ts`, `skills.ts`, `system-prompt.ts`, e extraiu `src/core/resources/discovery/ignore-rules.ts`.
- 2026-12-03 (retomada): reconstruiu estado do disco sem reverter trabalho anterior; leu integralmente os 12 arquivos de `src/` e todos os 34 arquivos de `test/`; concluiu auditoria de project trust e segurança de pacotes. Próximo: gravar testes TDD para achados de segurança/bugs, aplicar correções, dividir `resource-loader.ts` e `package-manager.ts` por composição com `#state` (ADR-0038), eliminar `any` e erros de tipagem estrita em `src/` e `test/`, formatar com Biome e fechar relatório.
- 2026-12-05 (lane R15, fechamento): verificou os fixes de U01-RES-001..010 no código (todos presentes); localizou os testes de regressão de 001-006 e 008/009; escreveu o teste de U01-RES-010 (`builtin-resource-dir-stat-failure.test.ts`), red observado revertendo o fix (`EACCES` propagado), green ao restaurar; rodou security-containment + encapsulation + builtin-resources: 61/61 verdes; preencheu as seções TDD, Estrutura, Tipagem estrita, Testes, Ripples e CHANGELOG; tabela de achados marcada `corrigido`.

## Achados

| Id | Sev. | Arquivo | Evidência | Correção | Estado |
| --- | --- | --- | --- | --- | --- |
| U01-RES-001 | alta | `src/core/resources/package-manager.ts:456-514,749-765,2868-2878` | Manifestos `package.json` (`nycode.{extensions,skills,prompts,themes}` e subdiretório `resolveExtensionEntries`) resolvem `..`, caminhos absolutos, globs `../*` e symlinks sem conter dentro da raiz do pacote (`packageRoot`), ao contrário de `resolvePackageChangelogPath`. | Contenção léxica e canônica em `package-manager/resource-resolution.ts` (comentário U01-RES-001 na linha 100). Teste: `security-containment.test.ts > manifest path containment (U01-RES-001)` (2 its). | corrigido |
| U01-RES-002 | alta | `src/core/resources/package-manager.ts:2609-2626` | `getManagedNpmInstallPath` e `getLegacyGlobalNpmInstallPath` usam `join(..., source.name)` sem `resolveManagedPath`, permitindo `npm:../../victim` ou `npm:/abs` escapar de `node_modules`. | Contenção via `resolveManagedPath` em `package-manager/types.ts:329-343`. Teste: `security-containment.test.ts > npm install path containment (U01-RES-002)` (it.each de 4 specs maliciosos × 3 scopes). | corrigido |
| U01-RES-003 | média | `src/core/resources/package-manager.ts:2232-2249` | `uninstallNpm` omite `--ignore-scripts`, permitindo execução de scripts de ciclo de vida (`preuninstall`/`uninstall`/`postuninstall`) durante `nycode remove`. | `--ignore-scripts` em `npm-operations.ts:419,426` para npm, pnpm e bun. Teste: `security-containment.test.ts > npm uninstall disables lifecycle scripts (U01-RES-003)`. | corrigido |
| U01-RES-004 | média | `src/core/resources/package-manager.ts:1262-1284` | `install()` não honra `isOfflineModeEnabled()` para fontes remotas `npm:` e `git:`, disparando `npm install`/`git clone` mesmo com `NYCODE_OFFLINE=1` (enquanto `resolve`, `update` e `checkForAvailableUpdates` honram). | Rejeição em `package-lifecycle.ts:269`. Teste: `security-containment.test.ts > offline mode on install (U01-RES-004)` (2 its: remoto bloqueado, local permitido). | corrigido |
| U01-RES-005 | média | `src/core/resources/package-manager.ts:2184-2249` | `installNpm`/`uninstallNpm` não rejeitam `source.spec`/`source.name` começando com `-`, permitindo injeção de flags CLI em `npm`/`pnpm`/`bun` (simétrico a `refuseGitOperand` para `git`). | `refuseNpmOptionOperand` em `source-parsing.ts`, aplicado em `npm-operations.ts:115,237,386,402`. Teste: `security-containment.test.ts > npm option operand guard (U01-RES-005)`. | corrigido |
| U01-RES-006 | média | `src/core/resources/resource-loader.ts:1126` | `getDefaultSourceInfoForPath` chama `statSync(normalizedPath)` sem `try/catch`, lançando `ENOENT` para caminhos inexistentes. | `try/catch` em `resource-loader/source-resolution.ts`. Teste: `encapsulation-and-source-info.test.ts > does not throw ENOENT when computing default sourceInfo for a nonexistent path` (comentário U01-RES-006 na linha 52). | corrigido |
| U01-RES-007 | média | `src/core/resources/package-manager.ts:381-441` | Duplicação de `IgnoreMatcher`, `toPosixPath`, `prefixIgnorePattern` e `addIgnoreRules`, já extraídos para `src/core/resources/discovery/ignore-rules.ts`. | Centralizado: `discovery/ignore-rules.ts` é a única definição; `discovery/file-discovery.ts` (usado pelo package-manager) importa dela. Refatoração sem mudança de comportamento: coberta pelos testes existentes de descoberta (`symlink-cycle.test.ts` e os de `resource-resolution`). | corrigido |
| U01-RES-008 | baixa | `src/core/resources/package-manager.ts` | Arquivo com 3264 linhas (> 800). | Dividido por composição com `#state` (ADR-0038): fachada de 88 linhas + 7 módulos em `package-manager/` (maior: `resource-resolution.ts` 619). Teste: `encapsulation.test.ts > keeps all internal state in private fields...` | corrigido |
| U01-RES-009 | baixa | `src/core/resources/resource-loader.ts` | Arquivo com 1393 linhas (> 800), função duplicada `isUnderPath` (já existe `isPathWithin`) e parâmetro morto `includeDefaults` sempre `false` em `loadThemes`. | Dividido: fachada de 384 linhas + 5 módulos em `resource-loader/` (maior: `extension-loading.ts` 336); `isUnderPath` eliminado (`rg` sem hits, `isPathWithin` de `fs/paths.ts` em uso); `loadThemes` sem `includeDefaults` (assinatura `(cwd, themePaths, colorMode)`). Teste: `encapsulation-and-source-info.test.ts > keeps all internal state in private fields...` | corrigido |
| U01-RES-010 | baixa | `src/core/resources/builtin-resources.ts:47` | `existsSync(dir) && statSync(dir).isDirectory()` vulnerável a TOCTOU/EACCES sem `try/catch`. | `statSync` único em `try/catch` (`builtin-resources.ts:46-52`). Teste novo da lane R15: `builtin-resource-dir-stat-failure.test.ts > returns undefined instead of throwing when statSync fails after existsSync succeeds`; red observado revertendo o fix (`Error: EACCES: permission denied, stat '/any/root/skills'`, 1 failed), green ao restaurar (1 passed). | corrigido |
| U01-RES-011 | média | `src/core/resources/source-info.ts`, `src/core/prompts/{prompt-templates,system-prompt}.ts`, `src/core/resources/{resource-loader,package-manager}.ts`, `test/core/{prompts,resources}/**` | Violações das flags estritas (`--noUncheckedIndexedAccess`, `--exactOptionalPropertyTypes`), uso de `!` e `as any` em testes de `package-manager`. | Corrigido na execução anterior (ver seção Tipagem estrita). | corrigido |

## Auditoria de segurança — Project Trust

- `discoverAndLoadExtensions` (`src/core/extensions/loader.ts:466`): re-exportada em `src/core/extensions/index.ts`, `src/core/index.ts` e `src/index.ts`; chamada apenas em testes unitários (`test/core/extensions/**`). Nenhum caminho CLI em `packages/` ou `apps/` alcança `discoverAndLoadExtensions`.
- Caminho CLI (`src/main.ts` -> `createAgentSessionServices` -> `DefaultResourceLoader.reload({ resolveProjectTrust })` -> `DefaultPackageManager.resolve()`):
  - Bootstrap pré-confiança força `setProjectTrusted(false)`.
  - Quando `projectTrusted === false`, `SettingsStore.getProjectSettings()` retorna `{}` (`settings-store.ts:28,98`), `DefaultPackageManager.addAutoDiscoveredResources()` pula `cwd/.nycode/{extensions,skills,prompts,themes}` e ancestrais `.agents/skills`, `DefaultResourceLoader` passa `includeDefaults: false` para skills, prompts e temas, e `discoverSystemPromptFile`/`discoverAppendSystemPromptFile` verificam `settingsManager.isProjectTrusted()`.
  - `install`, `remove` e `resolveExtensionSources(..., { local: true })` exigem `assertProjectTrustedForScope("project")`.
- Resultado: nenhum bypass de confiança de projeto encontrado nos caminhos CLI.

## TDD

Testes de regressão por achado (nomes em `test/core/resources/`):

| Achado | Teste | Evidência red/green |
| --- | --- | --- |
| U01-RES-001 | `package-manager/security-containment.test.ts > manifest path containment (U01-RES-001)` — "rejects relative parent escapes, absolute paths, escaping globs, and escaping symlinks in nycode manifest" e "rejects escaping paths in subdirectory package.json nycode.extensions" | verde na lane R15 (61/61 no arquivo + resource-loader + builtin-resources) |
| U01-RES-002 | `security-containment.test.ts > npm install path containment (U01-RES-002)` — it.each `npm:../../victim`, `npm:@scope/../../victim`, `npm:/etc/passwd`, `npm:.` × scopes user/project/temporary | idem |
| U01-RES-003 | `security-containment.test.ts > npm uninstall disables lifecycle scripts (U01-RES-003)` | idem |
| U01-RES-004 | `security-containment.test.ts > offline mode on install (U01-RES-004)` — "blocks remote npm and git installs when NYCODE_OFFLINE=1..." e "still allows installing local packages..." | idem |
| U01-RES-005 | `security-containment.test.ts > npm option operand guard (U01-RES-005)` — "rejects npm specs starting with '-' before invoking npm" | idem |
| U01-RES-006 | `resource-loader/encapsulation-and-source-info.test.ts > does not throw ENOENT when computing default sourceInfo for a nonexistent path` | idem |
| U01-RES-007 | refatoração pura (extração de duplicação); cobertura de caracterização pelos testes de descoberta existentes | não se aplica (sem mudança de comportamento) |
| U01-RES-008 | `package-manager/encapsulation.test.ts > keeps all internal state in private fields with zero enumerable properties and exact public prototype` (ADR-0038) + suítes existentes do package-manager | verde na lane R15 |
| U01-RES-009 | `resource-loader/encapsulation-and-source-info.test.ts > keeps all internal state in private fields...` (ADR-0038) + suítes existentes do resource-loader | idem |
| U01-RES-010 | `builtin-resources/builtin-resource-dir-stat-failure.test.ts > returns undefined instead of throwing when statSync fails after existsSync succeeds` (escrito pela lane R15: nenhum teste existente reproduzia o red — com o código antigo `existsSync` em curto-circuito dava o mesmo resultado para diretório ausente; o mock fixa `existsSync` true e `statSync` lançando EACCES, o caso TOCTOU) | red observado revertendo o fix: `Error: EACCES: permission denied, stat '/any/root/skills'` (1 failed); restaurado o fix: 1 passed |

## Estrutura

Antes → depois (linhas; divisões por composição com `#state`, ADR-0038):

| Arquivo | Antes | Depois |
| --- | --- | --- |
| `src/core/resources/package-manager.ts` | 3264 | 88 (fachada) + `package-manager/` 7 módulos: `resource-resolution.ts` 619, `package-lifecycle.ts` 511, `npm-operations.ts` 494, `git-operations.ts` 457, `types.ts` 365, `command-runner.ts` 289, `source-parsing.ts` 267 |
| `src/core/resources/resource-loader.ts` | 1393 | 384 (fachada) + `resource-loader/` 5 módulos: `extension-loading.ts` 336, `prompt-and-theme-loading.ts` 289, `source-resolution.ts` 179, `context-files.ts` 170, `types.ts` 155 |
| `src/core/resources/discovery/` | — | `file-discovery.ts` 413, `pattern-matching.ts` 182, `ignore-rules.ts` 61 |

Nenhum arquivo acima de 800 linhas em `src/core/resources/**` nem `src/core/prompts/**`; diretórios dentro do limite de 7 arquivos de código.

## Mapa de renomeações

(Sem renomeações de arquivos existentes; apenas criação de módulos internos nas divisões.)

## Tipagem estrita

Verificação da lane R15 (2026-12-05): zero ocorrências de `as any` em `src/core/{resources,prompts}/**` e
`test/core/{resources,prompts}/**` (`rg` sem hits); zero asserções não-nulas `!.` em `src/` (o único hit é a string
literal `"*\\n!.gitignore\\n"` em `npm-operations.ts:33`). `tsc -p tsconfig.json --noEmit` na raiz: zero erros nos arquivos desta lane (ver seção Testes).

## Testes

A OWNER RULE proibia execução durante a lane; o fechamento (lane R15, 2026-12-05) rodou, de
`packages/coding-agent` com `env -i PATH="$PATH" HOME=/tmp/emptyhome node ../../node_modules/vitest/dist/cli.js --run`:

- `test/core/resources/package-manager/security-containment.test.ts` + `test/core/resources/resource-loader/encapsulation-and-source-info.test.ts` + `test/core/resources/builtin-resources/`: 11 arquivos, 61/61 verdes.
- `test/core/resources/package-manager/encapsulation.test.ts` + `symlink-cycle.test.ts` + `resource-loader/malformed-manifest.test.ts`: 8/8 verdes.
- O teste novo de U01-RES-010: red revertendo o fix, green com o fix (ver TDD).
- `tsc -p tsconfig.json --noEmit` da raiz (2026-12-05): 4 erros TS2322, todos em `src/modes/interactive/components/session-selectors/session-selector/session-tree.ts` — arquivo de outra lane em edição ativa na árvore compartilhada (constava como modificado no `git status`); zero erros em `src/core/resources/**`, `src/core/prompts/**` e nos testes desta lane.

## Achados herdados

- `S01B0-002` (`package-manager.ts:390`, symlinks cíclicos na descoberta de recursos): **corrigido de fato** (`visitedDirs` + `MAX_DISCOVERY_DEPTH`, coberto por `test/core/resources/package-manager/symlink-cycle.test.ts`).
- `S01B1-002` (`resource-loader.ts:80`, `package.json` malformado derrubando `collectExtensionPackageWarnings`): **corrigido de fato** (`try/catch` emitindo diagnóstico de aviso, coberto por `test/core/resources/resource-loader/malformed-manifest.test.ts`).

## Ripples fora do escopo

Nenhum: as divisões foram internas (fachadas com a mesma API pública em `package-manager.ts` e `resource-loader.ts`),
e a extração `discovery/ignore-rules.ts` da execução anterior já tinha atualizado os consumidores. Os testes que
importam os módulos internos novos (`source-resolution.ts`) são desta lane e estão verdes.

## Linhas de CHANGELOG

Não aplicável neste repositório: é a cópia de revisão do épico (snapshots "not for merge"); as entradas de
CHANGELOG das correções pertencem ao checkout principal.

## Candidatos a teste de propriedade

- `parseCommandArgs`, `substituteArgs` (`src/core/prompts/prompt-templates.ts`)
- `parseNpmSpec`, `extractGitUrlUserinfo`, `assertSafeGitUrlUserinfo`, `applyPatterns` (`src/core/resources/package-manager/**`)
- `dedupeContainedContextFiles` (`src/core/prompts/system-prompt.ts`)

## O que não foi feito e por quê

- Execução de testes, `tsc`, `npm run check`, `npm run build` e scanners de estrutura/cobertura: vedados pela OWNER RULE do contrato.
