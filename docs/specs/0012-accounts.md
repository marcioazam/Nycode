# 0012: várias contas por provider de login e pool de contas

Estado: em implementação (branch `feat/accounts-core`). Plano: `~/.nycode/agent/plans/2026-12-03-01a238c4.md` (T3).
Origem: extensão pessoal `multi-accounts` do harness do dono (registros `multi-accounts-2026-11-30.md` e
`multi-login-pool-2026-12-02.md`); pedido do dono em 2026-12-03: "Multiaccount deve ser Core do nycode".

## Objetivo

Um provider de login do Core (`anthropic`, `openai-codex`, …) aceita contas extras (`anthropic2`, `anthropic3`), cada
uma com a própria credencial no `auth.json`. Opcionalmente, o provider `<base>-pool` manda cada pedido para uma conta
e, se ela falhar por limite ou credencial antes de qualquer conteúdo, manda o mesmo pedido para a próxima.

## Requisitos

- R1: comportamento igual ao da extensão do harness, incluindo as 5 correções da revisão de 2026-12-03.
- R2: o 429 da Anthropic chega ao `onResponse` com os headers.
- R3: nenhum dado do usuário migrado nem perdido.
- R4: gates do repositório verdes.
- R5: PR aberto, sem merge (o dono decide).

## Contrato

- Arquivo `<agentDir>/multi-accounts.json`: formato v1 (`{"anthropic": ["anthropic2"]}`) mais a chave opcional
  `"$meta"` com `labels` (id -> nome), `disabled` (ids) e `pools` (bases). Outros leitores (antigravity-acp, as
  extensões Devin do harness) leem as chaves v1 direto, por isso o formato não muda.
- Estado `<agentDir>/multi-accounts-state.json`: cooldowns por conta e conta fixada por `<pool>:<sessão>`, gravado sob
  `<arquivo>.lock` (`open wx`, espera 2 s, lock com mais de 10 s é tomado).
- Comando `/accounts [list] | add <provider> [nome] | remove <conta> | rename <conta> <nome|-> | enable|disable <conta> |
  pool on|off <provider> [--aceito-tos]`.
- Elegível no pool: conta não desativada com `getProviderAuthStatus(id).source` em `stored` ou `runtime`. Chave só do
  ambiente nunca entra.
- Troca de conta só com erro antes do primeiro evento de conteúdo e texto de 429/401/403/limite/quota/credencial. O
  429 da tentativa que vira troca não vai ao `onResponse` da sessão; o da tentativa final vai.
- Exports de `@nycode/coding-agent`: `readAccounts`, `accountsConfigPath` e os tipos `Accounts` e
  `AccountsMeta`.

## Suposições

- A1 (~85% ⚠): extensão embutida `accounts`, sem reescrever o registry.
- A2 (~90%): arquivos e formato atuais, sem migração.
- A3 (~90%): sem `replaceable`; a extensão do harness sai no cutover.
- A4 (~70% ⚠): contas extras Devin e antigravity-acp continuam registradas pelo harness/pacote próprio; o `/accounts`
  do Core só edita o arquivo e emite `multi-accounts:changed` para elas.
- A5 (~85% ⚠): textos de UI em pt-BR e flag `--aceito-tos`.
- A6 (~90%): só o 429 da tentativa final vai ao `onResponse` da sessão.
- A7 (~85%): o erro "Server requested Ns retry delay" leva o `APIError` em `cause`; correção do `onResponse` só na
  Anthropic.

## Critérios de aceite

- AC1: WHEN `/accounts add <base> [nome]` runs for a Core login provider THE SYSTEM SHALL create `<base><n>` and register it.
- AC2: WHEN multi-accounts.json is v1, with or without `$meta`, THE SYSTEM SHALL load it without rewriting it.
- AC3: IF `/accounts pool on <base>` runs without `--aceito-tos` THEN THE SYSTEM SHALL warn and write nothing.
- AC4: WHEN an eligible account fails with 429/401/403/quota before content THE SYSTEM SHALL cool it down, retry on the next and pin the session.
- AC5: IF the error happens after the first content event THEN THE SYSTEM SHALL pass it on without switching.
- AC6: THE SYSTEM SHALL never use an environment-only key nor a disabled account in the pool.
- AC7: WHEN Anthropic answers 429, also with retry-after above maxRetryDelayMs, THE SYSTEM SHALL call `onResponse` with status and headers.
- AC8: WHEN the pool fails over from a 429 THE SYSTEM SHALL not forward that 429 to the session's `onResponse`.
- AC9: WHEN a pool turn replays history THE SYSTEM SHALL send thinking signatures only to the account that produced them.
- AC10: THE SYSTEM SHALL keep the cooldowns written by two concurrent processes.

## Progresso

- [x] 1. Worktree e spec
- [x] 2. fix(ai): onResponse no 429 da Anthropic
- [x] 3-6. Extensão embutida e exports
- [x] 7. Testes
- [x] 8. Docs, ADR, changelogs
- [x] 9. E2E
- [ ] 10. Gate
- [ ] 11. PR e revisão

## Log de decisões

- Tarefa 1: número 0012 (0010 e 0011 podem estar em uso em branches abertos). Registro em `builtInExtensions` na seção
  K5 (embutidas do nycode, alfabética depois de `claude-rules`), não na seção pré-migração que o plano citava.
  ADR nova é a ADR-0020 (o plano dizia 0006; a última é 0019).
- Tarefa 2 (TDD): `packages/ai/test/anthropic-on-response-error.test.ts` vermelho antes da correção (2/2 falham:
  `onResponse` chamado 0 vezes), verde depois; 26 arquivos de teste Anthropic/retry do pacote ai seguem verdes.
- Tarefas 3-7: 6 arquivos em `src/extensions/accounts/` (maior: commands.ts), sem `any`; 29 testes em
  `test/accounts/` (lock com 2 processos x 300 gravações; deferimento do 429, AC8). Mutações manuais mortas: filtro de
  login, deferimento do `onResponse`, chave do sticky.
- Desvio (decisão A8, ~90%): o padrão `devin2`/`devin3` do harness (`DEVIN_DEFAULT`) era do dono e não vai ao Core.
  Base: o E2E mostrou `/accounts list` de uma instalação nova listando `devin2`/`devin3` inexistentes. No Core,
  Devin sem chave no arquivo = sem contas extras, e uma base EXTERNAL só aparece com chave no arquivo.
  `devinAccountIds` saiu dos exports; o harness mantém o próprio padrão no cutover.
- Tarefa 9 (E2E, `dist/bundle/cli.js`, `env -i`, agent dir isolado, chaves falsas, Anthropic falso em 127.0.0.1;
  evidência em /tmp/ma-core-e2e/evidence):
  - s1: A 429 (headers `rejected` +3 h) → B responde; cooldown de A = +3 h da janela, não 1 h do retry-after (AC7);
    turno 2 só B com a própria `SIG-B` (AC9); turno 3 B 429 → C sem nenhuma `SIG-B`; turno 4 C 429 com A e B em
    cooldown: "nenhuma outra conta do pool está livre", e o auto-resume reconhece a quota.
  - s2: anthropic2 desativada: A 429 → C (AC6).
  - s3: anthropic3 sem login e `ANTHROPIC_API_KEY` no ambiente: A e B 429, a chave do ambiente nunca chega ao
    servidor (AC6).
  - s4: só chave de ambiente: recusa antes de qualquer pedido (0 pedidos).
  - TUI (tmux): add com nome, rename, disable, pool on sem a flag (aviso, nada gravado), com a flag, list,
    enable, pool off, remove, list vazio.
  - Não coberto no E2E: erro depois do conteúdo (o mock não falha no meio do stream; coberto em pool.test.ts) e
    auto-resume interativo após troca (AC8 coberto em pool.test.ts).
- Tarefa 10, gate em cb5761e43: `./test.sh` achou `/accounts` fora do catálogo pt-BR de comandos (corrigido em
  2ef5aa9b5); 2 falhas só com o `TMPDIR` longo do gate-runner (socket Unix > 108 bytes, truncamento de caminho)
  passaram com `TMPDIR=/tmp`. `./test.sh` em 2ef5aa9b5: exit 0.
- Tarefa 11, code-review (5 achados, todos corrigidos com teste vermelho antes):
  - F1 (HIGH): falha de refresh OAuth (`OAuth refresh failed`, `invalid_grant`) agora troca de conta.
  - F3: o pool segura qualquer `onResponse` (não só ≥400) até o commit, o fim sem troca ou a falha final;
    contrato novo do AC8: exatamente um `onResponse` por pedido do pool, o da tentativa mantida. Efeito colateral
    aceito: o `onResponse` de sucesso chega no primeiro conteúdo, não nos headers.
  - F4: login de conta extra sem chave explícita (perfil AWS, ADC) é recusado; antes gravava uma conta
    "conectada" que não resolvia.
  - F2: id exato vence nome; nome com cara de `<base><n>` ou `<base>-pool` de qualquer base é recusado; bases só em
    `$meta` (pool ligado, principal desativada, nome) continuam visíveis no `/accounts`.
  - F5: chave desconhecida em `$meta` vira problema (o arquivo não é regravado, sem perda); helpers inline.
- bench-pr: `affects` = funcional, mas a mudança não toca loop, prompts nem ferramentas do agente (extensão de
  provider e `onResponse` no erro); cabe na dispensa do dono de 2026-11-26 para extensões de provider.
