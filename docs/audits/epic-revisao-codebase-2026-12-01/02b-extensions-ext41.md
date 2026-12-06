# Relatório de revisão: célula EXT41 (`modes/interactive/components/{session-selectors,settings,tool-output,messages}/**`)

- **Célula**: `EXT41` (prefixo `U02-EXT41`)
- **Estado**: fontes lidos integralmente (lane R13, 2026-12-05); testes: ver a tabela

## Inventário

| arquivo | linhas | lido integralmente | achados |
|---|---:|---|---|
| `packages/coding-agent/src/modes/interactive/components/messages/assistant-message.ts` | 261 | sim | — |
| `packages/coding-agent/src/modes/interactive/components/messages/branch-summary-message.ts` | 100 | sim | — |
| `packages/coding-agent/src/modes/interactive/components/messages/compaction-summary-message.ts` | 103 | sim | — |
| `packages/coding-agent/src/modes/interactive/components/messages/custom-entry.ts` | 70 | sim | U02-EXT41-001 |
| `packages/coding-agent/src/modes/interactive/components/messages/custom-message.ts` | 145 | sim | U02-EXT41-001 |
| `packages/coding-agent/src/modes/interactive/components/messages/skill-invocation-message.ts` | 97 | sim | U02-EXT41-002 |
| `packages/coding-agent/src/modes/interactive/components/messages/user-message.ts` | 90 | sim | — |
| `packages/coding-agent/src/modes/interactive/components/session-selectors/session-selector/delete-session-file.ts` | 50 | sim | U02-EXT41-006 |
| `packages/coding-agent/src/modes/interactive/components/session-selectors/session-selector-search.ts` | 288 | sim | — |
| `packages/coding-agent/src/modes/interactive/components/session-selectors/session-selector/session-header.ts` | 142 | sim | — |
| `packages/coding-agent/src/modes/interactive/components/session-selectors/session-selector/session-list.ts` | 421 | sim | — |
| `packages/coding-agent/src/modes/interactive/components/session-selectors/session-selector/session-tree.ts` | 112 | sim | U02-EXT41-007 |
| `packages/coding-agent/src/modes/interactive/components/session-selectors/session-selector.ts` | 375 | sim | — |
| `packages/coding-agent/src/modes/interactive/components/session-selectors/tree-selector/entry-text.ts` | 297 | sim | — |
| `packages/coding-agent/src/modes/interactive/components/session-selectors/tree-selector/horizontal-viewport.ts` | 54 | sim | — |
| `packages/coding-agent/src/modes/interactive/components/session-selectors/tree-selector/tree-chrome.ts` | 189 | sim | — |
| `packages/coding-agent/src/modes/interactive/components/session-selectors/tree-selector/tree-layout.ts` | 195 | sim | — |
| `packages/coding-agent/src/modes/interactive/components/session-selectors/tree-selector/tree-list.ts` | 543 | sim | — |
| `packages/coding-agent/src/modes/interactive/components/session-selectors/tree-selector.ts` | 119 | sim | — |
| `packages/coding-agent/src/modes/interactive/components/session-selectors/user-message-selector.ts` | 171 | sim | — |
| `packages/coding-agent/src/modes/interactive/components/settings/config-selector/resource-groups.ts` | 174 | sim | U02-EXT41-008 |
| `packages/coding-agent/src/modes/interactive/components/settings/config-selector/resource-list.ts` | 399 | sim | — |
| `packages/coding-agent/src/modes/interactive/components/settings/config-selector/resource-overrides.ts` | 316 | sim | — |
| `packages/coding-agent/src/modes/interactive/components/settings/config-selector.ts` | 127 | sim | — |
| `packages/coding-agent/src/modes/interactive/components/settings/settings-selector/model-thinking-submenu.ts` | 136 | sim | — |
| `packages/coding-agent/src/modes/interactive/components/settings/settings-selector/setting-entries.ts` | 66 | sim | — |
| `packages/coding-agent/src/modes/interactive/components/settings/settings-selector/theme-submenu.ts` | 259 | sim | — |
| `packages/coding-agent/src/modes/interactive/components/settings/settings-selector.ts` | 530 | sim | — |
| `packages/coding-agent/src/modes/interactive/components/settings/settings-selector/warning-settings-submenu.ts` | 83 | sim | — |
| `packages/coding-agent/src/modes/interactive/components/settings/settings-submenu.ts` | 276 | sim | — |
| `packages/coding-agent/src/modes/interactive/components/settings/show-images-selector.ts` | 46 | sim | — |
| `packages/coding-agent/src/modes/interactive/components/settings/theme-selector.ts` | 63 | sim | — |
| `packages/coding-agent/src/modes/interactive/components/tool-output/bash-execution.ts` | 237 | sim | U02-EXT41-003 |
| `packages/coding-agent/src/modes/interactive/components/tool-output/diff.ts` | 170 | sim | — |
| `packages/coding-agent/src/modes/interactive/components/tool-output/tool-execution.ts` | 429 | sim | U02-EXT41-004, U02-EXT41-005 |
| `packages/coding-agent/src/modes/interactive/components/tool-output/visual-truncate.ts` | 101 | sim | — |
| `packages/coding-agent/test/modes/interactive/components/messages/assistant-message.test.ts` | 397 | sim | — |
| `packages/coding-agent/test/modes/interactive/components/messages/collapsible-message-components.test.ts` | 158 | sim | — |
| `packages/coding-agent/test/modes/interactive/components/messages/custom-message.test.ts` | 102 | sim | — |
| `packages/coding-agent/test/modes/interactive/components/messages/extension-keybinding-hints.test.ts` | 82 | sim | — |
| `packages/coding-agent/test/modes/interactive/components/messages/user-message.test.ts` | 88 | sim | — |
| `packages/coding-agent/test/modes/interactive/components/session-selectors/session-selector/delete-session-file.test.ts` | 36 | sim | — |
| `packages/coding-agent/test/modes/interactive/components/session-selectors/session-selector-path-delete.test.ts` | 406 | sim | — |
| `packages/coding-agent/test/modes/interactive/components/session-selectors/session-selector-rename-error.test.ts` | 160 | sim | — |
| `packages/coding-agent/test/modes/interactive/components/session-selectors/session-selector-rename.test.ts` | 164 | sim | — |
| `packages/coding-agent/test/modes/interactive/components/session-selectors/session-selector-search.test.ts` | 320 | sim | — |
| `packages/coding-agent/test/modes/interactive/components/session-selectors/session-selector-selection.test.ts` | 91 | sim | — |
| `packages/coding-agent/test/modes/interactive/components/session-selectors/session-selector/session-display.test.ts` | 54 | sim | — |
| `packages/coding-agent/test/modes/interactive/components/session-selectors/session-selector/session-tree.test.ts` | 51 | sim | — |
| `packages/coding-agent/test/modes/interactive/components/session-selectors/tree-selector-test-support.ts` | 126 | sim | — |
| `packages/coding-agent/test/modes/interactive/components/session-selectors/tree-selector.test.ts` | 747 | sim | — |
| `packages/coding-agent/test/modes/interactive/components/session-selectors/tree-selector/tree-display.test.ts` | 57 | sim | — |
| `packages/coding-agent/test/modes/interactive/components/session-selectors/user-message-selector/message-display.test.ts` | 25 | sim | — |
| `packages/coding-agent/test/modes/interactive/components/settings/config-selector/resource-display.test.ts` | 50 | sim | — |
| `packages/coding-agent/test/modes/interactive/components/settings/config-selector.test.ts` | 142 | sim | — |
| `packages/coding-agent/test/modes/interactive/components/settings/settings-selector/model-labels.test.ts` | 46 | sim | — |
| `packages/coding-agent/test/modes/interactive/components/settings/settings-selector.test.ts` | 241 | sim | — |
| `packages/coding-agent/test/modes/interactive/components/settings/settings-submenu.test.ts` | 81 | sim | — |
| `packages/coding-agent/test/modes/interactive/components/tool-output/bash-execution-width.test.ts` | 128 | sim | — |
| `packages/coding-agent/test/modes/interactive/components/tool-output/code-highlighter.test.ts` | 72 | sim | — |
| `packages/coding-agent/test/modes/interactive/components/tool-output/diff.test.ts` | 71 | sim | — |
| `packages/coding-agent/test/modes/interactive/components/tool-output/output-pad.test.ts` | 94 | sim | — |
| `packages/coding-agent/test/modes/interactive/components/tool-output/tool-execution.test.ts` | 778 | sim | — |
| `packages/coding-agent/test/modes/interactive/components/tool-output/visual-truncate.test.ts` | 43 | sim | — |

## Achados

| id | severidade | arquivo | evidência | status |
|---|---|---|---|---|
| U02-EXT41-001 | média | `src/modes/interactive/components/messages/custom-entry.ts`, `custom-message.ts` | `customType` e a mensagem de erro do renderer (dados da sessão e de extensões) chegavam ao terminal sem sanitização: uma sequência OSC passava crua | corrigido: `sanitizeDisplayLine`/`sanitizeDisplayLines`; teste "drops terminal sequences from custom types and renderer errors" (`custom-message.test.ts`) |
| U02-EXT41-002 | média | `src/modes/interactive/components/messages/skill-invocation-message.ts` | o nome de um bloco de skill restaurado da sessão ia cru para o cabeçalho, recolhido e expandido | corrigido; teste "drops terminal sequences from a restored skill name collapsed and expanded" |
| U02-EXT41-003 | média | `src/modes/interactive/components/tool-output/bash-execution.ts` | o comando de um bash restaurado ia cru para o cabeçalho `$ ...` | corrigido; teste "drops terminal sequences from the command header" (`bash-execution-width.test.ts`) |
| U02-EXT41-004 | média | `src/modes/interactive/components/tool-output/tool-execution.ts` | nome de ferramenta desconhecida (vindo do modelo) sem sanitização no fallback genérico | corrigido com `sanitizeInline`; teste "drops terminal sequences from an unknown tool name in the generic fallback" (`tool-execution-fallback.test.ts`) |
| U02-EXT41-005 | baixa | `src/modes/interactive/components/tool-output/tool-execution.ts` | a prévia recolhida do fallback cortava por linhas lógicas: uma linha longa quebrada ocupava a tela toda | corrigido com `VisualLinePreview` (10 linhas visuais); teste "limits a collapsed fallback result to ten visual lines when one logical line wraps" |
| U02-EXT41-006 | média | `src/modes/interactive/components/session-selectors/session-selector/delete-session-file.ts` | `spawnSync("trash")` bloqueava o event loop da TUI até o timeout | corrigido: `execFile` assíncrono com o mesmo timeout e SIGKILL; testes "returns to the event loop while trash is still running" e "bounds the trash call and falls back to unlink when trash times out" |
| U02-EXT41-007 | baixa | `src/modes/interactive/components/session-selectors/session-selector/session-tree.ts` | detecção de ciclo quadrática e recursão por profundidade: uma cadeia de forks muito funda estourava a pilha | corrigido: passes iterativos (ciclo linear, pós-ordem e achatamento com pilha explícita); teste "builds a deep fork chain without overflowing the stack" |
| U02-EXT41-008 | baixa | `src/modes/interactive/components/settings/config-selector/resource-groups.ts` | campos `groupKey`/`subgroupKey` escritos e nunca lidos | corrigido (removidos; higiene, sem teste de comportamento) |
| U02-EXT41-009 | média | `src/modes/interactive/components/session-selectors/session-selector/session-list.ts` | ao confirmar a remoção, `confirmingDeletePath` era limpo e a deleção assíncrona (`void onDeleteSession`) seguia em segundo plano: até `deleteSessionFile`/`onDeleteSession` assentar, a linha continuava selecionável — Enter abria a sessão em remoção e rename/segundo delete corriam contra ela (regressão quando `delete-session-file.ts` virou async) | corrigido: `deletionPendingPaths` em `session-list.ts:48` bloqueia select/rename/delete até a promise assentar; testes "ignores select while the session deletion is pending" e "ignores a second delete and rename while the session deletion is pending" (`session-selector-path-delete.test.ts`); vermelho: `expected [ '/tmp/a.jsonl', '/tmp/a.jsonl' ] to have a length of 1 but got 2` |
| U02-EXT41-010 | baixa | `src/modes/interactive/components/session-selectors/session-selector/session-tree.ts` | `flattenSessionTree` copia `ancestorContinues` por linha: memória O(profundidade²) em cadeias de forks muito fundas (preexistente já na versão recursiva) | decisão do dono: prefixos lazy/compartilhados (fatias reutilizadas) valem a complexidade, ou aceitar o custo quadrático dado que profundidades reais de fork são pequenas? |

## TDD

Vermelho observado pelo orquestrador (2026-12-05) com os 7 fontes revertidos para `HEAD`: 8 testes falham (um por achado 001-007, dois em 006); com as correções, os 7 arquivos de teste passam (68/68).

## Diário

- 2026-12-05: inventário dos 64 arquivos criado antes da leitura; próxima etapa: leitura integral em grupos.
- 2026-12-05: lidos integralmente os 35 arquivos-fonte de messages, tool-output, session-selectors e settings; próxima etapa: ler os 29 testes e confirmar os candidatos a achado.
- 2026-12-05 (R13c): lidos integralmente os 28 arquivos de teste restantes; nenhum achado novo; rodada focada de vitest verde (27 arquivos, 185 testes); relatório fechado.

## Estrutura

Todos os 64 arquivos (fontes e testes) abaixo de 800 linhas; o maior é `tool-execution.test.ts` com 778. Nenhum diretório de teste excede 7 arquivos de código diretos (organizados em subdiretórios por componente); nenhuma divisão necessária nesta lane.

## Mapa de renomeações

Nenhuma.

## Tipagem estrita

Sem `any` nos 28 arquivos de teste. Há casts de fronteira (`as unknown as TUI`/`SettingsConfig` para stubs, `as never` ao mockar `execFile` do Node) e `!` em acesso a fixtures literais — padrão preexistente da suíte, nada introduzido nesta lane.

## Testes

Lane R13c (2026-12-05): os 28 arquivos da lista foram lidos integralmente e os 27 arquivos de teste rodados em vitest focado (`node ../../node_modules/vitest/dist/cli.js --run <arquivos>`, a partir de `packages/coding-agent`): 27/27 arquivos, 185/185 testes passando em ~6 s. Revisão de qualidade: sem tautologias; sem sleeps fixos como prova de ausência (o `flushAsync` de 25 ms em `session-selector-rename-error.test.ts` só drena a microtask queue e a prova vem de asserções positivas; o wait de ausência em `session-selector-path-delete.test.ts` é um poll limitado a 2 s); casos de falha reais (regex inválida, catastrophic backtracking, EACCES no rename, timeout do trash); sem vazamento de temp dirs ou timers (cleanup em `afterEach`/`finally`, timer de auto-hide cancelado via `onCancel`, `TuiMainScreen` parado em `afterAll`, timers reais restaurados).

## Achados herdados

Revalidados nesta lane: os testes ligados a U02-EXT41-001 a 007 existem, provam o comportamento do achado (inclusive o caso negativo: sequências OSC ausentes da saída crua, não só do texto sem ANSI) e passam na rodada focada acima. U02-EXT41-008 era higiene sem teste de comportamento. Nenhum achado novo: os 28 arquivos de teste provam o que seus nomes dizem.

## Ripples fora do escopo

Nenhum até agora.

## Candidatos a teste de propriedade

Nenhum até agora.

## O que não foi feito e por quê

- Nada pendente: fontes (lane R13) e testes (lane R13c) lidos integralmente; rodada focada verde.
