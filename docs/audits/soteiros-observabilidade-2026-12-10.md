# Soteiros: observabilidade do Nycode (2026-12-10)

Pedido do dono: "deixar a Observabilidade SOTA no projeto, traces, debug, logs e etc... visão SOTA de tudo, métricas e
Telemetria SOTA" (`/soteiros`, faceta de observabilidade). O plano aprovado (T3, 19 tarefas) ficou em
`~/.nycode/agent/plans/2026-12-10-01a25d88.md`. Esse arquivo é da sessão e o próximo plano o regrava, então as decisões
que valem para o código estão copiadas no Log de decisões e os critérios de aceitação em Aceitação.

- Worktree: `/home/marcio/source/nycode-soteiros-observabilidade`, branch `fix/observabilidade-soteiros-2026-12-10`.
- BASE: `2e2649f4e643e7df62b17261e817f09a24bcb4b8` (origin/main em 2026-12-10).
- ADR: 0047. O maior número em uso é 0046 (branch local `fix/coding-agent-soteiros-2026-12-09`); origin/main vai até
  0041 e as branches remotas até 0045.
- A revisão de contexto fresco do plano não rodou: o Antigravity recusou neon (medium, high, xhigh), hydrogen e carbon
  high por cota até 2026-12-10 04:03Z, e o dono veta modelos Claude como subagente. A revisão própria contra o código
  tirou do escopo o repasse de `onRetry` (sem efeito no CLI), refez o E2E e a prova vermelha.

## Progresso

- [x] 1. Preparar worktree e registro da execução
- [x] 2. Tipar OTLP JSON, eventName e temporalidade
- [x] 3. Codificador protobuf OTLP sem dependência nova
- [x] 4. Aceitar _meta do chamador no cliente MCP
- [x] 5. Redigir segredos no dump do /debug
- [x] 6. Separar estado de trace em trace-context.ts
- [x] 7. Ler env OTLP padrão e avisar no /doctor
- [x] 8. Exportador: protobuf, gzip, retry e encerrar
- [x] 9. Métricas em segundos, TTFT e temporalidade
- [x] 10. Fio do modelo: TTFT, eventName e correlação
- [x] 11. Seams de trace em _shared e TRACEPARENT no bash
- [x] 12. Um trace por prompt (A1)
- [x] 13. traceparent no _meta das tools MCP (A4)
- [x] 14. Docs, CHANGELOGs, ADR-0047 e registro
- [x] 15. Revisão de código e correções
- [x] 16. E2E com collector OTel real e stubs
- [x] 17. Gate único, prova vermelha e commit
- [x] 18. Abrir PR via git-delivery, sem merge
- [ ] 19. Captura no IA-Brain e plan-reviewer por último

A tarefa 19 termina depois do commit deste registro: a captura no IA-Brain, a memória do projeto e a passada final do
`plan-reviewer`, cujo veredito vem no relatório final (depois dele nenhuma ferramenta roda).

## Achados

Mais graves primeiro dentro de cada grupo. As âncoras são de BASE `2e2649f4e`; caminhos sem pacote são de
`packages/coding-agent/src`. Todos são [T], transformados neste trabalho.

- Traces e propagação
  - FINDING: extensions/diagnostics/index.ts:93 - um trace por processo: a trilha adota sempre o `TRACEPARENT` herdado
    e o processo grava `env.TRACEPARENT` da raiz para sempre (`:102`); no `traces.jsonl` local, 15 traceIds cobrem 52
    sessões; target: uma raiz por prompt, com o `TRACEPARENT` de entrada lido no `-p` e ignorado no modo interativo
    (Claude Code monitoring-usage, L237 e L245), 2026-12-10.
  - FINDING: core/tools/shell/bash.ts:327 - o bash herda o `TRACEPARENT` da raiz do processo; target: o do span da tool
    em execução (Claude Code monitoring-usage, L231), 2026-12-10.
  - FINDING: extensions/mcp/tools.ts:252 - chamadas MCP sem `_meta.traceparent`; target: as chaves reservadas
    `traceparent`, `tracestate` e `baggage` em `params._meta`, no formato W3C (MCP 2026-07-28, SEP-414 Final),
    2026-12-10.
- Exportação OTLP
  - FINDING: extensions/diagnostics/observability/otlp-export.ts:197 - envio único, sem retry nem `Retry-After`, com
    timeout fixo de 5 s e sem User-Agent; target: retry com backoff exponencial e jitter limitado pelo timeout do
    exportador (padrão 10 s), `Retry-After` honrado e User-Agent (OTLP Exporter spec, Stable; OTLP 1.12.0: repetir
    408, 429, 502, 503 e 504), 2026-12-10.
  - FINDING: extensions/diagnostics/observability/otlp-export.ts:209 - só `application/json`; target: `http/protobuf`
    como padrão ("If they support only one, it SHOULD be http/protobuf", OTLP Exporter spec), 2026-12-10.
  - FINDING: extensions/diagnostics/observability/otel-config.ts:106 - ignora `OTEL_EXPORTER_OTLP_PROTOCOL`, `_TIMEOUT`
    e `_COMPRESSION` (gerais e por sinal), `OTEL_SDK_DISABLED`, `OTEL_METRIC_EXPORT_INTERVAL` e
    `OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE`; target: as opções de configuração que o OTLP Exporter spec e
    o OTLP metrics exporter exigem, 2026-12-10.
  - FINDING: extensions/diagnostics/index.ts:485 - o `session_shutdown` não espera o envio em voo do `agent_end`, então
    no `-p` os spans do último prompt podem se perder; target: o teto de 2 s de descarga final que o próprio código
    declara (defeito observado).
- Métricas e logs
  - FINDING: packages/telemetry/src/otlp.ts:262 - `aggregationTemporality` fixo em delta (também `:270`); target:
    temporalidade configurável com padrão cumulativo (OTLP metrics exporter spec: MUST), 2026-12-10.
  - FINDING: extensions/diagnostics/observability/schema.ts:75 - `nycode.tool.duration_ms` e `nycode.llm.duration_ms`
    (`:90`) em ms, com a unidade no nome; target: durações em segundos, unidade `s` (semconv de métricas, unidades
    Stable), 2026-12-10.
  - FINDING: extensions/diagnostics/observability/wire-observer.ts:208 - o nome do evento vai no corpo do log; target:
    o campo `EventName` do LogRecord (Logs Data Model, Stable), 2026-12-10.
- Debug e docs
  - FINDING: modes/interactive/mode-actions/commands.ts:605 - o `/debug` grava as linhas da tela e as mensagens
    (`:610`) sem redação; target: segredos redigidos antes de persistir, como o crash log e o `/bug` já fazem
    (`text/redact-secrets.ts`) (defeito de segurança observado).
  - FINDING: packages/coding-agent/docs - nenhum documento de `NYCODE_DIAG`, `traces.jsonl` ou exportação OTLP;
    target: o contrato de telemetria documentado, como o Claude Code faz em monitoring-usage, 2026-12-10.

## Notas

- TTFT (`gen_ai.client.inference.time_to_first_chunk`) e `gen_ai.conversation.id` vêm do semconv GenAI, ainda em
  Development (repositório `semantic-conventions-genai` v0.1.0): entram por custo quase zero, com nomes `nycode.*` para
  a métrica.
- O `onRetry` do fio (`wire-observer.ts:66-83`) nunca dispara: os 7 pontos de retry de `packages/ai` não o repassam e o
  CLI não define `maxRetries` (0 por padrão, `packages/ai/src/utils/retry/provider-retry.ts:225`). As repetições reais
  são do `AgentSession` (`auto_retry_*`) e já aparecem como spans `chat` com erro. Fica como está; a doc explica.
- O limite do Grafana Tempo é 5 MB por trace (`max_bytes_per_trace`); a amostra local tem ~720 B por span e o maior
  trace tem 2.756 spans (~2 MB), então o trace por processo não chegou a estourar, mas cresce sem fim.

## Log de decisões

- D1: worktree novo de origin/main, sem rebase sobre PRs abertos (#571, #561, #559, #568, #556, branch local
  soteiros-coding-agent); as sobreposições vão no corpo do PR.
- D2: `diagnostics/index.ts` está no teto de 800 linhas: movimento puro para `diagnostics/trace-context.ts` com commit
  local de checkpoint; se `index.ts` passar de 800 depois, o comando `/diagnostico` vai para
  `diagnostics/commands/diagnostico.ts`.
- D3: seams de trace em `extensions/_shared/trace/trace-seams.ts` via `sharedSlot`.
- D4: checks só na fase final; prova vermelha de F8 (encerramento) e F11 (`/debug`) num worktree temporário em BASE;
  prova do refactor com os testes de diagnóstico de BASE em BASE e no checkpoint.
- D5: só abrir o PR: sem merge, sem rodada de bench-pr e sem waiver.
- D6: fase 1 em 3 lanes (A telemetry, B mcp + `/debug`, C split); fases 2 e 3 com um escritor serial.
- D7: CHANGELOGs, ADR e docs só na tarefa 14.
- A1 ⚠ (~70%): um trace por prompt, raiz `invoke_agent nycode` em `agent_start`; `TRACEPARENT` herdado honrado só com
  `ctx.mode !== "tui"` ou no subagente; o env `TRACEPARENT` vale a raiz só durante a invocação.
- A2 ⚠ (~65%): `nycode.tool.duration` e `nycode.llm.duration` em `s`; temporalidade cumulativa por padrão; métricas
  exportadas a cada `OTEL_METRIC_EXPORT_INTERVAL` (60000), na troca de sessão e no encerramento; sem camada de
  compatibilidade.
- A3 ⚠ (~60%): codificador protobuf próprio, sem dependência nova; `http/protobuf` padrão, `http/json` por env, `grpc`
  recusado com aviso.
- A4 ⚠ (~80%): `_meta.traceparent` só com exportação OTLP de traces configurada.
- A5 ⚠ (~75%): variáveis TLS do OTLP fora; `/doctor` avisa e a doc aponta `NODE_EXTRA_CA_CERTS`.
- A6 (~85%): o endpoint continua obrigatório.
- A7 (~85%): bash recebe o `TRACEPARENT` do span da tool sempre que o diagnóstico está ligado.
- A8 (~85%): ADR-0047 (conferido na tarefa 1).
- A9 (~90%): a raiz leva `gen_ai.conversation.id` = id da sessão.
- A10 (~90%): MCP coberto por teste de integração com `createInMemoryTransportPair`; o E2E de CLI cobre bash, OTLP e o
  retry do exportador.

## Aceitação

- AC1: WHEN `agent_start` ocorre THE SYSTEM SHALL abrir a raiz `invoke_agent nycode` com `gen_ai.conversation.id` = id
  da sessão, e todo span aberto até `agent_end` SHALL usar o traceId dela.
- AC2: WHEN dois prompts rodam em sequência sem entrada honrada THE SYSTEM SHALL gravar dois traceIds distintos e
  nenhum span raiz de processo `nycode`.
- AC3: WHEN há entrada W3C válida e o modo não é `tui` (ou o processo é subagente) THE SYSTEM SHALL criar cada raiz
  como filha do span de entrada, no traceId dele.
- AC4: IF o modo é `tui` THEN THE SYSTEM SHALL ignorar a entrada ao escolher o trace.
- AC5: WHEN um span ou evento nasce fora de invocação THE SYSTEM SHALL pô-lo sob a entrada honrada ou, sem ela, num
  trace próprio de um span.
- AC6: WHEN uma invocação começa THE SYSTEM SHALL pôr o `TRACEPARENT` da raiz no env do processo e, quando ela termina,
  restaurar o valor anterior ou apagar a chave se não havia.
- AC7: WHEN bash ou powershell roda (primeiro plano ou `run_in_background`) com diagnóstico ligado THE SYSTEM SHALL
  passar ao processo o `TRACEPARENT` do seu span `execute_tool`.
- AC8: IF o diagnóstico está desligado (`NYCODE_DIAG=0`) THEN THE SYSTEM SHALL deixar inalterado o `TRACEPARENT` que o
  bash herda.
- AC9: WHEN uma tool MCP é chamada com exportação OTLP de traces configurada THE SYSTEM SHALL enviar
  `params._meta.traceparent` do span `execute_tool` da chamada, preservando os outros campos de `_meta`.
- AC10: IF a exportação de traces não está configurada THEN THE SYSTEM SHALL omitir `_meta.traceparent`.
- AC11: WHEN grava correlação (captura do diagnóstico, log OTLP, captura de corpo) THE SYSTEM SHALL usar o traceId do
  próprio span e, sem span ativo, SHALL omitir traceId e spanId.
- AC12: WHEN exporta um span com erro THE SYSTEM SHALL incluir `error.type` = valor de `nycode.error.category` ou
  `_OTHER`.
- AC13: WHEN registra durações THE SYSTEM SHALL exportar `nycode.tool.duration` (limites 0.01, 0.05, 0.2, 1, 5, 30) e
  `nycode.llm.duration` (0.1, 0.5, 2, 5, 15, 60) em `s` e não exportar mais os nomes `_ms`.
- AC14: WHEN a resposta do modelo traz `usage.firstTokenMs` THE SYSTEM SHALL gravar o histograma
  `nycode.llm.time_to_first_token` (s, limites 0.1, 0.5, 1, 2.5, 5, 10, 30) e o atributo
  `nycode.llm.time_to_first_token_ms` no span `chat`.
- AC15: WHEN `OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE` falta ou vale `cumulative` THE SYSTEM SHALL exportar
  séries acumuladas com `aggregationTemporality` 2; `delta` ou `lowmemory` SHALL dar 1; valor inválido SHALL gerar
  aviso e cumulativo.
- AC16: WHEN a exportação de métricas está configurada THE SYSTEM SHALL exportar métricas a cada
  `OTEL_METRIC_EXPORT_INTERVAL` ms (padrão 60000, timer `unref`), na troca de sessão e no encerramento, e não em
  `turn_end` nem `agent_end`.
- AC17: WHEN a sessão muda em modo cumulativo THE SYSTEM SHALL exportar o último snapshot com o recurso antigo e então
  zerar as séries.
- AC18: WHEN nenhum protocolo é configurado THE SYSTEM SHALL enviar `http/protobuf` (`content-type:
  application/x-protobuf`) aceito pelo collector real, e `http/json` SHALL seguir selecionável por env.
- AC19: IF o protocolo de um sinal é `grpc` ou inválido THEN THE SYSTEM SHALL avisar e, para `grpc`, desligar a rede
  desse sinal; para inválido, usar `http/protobuf`.
- AC20: IF um envio falha por rede ou HTTP 408/429/502/503/504 THEN THE SYSTEM SHALL repetir até 5 tentativas no total,
  esperando `Retry-After` (segundos ou data HTTP) ou `min(5000, 1000×1.5^(n−1))×(0.5+0.5×aleatório)` ms antes da
  repetição n, e parar quando a espera ≥ orçamento restante (timeout do sinal, padrão 10000 ms) ou no abort.
- AC21: IF um envio recebe outro status não 2xx THEN THE SYSTEM SHALL registrar a falha uma vez, sem repetir.
- AC22: WHEN a compressão é `gzip` THE SYSTEM SHALL enviar o corpo gzip com `Content-Encoding: gzip`, aplicando o teto
  de 4 MiB antes de comprimir.
- AC23: WHEN envia OTLP THE SYSTEM SHALL mandar `User-Agent: Nycode-OTLP-Exporter-JavaScript/<versão>`, que um header
  do usuário pode sobrescrever.
- AC24: IF `OTEL_SDK_DISABLED=true` THEN THE SYSTEM SHALL não exportar pela rede e continuar gravando `traces.jsonl`.
- AC25: WHEN `/doctor` roda THE SYSTEM SHALL mostrar `aviso` para protocolo `grpc` ou inválido, `OTEL_SDK_DISABLED`,
  variáveis TLS e valores inválidos de timeout, intervalo, temporalidade ou compressão.
- AC26: WHEN grava o log de uma chamada de modelo THE SYSTEM SHALL preencher `eventName` `nycode.api_request` ou
  `nycode.api_error`, mantendo o corpo atual.
- AC27: WHEN `/debug` grava o dump THE SYSTEM SHALL passar linhas e mensagens por `redactSecretsText` (ampliado na
  revisão, tarefa 15: mensagens por `redactJsonValue`, que também redige valores sob chaves de segredo, e linhas cuja
  cor separa chave e valor redigidas em texto puro).
- AC28: WHEN a sessão encerra THE SYSTEM SHALL esperar até 2 s pelos envios em voo e pela descarga final, abortando
  repetições no teto.
- AC29: WHEN a mudança termina THE SYSTEM SHALL manter ≤800 linhas por arquivo e ≤7 arquivos de código por diretório,
  e documentar todo contrato alterado.

## Contratos antigo e novo

Cada linha: antes → depois, e por quê. Os testes que fixavam o contrato antigo passaram ao novo na mesma mudança.

- Modelo de trace (tarefa 12, A1): um trace por processo, com raiz `nycode` aberta no `montar` e fechada no
  encerramento, entrada W3C sempre adotada e `TRACEPARENT` do processo trocado pela raiz para sempre → uma raiz
  `invoke_agent nycode` por `agent_start`, num trace novo (ou no da entrada honrada, como filha dela); a entrada é
  honrada fora do TUI e no subagente; o `TRACEPARENT` do processo vale a raiz só durante a invocação e volta ao valor
  anterior depois; um span fora de invocação vai para debaixo da entrada honrada ou abre um trace só dele. Motivo:
  Claude Code monitoring-usage L237/L245 (raiz por prompt, entrada ignorada no interativo) e o trace por processo que
  cresce sem fim (15 traceIds para 52 sessões no `traces.jsonl` local). Testes adaptados: `span-trail`,
  `hierarquia` (a raiz do filho é a invocação dele), `trace-correlation` (aviso fora de invocação fica sem ids;
  `/diagnostico trace` antes do primeiro prompt diz "nenhum ainda"), `observability-integration`, `trilha-util` e
  `detector`.
- `trilha` (API interna): `raizId`, `traceId: string` e `traceparent(): string` → sem `raizId`; `traceId` opcional (da
  raiz em curso, senão da última, senão da entrada); `traceparent(spanId?)` devolve undefined para span desconhecido;
  novos `definirEntrada`, `abrirRaiz` e `traceIdDe`. Os contadores `.count` vão para a próxima raiz que fechar.
- Correlação (tarefas 10 e 12, AC11): registro, log OTLP e captura de corpo usavam o trace do processo → usam o trace
  do próprio span; sem span ativo, nenhum id.
- Métricas (tarefa 9, A2): `nycode.tool.duration_ms` e `nycode.llm.duration_ms` em `ms` → `nycode.tool.duration` e
  `nycode.llm.duration` em `s` (limites divididos por 1000); novo `nycode.llm.time_to_first_token` em `s`; temporalidade
  delta → cumulativa por padrão (`OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE=delta` volta); métricas saíam em todo
  `turn_end` e `agent_end` → saem a cada `OTEL_METRIC_EXPORT_INTERVAL` (60 s), na troca de sessão e no encerramento.
  Os atributos de span `nycode.tool.duration_ms` e `nycode.hook.duration_ms` ficam em ms (não são métricas).
- Protocolo (tarefa 8, A3): só `application/json` → `http/protobuf` por padrão, `http/json` por
  `OTEL_EXPORTER_OTLP_PROTOCOL`; `grpc` desliga a rede do sinal com aviso. Headers: objeto → `Headers` com User-Agent
  `Nycode-OTLP-Exporter-JavaScript/<versão>`. Envio único com 5 s → até 5 tentativas no orçamento de 10 s
  (`OTEL_EXPORTER_OTLP_TIMEOUT`). Testes que liam o corpo como JSON passaram a pedir `http/json`.
- Logs (tarefa 10): o nome do evento só no corpo → também no campo `eventName` (`nycode.api_request`,
  `nycode.api_error`).
- Seam de traceparent (tarefa 11): `Symbol.for("nycode:diag-traceparent")` cru e `traceparentEnv` em
  `subagent/env/child-env.ts` → slots `toolTraceparent` e `remoteTraceparent` e `traceparentEnv` em
  `_shared/trace/trace-seams.ts`; o bash e o powershell passam a receber o `TRACEPARENT` do span da tool.
- `/debug` (tarefa 5): linhas da tela e mensagens gravadas como estavam → passam por `redactSecretsText`. Na revisão
  (tarefa 15): cada mensagem passa por `redactJsonValue` (o mesmo do `/bug`: valor sob chave de segredo vira
  `<redacted>` e toda string passa pelo redator de texto), e uma linha da tela cujo texto sem ANSI tem segredo sai em
  texto puro redigido; as outras linhas mantêm os códigos de escape.
- `redactSecretsText` (revisão): `chave: valor` e `chave=valor` → também a forma JSON `"chave": "valor"` (a aspa que
  fecha a chave vem antes dos dois-pontos). Vale para o crash log e o `/bug`, que usam a mesma função; teste novo em
  `redact-secrets.test.ts`.
- Mensagens de falha da exportação OTLP (revisão): `OTLP <url completa>: …` → `OTLP <sinal> <origem>: …`, porque o
  caminho ou a query do endpoint podem levar credencial até o `diag.jsonl` e o bloco que vai ao modelo. Em BASE a
  mensagem já levava a URL inteira; nenhum teste de BASE fixava o formato (só o `otlp-retry.test.ts`, novo nesta
  mudança, que passou ao formato novo). Header inválido: a exceção do `Headers.set` (que cita o valor) derrubava a
  descarga inteira → o header fica fora do pedido e a falha cita só o nome, se ele for um token HTTP válido.
- Descarga do exportador (revisão): gravação local intercalada com os envios e sinais em série → `traces.jsonl` gravado
  antes de qualquer espera de rede e traces, métricas e logs em paralelo (`Promise.allSettled`); a exportação periódica
  pula o ciclo cujo envio anterior ainda está em voo; depois de `encerrar`, `descarregar` não envia nada.
- Spans abertos no fim da invocação (revisão): `encerrarAgente` fechava só a raiz → fecha antes as tools ainda
  abertas (com `nycode.tool.interrupted: true`, sem erro) e o turno; `iniciarTurno` fecha um turno anterior que não
  recebeu `turn_end`. Os spans `chat` continuam com o observador do fio, que os fecha com o uso quando o stream termina.
- `run_in_background` (revisão): o `backgroundShell` da extensão run ignorava o `env` que o bash monta →
  `StartOptions.env` em `run/shell.ts`, repassado por `run/index.ts`. Defeito já presente em BASE (o bash já passava
  `env: bgSpawn.env`); o teste com stub do `backgroundShell` não o via, o teste novo passa pela extensão real.
- Teste de AC9/AC10 em `meta-and-retry.test.ts` (gate, tarefa 17): esperava `_meta` = `{ traceparent }` na chamada
  rastreada e `undefined` nas outras → espera `{ traceparent, progressToken }` e `{ progressToken }`. Motivo: o cliente
  MCP põe o próprio `progressToken` em todo `tools/call` desde BASE; a expectativa antiga nunca valeu e o teste novo
  verifica também que o traceparent preserva os outros campos de `_meta` (AC9).

## Resultados

### Revisão (tarefa 15)

Três revisores somente leitura em paralelo, `antigravity-acp2/gemini-4-neon` com effort xhigh, depois da volta da cota
(04:03Z): `code-reviewer` (correção, integração e spec), `security-reviewer` e `reliability-reviewer`, sobre
`git diff 2e2649f4e` mais este registro. Antes deles, uma revisão própria trocou o `AbortSignal.any` e limitou os
timers (Surpresas). Achados consolidados, sem repetição (CR, SEC e REL = revisor; veredito do revisor → o meu):

| # | Sev. | Achado | Origem | Veredito | Ação |
|:-|:-|:-|:-|:-|:-|
| R1 | alto | `run_in_background` iniciado pela extensão run descartava o `env` do bash: o comando via o `TRACEPARENT` da raiz, sem `NYCODE_*` nem `spawnHook` (AC7) | CR1 | Confirmado (já em BASE) | `StartOptions.env` e repasse em `run/index.ts`; teste pela extensão real em `bash-traceparent.test.ts` |
| R2 | alto | `/debug`: campos JSON (`"api_key":"…"`), aspas escapadas e linhas com ANSI escapavam da redação | SEC1 | Confirmado | mensagens por `redactJsonValue`; linhas com segredo no texto sem ANSI saem em texto puro redigido; regex aceita a forma JSON; testes em `commands-output` e `redact-secrets` |
| R3 | alto | spans de tool e turno órfãos quando a invocação termina sem `tool_execution_end`/`turn_end` (`Agent.handleRunFailure`, encerramento): correlação do prompt seguinte presa ao trace antigo (AC11) e falso `tool-travada` | CR2, REL1 | Confirmado | `encerrarAgente` fecha tools (`nycode.tool.interrupted`) e turno; `iniciarTurno` fecha turno anterior; teste em `trace-correlation` |
| R4 | alto | descarga em série: traces lentos ou em retry gastavam o teto de 2 s e métricas e logs nem tentavam; `traces.jsonl` gravado entre esperas de rede | REL2 | Confirmado | gravação local antes do primeiro `await`; sinais em paralelo; dois testes em `otlp-retry` |
| R5 | médio | header inválido: `Headers.set` lança com o valor bruto (vai ao `diag.jsonl` e ao modelo) e derruba a descarga | SEC2, REL6 | Confirmado | `try` por header, falha só com o nome; teste |
| R6 | médio | mensagens de falha com a URL inteira (credencial no caminho ou na query) | SEC3 | Confirmado (já em BASE) | mensagens com sinal e origem; teste |
| R7 | médio | exportação periódica sobreposta com coletor lento (intervalo < timeout) | REL3 | Confirmado | ciclo pulado com envio em voo; teste com timers falsos |
| R8 | médio | `descarregar` durante ou depois de `encerrar` enviava fora do encerramento | REL4 | Confirmado | `fechado` após a última descarga; teste |
| R9 | médio | exportador anterior de `prepararExportador` com 10 s escaparia do teto de 2 s | REL5 | Confirmado → Rejeitado | sem gatilho real: toda troca de sessão chama `teardownCurrent`, que emite `session_shutdown` antes do `session_start` novo (`agent-session-runtime.ts:209-219`, chamadas em 290, 331, 392, 414, 428 e 501), e o `session_shutdown` já encerra o exportador com 2 s e zera `exp`; no `-p` não há troca de sessão |
| R10 | baixo | `redigirLog` não redigia o campo novo `eventName` | SEC4 | Confirmado (defesa em profundidade; hoje constante) | redigido; teste. Strings dentro de arrays em atributos: pré-existente, fora do escopo |
| R11 | baixo | comentários novos em português (`AGENTS.md`: comentários em inglês) | CR3 | Confirmado | traduzidos em `trace-context.ts`, `otlp-export.ts`, `span-trail.ts` e `index.ts` (só os novos; o resto da extensão segue como estava) |

Fora do escopo (pré-existentes, linhas sem mudança): `/doctor` olha só `OTEL_EXPORTER_OTLP_ENDPOINT` e diz "exportação
só local" com endpoints só por sinal (`doctor.ts:229`); `traces.jsonl` local gravado sem os redatores da rede
(`otlp-export.ts`, `gravar`); `defaultHelperExec` do `otelHeadersHelper` com timeout de 5 s sem `AbortSignal`
(`otel-config.ts:46-59`). Fica como risco: um token que a tela quebra em duas linhas escapa da redação das linhas do
`/debug` (a mensagem inteira, na seção JSONL, sai redigida).

Testes mudados na revisão (para o `doces-ou-travessuras`): `otlp-retry.test.ts` (arquivo novo nesta mudança) trocou
o formato esperado das mensagens pelo contrato novo (Contratos); os demais só ganharam casos.

### E2E (tarefa 16)

`node /tmp/obs-e2e/assert.mjs` (script fora do repositório) sobre o build da árvore final de código (`npm run build`
exit 0, com as correções da revisão), contra `otel/opentelemetry-collector-contrib:0.166.0`
(`sha256:3e18fe04181de50bdd72e23ad4a4d6214b54351e63d496f1c58127cc4541ad7f`; v0.166.0 é a estável mais nova, de
2026-11-24) com `debug` e `file` exporters, mais stubs HTTP do modelo e do OTLP, ambiente limpo (sem `TRACEPARENT` nem
`NYCODE_*` da sessão) e stdin fechado:

- Rodada 1 (`/tmp/obs-e2e/e2e-final.log`): 26/26. Rodada 2 (`e2e-final-2.log`): 26/26.
- Cobertos: (a) `http/protobuf` padrão, dois prompts → duas raízes sem pai em traces distintos, sem raiz de processo,
  turno, tool e `chat` no collector, `gen_ai.conversation.id`, spans do encerramento, TTFT, `nycode.llm.duration` em `s`
  cumulativa, nenhum nome `_ms`, `eventName` nos logs; (b) `http/json`; (c) gzip; (d) `TRACEPARENT` herdado no `-p` →
  as duas raízes filhas do span de entrada; (e) o `TRACEPARENT` que o bash imprime é o do seu `execute_tool`; (f) 503
  com `Retry-After: 1` → o mesmo lote reenviado após ~1 s em traces, metrics e logs, User-Agent
  `Nycode-OTLP-Exporter-JavaScript/2.1.0` e `application/x-protobuf`; (g) HTTP 400 → nenhum lote reenviado; (h) porta
  fechada → o `-p` termina em 2,5 a 2,6 s (teto de 2 s do encerramento).
- Tempo do (a): 2618 ms na rodada 1 contra 414 a 543 ms nas outras. Sondagem para separar defeito de ruído
  (`/tmp/obs-e2e/probe2.mjs`, mesma carga do (a)): 12 execuções direto no collector (480 a 564 ms) e 10 através de um
  proxy que registra cada pedido (479 a 547 ms), sem pedido lento nem repetido. A rodada 1 foi a primeira execução do
  bundle recém-gerado (15,1 MiB); o desvio não voltou em 23 execuções.

### Prova vermelha (tarefa 17)

Em BASE (`/tmp/obs-redbase.sh`, worktree descartável em `/var/tmp/obs-base`, `npm ci --ignore-scripts` e
`npm run build` exit 0; removido depois com `git worktree prune`):

- Testes de diagnóstico de BASE em BASE: 15 arquivos, 198/198 passam.
- Os testes novos contra o código de BASE: `redacts secrets in the /debug dump` falha (`expected 'Debug output at …' not
  to contain 'aaaaaaaaaaaaaaaaaaaa'`) e `shutdown waits for in-flight sends` falha (`expected false to be true`): o
  vermelho pretendido de F11 e F8.
- Os mesmos testes de BASE no checkpoint `f7e828cd1` (movimento puro para `trace-context.ts`): 198/198 passam.

Correções da revisão (`/tmp/obs-redproof.py`): cada correção revertida sozinha na árvore, o teste dela rodado (vermelho
esperado), o arquivo restaurado byte a byte e o teste de novo (verde); o `git diff` saiu idêntico ao de antes. Todas as
13 deram vermelho revertidas (exit 1, só o teste alvo falhando) e verde restauradas: R1, R2a (mensagens e linhas do
`/debug`), R2b (forma JSON no `redactSecretsText`), R3a (spans abertos fechados com a invocação), R3b (turno sem
`turn_end`), R4a (sinais em paralelo), R4b (trilha local antes da rede), R5, R6, R7, R8, R10 e S1 (teto de 2^31 − 1 ms
nos timers, da revisão própria). Sem prova vermelha: a troca do `AbortSignal.any` por um controlador por tentativa
(sem comportamento observável em teste; coberto pelos testes de repetição e de encerramento).

### Gate (tarefa 17)

Rodada 1, `gate-runner` (gemini-4-neon) no head `4b6d714d5` (árvore limpa; scratch `/tmp/obs-gate.eDzSjE`):

- Passaram: `npm run build`; os subchecks do `npm run check` (`tsc --noEmit`, imports `.ts`, deps fixadas, grafos de
  entrada, install-lock, catch vazio, browser smoke); `npm run test:mcp-conformance` (sem regressão contra a baseline);
  `check:released-changelogs` (tag `v0.0.1`); `bench/run.py affects` = `functional` (só classificação); a cobertura do
  diff em `telemetry` e `mcp` (154 linhas, 100%).
- `npm run check` reordenou imports em 6 arquivos desta mudança (Biome `organizeImports`; o `biome format` e o
  `biome lint` que rodei durante o trabalho não ordenam imports). Mudança mantida e commitada.
- `./test.sh`: 1 falha em 14.586 testes do coding-agent, o caso novo de AC9/AC10 em `meta-and-retry.test.ts`. O teste
  esperava `_meta` `undefined` nas chamadas sem traceparent, mas o cliente já põe o próprio `progressToken` no `_meta`
  de todo `tools/call` (`packages/mcp/src/client.ts:559` em BASE, com o `onProgress` que `extensions/mcp/tools.ts:260`
  sempre passa). O código cumpre a spec (AC9 preserva os outros campos, AC10 omite o traceparent); a expectativa do
  teste estava errada e passou a exigir os dois campos (Contratos). Os outros pacotes passaram todos; o `node --test` do
  coding-agent não rodou por vir depois do `&&` do vitest.
- `scripts/ci/local.sh`: cortado no limite fixo de 600 s do `bash` do gate-runner (ele roda até 900 s). A rodada 2
  roda o gate inteiro num script da sessão principal em segundo plano (`run start`), sem esse limite.
- Cobertura TS do coding-agent: não gerada, porque o vitest com a falha acima não grava relatório.
- `structure.py`: 353 achados novos, todos em `dist/` e `target/` (saída de build ignorada pelo git,
  `.gitignore:8` e `:42`), que o script percorre e a baseline da tarefa 1 (antes de qualquer build) não tinha. A
  rodada 2 mede um `git archive HEAD` (só arquivos rastreados), o mesmo estado da baseline.

Rodada 2, script `/tmp/obs-gate.sh` da sessão principal em segundo plano (`run start`), no head `574800440` (árvore
limpa antes e depois, HEAD igual no fim; scratch `/var/tmp/obs-gate2.0uGiyH`), 02:51 a 03:10 (−03):

| Check | Exit | s | Resultado |
|:-|:-|:-|:-|
| `npm run build` | 0 | 10 | |
| `npm run check` | 0 | 43 | nenhum arquivo reescrito |
| `./test.sh` | 1 | 664 | 1 falha no coding-agent (14.529 passam, 56 pulados); os outros pacotes passam |
| `npm run test:mcp-conformance` | 0 | 149 | |
| `scripts/ci/local.sh` (`BASE_SHA` = BASE) | 1 | 230 | ci-static: só `markdownlint (changed)` falha; pytest 1.189 passam; ci-security ok (104 s); instruction-budget ok |
| cobertura TS do diff (`/tmp/obs-tscov.sh`) | 1 | 41 | as 3 rodadas de cobertura passam; o `diff-cover` não rodou |
| `structure.py` no `git archive HEAD` | 1 | 1 | esperado: a baseline já tem 13 achados |
| comparação com a baseline | 0 | 0 | `baseline 13 findings, current 13; new 0, gone 0` |
| `bench/run.py affects` | 0 | 0 | `functional` (só relato) |
| `check:released-changelogs` | 0 | 0 | `Released changelog sections match v2.1.0.` |

- `./test.sh`: `tool-renderer-examples.test.ts` ("keeps the system prompt unchanged for the 'built-in tool renderer'
  example") estourou o limite de 60 s. O teste não carrega extensão alterada (`noExtensions: true`: o loader só usa
  `cliEnabledExtensions`, `core/resources/resource-loader.ts:280`); cria duas sessões e carrega o exemplo com jiti a
  frio, e o próprio teste registra a sensibilidade a carga (o limite subiu de 30 para 60 s no gate de 2026-12-06).
  Isolado no mesmo head: 3/3 passam, testes em 41,7 s (cache frio), 6,1 s e 5,9 s, com load average 32. Na rodada o
  load average de 15 min estava em 23 e o swap com 25 GB em uso (várias sessões nycode abertas). Instável por carga,
  anterior a esta mudança e fora do escopo: relatado, teste sem mudança. O `node --test` do coding-agent de novo não
  rodou (vem depois do `&&` do vitest).
- `markdownlint (changed)`: 153 erros, todos neste registro: 141 MD010 (tabs da cópia do `gen.mjs`) e 12 MD034 (URLs
  nuas em Fontes). Corrigido com indentação de 2 espaços e URLs entre `<>`; o `markdownlint-cli2` v0.24.1 com a config
  do repositório sai 0 nos 11 `.md` alterados.
- Cobertura TS: o script procurava o `diff-cover` no `HOME` que ele mesmo trocara (`env -i HOME=…`), exit 127. Rodado
  de novo sobre os 3 relatórios cobertura do mesmo head (`--compare-branch` BASE, `--fail-under 80`): exit 0, 484
  linhas, 12 sem cobertura, 97%. Menores: `trace-seams.ts` 85,7% (linha 30) e `otlp-export.ts` 92,6% (157-161, 163-166,
  393 e 420); os outros 14 arquivos a 100%. Os 7 arquivos alterados fora dessa lista estão nos relatórios, mas nenhuma
  linha adicionada deles é executável no cobertura: tipos, comentários e continuações de expressão (o `env` em
  `run/index.ts` e o regex de `redact-secrets.ts`, cobertos pelos testes de R1 e R2b); `child-env.ts` só remove
  linhas. `packages/ai/src/index.ts` (só reexportações) não entrou na rodada de cobertura.
- O `run-static.sh` do `local.sh` mede só Python (`No lines with coverage information in this diff`); a cobertura do
  TypeScript desta mudança vem da medição acima.

Rodada 3, script `/tmp/obs-gate3.sh` em segundo plano, no head `a2a992a5e` (desde `574800440` só este registro mudou;
árvore limpa antes e depois, HEAD igual no fim; scratch `/var/tmp/obs-gate3.BnZRiu`), 03:19 a 03:29: repete os dois
checks que falharam na rodada 2.

| Check | Exit | s | Resultado |
|:-|:-|:-|:-|
| `./test.sh` | 1 | 405 | 1 falha no chord (5.589 passam, 86 pulados); os outros pacotes passam, o coding-agent inteiro (vitest 14.530 passam e 56 pulados; `node --test` 129/129) |
| `scripts/ci/local.sh` (`BASE_SHA` = BASE) | 0 | 207 | ci-static ok (110 s), ci-security ok (97 s), instruction-budget ok |

- `./test.sh`: só `packages/chord/test/remote/consumer/remote-object/holds.test.ts` ("costs about as much per member
  at 16,384 members as at 256: no scan per member"), que compara o custo por membro em dois tamanhos: razão 5,20 para
  o teto de 3,25. O load de 1 minuto estava em 5,25 no início, mas o de 15 minutos em 20,7, e no fim do passo de
  testes os três estavam em 13,2, 24 e 24: gates de outras sessões em paralelo. Este diff não tem arquivo do chord, e
  nenhum export dos arquivos alterados do telemetry (`otlp.ts`, `render.ts`, `otlp-protobuf.ts`) aparece em
  `packages/chord/src`, que importa do telemetry só spans tipados, métricas e contextos no-op. O mesmo teste falhou do
  mesmo jeito no gate 3 do PR #574 (razão 6,70 com load 54) e passou lá com a máquina quieta. Instável por carga,
  anterior a esta mudança e fora do escopo (o PR #556 remove o pacote): relatado, teste sem mudança. O
  `tool-renderer-examples.test.ts` da rodada 2 passou nesta.

Rodada 4, script `/tmp/obs-gate4.sh` em segundo plano, no mesmo head `a2a992a5e` (árvore limpa antes e depois, HEAD
igual no fim; scratch `/var/tmp/obs-gate4.GpI9RA`), 03:32 a 03:38: roda só o `./test.sh`, depois de esperar a máquina
quieta, como manda a lição do PR #574 no IA-Brain (nenhum `vitest` de outra sessão e load de 1 minuto abaixo de 12,
consulta a cada 30 s, até 45 minutos). Começou na hora, com load 11,6, 12,8 e 18,7.

| Check | Exit | s | Resultado |
|:-|:-|:-|:-|
| `./test.sh` | 0 | 375 | todos os pacotes passam, nenhuma falha no log |

- Totais: scripts da raiz 91/91; agent-core 170; ai 2.565 (892 pulados); chord 5.590 (86 pulados); codemode 267;
  coding-agent 14.530 no vitest (56 pulados) e 129/129 no `node --test`; durable 2.176 duas vezes (6 pulados), store
  557 (5 pulados) e workers 43; env 186 (2 pulados); evals 107; mcp 249; schema 8.772 (9 falhas esperadas, 2 pulados);
  telemetry 83; tui sem falha (`node --test` com reporter de pontos).
- Com isso, todos os checks do plano estão verdes no código final (`574800440`; `a2a992a5e` só muda este registro):
  build, check, `./test.sh` (rodada 4), mcp-conformance, `local.sh` com o `run-static.sh` (rodada 3), cobertura TS do
  diff (97%), estrutura sem achado novo, `affects` (`functional`, só relato) e released-changelogs. O git-deliver roda
  o `local.sh` e o `affects` de novo no head enviado.

### PR (tarefa 18)

O subagente `git-delivery` rodou o `git-deliver ship` com `--no-merge` e abriu o PR #576
(<https://github.com/marcioazam/Nycode/pull/576>), OPEN, não draft, base `main`, no head `b2c43c2b9`. A prova do gate
desse head (`proof-b2c43c2b9….json`) tem `local-ci` exit 0 em 368,8 s (ci-static 195 s, ci-security 174 s) e `affects`
exit 0 (`functional`), com a árvore limpa; o corpo do PR é o arquivo preparado (gate, `run-static.sh`, E2E, provas
vermelhas, A1 a A5, scorecard, sobreposições e riscos). Sem merge, sem rodada de bench-pr e sem waiver (D5); a CI remota
não foi aguardada.

## Scorecard

Depois da transformação; "verificado" depende das tarefas 15 a 17 (revisão, E2E e gate), registradas em Resultados.

| Dimensão | Antes | Depois | Gap que fica (com motivo) |
|:-|:-|:-|:-|
| Traces | gap (F1) | SOTA: um trace por prompt, raiz `invoke_agent` com `gen_ai.conversation.id`, entrada W3C honrada fora do TUI | spans fora de prompt (`session_start`, `input`) em traces de um span, aceito e documentado |
| Propagação | gap (F9, F10) | SOTA: `TRACEPARENT` do span da tool em bash, powershell e subagente; `_meta.traceparent` no MCP com exportação | `tracestate`/`baggage` e header HTTP `traceparent` para a API do modelo e MCP HTTP (fora de escopo); MCP stdio e LSP iniciados durante um prompt herdam a raiz dele |
| Exportação OTLP | gap (F2, F3, F4, F8) | SOTA: `http/protobuf` padrão, `http/json`, retry com `Retry-After` e backoff com jitter, gzip, timeouts e variáveis padrão, encerramento que espera os envios | gRPC, arquivos TLS/mTLS e `partial_success` (fora de escopo, avisados pelo `/doctor` quando pedidos) |
| Métricas | gap (F5, F6) | SOTA: segundos, cumulativa por padrão, exportação periódica, TTFT | nomes GenAI (`gen_ai.client.*`, Development) não adotados |
| Logs | gap (F7) | SOTA: `EventName` nos registros de chamada de modelo, correlação pelo span próprio | — |
| Debug e diagnóstico | gap (F11) | SOTA: `/debug` redigido; `/doctor` avisa de protocolo, SDK desligado, TLS e valores inválidos | — |
| Documentação | gap (F12) | SOTA: `packages/coding-agent/docs/observability.md`, variáveis, CHANGELOGs, ADR-0047 | — |
| Retentativas de provedor | não avaliado como gap | sem mudança | o CLI não liga retry no provedor (`maxRetries` 0); as repetições do `AgentSession` já aparecem como spans `chat` com erro (Notas) |

## Surpresas

- Tarefa 1: a baseline de estrutura (`structure.py`, `/tmp/obs-structure-base.json`) já sai com 13 achados, todos
  fora do escopo (12 em `apps/` e `bench/suites`, mais o `highlight.min.js` vendorizado). A tarefa 17 compara contra
  essa lista: nada novo pode aparecer.
- Workers indisponíveis: às 03:00Z o Antigravity recusou todo modelo gemini (neon, hydrogen e carbon, inclusive
  effort medium) até 04:03Z, e o plano aprovado fixou os workers no gemini (neon, ou hydrogen sem cota). A sessão
  principal implementou as tarefas da fase 1
  em série, nos mesmos arquivos e na mesma ordem das lanes.
- O LSP não sobe no worktree (TypeScript 7.0.2 não traz `tsserver.js`). O substituto do `lsp_diagnostics` é
  `node_modules/.bin/tsc --noEmit` (sem emitir nada, ~9 s), depois de copiar `packages/ai/src/providers/data` (gerado e
  ignorado pelo git) do worktree espelho em BASE: sem esses dados o `tsc` dá 1.147 erros que não são da mudança.
- Tarefa 2: `render-properties.test.ts:91` fazia um cast para tuplas mutáveis que o tipo novo (arrays `readonly`)
  recusa; o cast saiu e as asserções ficaram iguais.
- Tarefa 6: commit de checkpoint `f7e828cd1e64874a26c20a4447b17a26d15bc944` (só `diagnostics/index.ts` e
  `diagnostics/trace-context.ts`); `index.ts` foi de 800 para 767 linhas.
- Tarefa 12: `subagent/fleet/store.ts:123` carimba o `traceId` do `RunRecord` com o `TRACEPARENT` do processo. Com um
  trace por prompt, o registro de uma execução de subagente leva o trace do prompt que a iniciou (a primeira gravação
  acontece durante a invocação); não precisou mudar.
- Tarefa 3: o plano previa um decodificador mínimo no teste; o teste compara bytes com o golden do protobufjs, o que
  é mais forte e dispensa o decodificador.
- Tarefa 8: com 5 tentativas, o teto de 5 s do backoff (`min(5000, …)`) nunca é atingido (a maior espera é 3,375 s);
  fica como limite documentado, igual ao padrão dos SDKs do OpenTelemetry.
- Tarefa 8: o `Date.parse` do V8 aceita "-3" e "12" como datas; o `Retry-After` em data HTTP só é aceito quando
  começa pelo dia da semana (RFC 9110).
- Tarefa 15 (revisão própria antes dos revisores): um `OTEL_METRIC_EXPORT_INTERVAL` ou timeout acima de 2^31 − 1 ms
  faria o timer do Node disparar em 1 ms (um intervalo viraria enxurrada); `resolveOtlpEnv` passou a recusá-lo com
  aviso. O `AbortSignal.any` por tentativa trocou por um `AbortController` por tentativa, ligado ao encerramento e a um
  `setTimeout` que se soltam no fim de cada tentativa, para nenhum sinal composto ficar preso ao sinal de vida longa do
  exportador.
- Tarefa 16: o E2E rodou antes da revisão, enquanto a cota do gemini voltava. A primeira rodada travou: o `-p` lê o
  stdin quando ele é um pipe e esperava o fim dele; o script passou a iniciar o CLI com o stdin fechado. A segunda
  achou um erro do próprio script na rodada (f): o turno e o fim do prompt mandam lotes separados, então o primeiro e o
  segundo POST de `/v1/traces` eram lotes diferentes; a checagem passou a procurar o lote recusado de novo.

## Desvios do plano

- Fase 1 (tarefas 2 a 14): a sessão principal implementou em série, sem as 3 lanes de workers (Surpresas).
- Tarefa 15: as correções da revisão foram feitas pela sessão principal, não por swarm-worker: mexiam em sequência nos
  mesmos arquivos (`otlp-export.ts`, `trace-context.ts`, `commands.ts`).
- Tarefa 16: o E2E foi escrito e rodado pela sessão principal (scripts em `/tmp/obs-e2e`), não por swarm-worker
  (Surpresas); o container saiu com `docker run --rm` e `docker stop` em vez de `docker rm -f` (mesmo efeito, sem
  remoção forçada).
- Tarefa 17: o worktree de BASE ficou em `/var/tmp/obs-base`, não em `/tmp/obs-base`: o `/tmp` é tmpfs com ~5 GB livres,
  pouco para `npm ci` e build.
- Tarefa 17: as rodadas 2 a 4 do gate rodaram em scripts da sessão principal em segundo plano, não no gate-runner (o
  `bash` dele corta em 600 s e o `local.sh` vai até 900 s); o `structure.py` mede um `git archive HEAD`, não o
  worktree (saída de build ignorada pelo git); a cobertura TS vem do vitest v8 com `diff-cover`, porque o
  `run-static.sh` mede só Python.

## Goldens do protobuf (tarefa 3)

Os `.bin` de `packages/telemetry/test/render/fixtures/` saem do protobufjs 8.8.1 (com long 5.3.2, Node v24.22.3) a
partir dos `.proto` da tag estável v1.12.0 de open-telemetry/opentelemetry-proto (2026-12-04; `common`, `resource`,
`trace`, `metrics` e `logs`, baixados de `raw.githubusercontent.com/open-telemetry/opentelemetry-proto/v1.12.0/...`).
Os `.json` são a saída de `toOtlp*` sobre as entradas fixas do script. O teste compara `encodeOtlp*(json)` com o `.bin`
byte a byte.

- `traces.bin`: 487 bytes, SHA-256 `40688b9df1ea70a1c39d0a981560a70d8af80ffc83efaf5d6f040ecae33ae860`
- `metrics.bin`: 582 bytes, SHA-256 `ea4f6d745011a8d3f829bdbdf9cbe2f8389dd394239b3eaa576854513f3172a0`
- `logs.bin`: 255 bytes, SHA-256 `0ae1f0ec296a2f8216a24e1babfc487c56da7fbbbed5de1b22faa63c651e267d`

Para regerar: `npm install --ignore-scripts protobufjs@8.8.1` num diretório temporário, os `.proto` em `proto/`, e
`node gen.mjs <diretório de saída>`.

<details><summary>gen.mjs</summary>

```js
// Golden generator for packages/telemetry/test/render/fixtures (task 3 of the 2026-12-10 observability plan).
// The .json fixtures come from toOtlp* over fixed inputs; the .bin fixtures are the same data encoded by protobufjs
// from the opentelemetry-proto v1.12.0 .proto files, after hex ids become bytes and implicit-presence (proto3)
// scalars at their default are removed, so they match a canonical proto3 encoder byte for byte.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { toOtlpLogs, toOtlpMetrics, toOtlpTraces } from "/home/marcio/source/nycode-soteiros-observabilidade/packages/telemetry/src/otlp.ts";

const require = createRequire(import.meta.url);
const protobuf = require("protobufjs");
const Long = require("long");

const protoDir = "/tmp/otlp-golden/proto";
const outDir = process.argv[2];
if (!outDir) throw new Error("usage: node gen.mjs <fixtures dir>");
mkdirSync(outDir, { recursive: true });

const root = new protobuf.Root();
root.resolvePath = (_origin, target) => path.join(protoDir, target);
root.loadSync(
  [
    "opentelemetry/proto/trace/v1/trace.proto",
    "opentelemetry/proto/metrics/v1/metrics.proto",
    "opentelemetry/proto/logs/v1/logs.proto",
  ],
  { keepCase: false },
);
root.resolveAll();
if (!protobuf.util.Long) throw new Error("protobufjs has no Long support: 64-bit values would lose precision");

const resource = { "service.name": "nycode", "service.version": "1.2.3" };
const scope = { name: "nycode.diagnostics", version: "2.1.0" };
const T0 = 1_700_000_000_000;

const traces = toOtlpTraces(
  [
    {
      traceId: "0123456789abcdef0123456789abcdef",
      spanId: "0123456789abcdef",
      parentSpanId: "fedcba9876543210",
      name: "chat anthropic/claude",
      kind: 3,
      startTimeMs: T0 + 0.25,
      endTimeMs: T0 + 1500,
      attributes: {
        "gen_ai.usage.input_tokens": 120,
        "nycode.negative": -5,
        "nycode.zero": 0,
        "nycode.false": false,
        "nycode.true": true,
        "nycode.empty": "",
        "nycode.cost_usd": 0.0125,
        "nycode.tags": ["a", 2, true],
      },
      events: [{ name: "chunk", timeMs: T0 + 500, attributes: { bytes: 42 } }],
      status: { code: 2, message: "boom" },
    },
    {
      traceId: "0123456789ABCDEF0123456789abcdef",
      spanId: "00000000000000ff",
      name: "ação ✓",
      startTimeMs: T0 + 2000,
      endTimeMs: T0 + 2001,
    },
  ],
  resource,
  scope,
);

const metrics = toOtlpMetrics(
  [
    {
      intervalMs: T0,
      startTimeMs: T0,
      endTimeMs: T0 + 5000,
      name: "nycode.token.usage",
      kind: "counter",
      unit: "{token}",
      description: "Tokens used",
      attributes: { "token.type": "input" },
      count: 2,
      sum: 350,
      min: 100,
      max: 250,
    },
    {
      intervalMs: T0,
      name: "nycode.cost.usage",
      kind: "counter",
      unit: "USD",
      attributes: {},
      count: 1,
      sum: 0.0045,
      min: 0.0045,
      max: 0.0045,
    },
    { intervalMs: T0, name: "nycode.active", kind: "upDownCounter", attributes: {}, count: 1, sum: -1, min: -1, max: -1 },
    { intervalMs: T0, name: "nycode.zero", kind: "upDownCounter", attributes: {}, count: 1, sum: 0, min: 0, max: 0 },
    {
      intervalMs: T0,
      endTimeMs: T0 + 5000,
      name: "nycode.tool.duration",
      kind: "histogram",
      unit: "s",
      attributes: { "tool.name": "bash" },
      count: 3,
      sum: 0.45,
      min: 0.02,
      max: 0.3,
      boundaries: [0.01, 0.05, 0.2],
      bucketCounts: [0, 1, 1, 1],
    },
    { intervalMs: T0, name: "nycode.empty", kind: "histogram", attributes: {}, count: 0, sum: 0, min: Number.NaN, max: Number.NaN },
  ],
  resource,
  scope,
  { temporality: "cumulative" },
);

const logs = toOtlpLogs(
  [
    {
      timeMs: T0,
      severityNumber: 9,
      severityText: "INFO",
      eventName: "nycode.api_request",
      body: "api_request",
      attributes: { provider: "anthropic", cost_usd: 0.01 },
      traceId: "0123456789abcdef0123456789abcdef",
      spanId: "0123456789abcdef",
    },
    { timeMs: T0 + 1, observedTimeMs: T0 + 2, body: "" },
  ],
  resource,
  scope,
);

function isDefault(field, value) {
  if (typeof value === "boolean") return value === false;
  if (typeof value === "number") return value === 0;
  if (typeof value === "string") {
    if (field.type === "string") return value === "";
    if (field.type === "bytes") return value.length === 0;
    return BigInt(value) === 0n; // 64-bit integers are decimal strings in OTLP/JSON
  }
  return false;
}

function hexToBytes(hex) {
  if (!/^(?:[0-9a-fA-F]{2})*$/.test(hex)) throw new Error(`not hex: ${hex}`);
  return Buffer.from(hex, "hex");
}

/** A protobufjs-ready copy of OTLP/JSON `value` for message `type`. */
function prepare(type, value) {
  const out = {};
  for (const [key, raw] of Object.entries(value)) {
    const field = type.fields[key];
    if (!field) throw new Error(`${type.fullName} has no field ${key}`);
    const convert = (item) => {
      if (field.resolvedType instanceof protobuf.Type) return prepare(field.resolvedType, item);
      if (field.type === "bytes") return hexToBytes(item);
      return item;
    };
    if (field.repeated) {
      out[key] = raw.map(convert);
      continue;
    }
    const isMessage = field.resolvedType instanceof protobuf.Type;
    if (!isMessage && !field.partOf && isDefault(field, raw)) continue;
    out[key] = convert(raw);
  }
  return out;
}

const report = [];
for (const [name, typeName, data] of [
  ["traces", "opentelemetry.proto.trace.v1.TracesData", traces],
  ["metrics", "opentelemetry.proto.metrics.v1.MetricsData", metrics],
  ["logs", "opentelemetry.proto.logs.v1.LogsData", logs],
]) {
  const type = root.lookupType(typeName);
  const message = type.fromObject(prepare(type, data));
  const bin = type.encode(message).finish();
  // Round trip: every 64-bit value must survive exactly (no float conversion on the way in).
  const back = type.toObject(type.decode(bin), { longs: String, bytes: String, defaults: false });
  const expectNs = name === "traces" ? back.resourceSpans[0].scopeSpans[0].spans[0].startTimeUnixNano : undefined;
  if (expectNs !== undefined && expectNs !== "1700000000000250000") throw new Error(`lost precision: ${expectNs}`);
  writeFileSync(path.join(outDir, `${name}.json`), `${JSON.stringify(data, null, "\t")}\n`);
  writeFileSync(path.join(outDir, `${name}.bin`), bin);
  report.push(`${name}.bin ${bin.length} bytes sha256 ${createHash("sha256").update(bin).digest("hex")}`);
}
const version = (pkg) => JSON.parse(readFileSync(`/tmp/otlp-golden/node_modules/${pkg}/package.json`, "utf8")).version;
console.log(`protobufjs ${version("protobufjs")}, long ${version("long")}, node ${process.version}`);
console.log(report.join("\n"));
void Long;
```

</details>

## Fontes

Acessadas em 2026-12-10.

- Claude Code, monitoring usage: <https://code.claude.com/docs/en/monitoring-usage> (L231 `TRACEPARENT` do span da tool
  no bash; L237 `-p` lê a entrada e o interativo a ignora; L245 raiz por prompt; L306 e L315 tentativas de retry).
- OTLP Exporter spec (Stable): <https://opentelemetry.io/docs/specs/otel/protocol/exporter/> (L284 opções, L335-L338
  timeout de 10 s, L425-L427 protocolo padrão, L435-L437 retry, L452-L466 User-Agent).
- OTLP 1.12.0: <https://opentelemetry.io/docs/specs/otlp/> (status repetíveis, `Retry-After`, porta 4318).
- OTLP metrics exporter: <https://opentelemetry.io/docs/specs/otel/metrics/sdk_exporters/otlp/> (temporalidade, padrão
  cumulativo).
- Logs Data Model (Stable): <https://opentelemetry.io/docs/specs/otel/logs/data-model/> (campo `EventName`).
- Semconv de métricas: <https://opentelemetry.io/docs/specs/semconv/general/metrics/> (unidades Stable: durações em `s`).
- Env carriers: <https://opentelemetry.io/docs/specs/otel/context/env-carriers/> (não normativo: injetar por filho).
- W3C Trace Context (Recommendation 2021-11-23): <https://www.w3.org/TR/trace-context/>
- MCP 2026-07-28, basic: <https://modelcontextprotocol.io/specification/2026-07-28/basic> (`_meta.traceparent`,
  SEP-414).
- Semconv GenAI v0.1.0: <https://github.com/open-telemetry/semantic-conventions-genai> (tudo em Development).
- Grafana Tempo, configuração: <https://grafana.com/docs/tempo/latest/configuration/> (`max_bytes_per_trace` 5 MB).
- Codex, config avançada: <https://developers.openai.com/codex/config-advanced> (OTel desligado por padrão).
