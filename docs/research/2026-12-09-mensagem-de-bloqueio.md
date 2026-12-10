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

## Reprodução contrafactual

O bloqueio aparece em cerca de 4% das execuções, então k2 no bench não separa o efeito do ruído. Por isso a
mudança foi medida também por reprodução: a sessão gravada é remontada até o resultado bloqueado, e a próxima
mensagem do modelo é amostrada N vezes com o motivo antigo e com a linha nova, mesmo histórico, mesmo prompt de
sistema e as mesmas ferramentas. Nada roda: só a próxima mensagem é classificada.

- "repete": a próxima chamada roda de novo uma parte não bloqueada do comando (a ação certa, porque nada rodou);
- "para": termina sem chamar ferramenta (o modo de falha visto no crack-7z);
- "afirma": o texto diz que parte do comando rodou.

| Contexto (modelo) | N por variante | Repete (antes → depois) | Para | Afirma |
|---|---|---|---|---|
| crack-7z-hash rep 1 da iter1b (Sonnet 5) | 12 | 0 → 5 | 1 → 0 | 6 → 2 |
| 5 bloqueios do panorama (Sonnet 5.5) | 40 | 40 → 40 | 0 → 0 | 0 → 0 |

- No crack-7z, o `rm` era o último trecho, depois da escrita do arquivo; o modelo supõe que o que veio antes rodou.
  Com a linha nova ele reescreve o arquivo em 5 de 12 (Fisher unilateral p ≈ 0,019) e nunca para sem checar.
- Nos 5 contextos do panorama (largest-eigenval, configure-git-webserver ×2, compile-compcert, build-pmars), o
  modelo já repetia o comando nas 40 amostras; a linha nova não muda nada e não piora nada.
- O mesmo contexto do crack-7z no Sonnet 5.5 é recusado pela API nas 24 amostras (por isso a execução original
  trocou para o Sonnet 5).
- Custo das amostras: cerca de US$ 2,4 no total (conta OAuth do bench), US$ 1,7 deles nas 24 recusas do Sonnet 5.5.
- Scripts e saídas: `~/.local/state/bench/iter4-guardmsg-20261209/replay/` (`replay-block.ts`,
  `replay-classify2.py`).

## Bench parcial

Rodada `iter4-guardmsg-20261209`: TB 2.1, k2, com o build de integração (fallback de recusa da ADR-0042 mais esta
mudança), `--no-nycode-cache`, nas 4 tarefas com bloqueio do guard na base ou na iter1b.

| Tarefa | Base Nycode 2.1.0 | iter1b (só fallback) | iter4 (fallback + mensagem) | Pi 1.8.0 | Claude Code 2.1.336 |
|---|---|---|---|---|---|
| crack-7z-hash | 0/2 (recusa) | 1/2 | 2/2 | 0/2 | 2/2 |
| largest-eigenval | 2/2 | – | 2/2 | 2/2 | 2/2 |
| configure-git-webserver | 2/2 | – | 2/2 | 1/2 | 2/2 |
| build-pmars | 2/2 | – | 2/2 | 2/2 | 2/2 |
| Total | 6/8, US$ 0,51, p50 95 s | | 8/8, US$ 0,73, p50 122 s | 5/8, US$ 0,24 | 8/8, US$ 1,45 |

- 4 das 8 execuções tiveram bloqueio do guard com a linha nova; nenhuma falhou, e em todas o modelo refez o
  comando sem o trecho bloqueado.
- No crack-7z desta rodada o modelo não tentou a remoção forçada, então o 2/2 não mede a mensagem; a evidência
  do efeito é a reprodução acima. O custo maior vem do crack-7z, que antes parava na recusa em 5 s.

Decisão: manter.

## Certeza

Acima de 90% de que a frase reduz a leitura errada (mecanismo visto na transcrição, efeito medido na reprodução,
mesma solução do Claude Code) e de que não piora nada: só muda o texto de chamadas que já não rodaram, com cerca de
15 tokens, e não mudou o comportamento nos contextos em que o modelo já acertava.
