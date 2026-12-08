# Port do snapshot #537 para o main (2026-12-08)

Fonte: `origin/wip/main-checkout-snapshot-2026-12-04b` (pai `5845b49b6`), PR #537. Base do port: `origin/main`
`de889bcf5`, branch `chore/port-snapshot-537`. Decisão: [ADR-0041](../../ADR.md).

## Portado

| Item | O que entrou | Teste |
|---|---|---|
| A06 | aviso de chave desconhecida em `settings.json` e `mcp.json`; `nycode config explain [--json]` | `test/core/settings/settings-explain.test.ts` |
| C05 | política de egress `web.allowedDomains`/`web.blockedDomains` (+ `NYCODE_WEB_*_DOMAINS`) em `web_fetch` (cada salto de redirect) e `web_search` (resultados e endpoint da API); configuração de projeto ignorada | `test/extensions/web/egress/egress-policy.test.ts` |
| C07 | o gate de conclusão bloqueia uma vez quando o turno adicionou um skip incondicional de teste | `test/extensions/completion-gate/test-skips.test.ts` |
| C06 (resto) | skill `context: fork` passa `allowed-tools`/`disallowed-tools` ao filho; lista vazia vira `--no-tools`; grants `prefix*` do agente valem | `test/extensions/claude-skills/forked-skill-tool-scope.test.ts` |
| A05 (parte) | `--stats`: linha de tokens e custo no stderr ao fim do print em texto | `test/modes/print-mode.test.ts`, `test/cli/args/session-and-resource-flags.test.ts` |
| C10 | atributo `nycode.error.category` nos spans de erro do diagnóstico (model, tool, permission, hook, mcp, budget, loop) | `test/extensions/diagnostics/error-category/error-category.test.ts` |
| A08 | hook `PostToolBatch` dispara no `turn_end` com as tools do lote; feedback vira uma mensagem oculta | `test/extensions/claude-hooks/bridge/post-tool-batch.test.ts` (vermelho 4/5 sem o handler) |

## Fora do port (o main já tem ou decidiu diferente)

| Item do snapshot | Motivo |
|---|---|
| B02 dedup de `read` | o main tem `NYCODE_READ_DEDUP` (desligado por decisão: ganho de 4%) |
| A05 `--max-cost-usd`, `--max-turns`, soma de custo de subagentes | o main tem `--max-budget-usd` e `--max-turns`; custo de subagente já entra por `appendUsage` |
| evento `session_stats` no stream JSON | contrato de wire novo sem pedido; o resultado JSON já traz o custo |
| MCP stdio com allowlist de env por padrão e `inheritEnv` | o main tem o filtro opt-in `NYCODE_MCP_ENV_FILTER=1` (achado 20); ligar por padrão quebra servidores que herdam tokens |
| MCP pinning que põe tool em quarentena | o main fixa por SHA-256 e só avisa (auditoria Q-06), por decisão |
| cache de `tools/list` por `ttlMs` | o changelog da spec draft do MCP não traz `ttlMs` em listas (consulta em 2026-12-08); ganho de uma listagem por reconexão |
| team `blockedBy`, `releaseTask`, normalização de caminhos | já no main (com detecção de ciclo e `expectedRevision`) |
| `routing/capabilities.ts` (estreitamento por spawn) | já no main |
| `sandbox.ts`, output-schema, `.claude/*`, Python do bench, versões de docs/ADR do snapshot, `git_guard` | superados pelo main ou fora do produto (triagem anterior) |

## Verificação

O primeiro gate (HEAD `57a39840c`) pegou três falhas do port, corrigidas em `702c419b0`: tipos estritos em
`settings-explain.ts` (o `tsc` do build; o Vitest não checa tipos), aviso de chave desconhecida gravado como erro de
carga (o `/config` do claude-compat e o `/focus` recusavam gravar o arquivo; agora é `drainWarnings()`) e dois
diretórios de teste com 8 arquivos. Duas falhas fora do diff: o teste de custo por membro do Chord (16.384 membros,
sensível a carga, passa isolado) e o `rmSync` da limpeza do `native-cli-e2e` (`ENOTEMPTY`).

## Achado fora do escopo

`buildPageExtractionPrompt` em `extensions/web/index.ts` é exportado e testado, mas `answerFromPage` monta o próprio
enquadramento sem usá-lo. Não mexido aqui.
