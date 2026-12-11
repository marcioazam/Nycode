# 0013: suíte E2E do Nycode pelas interfaces públicas

Estado: em implementação (branch `test/e2e-suite`, worktree `~/source/nycode-e2e`, base origin/main `85dcb369b`).
Origem: objetivo do dono em 2026-12-11 (sessão /goal): suíte E2E completa e real, que exercite todas as
funcionalidades pelas interfaces públicas (CLI, TUI, JSON, RPC, ACP, SDK) e prove que pega regressões.

## Objetivo

Cada funcionalidade do Nycode tem um cenário feliz e um de falha que rodam contra o binário construído
(`packages/coding-agent/dist/bundle/cli.js`), offline e deterministas, e afirmam só o que se observa de fora:
eventos JSON/RPC, arquivos, git, tela do terminal, código de saída e as requisições que chegam ao provedor falso.

## Requisitos

- R1: matriz funcionalidade -> cenário feliz + de falha -> camada -> teste -> status (`coberto`, `bloqueado` ou
  `N/A` com motivo), sem linha pendente. Fontes: extensões builtin (`src/extensions/index.ts`), `nycode --help`,
  `docs/rpc-commands.md`, `docs/settings.md`, ferramentas e pacotes.
- R2: camadas reais: o bundle em `-p`, `--mode json`, `rpc` e `acp`; LLM falso em 127.0.0.1 com o protocolo real
  (SSE OpenAI e Anthropic: streaming, tool calls, 429, 500, timeout, stream cortado) via `baseUrl` do `models.json`;
  TUI em tmux privado com `set-clipboard on`, mouse SGR, `capture-pane`, 80 e 48 colunas, `NO_COLOR`; fs, git,
  processos e servidores MCP reais em diretório temporário.
- R3: isolamento: ambiente por allowlist (equivale a `env -i`), HOME descartável, `TMPDIR=/tmp`,
  `NYCODE_OFFLINE=1` (127.0.0.1 segue acessível: provado em `modes/print.e2e.test.ts`), `WAYLAND_DISPLAY` e
  `DISPLAY` vazios, sem chaves; nada toca `~/.nycode/agent` nem o clipboard real; esperas por condição com prazo,
  nunca sleep fixo nem retry.
- R4: cenários mínimos: ferramentas, guarda de permissões, sessões (resume, fork, export-html), compactação,
  /goal, /plan, subagentes, skills, extensões e /reload, MCP, codemode, fallback de conta em 429, settings,
  atalhos, copiar código, Ctrl+C no meio do stream, erro de provedor, instalação npm e binário standalone.
- R5: em 10 ou mais cenários, um fix mesclado revertido ou uma falha injetada deixa o teste vermelho (registrado
  abaixo).
- R6: lane live opt-in (`NYCODE_E2E_LIVE=1`) só via `bench/`, com `--budget-usd` de no máximo US$ 2, modelo fixado,
  cerca de 10 smokes, fora do CI; custo registrado.
- R7: `npm run test:e2e`, etapa no `verify-all.sh full`, `docs/ci-local.md` e README; suíte offline em até 10 min.
- R8: bug achado: teste vermelho primeiro, fix em commit separado, entrada no `docs/MEMORY.md`; no máximo 2 rodadas
  por cenário, depois `bloqueado` com evidência. Nenhuma asserção nem gate afrouxado.

## Decisões

- Ruling: a suíte mora em `packages/coding-agent/test/e2e/`, arquivos `*.e2e.test.ts`, um subdiretório por área
  (no máximo 7 arquivos de código cada). `vitest.config.ts` exclui `test/e2e/**`, então `./test.sh` e o CI de
  unidade não a rodam duas vezes; `vitest.e2e.config.ts` a inclui. Motivo: o bundle precisa de `npm run build`, que o
  `./test.sh` não pressupõe.
- Ruling: os E2E que já existem ficam onde estão (o CI remoto os roda) e a matriz os cita:
  `test/modes/interactive/send-now/native-cli-e2e.test.ts` (fila e envio imediato no TUI),
  `test/extensions/subagent/delegation-e2e.test.ts` (delegação), `npm run test:mcp-conformance` (servidor MCP de
  conformidade) e `scripts/harness/ui-gates/terminal-sota/e2e.sh` (gate manual com modelo real). O suporte novo
  generaliza o padrão do native-cli-e2e (provedor `fake` no `models.json`, tmux com socket próprio e
  `-f /dev/null`, `NODE_DISABLE_COMPILE_CACHE=1`, `NYCODE_E2E_CLI`); não há harness paralelo.
- Ruling: o LLM falso responde por sufixo de caminho: `/chat/completions` é OpenAI, `/messages` é Anthropic (o SDK
  da Anthropic posta em `<baseUrl>/v1/messages`). O raciocínio vai em `reasoning_content` (OpenAI) e em bloco
  `thinking` assinado (Anthropic).
- Ruling: o pedido de título de sessão (extensão `session-title`, só em sessão com UI, depois do primeiro run) é
  respondido por um responder padrão do LLM falso, reconhecido pelo prompt de sistema, e nunca consome um passo do
  roteiro. Motivo: em cenário de várias voltas no TUI ele disputava a resposta roteirizada da volta seguinte.
- Ruling: um cenário que quer ver o erro do provedor encerrar o run desliga as duas recuperações (`NO_RECOVERY`:
  `retry.enabled=false` e `harness.autoResume=false`). Motivo, observado: com só o retry desligado, o
  `auto-resume` retoma após cerca de 30 s (24 a 36 s com jitter) mesmo em `-p` e o run termina com código 0; o
  fail-fast sem UI do auto-resume vale só para o limite de conta. É o desenho documentado na extensão, não bug.
- Ruling: injeção de falha é serial e feita pela sessão principal no fim: editar `src/`, reconstruir só o bundle
  (`npm --prefix packages/coding-agent run build`, cerca de 4 s), rodar o teste alvo, registrar o vermelho e
  desfazer a edição. Motivo: as lanes compartilham o mesmo `dist/bundle`; reconstruir em paralelo quebraria os
  testes das outras.
- Ruling: o título do PR e os commits da suíte usam `test(coding-agent):`. O AGENTS.md lista `feat`, `fix` e `docs`,
  mas a `main` já aceitou `test(...)` para mudanças só de teste (#523, #525); o fix de bug achado vai em commit
  `fix(...)` separado.
- Ruling: a lane live (R6) é um subpacote do bench (`bench/e2e_live/`) que roda cada smoke pelo braço
  `bench/arms/nycode` (stage com HOME descartável e token OAuth lido na hora), soma o custo dos arquivos de sessão e
  corta no orçamento. Motivo: o braço já resolve credencial e isolamento; a suíte offline nunca lê credencial.

## Suporte (`test/e2e/support/`)

| Arquivo | O que oferece |
|---|---|
| `fake-llm.ts` | `startFakeLlm()`: `script(...passos)`, `route(responder)`, `requests`, `turns()` (sem os pedidos de fundo), `unscripted`, `waitForRequests(n)`. Passos: `reply(texto, raciocínio?)`, `toolCall(nome, args, texto?)`, `toolCalls([...])`, `httpError(status, msg, retryAfter?)`, `hang()`, `cut(texto)`, `stall(texto)`. Leitores: `lastUserText`, `userTexts`, `toolResults`, `systemText`, `toolNames`. `aborted` marca a conexão que o cliente derrubou |
| `sse.ts` | codificadores SSE de chat completions e de Anthropic messages e o corpo de erro de cada API |
| `sandbox.ts` | `createSandbox({llm, settings, git, providers})`: raiz `/tmp/nye2e-*` com HOME, agent dir (`models.json` com `fake/m1`, `fake/m2`, `fake/mcost`, `fake/tiny`, `fakeant/a1`), work e sessions; `env()`, `write`, `writeAgent`, `git`, `setSettings`, `cleanup` (mata por SIGKILL todo processo com o HOME do sandbox, achado em `/proc/*/environ`, e espera antes do `rm`; teste em `support/sandbox.e2e.test.ts`); `NO_RECOVERY` |
| `cli.ts` | `runCli` (stdin sempre fechado, prazo com o fim das saídas), `spawnCli` (JSONL só por LF), `waitFor`, `jsonLines`, `streamedText` |
| `rpc.ts` | `startRpc(sandbox, args)`: `request` correlacionado por id, `prompt` até `agent_settled` |
| `tmux.ts` | `startTui(sandbox, {cols, rows, args, env})`: `pane({escapes, history})`, `keys`, `type`, `click(col, row)` (SGR), `waitFor`, `buffer()` (o que o OSC 52 copiou), `resize`, `exitStatus`, `close` |

## Matriz

Status: `coberto` (teste verde na suíte), `bloqueado` (com evidência) ou `N/A` (com motivo). Camadas: `-p`,
`json`, `rpc`, `acp`, `tui`, `sdk`, `cli` (subcomando).

### Modos e protocolos

| ID | Funcionalidade | Cenário feliz | Cenário de falha | Camada | Teste | Status |
|---|---|---|---|---|---|---|
| M1 | modo print (texto) | resposta em streaming pelo SSE OpenAI e pelo SSE Anthropic (raciocínio assinado), com `NYCODE_OFFLINE=1` | 500 sem recuperação: código 1 e a mensagem do provedor | -p | `modes/print.e2e.test.ts` | coberto |
| M2 | `--mode json` | cabeçalho `session` v3 primeiro, eventos até `agent_settled` | 500 sem recuperação: código 1, o último `message_end` do assistente com `stopReason: "error"` e a mensagem do provedor | json | `modes/print.e2e.test.ts` | coberto |
| M3 | `--mode rpc` | `get_state`, `prompt` até `agent_settled`, `get_last_assistant_text`, `abort` no meio do stream (`agent_settled.aborted` e conexão derrubada) | JSON malformado (resposta `parse` sem id), comando desconhecido, `set_model` inválido | rpc | `modes/rpc.e2e.test.ts` | coberto |
| M3b | stdout do RPC só com registros (`docs/rpc.md`) | com `tuiMode: "regular"` (a extensão de título liga o DEC 1004 por escape cru nesse modo), o stdout segue só JSONL, sem `ESC` | um byte fora do JSONL no stdout reprova | rpc | `modes/rpc.e2e.test.ts` | coberto |
| M4 | TUI interativo | prompt em 80 e 48 colunas, sem SGR de cor com `NO_COLOR`, nenhuma linha além da largura | (pendente) | tui | `tui/smoke.e2e.test.ts` | pendente |

### Extensões, ferramentas, sessões, provedores, CLI

(preenchido pelas lanes; ver "Andamento")

## Vermelhos provocados

| Cenário | Mudança injetada ou fix revertido | Teste | Vermelho observado |
|---|---|---|---|

## Bugs encontrados

| Bug | Teste vermelho | Fix | MEMORY.md |
|---|---|---|---|

## Andamento

- 2026-12-11: suporte escrito e provado contra o bundle (10 testes verdes em 4,1 s: print, json, rpc, tui).
