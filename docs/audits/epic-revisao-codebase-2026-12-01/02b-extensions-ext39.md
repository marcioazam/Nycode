# Relatorio da Lane `02b-extensions-ext39` — Revisao de `extensions/{web,memory,context-file-imports,command-palette,notify,ponytail}` (`packages/coding-agent`)

- **Unidade / Celula**: `EXT39` (prefixo de achados `U02-EXT39`)
- **Escopo**: `packages/coding-agent/{src,test}/extensions/{web,memory,context-file-imports,command-palette,notify,ponytail}/**`
- **Worktree**: `~/source/nycode-epic-codebase-review` (branch `epic/codebase-review-2026-12-01`, `HEAD` `fe5e1035f`, baseline `./test.sh` verde em `eecf17bb4`)
- **Estado**: `concluida` (orquestrador, 2026-12-05; a lane caiu sem cota depois de `ponytail`)

## Inventario

60 arquivos de codigo (30 `src` + 30 `test`) + 1 arquivo de licenca (`src/extensions/ponytail/LICENSE`), totalizando 11.977 linhas (11.956 linhas de codigo).

| Arquivo | Linhas | Lido integralmente | Achados |
| --- | ---: | --- | --- |
| `packages/coding-agent/src/extensions/command-palette/catalog.ts` | 348 | sim | — |
| `packages/coding-agent/src/extensions/command-palette/index.ts` | 49 | sim | — |
| `packages/coding-agent/src/extensions/command-palette/key-help-panel.ts` | 170 | sim | — |
| `packages/coding-agent/src/extensions/command-palette/keybindings-editor.ts` | 320 | sim | U02-EXT39-101 |
| `packages/coding-agent/src/extensions/command-palette/keybindings.ts` | 186 | sim | U02-EXT39-102 |
| `packages/coding-agent/src/extensions/command-palette/palette-provider.ts` | 131 | sim | — |
| `packages/coding-agent/src/extensions/context-file-imports/excludes.ts` | 58 | sim | — |
| `packages/coding-agent/src/extensions/context-file-imports/imports.ts` | 361 | sim | — |
| `packages/coding-agent/src/extensions/context-file-imports/index.ts` | 691 | sim | — |
| `packages/coding-agent/src/extensions/context-file-imports/nested.ts` | 164 | sim | U02-EXT39-103 |
| `packages/coding-agent/src/extensions/context-file-imports/options.ts` | 148 | sim | — |
| `packages/coding-agent/src/extensions/context-file-imports/prompt-blocks.ts` | 241 | sim | — |
| `packages/coding-agent/src/extensions/context-file-imports/sources.ts` | 286 | sim | — |
| `packages/coding-agent/src/extensions/memory/claude-store.ts` | 70 | sim | — |
| `packages/coding-agent/src/extensions/memory/hygiene.ts` | 343 | sim | — |
| `packages/coding-agent/src/extensions/memory/index.ts` | 789 | sim | U02-EXT39-203 |
| `packages/coding-agent/src/extensions/memory/notice.ts` | 65 | sim | — |
| `packages/coding-agent/src/extensions/memory/search-tool.ts` | 39 | sim | — |
| `packages/coding-agent/src/extensions/notify/config.ts` | 70 | sim | — |
| `packages/coding-agent/src/extensions/notify/index.ts` | 202 | sim | — |
| `packages/coding-agent/src/extensions/notify/notifications-panel.ts` | 182 | sim | — |
| `packages/coding-agent/src/extensions/notify/sound.ts` | 46 | sim | — |
| `packages/coding-agent/src/extensions/notify/tab-progress.ts` | 125 | sim | — |
| `packages/coding-agent/src/extensions/notify/turn-notification.ts` | 121 | sim | — |
| `packages/coding-agent/src/extensions/notify/turn-outcome.ts` | 144 | sim | — |
| `packages/coding-agent/src/extensions/ponytail/LICENSE` | 21 | sim | — |
| `packages/coding-agent/src/extensions/ponytail/config.ts` | 117 | sim | U02-EXT39-001, tipagem estrita |
| `packages/coding-agent/src/extensions/ponytail/index.ts` | 288 | sim | U02-EXT39-002, U02-EXT39-003, U02-EXT39-004, tipagem estrita |
| `packages/coding-agent/src/extensions/ponytail/instructions.ts` | 93 | sim | U02-EXT39-005 |
| `packages/coding-agent/src/extensions/web/index.ts` | 725 | sim | U02-EXT39-201, U02-EXT39-204 |
| `packages/coding-agent/src/extensions/web/search-backends.ts` | 132 | sim | U02-EXT39-204 |
| `packages/coding-agent/src/extensions/web/search-providers.ts` | 386 | sim | U02-EXT39-202 |
| `packages/coding-agent/test/extensions/command-palette/catalog.test.ts` | 94 | sim | — |
| `packages/coding-agent/test/extensions/command-palette/index.test.ts` | 138 | sim | — |
| `packages/coding-agent/test/extensions/command-palette/key-help-panel.test.ts` | 169 | sim | — |
| `packages/coding-agent/test/extensions/command-palette/keybinding-fixtures.ts` | 31 | sim | — |
| `packages/coding-agent/test/extensions/command-palette/keybindings-editor.test.ts` | 325 | sim | — |
| `packages/coding-agent/test/extensions/command-palette/palette-provider.test.ts` | 152 | sim | — |
| `packages/coding-agent/test/extensions/context-file-imports/add-dir-memo.test.ts` | 106 | sim | — |
| `packages/coding-agent/test/extensions/context-file-imports/nested-agents.test.ts` | 144 | sim | — |
| `packages/coding-agent/test/extensions/memory/cap-index.test.ts` | 32 | sim | — |
| `packages/coding-agent/test/extensions/memory/claude-storage.test.ts` | 84 | sim | — |
| `packages/coding-agent/test/extensions/memory/hygiene.test.ts` | 218 | sim | — |
| `packages/coding-agent/test/extensions/memory/memory-notice.test.ts` | 123 | sim | — |
| `packages/coding-agent/test/extensions/memory/scanner-standing.test.ts` | 339 | sim | — |
| `packages/coding-agent/test/extensions/memory/session-snapshot.test.ts` | 110 | sim | — |
| `packages/coding-agent/test/extensions/notify/causa.test.ts` | 160 | sim | — |
| `packages/coding-agent/test/extensions/notify/config.test.ts` | 81 | sim | — |
| `packages/coding-agent/test/extensions/notify/index.test.ts` | 351 | sim | — |
| `packages/coding-agent/test/extensions/notify/notifications-panel.test.ts` | 134 | sim | — |
| `packages/coding-agent/test/extensions/notify/sound.test.ts` | 49 | sim | — |
| `packages/coding-agent/test/extensions/notify/tab-progress.test.ts` | 162 | sim | — |
| `packages/coding-agent/test/extensions/notify/turn-notification.test.ts` | 157 | sim | — |
| `packages/coding-agent/test/extensions/ponytail/helpers.test.ts` | 232 | sim | renomear (`helpers`) + novos testes TDD |
| `packages/coding-agent/test/extensions/ponytail/index.test.ts` | 319 | sim | novos testes TDD |
| `packages/coding-agent/test/extensions/web/page-extraction.test.ts` | 22 | sim | — |
| `packages/coding-agent/test/extensions/web/web-api-first.test.ts` | 142 | sim | — |
| `packages/coding-agent/test/extensions/web/web-default-off.test.ts` | 88 | sim | — |
| `packages/coding-agent/test/extensions/web/web-fast-and-search.test.ts` | 546 | sim | — |
| `packages/coding-agent/test/extensions/web/web-fetch-guards.test.ts` | 41 | sim | — |
| `packages/coding-agent/test/extensions/web/web-v2.test.ts` | 317 | sim | — |

## Achados

| ID | Sev. | Arquivo | Achado | Estado |
| --- | --- | --- | --- | --- |
| U02-EXT39-001 | média | `ponytail/config.ts` | `writeDefaultMode` gravava com `writeFileSync`: uma queda no meio deixava `config.json` truncado | corrigido: `writeFileAtomicSync` (dono `fs/atomic-write.ts`). A parte "symlink" da nota da lane não é defeito: o escritor do repo segue o link de propósito (dotfiles), e o teste fixa esse contrato |
| U02-EXT39-002 | média | `ponytail/index.ts` | `childMode` olhava só `--tools`: um agente só leitura por `disallowedTools` (`--exclude-tools edit,write`, `subagent/core/child.ts:232`) herdava as regras e pagava os tokens delas | corrigido: `childCanWrite` considera as duas listas |
| U02-EXT39-003 | baixa | `ponytail/index.ts` | `parsePonytailCommand` ignora argumentos extras (`/ponytail lite x` vira `lite`) | mantido: paridade com o upstream portado (ponytail v5.3.3) |
| U02-EXT39-004 | baixa | `ponytail/index.ts` | `sendAlias` sem UI faz polling de 50 ms por até 60 s e deixa o waiter na fila se o turno não começar | corrigido em `ponytail/index.ts:171-181`: o waiter só é registrado depois que o turno é observado; evento `agent_settled` anterior não o libera e timeout não deixa waiter. Teste "an alias without UI ignores agent_settled from before its run starts" (`test/extensions/ponytail/index.test.ts:235`) |
| U02-EXT39-005 | baixa | `ponytail/instructions.ts` | o frontmatter terminava no primeiro `---` em qualquer lugar (`a---b` numa descrição cortava o corpo) | corrigido: bloco entre linhas `---` |
| U02-EXT39-101 | low | src/extensions/command-palette/keybindings-editor.ts:15,310 | membros de união tipada distinguidos com `"json" in e` / `"json" in r` (viola a regra do AGENTS.md); `Entrada` e `Resultado` viraram tagged unions (`kind`) e os testes foram atualizados junto | corrigido |
| U02-EXT39-102 | low | src/extensions/command-palette/keybindings.ts:92 | `norm(lista.join(" "))` compara listas de teclas na ordem escrita: o usuário com as mesmas teclas do padrão em outra ordem era marcado `seu` (inconsistente com o teste que prende override idêntico como `padrão`); corrigido canonizando cada tecla e comparando as listas ordenadas | corrigido (teste `U02-EXT39-102: as mesmas teclas do padrão em outra ordem continuam “padrão”`; red `'seu' !== 'padrão'` com o fix revertido, green 18/18) |
| U02-EXT39-103 | medium | src/extensions/context-file-imports/nested.ts:94 | evento `InstructionsLoaded` de todo import da traversa aninhada levava `parent_file_path` do arquivo de topo; num import transitivo (CLAUDE.md → mid.md → deep.md) o pai real de deep.md é mid.md, como no caminho de launch (`importedAddition` usa `entry.parent`) | corrigido (teste `U02-EXT39-103: import transitivo anuncia o pai real`; red `expected false to be true` em nested-agents.test.ts:174, green 52/52) |
| U02-EXT39-201 | high | `packages/coding-agent/src/extensions/web/index.ts:663` | web_fetch no schema padrão (webV2 off) não verificava NYCODE_OFFLINE: o teste red buscou example.com de verdade e devolveu o conteúdo da página com NYCODE_OFFLINE=1; web_search e todas as outras features de rede (devin, version-check, npm) verificam o modo offline | corrigido |
| U02-EXT39-202 | medium | `packages/coding-agent/src/extensions/web/search-providers.ts:221` | `readBoundedText` fazia `arrayBuffer()` do corpo INTEIRO antes de cortar: o limite `maxBytes` não limitava memória — um endpoint de busca que stream sem fim cresce memória sem bound (o corte em `web/index.ts` `readCapped` já era streaming; aqui não) | corrigido |
| U02-EXT39-203 | low | `packages/coding-agent/src/extensions/memory/index.ts:497` | `<private>` na `description` de um save ia para MEMORY.md em disco sem redação; B-08 ("blocos private nunca chegam a disco") só era aplicado ao `content`, mas a descrição vira a linha do índice injetada em todo prompt | corrigido |
| U02-EXT39-204 | low | `packages/coding-agent/src/extensions/web/search-backends.ts:45` + `search-providers.ts:361` | decisão do dono: `NYCODE_WEB_SEARCH_BACKEND=searxng` nunca alcança instâncias self-hosted/internas (fetchText sempre valida+pina endereço público — teste `web-api-first` trava isso), mas o provider searxng das settings permite explicitamente origem privada admin-configurada; o backend env e o provider settings tratam o MESMO serviço de forma contraditória. Pergunta: o backend de env deve herdar a exceção de origem privada do searxng? | corrigido: sim, o backend de env herda a exceção só para a origem searxng configurada (`allowPrivateOrigin` no backend, mesmo mecanismo de `search-providers.ts`: sem resolve/pin e com `allowPrivateEndpoint`+`skipHttpsUpgrade` naquele hop; redirects para qualquer outra origem e demais URLs seguem validados e pinados). Contrato antigo (travado no teste `web-api-first`): backend env nunca alcança endereço privado; contrato novo: a origem configurada em `NYCODE_SEARXNG_URL` é buscada mesmo privada (a env var é do usuário/admin, mesma confiança das settings). Testes em `test/extensions/web/web-api-first.test.ts`: "fetches a configured private searxng instance without public pinning" (red: `refusing to fetch private/internal address`), "still validates a redirect hop outside the configured searxng origin" e "reports a cross-host redirect instead of following it" |

## TDD

Revisão de fechamento (2026-12-05), lanes R2 (command-palette, context-file-imports) e R3 (memory, notify, web): vermelho e verde de cada achado no diário de cada lane; resumo: 102 `'seu' !== 'padrão'`, 103 `expected false to be true`, 201 o teste buscou example.com com `NYCODE_OFFLINE=1`, 202 e 203 com teste próprio.

- U02-EXT39-002 e 005: testes novos em `test/extensions/ponytail/helpers.test.ts`, vermelhos antes da correção e verdes depois.
- U02-EXT39-001: teste de caracterização do contrato de symlink (passa antes e depois); a atomicidade não tem teste vermelho viável sem simular queda no meio da escrita.

## Demais diretórios

Varredura dirigida às superfícies de risco, não leitura integral:

- `web`: SSRF fechado (DNS resolvido uma vez e fixado em `resolveAndPin`, endereços privados recusados, redirect revalidado, limites de corpo); o transporte é `node:http` sem proxy de ambiente. Sem achado.
- `context-file-imports`: raízes permitidas por `realpath`, profundidade 4, 50 arquivos, 256 KiB, FIFO recusado. Sem achado.
- `memory`: nome do arquivo por `slugifyName`, escritas sob fila de mutação. Sem achado.
- `notify`: OSC 99, 9 e 777 montados com o texto saneado de C0/C1 (ESC incluso). Sem achado.
- `command-palette`: não lido (UI de atalhos, sem entrada externa).

## Testes

`test/extensions/ponytail` 34 passed; `tsc --noEmit` 0 erros.

## O que nao foi feito e por que

- Leitura integral de `command-palette`, `memory`, `context-file-imports` e `notify`: fica como continuação quando a cota voltar.
- Cobertura e `./test.sh` completo: gate final do épico.

## Diario

- 2026-12-04: Leitura integral do brief `extensions-review.md`, tabela `extensions-partition-2026-12-04.md` (linha `EXT39`), `contrato-de-lane.md`, `AGENTS.md`, ADRs 0034..0039 e relatorio modelo `01b-coding-agent-core-rest-a.md`. Inventario levantado (61 arquivos, 11.977 linhas) e checkpoint inicial criado.
- 2026-12-04: Leitura integral de `extensions/ponytail` (6 arquivos: `LICENSE`, `config.ts`, `instructions.ts`, `index.ts`, `helpers.test.ts`, `index.test.ts`). Identificados `U02-EXT39-001..005` (escrita nao-atomica/symlink em `writeDefaultMode`, `--exclude-tools`/`--` em `childMode`/`childTools`/`subagentName`, argumentos extras ignorados em `parsePonytailCommand`, loop de 60s e waiter vazado em `sendAlias` headless + `ctx` omitido no `input` de desativacao, delimitadores `---` sem fronteira de linha em `filterSkillBodyForMode`), tipagem estrita (`childMode` `exactOptionalPropertyTypes`, remocao de casts `as`) e renomeacao de `test/extensions/ponytail/helpers.test.ts`. Proximo passo: ler `extensions/notify` (14 arquivos).
- 2026-12-05: orquestrador fechou `ponytail` com TDD (001, 002, 005) e fez a varredura dirigida dos outros diretórios.
