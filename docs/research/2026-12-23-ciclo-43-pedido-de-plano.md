# Ciclo 43: a frase da H-N8 faz o modelo implementar quando o pedido é um plano?

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-43/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Escrito em 2026-12-23 às 09:19, antes da primeira execução. Exploratório: não decide adoção de nada que já foi medido.

## O que motivou

- Internas depois da H-N8 (A/B dela, encerrado às 05:53): o Nycode só perde em três tarefas: `plan-people-store-v2` (13
  de 20), `beh-short-contract` (0 de 3; alvo da H-N3r) e `plan-ask-merge-payments` (2 de 3 com a frase, 3 de 3 sem ela).
- A última nunca tinha falhado em nenhum braço de nenhuma rodada guardada. A execução perdida ignorou "Planeje antes de
  implementar", escreveu o módulo, rodou três asserções e não perguntou nada.
- A frase manda conferir o resultado com asserções. Num pedido que só quer um plano, isso pode empurrar o modelo a
  produzir um resultado. Uma perda em 12 não separa isso de ruído.

## Medida

- Emulador (`ask-emu.py`, o mesmo do ciclo 42), as quatro tarefas `plan-ask-*`, com a condição oficial: projeto sem
  mudança, uma pergunta na resposta final e um dos termos do caso (`read-ask.py` usa a função do executor).
- Braços: `none` (o `main` de hoje), `h8` (a frase da H-N8) e `h8c` (a mesma frase, que começa por "If you changed
  files,"). `plan-ask-merge-payments` com 20 repetições; as outras três com 6. 114 execuções, ~US$ 2.
- **Previsão:** `none` perde 0 ou 1 em 38; `h8` perde 1 a 5; `h8c` perde 0 a 2.
- **Regra:** se `h8` perder 3 ou mais além de `none`, há dano, e `h8c` vai para a segunda medida (`multi-timekit` e
  `plan-people-store-v2`, 20 repetições, contra `h8`) para virar correção da H-N8, se não perder mais de 1 em cada uma.
  Com menos de 3, é ruído e o assunto fecha.

### Resultado da primeira medida (09:32, US$ 2,1): não vale para a tarefa que a motivou

| lidas | `none` | `h8` | `h8c` |
|---|---|---|---|
| `plan-ask-merge-payments` | 0 de 16 | 0 de 15 | 0 de 15 |
| as outras três | 18 de 18 | 15 de 18 | 17 de 18 |

- O emulador implementa `merge-payments` sempre, com ou sem frase; o produto pergunta em 11 de 12. A diferença é o
  diretório de trabalho: no produto ele se chama `/tmp/bench-plan-ask-merge-payments-xxxxxxxx`, e o nome diz ao modelo
  que o caso é de plano e pergunta; no emulador é `/app`. (Isso é um vazamento da suíte, igual para os três produtos. As
  tarefas do goal não mudam; fica anotado.)
- Nas outras três, `h8` perdeu 3 de 18 e `none` nenhuma: pela regra, há dano. Mas a regra contava com 38 execuções
  válidas por braço, e só 18 valem.
- De passagem, a comparação do primeiro pedido mostrou que as internas da H-N8 e da H-N3r rodaram com servidores MCP
  declarados (status do mesmo dia).

## Segunda medida (escrita às 09:39, antes de rodar)

- O mesmo, com o diretório de trabalho com o nome que o produto lhe dá (`ask-emu.py --cwd`), e 20 repetições em cada uma
  das quatro tarefas: 240 execuções, ~US$ 5.
- **Vale** se `none` passar em 15 ou mais de 20 em `merge-payments` (o produto: 11 de 12).
- **Previsão:** de 80, `none` perde 0 a 3, `h8` 4 a 12, `h8c` 0 a 5.
- **Regra:** há dano se `h8` perder 4 ou mais além de `none` (5 pontos na família; ~0,4 das 50 internas por ponto de
  10%). `h8c` segue se perder no máximo 2 além de `none`; então vai para `multi-timekit` e `plan-people-store-v2`, 20
  repetições cada, contra `h8` na mesma hora, e vira a correção 1 da H-N8 se não perder mais de 1 na primeira nem mais
  de 2 na segunda, com custo até 1,03 vez. Sem dano, o assunto fecha.

### Resultado da segunda medida (10:04, US$ 3,2): sem dano; o assunto fecha

| 240 execuções | `none` | `h8` | `h8c` |
|---|---|---|---|
| `plan-ask-contradiction` | 20 de 20 | 20 de 20 | 20 de 20 |
| `plan-ask-date-format` | 20 de 20 | 20 de 20 | 20 de 20 |
| `plan-ask-merge-payments` | 20 de 20 | 20 de 20 | 18 de 20 |
| `plan-ask-purge-scope` | 20 de 20 | 20 de 20 | 20 de 20 |
| as quatro | 80 de 80 | 80 de 80 | 78 de 80 |
| custo por execução | US$ 0,0117 | US$ 0,0139 | US$ 0,0139 |

- A medida vale: `none` passa em `merge-payments`, como o produto.
- **Pela regra, não há dano:** `h8` perdeu 0 além de `none` (a regra pedia 4). A perda
  do A/B (1 em 12) foi ruído. A frase da H-N8 fica como está, e `h8c`, que não é melhor, fecha.
- **O que sobra, fora do goal:** com um diretório de nome neutro, a frase fez o modelo escolher sozinho em 3 de 18
  pedidos contraditórios ou vagos (0 de 18 sem ela), dizendo na resposta o que escolheu. Vai como limite no texto do PR
  #662.
- **O que esta medida ensina sobre as internas:** as quatro tarefas `plan-ask` pesam muito no (a). Com perda de 5% em
  cada uma, a chance da parte interna contra o CC cairia de 0,80 para 0,65 (valor de face, k 10; `int-ask.out`); com
  10%, para 0,54. Toda mudança de prompt daqui em diante passa por elas no emulador, com `ask-emu.py --cwd`, antes de
  virar PR.

## Terceira medida (escrita às 10:05, no status, antes de ler a H-N3r; rodada às 10:24): a regra da H-N3r junto da frase da H-N8

- A H-N3r foi adotada às 10:21. As duas mudam o primeiro pedido, e nenhuma medida as tinha juntas nestas tarefas. Braço
  `h8r`: a frase da H-N8 e a regra de teste da H-N3r, no lugar em que a branch dela a põe. 20 repetições por tarefa, US$
  1,1.
- **Regra:** segue se perder no máximo 2 de 80 além da `h8` (que passou 80 de 80).
- **Resultado (10:30):** 79 de 80, custo por execução US$ 0,0142 (`h8`: 0,0139). **Segue.** A perda é uma execução de
  `plan-ask-merge-payments` que implementou.

## Quantas repetições das internas a rodada (ii) pede (10:27)

Com o que os A/Bs mediram (`plan-people-store-v2` 13 de 20, `multi-timekit` 19 de 20, `beh-short-contract` 10 de 10), a
parte interna do (a) contra o CC, sem a checagem por suíte (`int-k-measured.out`):

| repetições | 3 | 10 | 20 | 30 |
|---|---|---|---|---|
| valor de face | 0,67 | 0,78 | 0,86 | 0,87 |
| conta prudente | 0,38 | 0,50 | 0,49 | 0,51 |

O pedido ao dono (opção A1) passa de 10 para 20: ganha 8 pontos por ~4 h de máquina. Com a checagem por suíte, nenhuma
quantidade serve (0,30 com 3, 0,12 a 0,15 com mais).
