# Ciclo 29 (2026-12-22): um crítico independente antes da resposta final

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-29/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Exploratório, só leitura: nenhuma chamada paga, nenhum código do produto. Scripts em `analise/ciclo-29/`.

## Pergunta

Em vez de pedir ao próprio modelo que confira o trabalho (H-N1'), o harness poderia chamar outro modelo, com contexto
novo e terminal, para achar o defeito e devolver ao agente. Em 18/12 a ideia ficou para depois só pelo custo. O Haiku
5.5 custa 1/20 do Sonnet 5.5 por token (US$ 0,10 e 0,50 por milhão contra 2 e 10), então a conta precisava ser refeita.

## O que há medido

| Fato | Fonte | Trecho conferido |
|---|---|---|
| Crítico em outro modelo, barato: +5,9 a +9,5 pp no TB 2.1 (31 tarefas, 7 modelos, nenhum Claude), a 1,13 a 1,25 vez o custo. O crítico (Qwen3.7-Plus) custa de 4,5 a 6 vezes menos por token que o maior dos modelos avaliados | [arXiv 2610.34577](https://arxiv.org/html/2610.34577), 5.4 e A.2 | "Overall, we recommend task requirements and changes as the default context for a separate, low-cost critic." |
| O mesmo desenho nas 89 tarefas do TB 2.1, 5 execuções: 63,4% para 72,4% (+9,0 pp [5,6; 12,6]) com o GPT-5.6 Luna nos dois papéis, a 2,2 vezes o custo. O crítico recusa 76% das respostas erradas, o agente conserta 42% dessas; recusa 21% das certas e perde 5% delas | [arXiv 2610.21088](https://arxiv.org/html/2610.21088), 4.2 | "Of the 136 proposals that fail, the critic correctly rejects 103 (76%)" |
| **Com atores fortes, nada significativo:** Opus 5.5 nos dois papéis 0,0; GPT-6 Astra com Fable 5.1 +1,3 [-6,7; 9,3]; Astra com Opus 5.5 +4,0 [-2,7; 10,7], em 15 tarefas escolhidas entre as que o Astra falha | idem, apêndice L | "The remaining failures are ones that a critic of the same strength does not catch either." |
| A sondagem do crítico leva 33 s na mediana com o Luna, 138 s com o Sonnet 5 e 102 s com o GLM-5 | idem, apêndice J | "a median of 138 s and 12 commands, against 33 s and 4 for Luna" |
| Haiku 5.5 como revisor de 90 patches do Django, em esforço alto: recusa 26 de 51 errados e 5 de 39 certos, a US$ 0,0078 por revisão; mesma acurácia balanceada do Sonnet 5.5 em esforço alto (0,691) | [arXiv 2611.33639](https://arxiv.org/html/2611.33639), tabela 1 | "No setting was a reliable gate." |

Perplexity e keenable na mesma rodada de busca; páginas lidas na fonte; as 8 citações passaram no `quote_check.py`.
O upstream (`44c44ee218`) não tem crítico nem verificador na saída.

## A conta com as nossas execuções

`critic-calc.py`, 324 execuções do Nycode na rodada (i) do TB: 86,4% de acerto, US$ 0,0864 e **40 s de parede na
mediana** por execução. Um crítico em Haiku olha a resposta final e só devolve ao Sonnet quando recusa.

| Quando revisa | Taxas supostas | Acerto | Custo | Parede do TB |
|---|---|---|---|---|
| toda execução | Haiku, conserto de 42% | +1,75 pp | 1,138 | **1,894** |
| toda execução | Haiku, conserto de 20% | +0,54 pp | 1,138 | 1,894 |
| toda execução | as do Luna | +2,54 pp | 1,167 | 1,926 |
| 8 respostas ou mais | Haiku, conserto de 42% | +0,75 pp | 1,046 | 1,110 |
| 8 respostas ou mais | Haiku, conserto de 20% | +0,26 pp | 1,046 | 1,110 |

- O custo deixou de ser o problema. O tempo é: uma revisão de 33 s quase dobra a parede de execuções de 40 s, e o
  critério (b) aceita no máximo 1,10 (1,20 na leitura mais larga pedida ao dono).
- Só nas execuções longas a parede cabe na margem de 1,20, e aí o ganho é menor que o do lembrete com o mesmo gatilho
  (+0,8 a +1,7 pp por 1,056 de custo e 1,03 a 1,08 de parede, ciclo 28): o lembrete usa o contexto que já está em
  cache e o próprio modelo, que conhece o trabalho.
- As taxas de conserto acima vêm de um ator bem mais fraco (63%). O Sonnet 5.5 está em 86%, perto do Astra (87%), e
  com ele o artigo não achou ganho. A linha de 20% já é otimista.

## O lembrete depois de cada edição

O primeiro artigo mede +5,4 pp a até 1,12 vez o custo com um lembrete "rode o que mudou" depois de cada edição. Ele
trata um hábito que aqueles modelos têm (só 6% a 14% das edições são seguidas de uma checagem) e o Sonnet 5.5 não tem:
no Nycode, só 11 de 215 execuções que escreveram código terminam sem rodá-lo, e só 2 dessas falham (ciclo 22,
`never-run.out`).

## Decisão

- **Crítico independente: fechado para este goal.** Volta a valer se o critério de parede sair ou se a tarefa típica
  for longa (uso interativo, tarefas de 10 min ou mais), onde 33 s somem no total. Nesse caso, há uma segunda pergunta
  antes: um modelo auxiliar conta como "o mesmo modelo"? O CC chamou o Haiku 5.5 em 3 das 324 execuções do TB
  (US$ 0,0036), mas isso é decisão do dono.
- **Lembrete depois de editar: fechado**, sem falha que ele alcance.
- O texto do lembrete da H-N1' não muda: os dados da D2 são dele, e só um texto novo (o "OK") está pré-registrado.
