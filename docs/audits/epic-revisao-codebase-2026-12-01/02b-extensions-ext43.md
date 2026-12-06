# Relatório de revisão: célula EXT43 (`modes/interactive/{mode-ui,theme,send-now,session-sharing}/**`, `modes/interactive/*`)

- **Célula**: `EXT43` (prefixo `U02-EXT43`)
- **Estado**: fechamento integral pela lane R14 em 2026-12-05 — os 51 arquivos do escopo foram lidos na íntegra (a varredura dirigida anterior é substituída por esta revisão)

## Diário

- 2026-12-05 R14: inventário feito — 51 arquivos reais no escopo (o relatório anterior dizia 68; contagem por `git ls-files` no worktree; os caminhos não mudaram, a estimativa era a granel).
- 2026-12-05 R14: lidos na íntegra os pequenos de mode-ui (provider-auth, chrome-components, transcript-items, command-text, crash, display-text, interactive-mode-options), model-search, chat-viewport, tui-renderer, external-editor, theme-tokens, theme-schema, code-highlight, language-from-path, nycode-themes, theme-instance, color-resolution, terminal-colors, send-now (queues+index), session-sharing (3), theme-controller, method-types, extension-chrome, extension-dialogs, resources.
- 2026-12-05 R14: lidos na íntegra startup-info, input, interactive-mode, theme.ts, system-theme e os 7 JSONs de tema. Leitura completa: 51/51.
- 2026-12-05 R14: dois achados confirmados e corrigidos com TDD (U02-EXT43-001, U02-EXT43-002); três suspeitas investigadas e falsificadas (ver tabela). CHANGELOG do pacote atualizado. Verificação: vitest focado verde, biome limpo, tsc sem erros nos caminhos próprios.

## Inventário (por arquivo)

Caminhos relativos a `packages/coding-agent/src/modes/interactive/`.

| arquivo | linhas | lido | achados |
|---|---|---|---|
| mode-ui/provider-auth/anthropic-subscription.ts | 6 | sim | — |
| mode-ui/command-text/shell-word.ts | 7 | sim | U02-EXT43-001 |
| mode-ui/chrome-components/held-container.ts | 9 | sim | — |
| mode-ui/transcript-items/compaction-types.ts | 12 | sim | — |
| mode-ui/display-text/sanitize-display-text.ts | 17 | sim | — |
| mode-ui/chrome-components/built-in-header.ts | 22 | sim | — |
| mode-ui/transcript-items/render-items.ts | 22 | sim | — |
| mode-ui/transcript-items/bash-truncation.ts | 23 | sim | — |
| theme/instance/theme-instance.ts | 24 | sim | — |
| mode-ui/provider-auth/login-guidance.ts | 25 | sim | U02-EXT43-002 |
| theme/nycode-themes.ts | 29 | sim | — |
| mode-ui/chrome-components/expandable-text.ts | 31 | sim | — |
| mode-ui/chrome-components/editor-capabilities.ts | 32 | sim | — |
| session-sharing/flow-ui.ts | 32 | sim | — |
| mode-ui/crash/crash-diagnostics.ts | 37 | sim | — |
| mode-ui/interactive-mode-options.ts | 39 | sim | — |
| model-search.ts | 44 | sim | — |
| chat-viewport.ts | 46 | sim | — |
| mode-ui/provider-auth/login-provider-completion.ts | 48 | sim | — |
| mode-ui/transcript-items/reasoning-drops.ts | 51 | sim | — |
| model-catalog-refresh.ts | 51 | sim | — |
| mode-ui/command-text/resume-command.ts | 56 | sim | — |
| theme/mono.json | 62 | sim | — |
| theme/resolve/color-resolution.ts | 74 | sim | — |
| theme/highlight/language-from-path.ts | 77 | sim | — |
| theme/dark.json | 78 | sim | — |
| theme/light.json | 78 | sim | — |
| tui-renderer.ts | 82 | sim | — |
| theme/nycode-noite.json | 85 | sim | — |
| theme/tokyo-night.json | 89 | sim | — |
| theme/nycode-claro.json | 90 | sim | — |
| theme/nycode-escuro.json | 90 | sim | — |
| theme/terminal/terminal-colors.ts | 102 | sim | — |
| external-editor.ts | 110 | sim | — |
| theme/highlight/code-highlight.ts | 113 | sim | — |
| theme/theme-tokens.ts | 121 | sim | — |
| theme/theme-schema.ts | 146 | sim | — |
| send-now/queues.ts | 198 | sim | — |
| send-now/index.ts | 222 | sim | — |
| session-sharing/session-share.ts | 251 | sim | — |
| theme/theme-controller.ts | 255 | sim | — |
| session-sharing/bug-report.ts | 291 | sim | — |
| mode-ui/method-types.ts | 364 | sim | — |
| mode-ui/extension-chrome.ts | 444 | sim | — |
| mode-ui/extension-dialogs.ts | 471 | sim | — |
| mode-ui/resources.ts | 536 | sim | — |
| mode-ui/startup-info.ts | 632 | sim | — |
| theme/system-theme.ts | 651 | sim | — |
| interactive-mode.ts | 698 | sim | — |
| mode-ui/input.ts | 718 | sim | — |
| theme/theme.ts | 752 | sim | — |

## Achados

| id | severidade | file:line | evidência | status |
|---|---|---|---|---|
| U02-EXT43-001 | low | `mode-ui/command-text/shell-word.ts:3` | `quoteIfNeeded("~")` retornava `~` sem aspas; um til no início de uma palavra POSIX é expandido pelo shell (`~` → `$HOME`, `~user` → home de user). O helper monta palavras de shell para o comando de resume copiado pelo usuário e para paths colados no modo bash — um valor literal com til inicial virava outro path. Teste vermelho: `AssertionError: expected '~' to be ''~'''` | corrigido (teste `shell-word.test.ts > quotes a leading tilde`) |
| U02-EXT43-002 | low | `mode-ui/provider-auth/login-guidance.ts:11` | `providerId in defaultModelPerProvider` usa a cadeia de protótipos: `"constructor"`, `"toString"` etc. passavam no predicado de tipo e o índice resultante (`defaultModelPerProvider[providerId]`, uma função herdada) era comparado com ids de modelo em `mode-actions/auth.ts:331-353`. Os arquivos irmãos (`color-resolution.ts`, `theme.ts`) evitam exatamente isto com `Object.hasOwn` e comentário. Teste vermelho: `AssertionError: expected true to be false` | corrigido (teste `login-guidance.test.ts > refuses keys inherited from Object.prototype`) |
| U02-EXT43-003 | — | `model-catalog-refresh.ts` | suspeita: um waiter que entrasse depois do abort do último waiter dividiria um refresh já abortado (a entrada só sai do WeakMap no settle). Falsificada por análise de microtasks: o dispatch do evento `abort` é síncrono (`async/abort.ts` rejeita dentro do listener), então o `.finally` que apaga a entrada é enfileirado antes de qualquer continuação de código de usuário — a janela não é observável. O teste existente `aborts an abandoned refresh and allows a later refresh to start` cobre o caminho | falsificado |
| U02-EXT43-004 | — | `send-now/queues.ts:99-104` | suspeita: o splice de fallback nos mirrors `_steeringMessages`/`_followUpMessages` removeria o texto errado. Falsificada: mirrors e mensagens humanas da lane são acrescentados em pares na mesma operação (`prompt-input.ts` empurra nos dois), então `mirrors[k] === msgText` vale sempre no caminho real; o fallback é defesa para uma divergência estrutural que já teria quebrado o contrato antes | falsificado |
| U02-EXT43-005 | — | `theme/theme.ts:606-611` | suspeita: o watcher de temas sobrescreve `registeredThemes` com o arquivo do diretório custom. Falsificada por leitura do desenho: o watcher só existe para um tema com arquivo no diretório custom do usuário, e recarregar esse arquivo é o comportamento pretendido (tema do usuário evolui em disco); temas de pacote sem arquivo custom nunca entram no watcher | falsificado |

## TDD

- U02-EXT43-001 — teste `test/modes/interactive/mode-ui/shell-word.test.ts`.
  - Vermelho (antes da correção): `FAIL shell-word.test.ts > quoteIfNeeded > quotes a leading tilde, which a POSIX shell expands at the start of a word — AssertionError: expected '~' to be ''~'''` (`Test Files 2 failed (2)`, `Tests 2 failed | 6 passed (8)`).
  - Verde (depois da correção): `Test Files 2 passed (2)`, `Tests 8 passed (8)`.
- U02-EXT43-002 — teste `test/modes/interactive/mode-ui/login-guidance.test.ts`.
  - Vermelho (antes da correção): `FAIL login-guidance.test.ts > hasDefaultModelProvider > refuses keys inherited from Object.prototype — AssertionError: expected true to be false` (mesmo run acima).
  - Verde (depois da correção): mesmo run acima; após ampliar o teste para cobrir `isUnknownModel`/`llamaCppPostLoginGuidance`: `Test Files 1 passed (1)`, `Tests 6 passed (6)`.

## Estrutura

Antes e depois: 0 violações nos caminhos próprios. Maior arquivo: `theme/theme.ts` com 752 linhas (< 800). Arquivos de código diretos por diretório: `mode-ui/` 7 (no limite), `theme/` 6, `modes/interactive/` 6, demais abaixo; os JSONs de tema são dados. Nenhuma movimentação necessária.

## Mapa de renomeações

Nenhuma.

## Tipagem estrita

`node_modules/.bin/tsc --noEmit` filtrado para `packages/coding-agent/src/modes/interactive` e `packages/coding-agent/test/modes/interactive`: 0 erros antes e depois (outras lanes tinham erros transitórios fora dos meus caminhos, ignorados). A varredura com flags estritas (passo 9 do contrato) não foi rodada: o brief de fechamento lista só o tsc simples e a máquina compartilhada está saturada; as minhas mudanças são de uma linha cada e não introduzem indexação nem opcionais.

## Testes

- Baseline: último verificado do orquestrador (não rodei suíte do pacote — owner rule/closure: corri só os testes focados).
- Focados: `shell-word.test.ts` + `login-guidance.test.ts` verdes (8/8 e 6/6 nas duas rodadas).
- Cobertura dos arquivos alterados (vitest `--coverage`): `shell-word.ts` 100% linhas/branch, `login-guidance.ts` 100% linhas/branch.
- Biome `--write` nos 4 arquivos tocados: limpo, sem fixes.

## Achados herdados

| id | marca no plano | veredito | evidência |
|---|---|---|---|
| S02R1-1 (cita `theme/theme.ts:298-303`) | FIXED `971531dd0` | obsoleto para os meus arquivos | a linha citada de `theme.ts` aparece só como evidência do desenho (`theme.fg` concatena ANSI); o dono do defeito era `examples/minimal-mode.ts`, fora do escopo. A fronteira de sanitização existe e é aplicada nas entradas (`mode-ui/display-text/sanitize-display-text.ts`, usada em resources, startup-info, session-share, extension-dialogs); sanitizar dentro de `fg()` destruiria o ANSI próprio dos componentes, então o desenho está correto |

## Ripples fora do escopo

Nenhum.

## Candidatos a teste de propriedade

`fast-check` não foi verificado para este pacote nesta lane; candidatos naturais: `quoteIfNeeded` (round-trip com `shlexSplit`), `resolveVarRefs` (ausência de ciclos), `getModelSearchText`/`getDistinctModelName`.

## O que não foi feito e por quê

- Suíte inteira do pacote e type-check estrito: o brief de fechamento manda rodar só os checks focados; o orquestrador roda o gate final na árvore integrada.
- Testes e2e nativos de send-now (`send-now/native-cli-e2e.test.ts`): não tocados por nenhuma correção (as duas correções são em helpers puros).
