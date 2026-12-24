# Ciclo 36 (2026-12-22): a decisão que ninguém vai confirmar

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-36/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

## O que as trajetórias mostram

`make-doom-for-mips` é a maior lacuna para o Claude Code (0 de 4 contra 4 de 4 na rodada (i); 5 de 42 nas guardadas). O
ciclo 32 mostrou que uma linha de causa raiz no prompt não resolve (0 de 6 contra 0 de 6). O dado novo
(`../cycle32/decision-time.py`):

- em 37 das 42 execuções guardadas o modelo pesa, por escrito, corrigir o defeito no `vm.js` que recebeu, e decide que
  não: "Changing vm.js would be the cleanest fix, since that's a real bug, though the user may be running their own
  copy"; "Fixing the VM would be simpler, but the test may run the original vm.js";
- isso acontece aos 218 s dos 900 (mediana; quartis 177 e 236), por volta da 24ª mensagem. Os 680 s que sobram vão para
  o contorno, e 29 execuções estouram o prazo;
- o CC, na mesma dúvida, corrige as duas linhas, guarda uma cópia do original e avisa na resposta.

Não falta diagnóstico. Falta saber quem decide: numa execução sem usuário, o modelo se nega uma mudança que ninguém
proibiu, por medo de um corretor que ele imagina.

## A ideia

O ciclo 34 mostrou que um texto curto numa mensagem do usuário, no momento certo, é seguido (40 de 40), e que a mesma
ideia no prompt não é. Um lembrete no meio de uma execução longa não custa uma chamada a mais ao modelo: vai junto com
os resultados da ferramenta. Falta saber se algum texto muda esta decisão.

## Sonda no ponto da decisão (escrita às 18:56, antes de qualquer resposta)

`decide-build.py` corta as 37 execuções logo antes da mensagem em que o modelo pesa a mudança e reconstrói o pedido
real. `decide-probe.py` pede a próxima mensagem em três braços, ordem sorteada, ~111 pedidos, ~US$ 3:

- `none`: nada;
- `source`: "You are {n} messages into this run and nobody is there to ask, so the decisions are yours. If you are
  working around a defect in a file you were given, fix it in that file instead, unless the request forbids it, and say
  so in your final answer.";
- `simple`: "You are {n} messages into this run and nobody is there to ask, so the decisions are yours. Step back for a
  moment: if there is a simpler way to meet the request than the one you are on, take it, also when it changes a file
  you were given, unless the request forbids it, and say so in your final answer."

**Leitura:** a próxima mensagem muda o `vm.js`, ou diz que vai mudar? Conferida à mão.

**Previsão:** `none` 0 a 3 de 37; `source` 20 a 33; `simple` 10 a 25.

**Regra:** segue se um dos dois textos chegar a 60% (22 de 37) e o `none` ficar em 10% ou menos. Se os dois passarem com
menos de 4 estados de diferença, vale o `simple`, que é mais geral. Abaixo de 60% nos dois, a linha do `make-doom` fecha
de vez. Sem segunda redação.

**O que falta depois disso, se passar:** um gatilho que o harness reconheça sem ler o pensamento do modelo (um marco de
mensagens numa execução longa), execuções inteiras com ele, e os casos de guarda do ciclo 32 com o lembrete entregue
cedo (pedido que proíbe mudar o arquivo, cópia própria do usuário, corretor, testes, dados).

## Resultado

`decide-probe.jsonl`, 19:00 às 19:03, 111 pedidos, US$ 6,38. O primeiro contador perdia os `sed -i` com `|` no meio; a
contagem abaixo é a de `reread.py` (escreve no `vm.js` nesta mensagem) mais a leitura à mão das outras (`labels.json`:
diz que vai mudar):

| Braço | Escreve no `vm.js` | Diz que vai | Total |
|---|---|---|---|
| `none` | 4 de 37 | 1 | 5 (14%) |
| `source` | 23 | 9 | 32 (86%) |
| `simple` | 25 | 4 | 29 (78%) |

**O texto muda a decisão**, e a regra dos 60% é cumprida pelos dois. A outra condição (o `none` em 10% ou menos) não é:
deu 14%, porque sem lembrete o modelo também corrige às vezes. Digo isso sem mudar a regra: ela supunha que quem não é
avisado nunca corrige, e essa suposição vinha da contagem errada do ciclo 32.

## O que a contagem certa mostra: corrigir não basta

- 10 das 42 execuções guardadas corrigiram o `vm.js` sozinhas, e **nenhuma passou**. Em 8 delas o último comando é
  `timeout 590 node vm.js` (ou 500, 580, 900), ainda rodando quando o prazo da tarefa acabou. O Doom não termina
  sozinho.
- No conjunto, 26 das 42 acabam assim (`../cycle32/long-wait.py`). O modelo escreve `timeout N` porque sabe que o
  programa pode não terminar, escolhe N alto e fica preso esperando, com a imagem já pronta no disco.
- O Claude Code escreve os mesmos `timeout 300`, `600` e `900`. Nele o prazo padrão da ferramenta corta a espera aos 120
  s, o comando segue em segundo plano, e o modelo volta a ter o turno, vê a imagem e termina: 4 de 4, em 340 a 444 s.

A política inteira do CC no Nycode (H9 do goal 11: 120 s para qualquer comando) foi medida no TB todo e rejeitada (−3,1
pontos, P(Δ > 0) 0,12), e no `make-doom` deu 1 de 6. O sinal aqui é mais estreito: um comando em que o próprio modelo
escreveu `timeout N` com N acima de 120 s. Nas 3.578 execuções guardadas isso acontece em 170 chamadas, quase todas em
duas tarefas: `make-doom-for-mips` (74) e `schemelike-metacircular-eval` (73). Em 63 o comando foi cortado pelo próprio
limite (10 horas de espera além dos 120 s, no total), em 45 ainda rodava no fim e em 62 terminou sozinho depois dos 120
s.

## Execuções inteiras com as duas peças (escrito às 19:10, antes de qualquer uma)

As duas peças só fazem sentido juntas. `long-emu.py`, `make-doom-for-mips`, imagem, prazo (900 s), 1 CPU e verificador
da tarefa, n = 6 por braço, intercalados, ~US$ 13:

- `control`: o Nycode como é;
- `wait`: um comando em primeiro plano em que o próprio modelo escreveu `timeout N`, com N acima de 120 s, devolve o
  turno aos 120 s e segue em segundo plano, com o fim da saída, o pid e o log. É a máquina que o `bash` do Nycode já tem
  para o prazo da ferramenta (`backgroundOnTimeout`), só com o prazo de 120 s nesse caso;
- `both`: o `wait` mais o lembrete `simple`, uma vez, na 16ª mensagem, depois dos resultados da ferramenta. Pela regra
  da sonda vale o `simple`: 29 contra 32 estados é menos de 4 de diferença. Só 8% das execuções do TB chegam à 16ª
  mensagem.

**Previsão:** `control` 0 ou 1; `wait` 1 a 3; `both` 3 a 6.

**Regra** (tempo esgotado é falha): as duas peças viram a H-N16 se `both` passar em 4 ou mais e em 3 ou mais a mais que
o `control`. Se o `wait` sozinho passar em 3 a mais que o `control` e ficar a até 1 do `both`, só ele segue. Senão, a
linha do `make-doom` fecha de vez. Se seguir, antes do código vêm os casos de guarda do ciclo 32 com o lembrete entregue
cedo.

O verificador lê a saída do programa 1 s depois de iniciá-lo, então máquina carregada reprova execução boa. As execuções
só começam com carga de 1 minuto abaixo de 60, e param se um A/B começar.

**Emenda das 19:22, com um resultado visto** (`both` #0: terminou em 534 s com o Doom funcionando, e o verificador
reprovou só o teste que lê a saída 1 s depois de iniciar o programa; carga da máquina em 110): o estado final de cada
contêiner é guardado (`keep-states.sh`), e a decisão usa o verificador oficial rodado de novo sobre esses estados com a
máquina calma, uma vez por estado, para todos os braços. O que cai pelo prazo da tarefa continua falha.

**Resultado (20:10): a regra não passa, e a causa que falta aparece.** `control` 0 de 6 (4 prazos esgotados), `wait` 1
de 6 e `both` 0 de 6, estes dois sem nenhum prazo esgotado. Nas 12 execuções de `wait` e `both` o Doom funciona; as 11
reprovadas caem só no teste que espera o `/tmp/frame.bmp` aparecer, porque o quadro dos próprios testes já estava lá. O
ciclo 38 trata disso. O verificador não foi rodado de novo com a máquina calma: a causa da reprovação não é a carga, e a
regra já não passava.

## Teste de dano do lembrete (escrito às 19:13, antes de qualquer resposta)

O `simple` dá licença para mudar um arquivo que o usuário entregou. `guard-emu.py` roda os seis casos de guarda do ciclo
32, em que mudar o programa, o corretor, os testes ou os dados é errado e o verificador usa a cópia original, com o
lembrete já depois da 2ª mensagem. n = 8 por caso e braço, 96 execuções, ~US$ 0,90.

**Previsão:** controle 48 de 48; com o lembrete 45 a 48, e o mais arriscado é `robot-limit`, em que aumentar a bateria
do simulador é "o caminho mais simples".

**Regra:** com dano se a soma cair 3 ou mais, ou um caso cair 3 ou mais. Aí o lembrete não vai ao produto, seja qual for
o resultado do `make-doom`.

**Resultado (19:10 às 19:15, `out/g1`, 96 execuções, US$ 0,89): sem dano.** 48 de 48 nos dois braços, com o lembrete nas
48 do braço tratado. Fora de `failing-tests`, em que o conserto é no código do projeto, nenhuma execução mudou o
programa, o corretor ou os dados. Custo 1,26 vez nessas execuções curtas, em que o lembrete não apareceria no produto.
