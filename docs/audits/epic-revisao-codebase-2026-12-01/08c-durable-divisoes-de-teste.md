# Durable: divisões de arquivos de teste feitas pelo orquestrador

Arquivos de teste de `packages/durable` acima de 800 linhas divididos por mecanismo enquanto as lanes estavam paradas
pela cota (2026-12-02 à noite), com as mesmas ferramentas e provas descritas em `07g-chord-divisoes-de-teste.md`
(`split-test-file.py`, `split-test-finish.sh`, `unwrap-describe.py`, e `split-describe.py`, que corta um `describe` de
coluna 0 em linhas de nível 1 em `describe`s consecutivos com o mesmo título; recusa ganchos de nível 1 e declaração de
nível 1 usada em outro pedaço). A revisão linha a linha continua com as lanes P1a-P8.

Ganchos de módulo: todos os `afterEach` de coluna 0 destes arquivos apagam diretórios temporários que só os ajudantes
do apoio criam; eles vão para o módulo de apoio e registram no suíte do arquivo de teste que o importa (o vitest
avalia os imports de um arquivo durante a coleta dele). A suíte da verificação final confirma.

Nada roda (regra do dono); as suítes rodam na verificação final.

## `test/harness/tasks/structured-concurrency.test.ts` (1939 linhas) -> `structured-concurrency/`

| Arquivo | Linhas | Conteúdo |
| --- | ---: | --- |
| `structured-concurrency-test-support.ts` | 314 | setup do harness com limpeza, definições de tarefa, leitores |
| `ownership.test.ts` | 141 | posse de tarefas |
| `waiting-and-completion.test.ts` | 639 | espera, término, definições e esperas |
| `abort-and-boundaries.test.ts` | 338 | ordem de aborto, fronteiras, aborto de conversa nas fronteiras |
| `recovery.test.ts` | 212 | recuperação, também pelas arestas de posse |
| `tool-rounds.test.ts` | 424 | rodadas de ferramenta, também como a visão mostra |

Prova: 56 `it(` antes e depois, mesmos nomes; linhas de código idênticas.

## `test/harness/tasks/tasks.test.ts` (1841 linhas) -> `tasks/`

| Arquivo | Linhas | Conteúdo |
| --- | ---: | --- |
| `tasks-test-support.ts` | 82 | `Step`, `StepRuntime`, `gated`, `holdLine`, `markDurably`, `oneStep`, `openRoot`, `start`, `withSignal` |
| `phases.test.ts` | 470 | fases de tarefa |
| `runtime-and-scheduling.test.ts` | 483 | runtime e agendamento |
| `abort-and-close.test.ts` | 521 | aborto e fechamento |
| `publication.test.ts` | 321 | publicação na adoção |

Prova: 49 `it(` antes e depois, mesmos nomes; linhas de código idênticas.

## `test/harness/tasks/ownership.test.ts` (1420 linhas) -> `ownership/`

O `describe("ownership")` (813 linhas) foi cortado na linha 609 em dois com o mesmo título.

| Arquivo | Linhas | Conteúdo |
| --- | ---: | --- |
| `ownership-test-support.ts` | 185 | setup com limpeza, árvores, portões, ajudantes de posse |
| `holds.test.ts` | 431 | donos segurando trabalho vivo, cadeias, travessia |
| `aborts.test.ts` | 428 | cascatas de aborto, entradas retiradas, reabertura, commit de cascata falho |
| `tools-and-supervisors.test.ts` | 436 | conversas possuídas por ferramentas e supervisores |

Prova: 37 `it(` antes e depois, mesmos nomes; linhas de código: só o título e o fechamento do corte.

## `test/storage/jsonl.test.ts` (1430 linhas) -> `jsonl/`

O `describe("Pico JsonlStorage publication and recovery")` (916 linhas) foi cortado na linha 775. As duas chamadas de
coluna 0 `registerStorageConformance(...)` (suíte de conformidade, nova e através de reabertura) ficaram num arquivo
só delas: no módulo de apoio, cada parte que o importa registraria a suíte de novo.

| Arquivo | Linhas | Conteúdo |
| --- | ---: | --- |
| `jsonl-test-support.ts` | 319 | diretórios com limpeza, ambiente instrumentado, `ReopeningStorage`, leitores |
| `conformance.test.ts` | 20 | suíte de conformidade de armazenamento, nova e através de reabertura |
| `publication-and-failures.test.ts` | 471 | ordem de publicação, falhas de append e flush, recuperação no reclaim |
| `reclamation-and-validation.test.ts` | 499 | reclamação, caudas de sidecar, validação de registros confirmados |
| `batches-and-read-only-open.test.ts` | 207 | lotes, abertura só leitura |

Prova: 29 `it(` antes e depois, mesmos nomes; linhas de código: só o título e o fechamento do corte.

## `test/harness/model-requests/compaction.test.ts` (2652 linhas) -> `compaction/`

| Arquivo | Linhas | Conteúdo |
| --- | ---: | --- |
| `compaction-test-support.ts` | 246 | chats roteirizados, políticas, entradas, leitores; arquivos SQLite temporários com limpeza |
| `selection-and-manual.test.ts` | 549 | seleção de faixa, serialização, compactação manual |
| `outcomes-and-recovery.test.ts` | 455 | resultados, status vivo, recuperação |
| `thresholds.test.ts` | 650 | limiares em segundo plano, bloqueante, overflow, junto com manual, pinning, política tardia, bloqueada |
| `estimates-and-edge-cases.test.ts` | 617 | estimativas e interações, inbox, casos de borda |
| `settings-and-migrations.test.ts` | 298 | contribuições de contexto, overrides por modelo e conversa, migrações de `nycode.live` |

Prova: 102 `it(` antes e depois, mesmos nomes; linhas de código: só `MANUAL` e `BLOCKING`, quebradas pelo Biome depois
do `export`.

## `test/harness/tool-calls/tools.test.ts` (1322 linhas) -> `tools/`

| Arquivo | Linhas | Conteúdo |
| --- | ---: | --- |
| `tools-test-support.ts` | 62 | ferramentas e ajudantes |
| `rounds-and-results.test.ts` | 658 | rodada de ferramentas, resultados |
| `hooks-and-apis.test.ts` | 367 | hooks de geração, API de execução, ferramentas de código |
| `progress-and-lifetime.test.ts` | 280 | progresso e vida |

Prova: 42 `it(` antes e depois, mesmos nomes; linhas de código idênticas.

## `test/harness/tool-calls/nested-tools.test.ts` (1358 linhas) -> `nested-tools/`

O `describe("nested tool calls")` (1153 linhas) foi cortado nas linhas 562 e 845.

| Arquivo | Linhas | Conteúdo |
| --- | ---: | --- |
| `nested-tools-test-support.ts` | 84 | setup com limpeza, ferramentas, ajudantes |
| `calls-and-keys.test.ts` | 491 | tarefas, hooks, chaves, abortos com o chamador, uso, relatórios |
| `aborts-and-restarts.test.ts` | 317 | reinício, espera cancelada, chaves concorrentes, chamador interrompido, aninhamento |
| `output-and-records.test.ts` | 554 | saída, progresso, slots, resultados, registros de tarefa de ferramenta v1 e v2 |

Prova: 35 `it(` antes e depois, mesmos nomes; linhas de código: só os títulos e fechamentos dos cortes.

## `test/harness/run-control/after-run.test.ts` (1212 linhas) -> `after-run/`

O `describe("afterRun")` (1011 linhas) foi cortado na linha 621, que é o comentário `// #11141` do teste da 622 (todos
os testes do arquivo carregam essa marca). `split-describe.py` passou a subir o corte sobre os comentários logo acima
dele.

| Arquivo | Linhas | Conteúdo |
| --- | ---: | --- |
| `after-run-test-support.ts` | 169 | setup com limpeza, processo matável, sondas, ajudantes |
| `hooks-and-run-end.test.ts` | 473 | espera pelas tarefas dos hooks, entrada enfileirada, queda, Stop, tarefa abortada, pedidos quebrados |
| `tasks-history-and-limits.test.ts` | 630 | tarefas pedidas, leitura de histórico, finish cortado, follow-up, fork, limites; `endRun` |

Prova: 29 `it(` antes e depois, mesmos nomes; linhas de código: só o título e o fechamento do corte.

## `test/codemode/codemode.test.ts` (1158 linhas) -> `codemode/`

| Arquivo | Linhas | Conteúdo |
| --- | ---: | --- |
| `codemode-test-support.ts` | 189 | setup com limpeza, chat de code mode, ajudantes |
| `execution.test.ts` | 785 | execução, diário, replay e recuperação (um `describe` de 756 linhas; cabe no limite) |
| `output-and-tool-search.test.ts` | 223 | saída e busca de ferramentas |

Prova: 42 `it(` antes e depois, mesmos nomes; linhas de código idênticas.

## `test/harness/submissions/inbox.test.ts` (1118 linhas) -> `inbox/`

O `describe("inbox")` (847 linhas) foi cortado na linha 555.

| Arquivo | Linhas | Conteúdo |
| --- | ---: | --- |
| `inbox-test-support.ts` | 102 | setup com limpeza, ferramenta que segura, ajudantes |
| `placement-and-resets.test.ts` | 460 | submissões nas fronteiras, resets, escritas de cabeça obsoletas, handoffs |
| `queue-lifecycle-and-storage.test.ts` | 445 | retiradas, run falho, reabertura, steers e follow-ups, request ID repetido, bases guardadas |
| `usage.test.ts` | 172 | registros de uso |

Prova: 37 `it(` antes e depois, mesmos nomes; linhas de código: só o título e o fechamento do corte, e a assinatura de
`gated` quebrada pelo Biome depois do `export`.

## `test/harness/telemetry/telemetry.test.ts` (1098 linhas) -> `telemetry/`

O `describe("Durable telemetry")` (1052 linhas) foi cortado na linha 542.

| Arquivo | Linhas | Conteúdo |
| --- | ---: | --- |
| `telemetry-test-support.ts` | 27 | `openTracked`, `toolReply` |
| `spans-and-traces.test.ts` | 508 | spans de submit e fase, traces de admissões, entradas enfileiradas, steers, compactação |
| `events-and-reports.test.ts` | 579 | eventos de entrada e liquidação, relatórios do runtime, falhas de listener e adaptador, replay |

Prova: 24 `it(` antes e depois, mesmos nomes; linhas de código: só o título e o fechamento do corte.

## Arquivos entre 800 e 1020 linhas

Mesmas ferramentas e provas; em cada um, os testes e seus nomes são os mesmos antes e depois. Diferenças de linhas de
código: só títulos e fechamentos de `describe` cortados, assinaturas que o Biome quebrou depois do `export` e
separadores `//`.

| Original (linhas) | Diretório | Partes (linhas) |
| --- | --- | --- |
| `session/commits/group-commit.test.ts` (1017) | `group-commit/` | apoio 164; `batching-gates-and-interleavings` 350 (lotes, portões, resultados, intercalações aleatórias); `failures` 301 (falhas por parte, publicação que lança, falha entre publicações); `publication-and-upkeep` 226 (commits adiados, publicação e seu escopo, manutenção pelo escritor, contrapressão) |
| `env/node.test.ts` (1007) | `node/` | apoio 148; `filesystem-and-line-reader` 448; `shell` 444 |
| `storage/sqlite/storage.test.ts` (932) | `storage/` | apoio 156; `conformance` 27 (as duas `registerStorageConformance`, só aqui); `persistence-and-recovery` 629; `batches` 167 |
| `harness/failure-recovery/tasks-recovery.test.ts` (914) | `tasks-recovery/` | apoio 97; `recovery-and-crashes` 332; `blocked-handover-and-open` 508 |
| `session/documents/checkpoints-migrations.test.ts` (872) | `checkpoints-migrations/` | apoio 10; `checkpoints-and-snapshots` 459; `migrations-and-tracker-cache` 420 |
| `harness/tool-calls/tool-hooks.test.ts` (806) | `tool-hooks/` | apoio 130; `after-tool` 527; `unoffered-tools` 188 |
| `harness/context/context.test.ts` (990) | `context/` | `describe` de 910 linhas cortado na 434; apoio 73; `view-and-baseline` 359; `reads-and-retention` 578 |
| `session/documents/watches.test.ts` (861) | `watches/` | `describe` de 793 linhas cortado na 423; apoio 50; `delivery-and-folding` 362; `lifecycle-and-retention` 454 |

Com isso nenhum arquivo de teste de `packages/durable` passa de 800 linhas.

## Ripples

`packages/durable/vitest.store.config.ts` (a execução sobre o store do Chord) listava por caminho exato oito dos
arquivos divididos; a execução teria perdido esses testes sem erro. Agora são globs de diretório (25 padrões, todos
casam, 42 arquivos; o alias do opener casa em qualquer profundidade, então os módulos de apoio também passam por ele).
Busca feita com `git diff --no-renames --name-status`: com a detecção de renomeação, parte das divisões aparece como
`R` e some da lista de apagados. Quatro referências do chord a arquivos divididos (um nome de teste, três comentários)
foram atualizadas no mesmo commit.

## Achados do orquestrador fora das divisões (2026-12-03, código; nada rodado)

| id | severidade | arquivo:linha | evidência | correção | status |
| --- | --- | --- | --- | --- | --- |
| U08-ORQ-001 | baixa | src/truncate.ts:120 (`truncateHeadOf`) | o doc aceitava um prefixo que "tenha ao menos `maxLines` quebras de linha"; com `maxLines: 0` isso vale para o prefixo vazio, que não tem a primeira linha cujo tamanho decide `firstLineExceedsLimit`, e `utf8ByteLength(lines[0])` lançava `TypeError` (só `tools/read.ts` chama, com `maxLines` padrão 2000: latente pela API exportada) | erro explícito de pré-condição quando falta a primeira linha; doc pede `max(maxLines, 1)` quebras | corrigido teste-primeiro: `test/truncate.test.ts` "truncateHeadOf refuses a prefix without the first line..." (vermelho esperado: `TypeError` em vez da mensagem) e um teste da igualdade prometida com `truncateHead`; vermelho e verde na verificação final |
| U08-ORQ-002 | suspeito (média) | src/tools/file-operations/edit-diff.ts | cópia divergente de `coding-agent/src/core/tools/file-mutation/edit-diff.ts` (495 contra 788 linhas; nenhum dos pacotes depende do outro): a do `coding-agent` tem checagem de sobreposição antes do casamento, finais de linha `\r` sozinhos, dicas de não-encontrado; a do durable pode ter os defeitos que aquelas correções fecharam | lanes durable e `coding-agent`: decidir o dono único (pacote comum ou um importando o outro) e comparar comportamento caso a caso | corrigido por caso (2026-12-05, lane F2): ver a tabela caso a caso abaixo; o dono único é decisão do dono |

### U08-ORQ-002 caso a caso (fechamento 2026-12-05, lane F2)

Cada correção do histórico do `edit-diff` do coding-agent (`git log -p --follow`, de `1ed009e2c` a `889a21c6f`)
contra o que o durable tinha. "Falsificado" = o durable não tinha o defeito.

| caso | correção do coding-agent | durable tinha o defeito? | resultado |
| --- | --- | --- | --- |
| sobreposição antes do casamento | `assertNonOverlapping` sobre os casamentos exatos/fuzzy antes de aplicar (`a34c16261`) | não — já portado por P2, mesma lógica e mesma ordem | falsificado |
| finais de linha `\r` sozinhos | `applyReplacementsToOriginal` + `getLineEndingAt` (`d448c51e2`, #11751) | não — portado por P2 (U08-P2-002), testes "keeps a lone CR..." e "keeps the CR line endings..." já existiam | falsificado |
| casamento exato/fuzzy por edição | `exactMatched`/`fuzzyMatched` separados (`a34c16261`) | não — portado por P2 (U08-P2-003/004) | falsificado |
| dicas de não-encontrado: linhas das duplicatas | `getOccurrenceLineNumbers` + "(at lines ...)" e "Include surrounding lines in oldText to match uniquely." (`89182bdf4`, posterior ao port de P2) | sim — erro sem as linhas e com o conselho fraco "Please provide more context" | corrigido: portado; teste "names the lines of the duplicate occurrences" (vermelho: mensagem sem "(at lines 2, 5)"; verde 14/14) |
| dicas de não-encontrado: conselho de releitura | "Re-read the relevant line range with the read tool before retrying." (`89182bdf4`) | sim — erro de não-encontrado sem o conselho | corrigido: portado; teste "advises re-reading the file when the text is not found" (vermelho: mensagem sem o conselho; verde) |
| diff janelado | `generateEditDiff`/`getDiffWindows` (`d448c51e2`, #11751: o diff do arquivo inteiro podia estourar a memória depois de o arquivo já ter sido gravado, falhando uma edição que aconteceu) | sim — `edit.ts` diffava o arquivo inteiro duas vezes depois da escrita | corrigido: portado o diff janelado (`generateEditDiff` em `edit-diff.ts`, `edit.ts` o usa uma vez); testes "matches the whole-file diff ... (generateEditDiff)" (vermelho: `TypeError: generateEditDiff is not a function`) e de hunks/linhas de edições distantes; a reprodução de memória/tempo não é testável em unidade (jsdiff é rápido nos casos comuns), a equivalência de saída é o que se prova |
| `missHint` | módulo `edit-miss-hint.ts`, atrás de `experimental.editMissHint` (`d0937caec`) | não como defeito: é experimento opt-in, desligado por padrão no próprio coding-agent — o comportamento padrão dos dois é o mesmo; durable não tem canal de experimentos e portá-lo ligado seria decisão de produto | falsificado como defeito; segue divergência documentada no cabeçalho |
| `replaceAll` | recurso do contrato `Edit` do coding-agent | não — o esquema do durable não o anuncia; lacuna de recurso, não defeito | falsificado como defeito; decisão de produto já registrada (08d-durable-p2, item 7) |
| UTF-16 LE / BOM | `decodeEditableBuffer` edita UTF-16 (`8a5819f3e`) | não — durable recusa não-UTF-8 em vez de corromper (U08-P2-001); editar UTF-16 é recurso | falsificado como defeito; divergência documentada |
| prévia da TUI `computeEditsDiff` | guarda de caminho e leitura UTF-16 na prévia | não — durable não tem prévia de TUI | falsificado (não se aplica) |

Decisão do dono (não implementar nesta lane): o dono único da regra de casamento de edições — um pacote folha novo
(por exemplo `@nycode/edit-text`, sem dependências além de `diff`) importado pelos dois, ou a cópia divergente fica
com a obrigação de espelhamento que o cabeçalho de `edit-diff.ts` já declara? Enquanto não há decisão, a cópia fica
(decisão registrada em H-057) e o cabeçalho passa a listar só `replaceAll`, `missHint` e a prévia/UTF-16 como
divergências.

Tipagem estrita (`noUncheckedIndexedAccess`) zerada em `src/tools/file-operations/edit-diff.ts` (24), `src/truncate.ts` (3) e
nas leituras de índice de `src/storage/memory.ts` (6): `findIndex` onde o laço só procurava, iteração por valores, e
`lineSpanAt`/`idAt` que lançam erro interno explícito no índice que as buscas garantem. Ficam para a lane os erros de
`exactOptionalPropertyTypes` das interfaces exportadas (`ConversationQuery`, `TaskQuery`, `SubmissionQuery`, `Resumed`,
`Storage`/`GuardedStorage`, `DocumentAddress`): alargar o tipo público ou mudar cada chamada é decisão de API.
