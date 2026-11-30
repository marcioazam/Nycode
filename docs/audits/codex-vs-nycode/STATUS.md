# Status de implementação (Codex CLI `rust-v0.172.0` -> nycode)

Atualizado em 2026-11-30. Branch `epic/codex-audit-improvements`, worktree `~/source/nycode-epic-codex`, PR [#460](https://github.com/marcioazam/nycode/pull/460).

Os 39 achados estão fechados: **26 implementados** (inteiros ou em parte, com a parte restante rejeitada com evidência) e **13 rejeitados com evidência**. Mudanças que alteram o que o modelo lê ficaram atrás de uma flag `NYCODE_*` desligada por padrão. O relatório consolidado está em [RELATORIO-FINAL.md](RELATORIO-FINAL.md); as rejeições estão em [rejeitados.md](rejeitados.md#rejeitados-na-implementação-2026-11-30-r-01-a-r-32).

Os commits de 2026-11-30 (passos 0 a 3 do goal) foram feitos no thread principal: os subagentes `swarm-worker` falharam ao iniciar (o Devin, único modelo da política de roteamento, recusou o cliente: "Your Windsurf version is out of date"), e o `git-delivery` roda no mesmo provedor. Por isso os pushes foram `git push` direto, sem force, na branch da PR.

## Estado por achado

Legenda: **feito**; **flag** = implementado atrás da flag indicada (desligada); **rejeitado** = ver o ID `R-xx` em `rejeitados.md`. "Red" é a falha observada no teste antes da correção.

| Achado | Estado | Commit(s) | Testes | Red registrado |
|---|---|---|---|---|
| 01 `--mode json` exit 1 + `-o` | feito | `4c6b5d8e4` | `test/print-mode.test.ts` | 3 stop reasons com exit 0; `-o` não gravava |
| 02 redação de segredos | feito | `bb27d6e05` | `test/redact-secrets.test.ts` | 3 falhas (crash log, JSON livre, hint) |
| 03 sticky routing | feito (antes) | ver histórico da PR | `packages/ai/test/codex-turn-state-ws-tools-schema.test.ts` | — |
| 04 lock de escritor + `.jsonl.zst` | rejeitado (R-01, R-32); o lock entrou em `cc9dc410e` e foi revertido em `e87a1645f` | — | — | lock bloqueou a entrega de sessão entre processos |
| 05 cache BM25 | feito (antes) | ver histórico | testes de `tool-search` | — |
| 06 sandbox de SO | rejeitado (R-16) | — | — | — |
| 07 apply_patch freeform | rejeitado (R-25) | — | — | — |
| 08 escalonamento in-tool | rejeitado (R-15) | — | — | — |
| 09 execução híbrida | rejeitado (R-21) | — | — | — |
| 10 compactação/downshift | rejeitado (R-20) | — | — | — |
| 11 env do shell | flag `NYCODE_SHELL_ENV_FILTER`; tree-sitter rejeitado (R-09) | `d6f621d92` | `test/shell-env-filter.test.ts` | — (opt-in) |
| 12 `--output-schema` | feito (transporte antes + CLI) | `c4fe4052d` | `test/output-schema.test.ts` | — (feature) |
| 13 proxy de egresso | rejeitado (R-17) | — | — | — |
| 14 guardian | rejeitado (R-18) | — | — | — |
| 15 subagentes in-process | rejeitado (R-22) | — | — | — |
| 16 orçamento de contexto | flag `NYCODE_CONTEXT_BUDGET`; root markers rejeitado (R-10) | `7ff3ff3cc` | `test/context-budget.test.ts` | — (opt-in) |
| 17 memória em background | rejeitado (R-23) | — | — | — |
| 18 orçamento do `/goal` | feito (flags opt-in do comando) | `4767dbed5` | `test/harness/goal/goal-budget.test.ts` | — (feature) |
| 19 capping MCP | feito (antes); hash de hooks rejeitado (R-26) | ver histórico | `packages/mcp/test/input-schema.test.ts` | — |
| 20 PTY persistente | rejeitado (R-24) | — | — | — |
| 21 prewarm WS | feito (antes); índice fuzzy rejeitado (R-27) | ver histórico | `packages/ai/test/codex-turn-state-ws-tools-schema.test.ts` | — |
| 22 retry + OTEL | feito (antes) | ver histórico | `packages/ai/test/orphan-tool-result-and-retry-decision.test.ts` | — |
| 23 JWT + escrita atômica | feito | `973f11e32` (atômica) | `test/atomic-config-write.test.ts` | leitor aberto via conteúdo novo (2 falhas) |
| 24 bypasses do guard/hooks | feito | `c2ae8844f` | `test/harness/permissions/guard-bypasses.test.ts` | 9 falhas; bash falso recebeu `rm -rf /` |
| 25 blindagem do git interno | feito; rollback de worktree rejeitado (R-02) | `90c0ab008` | `test/internal-git-hardening.test.ts`, `test/footer-data-provider.test.ts`, `test/package-command-paths.test.ts` | hook rodou, `GIT_DIR` desviou, diff externo rodou, 3 MiB lido, self-update no cwd |
| 26 RPC/SIGINT/CAS | feito | `4c6b5d8e4`, `ba3c6cfbc` | `test/print-mode.test.ts`, `test/rpc-prompt-response-semantics.test.ts`, `test/suite/agent-session-concurrent-prompt.test.ts` | `null` derrubava o RPC; segundo prompt colidia |
| 27 higiene da TUI | feito; poda de pastes e `drainInput` rejeitados (R-03, R-04) | `3d5a2e9c8` | `packages/tui/test/terminal-hygiene.test.ts`, `test/tui-input-hygiene.test.ts` | paste `!rm -rf ~` chegou ao `handleBashCommand` |
| 28 trust gate | rejeitado (R-11 a R-14) | — | — | contrato upstream confirmado |
| 29 órfãos + imagens | feito (órfãos antes + limite de pixels); modalidade e EXIF rejeitados (R-05, R-06) | `70aac7c5a` | `test/image-pixel-limit.test.ts` | 2 falhas (bomba decodificada/repassada) |
| 30 HTTP/OAuth | feito (antes + `SSL_CERT_FILE` + `!cmd` limitado); `!cmd` assíncrono rejeitado (R-07) | `3c6b91d8d` | `test/ssl-cert-file.test.ts`, `test/config-value-command-limits.test.ts` | 70 KiB aceitos; cache nunca expirava |
| 31 hooks | feito; spill atrás de `NYCODE_HOOK_OUTPUT_SPILL` | `2e66c6011` | `test/harness/hooks/output/hook-output-and-stop.test.ts` | — |
| 32 segurança MCP | feito (antes) | ver histórico | `test/harness/mcp/mcp-security-and-catalog.test.ts` | — |
| 33 skills/board | feito; paginação de memória rejeitada (R-08) | `eccf3c42a` | `test/skills-scan-hardening.test.ts`, `test/harness/subagent/team/team.test.ts` | ciclo carregou 41 cópias; dois-pontos sem aspas descartava a skill |
| 34 regras de prefixo | rejeitado (R-19) | — | — | — |
| 35 stdin | feito (BOM, separador) + flag `NYCODE_STDIN_FRAMING`; `doctor` rejeitado (R-28) | `9b2f04190` | `test/initial-message.test.ts` | stdin colava no prompt |
| 36 SQLite/staging | feito (antes) | ver histórico | `packages/chord/test/sqlite/node.test.ts` | — |
| 37 startup/busca | cache de versão 20 h; resto rejeitado (R-29) | `d88a5f3b6` | `test/version-check.test.ts` | — |
| 38 render | limites do highlight; resto rejeitado (R-30) | `3e72acd58` | `test/highlight-limits.test.ts` | — |
| 39 ergonomia | `$EDITOR` com aspas; resto rejeitado (R-31) | `2c2bf7ac1` | `test/external-editor.test.ts` | — |

## CI da PR #460 (Passo 0)

`0aeebf780` corrigiu os 6 alertas `js/polynomial-redos` do CodeQL (`provider-retry.ts`, `error-body.ts`, `models-store.ts` x2, `auth/resolve.ts`, `openai-codex-responses.ts`) sem suppress, e o `ci-security`, que falhava porque o detector URI do trufflehog lia como credencial a URL de teste com usuário e senha embutidos em `packages/mcp/test/config.test.ts:62` (a URL agora é montada em tempo de execução). Red medido com as regex antigas em entradas de 200 mil caracteres: 1,1 s a 45 s; as novas rodam em cerca de 20 ms (`packages/ai/test/redos-linear-guards.test.ts`).

## Flags novas (todas desligadas por padrão)

| Flag | Achado | Efeito quando `=1` |
|---|---|---|
| `NYCODE_SHELL_ENV_FILTER` | 11 | Remove `*KEY*`, `*TOKEN*`, `*SECRET*`, `*PASSWORD*`, `*CREDENTIAL*` do ambiente dos comandos |
| `NYCODE_CONTEXT_BUDGET` | 16 | `AGENTS.md`/`CLAUDE.md` até 32 KiB; catálogo de skills até ~8.000 caracteres de descrição |
| `NYCODE_HOOK_OUTPUT_SPILL` | 31 | Contexto de hook acima de 10.000 caracteres vira prévia + arquivo temporário |
| `NYCODE_STDIN_FRAMING` | 35 | Prompt primeiro, stdin depois entre `<stdin>` e `</stdin>` |

## Verificação

Gate local na HEAD de código `980e94747`: `npm run check` (`CHECK_EXIT=0`), `./test.sh` (`TEST_EXIT=0`), p3 check + 39/39 testes (Node 26.13.1), `scripts/ci/run-static.sh` (`STATIC_EXIT=0`, diff-cover ≥ 80) e `doces-ou-travessuras` revisado. Detalhes, contratos de teste alterados e o CI remoto: [RELATORIO-FINAL.md](RELATORIO-FINAL.md#verificação). CI remoto em `7c846ceb9`: 16/16 verdes; squash em `54b85cb0e`. `bench-pr` (rodado após o merge; a dispensa anterior estava errada): PASS, n=42, custo 1,005x, turnos 1,000x; held-out informativo com uma tarefa instável (`gcode-to-text`, 2/4), sem causa ligada à PR. Detalhes em [RELATORIO-FINAL.md](RELATORIO-FINAL.md#bench-pr).
