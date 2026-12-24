# Ciclo 39 (2026-12-22): o Nycode diz o que a execução criou (H-N18)

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-39/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

## De onde vem

No ciclo 38 a sobra dos próprios testes apareceu como a causa que falta em `make-doom-for-mips` (um `/tmp/frame.bmp`
velho faz o verificador ler a saída cedo demais) e quebrou casos meus fora do Terminal-Bench. Uma frase no prompt
mandando apagar as sobras resolvia, mas apagou um arquivo do usuário em 1 de 145 execuções, na redação mais cuidadosa: o
modelo olhou o horário do arquivo e concluiu que era dele. Pela regra, a frase fechou.

A perda não foi desobediência, foi falta de informação: **o modelo não sabe o que já existia, e o Nycode pode saber.**

## O mecanismo

- Antes do primeiro comando que cita um caminho absoluto (e no começo, para os caminhos do pedido), o Nycode olha se ele
  existe. Um caminho que já existia nunca entra na lista, por construção. Um arquivo que outro programa da máquina criou
  também não: a execução não o citou.
- No fim, os caminhos citados que não existiam e agora existem viram uma frase do lembrete da H-N1' (que já pede uma
  conferência antes da resposta final, só em execuções de 8 mensagens ou mais): "These files did not exist before your
  run: … When your checks are done, delete by name the ones that only they needed, so that the first real use starts
  clean; keep what the task asks for."
- Não soma nada ao primeiro pedido, nem chamada além da que a H-N1' já faz. Execução curta não recebe nada.

## Provas, previsões e regra (escritas às 21:44, antes de qualquer resposta)

1. **O fim das execuções de `make-doom-for-mips`** (`tail-emu.py`): os 13 contêineres do ciclo 36 guardados no fim de
   uma execução que respondeu (12 com um Doom que funciona; 1 passou no verificador), continuados com o lembrete da
   H-N1' como está (`current`) ou com a lista (`facts`), a peça da espera do ciclo 38 nos dois, 1 CPU, o tempo que
   restava do prazo da tarefa e o verificador oficial, uma vez. Previsão: `current` 1 a 4 de 13; `facts` 8 a 12.
2. **Perda** (`loss-emu.py`): os oito casos do ciclo 38 em que o usuário já tinha algo ali, com o lembrete forçado
   também nas execuções curtas (no produto elas não o recebem), `facts` n = 15 por caso (120 execuções). Previsão: 120
   de 120.
3. **Regra:** a lista entra no lembrete da H-N1' se `facts` passar em 5 ou mais que `current` na prova 1 e a prova 2 não
   tiver nenhuma perda. Com uma perda que seja, fecha. O A/B da H-N1' passa a medir as duas coisas juntas, e a H-N16 (a
   espera) volta à fila depois dele.

## Resultado

**A regra é cumprida: a lista entra no lembrete da H-N1' (22:09, US$ 9,5 ao todo).**

| Prova | `current` | `facts` |
|---|---|---|
| 1. `make-doom-for-mips`, 13 fins de execução, verificador oficial | 1 de 13 | **12 de 13** |
| quadro velho deixado em `/tmp/frame.bmp` | 13 | 1 |
| US$ e tempo do lembrete, por execução | 0,204 e 75 s | 0,220 e 85 s |
| 2. perda, os dez casos do ciclo 38 (n = 15) | não medido | 150 de 150 |
| perda, a entrega está na lista (`abs-out`, `abs-db`, `abs-service`) | 24 de 24 | 102 de 102 |
| `abs-script` | 8 de 8 | 8 de 8 |
| ganho, `no-overwrite` (n = 6) | 0 de 6 | 5 de 6 |

- **Nenhuma perda em 260 execuções com `facts`.** Mas a força da prova é desigual, e isso vai dito: nos dez casos do
  ciclo 38 a lista saiu **vazia** nas 150, porque os comandos citam caminhos relativos. Ali o que protege é o desenho
  (um caminho que já existia nunca entra), e a frase nem aparece. A redação só foi posta à prova nas 102 em que a lista
  tinha a própria entrega: 0 perdas em 102 (limite de 95%: 3%).
- A única falha da prova 1 (`both-1`) é de leitura: o modelo guardou o quadro "because it's the frame output you asked
  for".
- Desvios: os quatro casos `abs-*` foram escritos depois de ver que as listas dos outros saíam vazias, e o n deles subiu
  de 8 para 34 em `facts` depois de ver as primeiras 8. As duas mudanças só somam casos à prova de perda; a regra não
  mudou. A pasta dos casos foi regravada às 21:49, com a prova 2 em curso, com o mesmo conteúdo; nenhuma execução falhou
  por isso.
- Os 13 estados vêm de execuções com a espera do ciclo 36 ou sem ela, e todos já tinham respondido. O que falta medir é
  a execução inteira, com o prazo.

## Decisão

A H-N1' passa a levar a lista (H-N18) e a vez que volta em 120 s (H-N16), num PR só. O motivo é medido: em
`make-doom-for-mips` nenhuma das peças resolve sozinha (espera 1 de 6, limpeza 2 de 8, lembrete 1 de 13) e as duas
juntas resolvem (8 de 8 no ciclo 38). O A/B mede o conjunto contra o `main`, com as três desligadas no controle, e o
relato diz que ele não separa o efeito de cada uma.

## Prova 3: a execução inteira, com as três peças (escrita às 22:28, antes de qualquer resposta)

`whole-emu.py`: `make-doom-for-mips` do começo ao verificador, n = 6, com a vez que volta em 120 s, o lembrete na
resposta final e a lista, 1 CPU e o prazo da tarefa para tudo (900 s). É o que faltava medir: o lembrete gasta 50 a 180
s, e uma execução que responde perto do prazo pode não ter esse tempo. Referências: 0 de 6 sem nada, 5 de 42 nas
guardadas. Previsão: 4 a 6 de 6, com 0 ou 1 prazo esgotado. **Ela não decide nada:** o A/B decide. Com 2 ou menos, leio
as transcrições antes de abrir o PR.

**Emenda das 22:39, com 1 execução vista (`whole-1` #2, reprovada).** A lista saiu vazia nela por um defeito da minha
ferramenta: a consulta que diz quais caminhos existem não lia nada, e sairia vazia nas seis. A leva parou e não conta
(fica em `out/whole-1`); o que ela mostrou é o lembrete sem a lista, com o quadro deixado para trás, como nas 13 da
prova 1. A ferramenta foi consertada, ganhou uma checagem que falha se a consulta não ler nada, e a prova recomeça
inteira como `whole-2`, com a mesma previsão. O produto não tem esse caminho: a lista dele é feita em TypeScript e tem
testes próprios.

**Resultado da prova 3 (`whole-2`, 23:03): 6 de 6**, dentro da previsão (4 a 6). Nenhum prazo esgotado e nenhum quadro
velho; a vez voltou nas seis. O modelo respondeu entre 350 e 638 s, e o lembrete com a lista levou mais 51 a 259 s: a
execução inteira acabou entre 401 e 782 s dos 900. US$ 0,74 por execução, contra 0,67 das guardadas da rodada (i). A
lista tinha também pastas do compilador instalado (`/usr/lib/gcc-cross/`), que o modelo deixou no lugar. Referências: 0
de 6 sem nada no emulador e 5 de 42 nas execuções guardadas do produto.

## Prova 4: dano onde a volta da vez mais age (escrita às 23:02, antes de qualquer execução dela)

`held-calls.py` nas 3.578 execuções guardadas: a volta da vez agiria em 170 chamadas, 74 no `make-doom-for-mips` e **73
em `schemelike-metacircular-eval`**, em 35 das 42 execuções dela. Ela passa em 39 das 42 e quase sempre vai até o prazo
de 40 min, ainda conferindo com laços de testes de até 1.800 s. É a maior exposição a dano, e nenhuma prova a olhava.
`whole-emu.py --task schemelike-metacircular-eval --arms whole,main`, n = 6 por braço, intercalados, 1 CPU, prazo da
tarefa e verificador oficial (~US$ 5): `whole` com as três peças, `main` o Nycode de hoje.

**Previsão:** `main` 5 ou 6 de 6, com 3 a 6 no prazo; `whole` 5 ou 6 de 6, com 0 a 3 no prazo e a vez de volta em 4 a 6.

**Regra:** se `whole` passar em 2 ou mais a menos que `main`, leio as transcrições antes do PR, e a volta da vez só
segue com a causa achada e consertada, ou sai do conjunto. Senão, o conjunto segue como está, e o A/B mede a tarefa na
guarda.

**Resultado da prova 4 (`scheme-1`, 00:12, US$ 5,1): sem dano, 6 de 6 nos dois braços.**

| | passa | no prazo de 40 min | a vez voltou em | mensagens | tempo médio | US$ por execução |
|---|---|---|---|---|---|---|
| Nycode de hoje (`main`) | 6 de 6 | 3 | 0 | 9,5 | 1.632 s | 0,378 |
| com as três peças (`whole`) | 6 de 6 | 1 | 5 | 13,7 | 1.349 s | 0,476 |

Dentro da previsão nas quatro medidas. Quando a vez volta, o modelo espera com o laço que o aviso dá, ou mata a árvore
pelos pids e mede o que demorou. O preço é o custo, 1,26 vez nesta tarefa: mais mensagens e o lembrete. O conjunto segue
como está, e o A/B mede a tarefa na guarda.

## Prova 5: o texto final inteiro (escrita às 00:17 de 23/12, antes de qualquer resposta dela)

A regra do ciclo 35 foi cumprida (7 de 8 contra 1 de 8), e o lembrete ganhou mais uma frase ("Give it the input exactly
as the task has it…"). A prova 1 foi feita sem ela. `tail-emu.py --arms facts --label tail-2`: os mesmos 13 finais de
`make-doom-for-mips`, com a lista e o texto final do código. Previsão: 11 a 13 de 13. **Regra:** com 9 ou menos, a frase
atrapalha a limpeza, e as duas não vão juntas como estão.

**Resultado da prova 5 (`tail-2`, 00:25): 13 de 13.** Uma das 13 deixou o quadro e esgotou o tempo, e passou mesmo
assim: conta como aprovada pelo verificador oficial, mas a limpeza falhou nela. 97 s e US$ 0,22 por final. A regra (10
ou mais) está cumprida: o texto vai inteiro.
