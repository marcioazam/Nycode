# Status de implementacao (ZCode v4.0.0 -> nycode)

Atualizado em 2026-11-29. Branch `docs/zcode-vs-nycode-audit`, PR #455.

Todos os 26 achados foram tratados: implementados, ou rejeitados com motivo registrado abaixo e, quando cabe, com
teste que documenta o motivo. Os achados de classe B mudam o comportamento do modelo e ficam atras de flag `NYCODE_*`
(desligada por padrao) ate o eval do `bench/`; os que corrigem bug sem custo de tokens ficam ligados.

## Por achado

| Achado | Estado | Onde | Padrao |
| :--- | :--- | :--- | :--- |
| 01 | Implementado | `scripts/ci/lint/boundaries/layer_boundaries.py` no `run-static.sh` | Gate de CI |
| 02 | Implementado | `test/suite/prefix-continuity.*` | Teste |
| 03 | Implementado | jitter em `ai/src/utils/provider-retry.ts`, codigos de negocio em `ai/src/utils/retry.ts` | Ligado |
| 04 | Implementado | trust por digest (`trust-manager.ts`, `project-trust.ts`), timeout de handshake MCP | Ligado |
| 05 | Implementado | `branchGeneration` em `session-mailbox.ts`, `required` sem defaults no MCP | Ligado |
| 06 | Implementado | `test/suite/session-state-matrix.test.ts` | Teste |
| 07 | Implementado | `compaction/auto-compact-breaker.ts` | `NYCODE_AUTOCOMPACT_BREAKER=1` |
| 08 | Implementado | `compaction/microcompact.ts` | `NYCODE_MICROCOMPACT=1` |
| 09 | Implementado | `tools/file-read-state.ts` (stub de releitura) | `NYCODE_READ_DEDUP=1` |
| 10 | Rejeitado | ver "Rejeicoes e desvios" | - |
| 11 | Implementado | `compaction/summary-checkpoint.ts` (sem mudanca de prompt) | Ligado |
| 12 | Parcial por decisao | `shlex.ts` marca palavras de pontuacao entre aspas; corpus adversarial | Ligado |
| 13 | Implementado | retry de completion vazia e `signedReasoningReset` em `agent-session.ts` | Ligado |
| 14 | Desvio | `extensions/codemode/precheck.ts` no lugar do typecheck | `NYCODE_CODEMODE_PRECHECK=1` |
| 15 | Implementado | `<goal_condition>` escapada, `/plan` x `/goal`, aviso de subagente parado | Ligado; aviso: `NYCODE_SUBAGENT_STALL_WARN=1` |
| 16 | Implementado | `utils/safe-git.ts`, busca de PATH sem spawn em `utils/shell.ts`, SHA-256 de fd/rg | Ligado |
| 17 | Implementado | spans `!`/`@file` antes de `$ARGUMENTS`, guarda de ciclos de symlink em skills | Ligado |
| 18 | Implementado | `sanitizeErrorText`, redacao em crash/bug-report/MCP, `utils/atomic-write.ts` | Ligado |
| 19 | Implementado | JSONL linear, `RpcClient.stop()`/abort, abort de preflight, `data:` em imagens | Ligado |
| 20 | Implementado | Job Object suspenso (Windows), `startTime` em `/proc`, breakdown do `/context` | Ligado |
| 21 | Implementado | closure de `dist/` do codemode, baselines DDL (durable, chord store, chord telemetria), headers ELF/Mach-O/PE, tar deterministico | Gate de CI |
| 22 | Implementado | `compaction/summary-recovery.ts` | `NYCODE_COMPACT_CACHE_REUSE=1`, `NYCODE_COMPACT_PTL_RETRY=1` |
| 23 | Implementado | lotes contiguos, aviso de repeticao, continuacao `length` em `agent-loop.ts` | Lotes e aviso ligados; continuacao: `NYCODE_OUTPUT_TOKEN_CONTINUE=1` |
| 24 | Implementado | read-before-edit, prefixo de linha no edit, exit 1 semantico, guardas do `web_fetch` | `NYCODE_READ_BEFORE_EDIT=1`, `NYCODE_EDIT_MATCHERS=1`, `NYCODE_BASH_SEMANTIC_EXIT=1`; guardas web ligadas |
| 25 | Implementado | recheck de `updatedInput` no gate, `wrapSystemReminder`, settle e moldura de subagente | Recheck e reminder ligados; `NYCODE_SUBAGENT_HEADLESS_SETTLE=1`, `NYCODE_SUBAGENT_HANDBACK_FRAME=1` |
| 26 | Implementado | `foldUnsupportedKeywords`, AIMD e `ProviderStopError` (subagente e codemode durable), `preferProviderOrError` | `NYCODE_STRICT_SCHEMA_FOLD=1`, `NYCODE_STRICT_PROVIDER_SCOPE=1`; codemode durable: opcao `stopOnModelAuthFailure` |

## Rejeicoes e desvios

- **10 (catalogo incremental de skills)**: rejeitado. O transcript ja e append-only: um `/reload` de skills sai como
  mensagem de sistema posterior que corrige a secao pelo nome, entao provedores que aceitam system no meio da conversa
  mantem o prefixo em cache. Nos que nao aceitam (Google, Vertex, Bedrock), toda correcao e dobrada na primeira
  mensagem de sistema e o `/reload` reescreve a cabeca de qualquer jeito. Um catalogo indexado por SHA-256 nao muda
  nenhum dos dois casos. Prova: `test/suite/skills-reload-prefix.test.ts`.
- **12 (parser AST e `guardedSingleUse`)**: o parser AST (`unbash`) traria uma dependencia nova para fechar uma classe
  de escape que a correcao do `shlex` ja fecha (palavras de pontuacao entre aspas lidas como operador). O
  `guardedSingleUse` duplica o "ask" do guard, que ja e pontual por chamada. O corpus adversarial de 33 casos
  (`test/harness/permissions/guard/adversarial-corpus.test.ts`) fica como regressao.
- **14 (typecheck TypeScript no codemode)**: carregar o compilador custa RAM e latencia no worker. A parte de sintaxe
  e redundante: o QuickJS compila o script inteiro antes de rodar (fixado por teste). O ganho real, falhar antes da
  primeira chamada aninhada quando o script le um `tools.<nome>` inexistente, vem do precheck lexico.
- **22 (fallback non-stream)**: a compactacao usa `completeSimple`, que ja agrega o stream; um resumo vazio ou com
  erro e rejeitado e cai no resumo textual (`summary-recovery.ts`). Nao ha caminho non-stream distinto nos
  provedores do nycode para usar como fallback.
- **20 (teste Rust no Windows)**: o teste do Job Object so roda em target Windows; aqui fica `cargo check` e o CI de
  Windows.

## Correcoes da finalizacao (2026-11-29)

- Escrita atomica: o `mode` passado ao `writeFileSync` e mascarado pelo umask; agora `chmodSync` aplica o modo
  preservado ou pedido exatamente (o CI tem umask 022 e acusou 0o640 no lugar de 0o660).
- `process.env` lido sem guarda em pacotes que rodam fora do Node: `ai/constrained-sampling.ts` usa
  `getProviderEnvValue`, `agent-loop.ts` usa `envFlag`, e o codemode do durable troca a env
  `NYCODE_CODEMODE_PROVIDER_STOP` pela opcao `stopOnModelAuthFailure` (workerd nao tem `process`).
- Testes alinhados ao contrato novo: busca de PATH no proprio processo, argumentos de git isolados, lembretes via
  `wrapSystemReminder`.
- Baselines DDL do chord (`test/store/schema-baseline.sql`, `test/telemetry-sqlite-schema-baseline.sql`).
- Teste do AIMD e do stop por autenticacao no codemode do durable.

## Verificacao

Ver o relatorio da PR #455 (gate local completo e bench na cabeca final).
