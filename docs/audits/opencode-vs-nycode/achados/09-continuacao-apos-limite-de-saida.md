# 09. Continuação automática após parada por limite de saída

Classe: **B**. Prioridade: **P2**.

## Estado no main `025eaf3be` (2026-11-30)

**Coberto atrás de flag.** A auditoria ZCode (achado 23) implementou a continuação: com `NYCODE_OUTPUT_TOKEN_CONTINUE=1`
(desligado por padrão) o loop empurra `OUTPUT_TOKEN_CONTINUE_PROMPT` (`packages/agent/src/agent-loop.ts:120-121`) após
`length` sem tool calls, até 3 vezes seguidas (`:461-476`; `maxOutputTokenContinuations` em
`packages/agent/src/types.ts:349-351`). Diferenças que restam frente ao OC, observadas por execução (`verificacoes.md`, V4): os
dois mandam a instrução como mensagem `user` (OC 32 tok, nycode 39 tok); o teto do nycode é 3 (OC: 2 e depois falha);
tool calls truncadas continuam falhando sem a instrução de dividir o trabalho
(`packages/agent/src/agent-loop.ts:427-435`). Sem o flag o nycode encerra o turno na parada por `max_tokens` (V4). Resta o eval para ligar por padrão.

## O que o OpenCode faz

`packages/core/src/session/runner/llm.ts`:

- `packages/core/src/session/runner/llm.ts:42-43`: `CONTINUE_AFTER_OUTPUT_LIMIT = "Your last response hit the output token limit (stop reason: length). Do not
  apologize, recap, or repeat yourself. Break the remaining work into smaller pieces."` (32 tok medidos).
- `packages/core/src/session/runner/llm.ts:353-382`: no resultado `OutputLimit`, lê as 3 últimas mensagens; se as três são assistant com `finish = "length"`,
  falha com "Response still truncated after two output token limit continuations"; senão publica a mensagem sintética e
  segue.

- `packages/core/src/session/runner/publish-llm-event.ts:51-66`: tool call cortada pelo limite de saída vira erro com
  a instrução "Break large payloads into smaller tool calls and reissue the call with complete arguments" (achada na
  leitura de 2026-11-30, `leitura.md`); JSON inválido e argumentos incompletos têm mensagens próprias.

## Como o nycode faz

`packages/agent/src/agent-loop.ts:427-435`: com `stopReason === "length"` as tool calls da mensagem falham
(`failToolCallsFromTruncatedMessage`) e o loop continua só porque há resultados de tool. Uma resposta só de texto
cortada encerra o turno. `packages/coding-agent/src/core/agent-session.ts:1484` só reseta a recuperação de overflow.

## Diferença

No nycode, texto truncado espera o usuário; com tool calls truncadas o modelo recebe erro de tool, não a instrução de
dividir o trabalho.

## Benefício

Evita turno humano para "continue"; instrução específica reduz repetição (o modelo tende a recomeçar a resposta).

## Custo

+32 tok por continuação + o turno extra (que aconteceria de qualquer forma pelo usuário). Teto de 2 continuações.
Manutenção baixa (~30-50 linhas).

## Riscos

Loop de saída longa: o teto de 2 do OC resolve. Em modo `-p`, continuação automática muda a saída final; aplicar igual.

## Licença

MIT; texto da mensagem curto, reescrever.

## Proposta

`agent-loop.ts`: após `length` sem tool calls, se as duas últimas assistant não foram `length`, empurrar mensagem
sintética (tipo `custom`, não `user`) e continuar; com tool calls, anexar a mesma instrução ao resultado de erro.

No main `025eaf3be` o núcleo já existe (`NYCODE_OUTPUT_TOKEN_CONTINUE=1`, seção "Estado no main"). Restam, como
ajustes opcionais medidos no mesmo eval: instrução nas tool calls truncadas e teto 2 em vez de 3.

## Testes

`packages/agent/test`: faux com `stopReason: "length"` → uma continuação; três seguidos → erro; tool calls truncadas
recebem a instrução.

## Plano de eval

Tarefas de geração longa (arquivos grandes, relatórios) com `maxTokens` baixo forçado. Baseline (sem flag) vs
candidato (`NYCODE_OUTPUT_TOKEN_CONTINUE=1`): tarefas
concluídas sem intervenção, tokens de saída repetidos (diff entre respostas consecutivas).

## Aceite

Concluídas sem intervenção sobem; repetição não cresce.

## Rollback

`NYCODE_OUTPUT_TOKEN_CONTINUE` desligado (padrão atual).
