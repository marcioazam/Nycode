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
