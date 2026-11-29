# Implementação dos achados (`dsh` -> `nycode`)

Estado da implementação dos `34` achados do [backlog](backlog.md) nesta branch (PR `#454`). Regra usada:

- **Classe A**: entra ligada, porque não muda prompt, schema nem comportamento nominal do modelo.
- **Classe B**: entra **desligada** atrás de `experimental.*` em `settings.json` (ou da variável `NYCODE_EXP_*`), com `0` token a mais no Turno 1 enquanto estiver desligada. Ligar por padrão depende de uma rodada de `bench/` que aceite a mudança (custo pago, fora desta PR). Os itens B que só removem ruído sem mudar o que o modelo decide (`14`, `16`, `28`, `30` e a deduplicação de `31`) entram ligados e passam pelo `bench-pr` da PR.

Todos os testes são offline (provedor `faux`, servidores loopback, repositórios git temporários).

## Classe A

| Achado | Estado | Onde | Teste |
|---|---|---|---|
| `01` pool de concorrência e barreiras | Feito | `packages/agent/src/agent-loop.ts` (`maxParallelToolCalls = 10`) | `packages/agent/test/agent-loop-concurrency.test.ts` |
| `02` sandbox de SO | Feito, opt-in (`sandbox.mode`) | `core/permissions/os-sandbox.ts` | `test/shell-pid-proxy-sandbox.test.ts` |
| `03` escrita atômica | Feito | `core/tools/atomic-write.ts` | `test/atomic-write-and-spill.test.ts` |
| `04` lock de sessão, `flush` e tool calls órfãs | Feito | `core/session-manager.ts`, `core/agent-session.ts`, `agent-loop.ts` | `test/session-shutdown-run-hardening.test.ts` |
| `05` TTL e diretório privado de spill | Feito | `utils/output-files.ts` | `test/atomic-write-and-spill.test.ts` |
| `06` redação e teto do OTLP | Feito | `extensions/diagnostico/observabilidade/exportar.ts` | `test/harness/extensions/diagnostico/obs/exportar.test.ts` |
| `17` encerramento em `5 s` e segundo sinal | Feito | `core/process-shutdown.ts`, modos `print`, `rpc` e interativo | `test/session-shutdown-run-hardening.test.ts` |
| `18` hardening git em worktree | Feito | `extensions/subagent/core/worktree.ts` | `test/subagent-worktree-team-hardening.test.ts` |
| `19` contenção de erro e teto de spill | Feito | `core/tools/output-accumulator.ts` | `test/output-spill-heap-guard.test.ts` |
| `20` `waitFor` por evento e teto UTF-8 | Feito | `extensions/run/registry.ts` | `test/session-shutdown-run-hardening.test.ts` |
| `21` versão futura e migração atômica | Feito | `core/session-manager.ts` | `test/session-shutdown-run-hardening.test.ts` |
| `22` sanitização e origem do título | Feito | `core/session-manager.ts`, `extensions/session-title/` | `test/session-shutdown-run-hardening.test.ts` |
| `23` redação de segredos MCP | Feito | `packages/mcp`, `extensions/mcp/runtime/` | `test/mcp-secret-redaction.test.ts` |
| `24` cerca `{pid, started}` e job Win32 suspenso | Feito | `utils/shell.ts`, `core/exec.ts`, `packages/env/daemon` | `cargo test` e `test/shell-pid-proxy-sandbox.test.ts` |
| `25` servidor de falhas HTTP/SSE | Feito | `packages/ai/test/http-sse-fault-server.ts` | `packages/ai/test/http-sse-fault-injection.test.ts` |
| `26` política de proxy | Feito | `core/http-proxy-policy.ts`, `core/http-dispatcher.ts` | `test/shell-pid-proxy-sandbox.test.ts` |
| `27` busca fuzzy com diacríticos e CJK | Feito | `packages/tui/src/fuzzy.ts` | `packages/tui/test/fuzzy.test.ts` |
| `33` guardas de heap e retenção | Feito | `core/tools/output-accumulator.ts` | `test/output-spill-heap-guard.test.ts` |
| `34` links Markdown, proxy no Vitest e `catch` vazio | Feito | `scripts/check-refs.py`, `vitest.base.ts`, `scripts/check-empty-catch.mjs` | `scripts/test_check_refs.py`, `scripts/check-empty-catch.test.mjs` |

## Classe B

| Achado | Estado | Chave | Teste |
|---|---|---|---|
| `07` pruner de `toolResult` antes da compactação | Etapa 1 feita (poda sem LLM; pula o resumo quando basta) | `experimental.pruneToolResults` | `test/experimental-features.test.ts` |
| `08` prefixo estável para `memory` e arquivos de contexto | Feito: índice de memória congelado até compactação/reload e `AGENTS.md`/`CLAUDE.md` idênticos carregados uma vez | `experimental.freezeMemorySnapshot` | `test/experimental-features.test.ts` |
| `09` spill em `grep`/`find` e offload de imagens | Spill feito (ligado); offload de imagens antigas no estouro de contexto feito | `experimental.imageOffloadOnOverflow` | `test/atomic-write-and-spill.test.ts`, `test/suite/agent-session-experimental.test.ts` |
| `10` `forkContext` no subagente | Feito (modo single em primeiro plano, mesmo modelo do pai, recusa acima de `60%` da janela) | `experimental.subagentForkContext` | `test/experimental-features.test.ts` |
| `11` lembrete `[3, 5, 8]` e retry de resposta vazia | Feito | `experimental.loopGuard`, `experimental.emptyResponseRetry` | `test/suite/agent-session-experimental.test.ts` |
| `12` preset minimal com PTY | Adiado | — | — |
| `13` promoção do `bash` em timeout | Já existia | `tools.bash.backgroundOnTimeout` | testes existentes |
| `14` DAG `blockedBy` e CAS no `team` | Feito (o `team` já é opt-in) | `NYCODE_TEAMS=1` | `test/subagent-worktree-team-hardening.test.ts` |
| `15` busca FTS5 entre sessões | Feito (`session_search` com exposure `deferred`, índice aberto na primeira busca) | `experimental.sessionSearch` | `test/experimental-features.test.ts` |
| `16` guarda de `next()` duplo | Feito | — | `test/session-shutdown-run-hardening.test.ts` |
| `28` supressão pós-`stop`, orçamento de wakeups e cursor | Feito | — | `test/session-shutdown-run-hardening.test.ts` |
| `29` rota `/anthropic` do `deepseek-flash` e visão V4.1 | Estimativa visual V4.1 feita; troca de rota adiada | — | `packages/ai/test/deepseek-image-tokens.test.ts` |
| `30` `PAGER=cat` e preâmbulo PowerShell | Feito | — | `test/shell-pid-proxy-sandbox.test.ts` |
| `31` `outputSchema`, `omitClosingText` | `outputSchema` feito (tool `structured_output` no filho); deduplicação feita (ligada); turnos vazios já eram ignorados por `getFinalOutput` | `experimental.subagentOutputSchema` | `test/experimental-features.test.ts`, `test/subagent-worktree-team-hardening.test.ts` |
| `32` delta ancorado na última `usage` | Feito; o estimador de `chars/token` fica como está, porque o delta usa o mesmo estimador nos dois lados e o viés se cancela | `experimental.anchoredContextDelta` | `test/experimental-features.test.ts`, `test/suite/agent-session-experimental.test.ts` |

## Adiados, com o motivo

- **`12` preset minimal com PTY persistente**: troca o conjunto de ferramentas do modelo inteiro e exige um PTY com prontidão `OSC 133;D`; sem rodada de `bench/` não há como saber se o corte de `-3.497` tokens no Turno 1 compensa a perda de assertividade.
- **`29` rota `/anthropic` como padrão do `deepseek-flash`**: muda o catálogo de modelos de todos os usuários; precisa de medição de cache com o provedor real.
- **`07` etapa 2 (resumo reaproveitando o prefixo em cache)**: só se mede com cache de provedor real.
- **`08` itens de `plan-mode` e parada na raiz `.git`**: mudam ferramentas e regras visíveis ao modelo; ficam para a rodada de eval do `freezeMemorySnapshot`.
- **`31` `X_OK` no binário do filho**: não se aplica; o `nycode` não aceita caminho de binário customizado para o filho, e o `resume` já recusa um `cwd` que sumiu.

## Como avaliar uma chave

Ligue a chave numa rodada de `bench/` (`bench/tools/bench-pr.sh`, regras em `docs/bench/RUNBOOK.md`), compare com as referências guardadas sem reexecutar os braços de referência e só então mude o padrão em `SETTINGS_DEFAULTS.experimental`.

## Estado da verificação desta PR

Concluído (com saída verificada):

- [x] `npm run check` sem erros nem avisos.
- [x] `npm run build`.
- [x] `cargo test` (`19/19`) e `cargo check --target x86_64-pc-windows-gnu` em `packages/env/daemon`.
- [x] `check-refs.py`, `residuo.py`, `criterio2.py`, `core_scope.py` e `markdownlint` nos documentos alterados.
- [x] `instruction_budget.py check`: delta `-3` tokens.
- [x] Suítes afetadas do `coding-agent` (`1411` testes passaram; a única falha exigia `dist/`, gerado depois pelo `build`), mais os testes novos das tracks.

Pendente:

- [ ] `./test.sh` completo (iniciado e interrompido a pedido, sem resultado).
- [ ] `scripts/ci/run-static.sh` com cobertura `>= 80%` no diff.
- [ ] Revisar a saída de `scripts/check-leaks.sh`: reportou `identifiers: FINDINGS`, com acertos em `node_modules`; não confirmado se algum vem desta PR.
- [ ] Rodada do `bench-pr` (`bench/run.py affects` classificou a PR como funcional).
- [ ] Rodadas de `bench/` para decidir o padrão de cada chave `experimental.*`.
- [ ] Itens adiados listados acima (`12`, rota do `29`, etapa 2 do `07`, partes do `08`).
- [ ] Registrar em ADR a decisão do bloco `experimental.*` (o arquivo `docs/ADR.md` não existe nesta árvore).
