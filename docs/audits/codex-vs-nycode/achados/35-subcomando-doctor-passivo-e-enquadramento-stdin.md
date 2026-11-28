# Achado 35 — Subcomando Passivo `nycode doctor`, Diagnósticos de Sessão, Stdin `--with-api-key` e Framing `<stdin>`

- **Classificação**: **Classe B** (o framing `<stdin>\n...\n</stdin>` adiciona `7` tokens `o200k_base` em prompts combinados com pipe no `-p` e muda concatenação direta enviada ao modelo — exige eval pareada além dos testes CLI).
- **Prioridade no backlog**: #18 (Classe B — **P2**).

## 1. Como o Codex faz

1. **Subcomando passivo e redigido `codex doctor`**: `codex-rs/cli/src/doctor.rs:156-235` implementa diagnóstico 100% read-only (`DoctorCommand`, `--json` redigido e `--network-only`) cobrindo: resolução de configs e env conflitante, shadowing no `PATH`, preflight MCP sem executar comandos arbitrários (`Command`/`cwd` + probe HTTP), sonda `/models` distinguindo `404` de prefixo de `401`/`407`/TLS, disco/inodes (`disk.rs`), e sanidade de terminal (`TERM=dumb`, locale não UTF-8, dimensões `< 80x24`).
2. **Framing explícito `<stdin>` e decodificação UTF-8 BOM / UTF-16**: `codex-rs/exec/src/lib.rs:2568-2697` usa `decode_prompt_bytes` (removendo BOM UTF-8, decodificando UTF-16LE/BE e rejeitando UTF-32/UTF-8 inválido) e `prompt_with_stdin_context` (`format!("{prompt}\n\n<stdin>\n{stdin_text}\n</stdin>")`).
3. **Suporte `--with-api-key` por pipe, erros acionáveis de `sessionDir` e lookup `--session <nome>`**: `login.rs:343-382` aceita chave via stdin não-TTY (em vez de expô-la em `argv`/`ps`), `session_rollout_init_error.rs` mapeia `EACCES`/`EISDIR` em `sessions/`, e `named_session_lookup.rs` resolve `--session` por nome com erro explícito em ambiguidade.

## 2. Como o `nycode` faz

1. **Sem comando `doctor`**: existe apenas `auth-check.ts` para um único provedor; falhas comuns de suporte (prefixo errado de `baseUrl`, `MCP` offline, `TERM=dumb`, disco cheio, conflitos de PATH) exigem depuração manual.
2. **Concatenação sem separador em `buildInitialMessage`**: `packages/coding-agent/src/cli/initial-message.ts:26-41` faz `parts.join("")` direto entre `stdinContent`, `fileText` e `parsed.messages[0]` — rodar `echo foo | nycode -p bar` concatena `"foobar"` colado no prompt enviado ao modelo! E `main.ts` assume UTF-8 sem decodificar BOM/UTF-16.
3. **Sem `--with-api-key` via stdin, stack cru em `sessionDir` e lookup `--session` sem nome**: `cli/auth-login.ts` aborta quando `!terminal.interactive` enquanto `cli/args.ts` aceita `--api-key <key>` na linha de comando (`ps`); `main.ts` deixa erros `EACCES`/`EISDIR` em `sessionDir` propagarem crus e resolve `--session` apenas por caminho/ID usando `.find()`.

## 3. Diferença Concreta

Enquanto `nycode` já possui infraestrutura sólida de modo não interativo e `/bug` report, falta um comando unificado de triagem passiva (`nycode doctor`) e limpeza na entrada CLI (`<stdin>`, `--with-api-key` em pipe, lookup por nome).

## 4. Benefício e Custo

- **Benefício**: acelera diagnóstico ambiental com JSON já redigido pronto para colar em `/bug`/issues, evita colisão silenciosa `stdin + prompt` no `-p`, fecha exposição de chaves em `ps`/histórico via stdin e melhora retomada de sessões nomeadas.
- **Custo em tokens**: `+0` tokens em modo normal/sem stdin; **`+7` tokens (`o200k_base`)** apenas quando pipe + `-p "<prompt>"` são combinados (`\n\n<stdin>\n</stdin>`).
- **Custo em latência**: `0 ms` no loop do agente (`doctor` roda apenas quando invocado explicitamente).
- **Custo de manutenção**: baixo a médio (~350 linhas modulares para `doctor` + ajustes pequenos em `initial-message.ts` e `cli/`).

## 5. Riscos e Licença

- **Riscos**: `doctor` deve ser estritamente passivo (nunca executar binários MCP ou hooks desconhecidos durante sondagem de disponibilidade — usar `stat`/permissão + probe HTTP `HEAD`/`/models`).
- **Licença**: Codex `Apache-2.0` (`LICENSE:1-201`, `NOTICE:1-6`); implementação TS própria aproveitando `redact-secrets` do [Achado 02](02-redacao-segredos-em-artefatos-locais.md).

## 6. Proposta Técnica e Plano de Eval (Obrigatório — Classe B)

- **Arquivos a tocar no `nycode`**:
  - Novo módulo `packages/coding-agent/src/cli/doctor.ts` + subcomando `doctor` em `cli/args.ts`: checagens read-only (configs/env/auth, PATH duplicado, reachability MCP, `/models` status, disco via `statfs`, `TERM`/locale) + `--json` redigido.
  - `packages/coding-agent/src/cli/initial-message.ts` e `main.ts`: decodificar BOM UTF-8 / UTF-16 no stdin, enquadrar pipe + prompt com `\n\n<stdin>\n...\n</stdin>`, mapear `EACCES`/`EISDIR` em `sessionDir`, e suportar lookup `--session <nome>` com erro em ambiguidade.
  - `packages/coding-agent/src/cli/auth-login.ts`: ler chave de stdin quando `!interactive` (`--with-api-key`).
- **Testes unitários**:
  - `buildInitialMessage` com `stdinContent="abc"` e `prompt="xyz"` gera `"xyz\n\n<stdin>\nabc\n</stdin>"`; UTF-16LE BOM decodificado corretamente.
  - `nycode doctor --json` redige URLs/tokens e não spawna comandos MCP.
- **Plano de Eval (Classe B — pareado)**:
  - **Nota sobre referências**: comparar candidato vs baseline `main` em `packages/evals` (`docs/bench/RUNBOOK.md`).
  - **Suites**: `packages/evals` em modo `-p` com stdin piped + instrução (medindo se `<stdin>` melhora separação de contexto e taxa de acerto vs concatenação crua `parts.join("")`).
  - **Critério de aprovação**: `MARGIN = -0.10`, sem aumento de custo fora dos `+7` tokens de tags.
- **Critério de aceite**: testes + `npm run check` + eval de `-p` aprovada.
- **Rollback**: reverter framing em `initial-message.ts` mantendo `doctor` aditivo.
