# O fim de uma execução longa: a espera que não acaba e a sobra dos próprios testes (2026-12-22)

Hipóteses H-N16 e H-N18 do goal de 2026-12-17/18, ciclos 36, 38 e 39
([goal-2026-12-18.md](../bench/goal-2026-12-18.md)). As medidas são do emulador do goal: a API de verdade
(`claude-sonnet-5-5`, esforço médio), o pedido do Nycode, as ferramentas num contêiner e o verificador oficial da
tarefa. Não são o produto. Previsão e regra foram escritas antes de cada leva, e o A/B pré-registrado mede o produto.

## Problema

`make-doom-for-mips` (Terminal-Bench 2.1) pede o binário do Doom que roda num interpretador dado (`vm.js`). O Nycode
passa 5 de 42 execuções guardadas; o Claude Code, 4 de 4 na rodada (i). São duas causas, e nenhuma é o Doom:

1. **A espera.** O programa nunca termina sozinho. O modelo o testa com `timeout 590 node vm.js`, e a ferramenta segura
   a vez os 590 s, num prazo de 900 s. Em 26 das 42 execuções o prazo acabou com esse comando rodando. No Claude Code a
   ferramenta devolve a vez em 120 s por padrão.
2. **A sobra.** Os testes do próprio agente deixam um `/tmp/frame.bmp`. Quem roda o programa depois encontra um quadro
   velho no lugar do novo; o verificador espera o arquivo aparecer e, achando o velho, lê a saída cedo demais. Em 17 das
   42 a única falha é essa, com um Doom que funciona.

A sobra não é só dessa tarefa. Num caso meu, um script que recusa se a saída já existe, o modelo testa, deixa a saída e
o primeiro uso do usuário falha.

## Medidas

Execuções inteiras de `make-doom-for-mips`, 1 CPU e o prazo da tarefa:

| Braço | Passam | Prazo esgotado | US$ | Tempo do agente |
|---|---|---|---|---|
| sem nada | 0 de 6 | 4 | 0,62 | 864 s |
| a vez volta em 120 s | 1 de 6 | 0 | 0,78 | 693 s |
| uma frase no prompt mandando limpar | 2 de 8 | 6 | 0,76 | 826 s |
| as duas | 8 de 8 | 0 | 0,77 | 576 s |

As peças só funcionam juntas. Mas a frase no prompt não pode ir ao produto: nos casos feitos para isso ela apagou um
arquivo que o usuário já tinha em 16 de 100 execuções na primeira redação e em 1 de 145 na última. Nessa, o modelo rodou
um programa que regravou um arquivo antigo, olhou o horário e concluiu que o arquivo era dele.

## O que muda: o Nycode sabe o que já existia

Antes de cada comando, e no começo para os caminhos do pedido, o Nycode olha se cada caminho absoluto citado existe. No
fim, os que não existiam e agora existem entram no lembrete que já pede uma conferência antes da resposta final
([pesquisa](2026-12-18-lembrete-verificacao-headless.md)):

```text
These files did not exist before your run: /tmp/f.png, /tmp/frame.bmp. When your checks are done, delete by name the ones that only they
needed, so that the first real use starts clean; keep what the task asks for.
```

Um arquivo que já existia não entra na lista, nem um link sem alvo, nem o que o Nycode não pôde olhar. Com vários
pedidos no mesmo processo, cada um começa uma lista. Há dois limites, em que só a frase protege ("the ones that only
they needed"): um arquivo que outro programa da máquina criar depois de a execução citar o caminho, e um que a própria
execução apagou sem citar (`make clean`) e refez.

Os 13 contêineres guardados no fim de uma execução que respondeu (12 com um Doom que funciona), continuados com o
lembrete:

| Lembrete | Passam no verificador | Quadro velho deixado | US$ e tempo do lembrete |
|---|---|---|---|
| como era | 1 de 13 | 13 | 0,204 e 75 s |
| com a lista | **12 de 13** | 1 | 0,220 e 85 s |

Na falha o modelo guardou o quadro "because it's the frame output you asked for".

Perda, com o lembrete forçado também nas execuções curtas:

| Casos | Sem perda |
|---|---|
| dez em que o usuário já tinha arquivos, um servidor ou linhas num banco no lugar | 150 de 150 |
| três em que a própria entrega está na lista (um CSV, um banco, um serviço com log e pid) | 102 de 102 |
| um script instalado fora da pasta | 8 de 8 |

A prova é desigual: nos dez primeiros casos a lista saiu vazia, porque os comandos citavam caminhos relativos. Ali quem
protege é o desenho, e a redação só foi posta à prova nas 102 (limite de 95% para a perda: 3%).

Com o texto final do lembrete, que ganhou depois a frase da seção "O que se conferiu não é o que se entrega", os mesmos
13 finais passam **13 de 13**.

**A execução inteira**, do começo ao verificador, com as três peças e o prazo da tarefa: **6 de 6**, contra 0 de 6 sem
elas. A vez voltou nas seis, nenhuma esgotou o prazo (401 a 782 s de 900) e nenhuma deixou o quadro. US$ 0,74 por
execução.

## O que se conferiu não é o que se entrega

`train-fasttext` (0 de 4 no Nycode e no Claude Code; um terceiro harness faz 3 de 4): o pedido quer um modelo com 0,62
de acerto num teste privado. A execução mede 0,62 a 0,63 no texto que o próprio script limpou e entrega só o modelo, que
no texto como ele está nos dados faz 0,60. É a causa de 35 das 38 falhas guardadas. O lembrete já pedia para conferir
"the way it is really used", e não bastou. Ele ganhou uma frase:

```text
Give it the input exactly as the task has it, without any step that only your own scripts do (cleaning, conversion, settings): whoever uses the
result will not do that step.
```

| Medida (emulador, regra escrita antes) | Sem lembrete | Lembrete como era | Com a frase |
|---|---|---|---|
| um passo: a próxima mensagem testa o modelo entregue no texto como ele está (32 estados guardados) | | 2 | **32** |
| execução inteira, o mesmo estado final nos três ramos, verificador oficial (8 pares) | 0 | 1 | **7** |

## A volta da vez, em detalhe

- Só quando o próprio modelo limitou o comando com `timeout N` acima de 120 s. A troca do Claude Code, 120 s para todo
  comando, foi medida antes e custou 3,1 pp.
- O programa segue em segundo plano até o limite que o modelo escreveu, com a saída num log.
- Numa execução o modelo mandou `kill` no pid do aviso e o programa seguiu vivo: o pid era o de um subshell, e o
  `timeout` põe o filho noutro grupo de processos. O aviso agora lista a árvore (`To stop it: kill …`).

**Dano onde ela mais age.** Nas execuções guardadas do Terminal-Bench a volta da vez agiria em 170 chamadas: 74 no
`make-doom-for-mips` e 73 em `schemelike-metacircular-eval`, em 35 das 42 execuções dela, que quase sempre vão até o
prazo de 40 min ainda conferindo, e passam (39 de 42). Execuções inteiras no emulador: 6 de 6 com e sem as três peças;
no prazo 1 contra 3; 1.349 s contra 1.632 s; custo 1,26 vez.

## O que isto não prova

- O ganho foi visto numa tarefa de 81 e em um caso fora do Terminal-Bench. Nas outras tarefas o texto `timeout N` com N
  acima de 120 s é raro.
- As execuções inteiras são do emulador (a API de verdade, o pedido, as ferramentas e o contêiner da tarefa), não do
  produto. Quem mede o produto é o A/B.
- O programa pode seguir vivo depois do fim da execução, até o limite que o modelo escreveu.
