# O relógio da execução (2026-12-24, H-N31)

Pergunta: por que uma execução do `-p` com a resposta certa acaba no prazo, e o que a faz terminar?

## O que as execuções guardadas mostram

Custo zero, sobre as execuções do Nycode desde a rodada (i) no Terminal-Bench 2.1.

- As falhas do Nycode, em pontos da média das 81 tarefas: 8,6 de resposta errada e 1,7 de prazo esgotado.
- `schemelike-metacircular-eval`: 6 aprovações em 12, e as 6 falhas são prazo esgotado com o verificador aprovando o
  arquivo. O modelo passa de 2 a 4 minutos pensando e de 10 a 27 minutos esperando laços que rodam todos os testes sob
  dois interpretadores, com `timeout: 1800` na chamada ou num `while kill -0`.
- Uma chamada que pediu mais tempo do que falta para o 20º minuto, e durou até lá: 8 de 12 execuções dessa tarefa, 17 de
  44 de uma de criptoanálise, 7 de 28 de `train-fasttext`, e uma ou duas em outras quatro. As outras 74 tarefas não são
  tocadas.

## O que o modelo faz quando a vez volta

Sondagem paga (US$ 1,90, `wait-probe.py`): execuções guardadas até a primeira chamada longa, com o resultado trocado
pelo aviso de comando em segundo plano, e uma resposta do modelo. `aviso` tem a frase do tempo decorrido.

| Tarefa | Respostas por braço | Sem a frase | Com a frase |
|---|---|---|---|
| `schemelike-metacircular-eval` | 20 | para o laço em 12, espera em 5 | para em 19 |
| uma de criptoanálise | 20 | espera em 15 | espera em 16 |
| `extract-moves-from-video` | 16 | espera em 12 | espera em 13 |
| `compile-compcert` | 9 | espera em 9 | espera em 9 |
| `train-fasttext`, aos 7 a 11 minutos | 16 | espera em 8, lê o log em 8 | corta a busca de parâmetros em 9 |

Onde o trabalho depende do resultado, o modelo espera; onde é só conferência, para. A exceção é a última linha: cedo
demais, a frase troca qualidade por pressa. Por isso a regra só age no 20º minuto.

## Limites

- A sondagem lê uma resposta, não a execução inteira, e usa o pedido de uma versão anterior do Nycode.
- O motivo vem de uma tarefa. As de prazo esgotado por busca exaustiva não melhoram com isso.
- Tarefa e regra foram escolhidas depois de ver os dados: só o A/B diz se o acerto sobe.

## Resultado do A/B

`schemelike-metacircular-eval`: 10 de 12 com o relógio e 4 de 12 sem ele, com 1 e 8 prazos esgotados e parede mediana de
1.325 e 2.400 s. `train-fasttext`, a guarda: 11 e 8 de 12. O aviso apareceu em 5 das 12 execuções do alvo (4 passaram) e
em 3 da guarda (2 passaram). Nas outras 7 do alvo o tratamento não fez nada e 6 passaram, contra 4 de 12 no controle:
parte da diferença é sorte. O efeito que o mecanismo explica é de umas 4 execuções em 12, perto de 0,4 ponto no
Terminal-Bench inteiro.
