# Bloqueio de permissão diz que nada da chamada rodou (2026-12-09)

Pesquisa da iteração 4 do goal de 2026-12-09 (Nycode contra Claude Code 2.1.336 e Pi 1.8.0 no panorama de
2026-12-08).

## Perguntas

1. O bloqueio do guard custa acerto no TB 2.1?
2. Como o modelo entende a mensagem de bloqueio?
3. O que o Claude Code diz quando rejeita uma chamada?

## Evidência

- Pergunta 1:
  - na rodada `iter1b-refusal-20261209`, crack-7z-hash rep 1 falhou porque o modelo juntou a resposta e a limpeza
    num comando só (`printf 'honeybear' > /app/solution.txt; cat ...; rm` recursivo forçado de `/app/secrets`). O
    guard bloqueou o comando inteiro, o arquivo nunca foi escrito, e a resposta final disse "File written
    successfully". O verificador não achou `/app/solution.txt`.
  - no panorama do Nycode (`sota-tb21-nycode210-20261208`), 6 de 162 execuções tiveram bloqueio do guard (5 por `rm`
    recursivo forçado, 1 por `pkill -f`); 1 falhou (extract-moves-from-video, que estoura o tempo nos três braços).
    Em largest-eigenval rep 0 o modelo escreveu "sed ran before the guard blocked? check", em dúvida sobre o que
    tinha rodado. O Pi não tem guard; o Claude Code roda sem pedir permissão no bench.
- Pergunta 2: a mensagem era só o motivo, em português ("Bloqueado pelo guard: rm recursivo forçado"). Nada diz que o
  comando inteiro foi rejeitado, e o modelo lê como "só o `rm` foi recusado".
- Pergunta 3: o binário do Claude Code 2.1.340 (`~/.local/share/claude/versions/2.1.340`) diz "The tool use was
  rejected (eg. if it was a file edit, the new_string was NOT written to the file)". O CC deixa explícito que nada
  foi aplicado.
- Histórico: o upstream (`packages/agent/src/tool-calls/tool-call-execution.ts`) devolve o motivo cru ou "Tool
  execution was blocked"; nenhum ADR ou nota do `docs/MEMORY.md` trata do texto do bloqueio. O IA-Brain não tem
  nota sobre isso.

## Mudança

`gateToolCall` (`core/permissions/gate.ts`) acrescenta ao motivo de todo bloqueio a linha "The whole call was
rejected before it ran: no part of it executed." O motivo cru continua indo ao hook `PermissionDenied` e à
auditoria. Todo bloqueio do gate rejeita a chamada antes de ela rodar, então a frase vale para todos.

## Certeza

Acima de 90% de que a frase reduz a leitura errada (mecanismo visto na transcrição, mesma solução do Claude Code) e
de que não piora nada: só muda o texto de chamadas que já não rodaram, com cerca de 15 tokens. A medida no bench é
fraca: o bloqueio aparece em cerca de 4% das execuções, então k2 em poucas tarefas não separa o efeito do ruído.
