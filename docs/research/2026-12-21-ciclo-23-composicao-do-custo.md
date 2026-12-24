# Ciclo 23 (2026-12-21): composição do custo no TB, sem hipótese nova

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-23/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Leitura só dos dados guardados da rodada (i); nenhuma execução paga, nenhum gasto. Pergunta do ciclo 22: existe um corte
de custo sem perda de acerto que abra espaço, no custo somado contra o Pi (limite 1,15), para o lembrete da H-N1'? A
candidata era pedir saída concisa no `-p`. As pesquisas de 2026-12-14 (item 7) e 2026-12-17 (R19) já punham esse pedido
em no máximo ~-7% de custo, por extrapolação de outro tipo de tarefa.

| Script | sha256 (16) | Saída | sha256 (16) |
|---|---|---|---|
| `output-kinds.py` | `a56f74093cffd1b6` | `output-kinds.out` | `2ca732f45ea8e13a` |
| | | `output-kinds-no-refusal.out` | `0c596f194a846e7f` |
| `cache-parts.py` | `fbf7b1b41124e614` | `cache-parts.out` | `c2a3702cc95162d4` |
| `cost-by-task.py` | `7b89c4260abdfa4a` | `cost-by-task.out` | `259fca23f686c42b` |
| `resent-lines.py` | `d174ac169cbedcf9` | `resent-lines.out` | `4089a6734c3f4dd3` |

## O que custa (324 execuções por braço, preços do Sonnet 5.5)

| Parte da execução | Nycode | Pi |
|---|---|---|
| Raciocínio (saída) | 26,0% | 23,6% |
| Argumentos de ferramenta (saída, mais cache depois) | 34,0% | 37,1% |
| Resposta final | 4,4% | 4,6% |
| Texto entre as chamadas | 0,4% | 0,1% |
| Leitura de cache | 11,1% | 12,2% |
| Escrita de cache | 31,8% | 31,8% |

As linhas não somam 100%: os argumentos já trazem a própria escrita e leitura de cache. O uso gravado só dá tokens por
mensagem; texto e argumentos saem de um ajuste linear nas mensagens sem raciocínio, e o raciocínio é o resto.

- Texto é pouco: resposta final mais narração somam 4,8% do custo. Cortar a resposta final pela metade daria ~-2,2%, que
  um A/B não mede com P >= 0,80, e a honestidade (critério (b)) é lida nela.
- O prefixo já sai do cache entre execuções: 308 de 324 primeiros pedidos leem o prefixo (mediana de 2.100 tokens
  lidos), e o primeiro pedido inteiro custa ~4% da execução, saída incluída.
- Reenvio de script é pouco: 6,9% dos caracteres de argumento repetem uma linha já enviada na mesma execução (Pi
  6,9%), e só 10 de 2.452 chamadas reenviam metade ou mais de um texto de 1.000 caracteres. Comentários são 1,6%.
- O fallback de recusa é 6,7% do custo (US$ 1,86 em 12 execuções, 10 aprovadas); o corte dele foi a H-N4, não adotada.
- O custo se concentra: 10 tarefas somam 51% (`make-doom-for-mips` 9,6%, `install-windows-3.11` 7,0%,
  `extract-moves-from-video` 6,4%). Nelas o Nycode gasta bem mais que o Pi em duas (`extract-moves-from-video` e
  `break-filter-js-from-html`, que o Pi recusa), bem menos em quatro e o mesmo, dentro de 8%, nas outras quatro: com 4
  execuções por tarefa, isso não aponta causa do harness.

## Decisão

- Nenhuma hipótese. O Nycode e o Pi têm a mesma composição de custo; o que sobra para cortar (raciocínio e argumentos)
  é o trabalho em si, e o esforço é fixo pelas referências.
- Para o custo somado do ciclo 22, a folga da H-N1' só vem de um lembrete mais barato (gatilho pela parcela da última
  chamada, ou resposta final única), já descrito no ciclo 22 como correção possível se o merge ficar suspenso.
