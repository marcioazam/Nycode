# Achado 26 — Resiliência de Ciclo de Vida em `--mode rpc`, `SIGINT` Headless e Reserva Atômica de Turno

- **Classificação**: **Classe A** (`0` tokens extras, zero alteração de prompts, schemas ou comportamento do LLM; corrige crashes de entrada, leaks de subprocessos no `Ctrl+C` e corridas de ciclo de vida).
- **Prioridade no backlog**: #9 (Classe A).

## 1. Como o Codex faz

1. **Validação estrita e fila de serialização no App Server** (`codex-rs/app-server/src/message_processor.rs:124-130,464-512` e `request_serialization.rs:155-308`): `deserialize_client_request` valida o objeto JSON antes do despacho retornando `invalid_request` estruturado, enquanto `RequestSerializationQueues` serializa mutações exclusivas de sessão/thread sem atrasar cancelamentos.
2. **Fechamento imediato do gate de entrada e cancelamento de requests UI pendentes** (`codex-rs/app-server/src/connection_rpc_gate.rs:32-61`, `outgoing_message.rs:241-267`, `stdio.rs:80-194`): `ConnectionRpcGate::close()` fecha novas admissões antes da limpeza assíncrona, `cancel_all_requests` aborta diálogos servidor->cliente pendentes em troca/fechamento, e um watchdog mata processos travados após timeout no EOF/SIGTERM.
3. **`SIGINT` limpo em modo headless** (`codex-rs/exec/src/lib.rs:1320-1326,1491-1515`): captura `tokio::signal::ctrl_c()`, aciona `TurnInterrupt` e conclui `client.shutdown()` antes de sair.
4. **Reserva atômica de turno e CAS de `turn_id`** (`codex-rs/core/src/session/turn_input.rs:457-560,905-1114`): reserva o slot ativo sob lock antes de preparar contexto assíncrono, impedindo que duas submissões paralelas ultrapassem o preflight juntas ou que `steer` tardio atinja o próximo turno.

## 2. Como o `nycode` faz

1. **Crash por `null` no stdin RPC**: em `packages/coding-agent/src/modes/rpc/rpc-mode.ts:759-815`, `handleInputLine` verifica `typeof parsed === "object" && parsed !== null` apenas para `extension_ui_response` (L777-778); uma linha `"null"` entra em `handleCommand(null)` (L796), lança `TypeError`, entra no `catch` e acessa `command.id`/`command.type` (L808-809) dentro de `void handleInputLine(line)` (L824), derrubando o processo via `UnhandledPromiseRejection`.
2. **Desordem no `shutdown()` e corrida em troca de sessão RPC**: `shutdown()` (`rpc-mode.ts:732-747`) marca `shuttingDown = true`, espera `await runtimeHost.dispose()` (L737) e **só depois** chama `detachInput()` (L738), enquanto `handleInputLine` não checa `shuttingDown` nem serializa comandos `new_session`/`switch_session`/`fork`/`clone`, e `pendingExtensionRequests` (`L81-84`) nunca rejeita promessas pendentes em `rebindSession` ou `shutdown()` (podendo travar `runtimeHost.dispose()` no EOF sem watchdog).
3. **`SIGINT` omitido no modo `-p` / `--mode json`**: `registerSignalHandlers` em `packages/coding-agent/src/modes/print-mode.ts:55-71` registra apenas `["SIGTERM", "SIGHUP"]` (`const signals: NodeJS.Signals[] = ["SIGTERM", "SIGHUP"]`), omitindo `"SIGINT"` — pressionar `Ctrl+C` encerra o Node imediatamente sem chamar `killTrackedDetachedChildren()` nem `disposeRuntime()` (pulando `settleCredentialWrites()` de tokens OAuth de uso único).
4. **Preflight assíncrono não exclusivo em `AgentSession.prompt()`**: `packages/coding-agent/src/core/agent-session.ts:2246-2253` incrementa `_promptPreflightCount` durante `await this._preparePrompt(text, options)`, sem reservar um lock de início antes de `_startRun`, permitindo que dois `prompt()` concorrentes passem juntos pelo preflight e colidam tardiamente em `Agent.prompt()`.

## 3. Diferença Concreta

Enquanto os mesmos contratos de shutdown limpo e validação de payloads já existem parcialmente no modo interativo e no erro de `parse` do RPC, os caminhos `handleInputLine("null")`, `shutdown()` pré-`detachInput`, `print-mode.ts` `SIGINT` e preflight de `AgentSession.prompt()` deixam janelas reais de crash ou leak.

## 4. Benefício e Custo

- **Benefício**: elimina queda do processo RPC com payload `"null"`, evita comandos após `dispose` e deadlocks de diálogo em EOF, evita processos `bash` órfãos e perda de tokens OAuth no `Ctrl+C` em `-p`, e fecha corrida dupla em `prompt()`.
- **Custo em tokens**: `0` tokens.
- **Custo em latência**: `0 ms`.
- **Custo de manutenção**: muito baixo (~55 linhas ao todo).

## 5. Riscos e Licença

- **Riscos**: watchdog de shutdown em EOF (ex.: `15s–45s`) deve usar `.unref()` para não manter o event loop vivo quando o shutdown termina normalmente.
- **Licença**: Codex `Apache-2.0` (`LICENSE:1-201`, `NOTICE:1-6`); padrões idiomáticos Node/TS sem dependências externas.

## 6. Proposta Técnica e Critérios

- **Arquivos a tocar no `nycode`**:
  - `packages/coding-agent/src/modes/rpc/rpc-mode.ts`: rejeitar JSON não-objeto antes de `handleCommand`; mover `detachInput()` para o início de `shutdown()` e descartar linhas quando `shuttingDown`; serializar mutações de sessão via fila de promessa preservando `abort`/`steer` imediatos; cancelar/rejeitar `pendingExtensionRequests` em `rebindSession`/`shutdown` e adicionar watchdog `.unref()`.
  - `packages/coding-agent/src/modes/print-mode.ts`: adicionar `"SIGINT"` (`130`) em `registerSignalHandlers`.
  - `packages/coding-agent/src/core/agent-session.ts`: serializar/reservar o início de turno durante `_preparePrompt()` com reversão no `finally` em erro.
- **Testes unitários**:
  - Enviar `"null\n"` para RPC retorna erro JSONL sem encerrar o processo; comandos pipelined `new_session` + `prompt` e EOF com diálogo pendente concluem limpos.
  - Teste em `print-mode` verificando tratamento de `SIGINT` chamando `dispose` e cleanup de filhos.
- **Plano de eval**: não aplicável (Classe A).
- **Critério de aceite**: `npm run check` + suíte RPC/print-mode e novos testes passando.
- **Rollback**: reverter ajustes pontuais nos 3 arquivos.
