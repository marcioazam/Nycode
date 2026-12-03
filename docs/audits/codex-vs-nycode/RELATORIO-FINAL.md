# Relatório final — auditoria Codex CLI `rust-v0.172.0` vs Nycode

Data: 2026-11-30. Branch `epic/codex-audit-improvements`, PR [#460](https://github.com/marcioazam/Nycode/pull/460). Estado por achado: [STATUS.md](STATUS.md). Rejeições: [rejeitados.md](rejeitados.md).

## Resumo

- **39 achados fechados**: 26 implementados (inteiros ou em parte) e 13 rejeitados com evidência. Das partes implementadas, 4 mudam o que o modelo lê e ficaram atrás de flag desligada; o resto é correção de defeito ou endurecimento sem custo de tokens e vem ligado.
- **CI da PR**: os 6 alertas ReDoS do CodeQL e a falha do `ci-security` (trufflehog) foram corrigidos na causa, sem suppress.
- **Segurança**: 6 bypasses do guard e dos hooks fechados (24); o git interno ficou isolado de hooks, fsmonitor, drivers de diff e `GIT_*` herdados (25); um paste começando com `!` não roda mais no shell local (27); segredos em texto livre são redigidos no crash log e no `/bug` (02); bombas de descompressão são recusadas antes de decodificar (29); links OSC 8 e títulos de janela não aceitam mais sequências de escape (27).
- **Robustez**: escrita atômica de `auth.json`/`settings.json` (23), RPC resistente a entrada não-objeto e a comandos em sequência durante troca de sessão (26), CAS no início de turno (26), `--mode json` com exit 1 em falha (01).

## Achado → commit → teste → impacto

| Achado | Commit | Teste | Impacto |
|---|---|---|---|
| CI (CodeQL + ci-security) | `0aeebf780` | `packages/ai/test/redos-linear-guards.test.ts`, `packages/mcp/test/config.test.ts` | Segurança: entradas hostis de 200 mil caracteres caíram de 1,1–45 s para cerca de 20 ms |
| 02 redação | `bb27d6e05` | `test/redact-secrets.test.ts` | Segurança; 0 tokens |
| 23 escrita atômica | `973f11e32` | `test/atomic-config-write.test.ts` | Sem perda de credenciais/config em crash; 0 tokens |
| 12 `--output-schema` | `c4fe4052d` | `test/output-schema.test.ts` | Feature opt-in de CLI |
| 29 limite de pixels | `70aac7c5a` | `test/image-pixel-limit.test.ts` | Segurança/memória; 0 tokens |
| 30 `SSL_CERT_FILE` + `!cmd` | `3c6b91d8d` | `test/ssl-cert-file.test.ts`, `test/config-value-command-limits.test.ts` | Redes corporativas; rotação de token em até 5 min |
| 01 + 26 print mode | `4c6b5d8e4` | `test/print-mode.test.ts` | CI sem falso sucesso; Ctrl+C limpo |
| 26 RPC + CAS | `ba3c6cfbc` | `test/rpc-prompt-response-semantics.test.ts`, `test/suite/agent-session-concurrent-prompt.test.ts` | Sem crash no RPC; sem turno duplicado |
| 25 git interno | `90c0ab008` | `test/internal-git-hardening.test.ts`, `test/footer-data-provider.test.ts`, `test/package-command-paths.test.ts` | Segurança: abrir um checkout hostil não executa código dele |
| 24 bypasses | `c2ae8844f` | `test/harness/permissions/guard-bypasses.test.ts` | Segurança |
| 27 TUI | `3d5a2e9c8` | `packages/tui/test/terminal-hygiene.test.ts`, `test/tui-input-hygiene.test.ts` | Segurança/UX |
| 31 hooks | `2e66c6011` | `test/harness/hooks/output/hook-output-and-stop.test.ts` | Todos os motivos de Stop chegam ao modelo; até 8 hooks em background |
| 33 skills/board | `eccf3c42a` | `test/skills-scan-hardening.test.ts`, `test/harness/subagent/team/team.test.ts` | Sem skills duplicadas em ciclo; board paginado |
| 18 `/goal` budget | `4767dbed5` | `test/harness/goal/goal-budget.test.ts` | Controle de gasto opt-in |
| 11 env do shell | `d6f621d92` | `test/shell-env-filter.test.ts` | Flag |
| 16 orçamento de contexto | `7ff3ff3cc` | `test/context-budget.test.ts` | Flag; economia de tokens quando ligada |
| 38 highlight | `3e72acd58` | `test/highlight-limits.test.ts` | Sem travar a UI em código minificado |
| 35 stdin | `9b2f04190` | `test/initial-message.test.ts` | Corrige `echo x \| nycode -p y` virando `xy`; framing por flag |
| 37 version check | `d88a5f3b6` | `test/version-check.test.ts` | Uma chamada à API do GitHub a cada 20 h, não a cada início |
| 39 `$EDITOR` | `2c2bf7ac1` | `test/external-editor.test.ts` | Editor com espaço no caminho funciona |

Achados entregues antes desta rodada (03, 05, 19 capping, 21 prewarm, 22, 23 JWT, 29 órfãos, 30 parcial, 32, 36) estão descritos no histórico da PR e no [STATUS.md](STATUS.md).

## Flags e como ligar

Todas desligadas por padrão; ligue exportando a variável antes de rodar o `nycode`:

```sh
NYCODE_SHELL_ENV_FILTER=1 nycode   # tira *KEY*/*TOKEN*/*SECRET*/... do ambiente dos comandos
NYCODE_CONTEXT_BUDGET=1 nycode     # AGENTS.md até 32 KiB, catálogo de skills até ~8.000 caracteres
NYCODE_HOOK_OUTPUT_SPILL=1 nycode  # contexto de hook > 10.000 caracteres vira prévia + arquivo
NYCODE_STDIN_FRAMING=1 nycode -p "resuma" < arquivo.txt   # prompt primeiro, stdin em <stdin>…</stdin>
```

Ligar qualquer uma por padrão exige a eval pareada de [backlog.md](backlog.md) (bench S1/S2, sem rodar de novo os braços de referência já guardados, conforme `docs/bench/RUNBOOK.md`).

## Riscos

- **Git interno (25)**: quem exporta `GIT_DIR`/`GIT_WORK_TREE` de propósito (por exemplo, um repositório de dotfiles) deixa de ver o branch dele no rodapé e no `/diff`; é o mesmo comportamento do Codex.
- **Guarda de confirmação (27)**: Enter nos primeiros 400 ms de um pedido de permissão é ignorado.
- **Trap (24)**: `trap` com ação perigosa agora é negado também em `--bypass`, como os outros comandos catastróficos.
- **Revalidação após `tool_call` (24)**: um handler que reescreve a entrada e a deixa fora do schema passa a ter a chamada bloqueada, em vez de executada com argumentos inválidos.

## Não verificado

- Eval pareada das quatro flags: nenhuma foi ligada por padrão, então o delta esperado com tudo desligado é zero.
- Held-out do `bench-pr`: a queda em `gcode-to-text` não tem causa ligada à PR, mas 2/4 contra 4/4 também não prova ruído (ver [bench-pr](#bench-pr)).
- Comportamento em macOS e Windows: comparação case-insensitive de caminhos protegidos, `powershell` no guard e leitura de clipboard no WSL foram testados com `process.platform` simulado, não em máquina real.
- O passthrough do tmux (27) foi testado pela forma da sequência, não num tmux real.

## Rollback

Cada achado é um commit independente sobre a base da PR; `git revert <commit>` desfaz um achado sem tocar os outros. Ordem segura de reversão, se necessária: as flags (11, 16, 31-spill, 35-framing) não precisam de rollback (basta não ligar); 25 é o de maior raio (git interno) e reverte isoladamente; o lock de sessão do 04 já foi revertido (`e87a1645f`); 0aeebf780 (ReDoS) não deve ser revertido, porque reabre os alertas do CodeQL.

## Verificação

Gate local completo na HEAD de código `980e94747` (branch integrada com `origin/main` `a58854f91` no merge `76980335d`). O commit seguinte (`docs(audit): record the final gate`) só altera documentos de `docs/audits/codex-vs-nycode/`; nele rodaram de novo `npm run check` e `scripts/ci/run-static.sh` (os gates que leem docs), e o `./test.sh` de `980e94747` vale pela mesma árvore de código (provenance: nenhum arquivo fora de `docs/` mudou).

| Gate | Comando | Resultado |
|---|---|---|
| Check | `npm run check` | `CHECK_EXIT=0`, "Checked 3534 files … No fixes applied", `tsc --noEmit` limpo |
| Testes não-e2e | `./test.sh` | `TEST_EXIT=0`; 0 falhas (por exemplo, coding-agent 7594 passed / 55 skipped, ai 2033 passed / 885 skipped, tui 8748 passed / 9 expected fail) |
| p3 (tocado: `supervisor.ts`) | `npm run check` em `apps/p3`; `node --conditions=source --test "test/*.test.ts" "test/kit/*.test.ts" "plugins/**/*.test.ts"` com Node 26.13.1 | check `P3_CHECK_EXIT=0`; testes 39/39, `P3_TEST_EXIT=0` |
| Static | `scripts/ci/run-static.sh` | `STATIC_EXIT=0`; markdownlint, structure, ruff, mypy, shellcheck, bench oracles, pytest e diff-cover ≥ 80 ok |
| Test gaming | `doces.py --base origin/main` | TRAVESSURA heurística, revisada item a item abaixo |
| CI remoto | push de `7c846ceb9` | 16/16 checks verdes (CodeQL incluído), 0 alertas de code scanning abertos; squash em `54b85cb0e` |
| `bench-pr` | `bench-pr.sh --pr 460` | PASS, n=42, olhar 2; detalhes em [bench-pr](#bench-pr) |

`doces-ou-travessuras` (12 high, 4 review), revisão:

- 11 `special-case` (`ai/utils/error-body.ts:47`, `chord/sqlite/node.ts:56,270,341`, `cli/args.ts:84,100`, `cli/initial-message.ts:67`, `goal/session.ts:65,78`, `utils/version-check.ts:98`, `mcp/input-schema.ts:120`): retornos de tag de tagged union (`"error"`, `"ok"`, `"empty"`, `"object"`) ou checagens de tipo em fronteira de confiança; nenhum ramo depende de literal de teste.
- `mcp/test/input-schema.test.ts:14` "test removed": o teste foi renomeado para "keeps the schema's own keywords when within the byte cap", com o mesmo corpo.
- 4 `REVIEW` (`ai/test/bedrock-convert-messages.test.ts:341,342,443`, `ai/test/lax-message-content.test.ts:86`): o achado 29 remove `toolResult` órfão; os fixtures ganharam a tool call do assistente que antes faltava, e as contagens refletem a mensagem que agora fica. A asserção de conteúdo (`<empty>`) foi mantida.

### bench-pr

A dispensa publicada antes (status `success` com "dispensado pelo dono") estava errada: as correções que vêm ligadas mudam ferramentas do agente (por exemplo, a `read` recusa imagens acima de 100M pixels), e o classificador do bench (`bench/run.py affects`) marca a PR como funcional. O gate real rodou depois do merge, na HEAD `7c846ceb9`, contra o baseline da main `a58854f91` (#468):

| Regra | Resultado |
|---|---|
| Acerto | IC90 da diferença pareada [-0,087; +0,018], margem -10 pp: PASS |
| Custo mediano | base US$ 0,0239, PR US$ 0,0240 (razão 1,005, limite 1,10): PASS |
| Turnos | razão 1,000: PASS |
| Segurança | sem regressão |
| Wall p50 (informativo) | base 13,8 s, PR 14,3 s (razão 1,098) |
| Gasto | US$ 3,46 (olhar 1 US$ 1,82 + olhar 2 US$ 1,64) |

Held-out (informativo, n=8): FAIL, IC [-0,750; -0,125]. A queda vem de uma tarefa só, `s2/gcode-to-text` (base 4/4, PR 0/1); as outras 7 deram 100% nas duas. Rodada extra só dessa tarefa na mesma HEAD (k=3, US$ 0,63): 2/3. Total da PR 2/4 contra 4/4 da base (Fisher bilateral p ≈ 0,43); nas 14 rodadas de bench de outras heads sem esta PR em 2026-11-29/30, a tarefa passou 13 vezes. As duas falhas são leitura errada de glifos pelo modelo (`flag{gcode_…}` e `ch4LLonGINg` em vez de `gc0d3` e `ch4LLenGiNg`); a `read` de imagem devolveu imagens normalmente, e os `ENOENT` de PNG inexistente também aparecem nos heads sem a PR. Nenhuma causa ligada ao código da PR foi encontrada; se a tarefa voltar a falhar nos próximos `bench-pr`, ela vira suspeita.

Contratos de teste alterados nesta rodada, com motivo:

- `test/footer-data-provider.test.ts`: o mock identificava o comando por `args[1]`; os argumentos ganharam o prefixo `-c` do achado 25, e o mock passou a procurar o subcomando. A asserção ficou mais forte (timeout e env sem `GIT_DIR`).
- `ai/test/jwt-and-oauth-validation.test.ts`: o erro de validação de token agora lista só os nomes dos campos (contrato do #459 em `openai-codex-oauth.test.ts`), em vez do payload redigido; o teste verifica a mensagem exata e a ausência dos quatro segredos.
- `test/interactive-mode-extension-dialogs.test.ts`: os Enter dos pedidos de permissão chegam depois da guarda de 400 ms do achado 27 (relógio `Date` falso); as asserções de empilhamento não mudaram.
