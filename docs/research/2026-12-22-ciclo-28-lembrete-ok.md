# Ciclo 28 (2026-12-22): o lembrete de verificação que aceita "OK"

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-28/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Continua os ciclos 12, 22 e 25 (H-N1'). A H-N1' ainda não foi enviada nem medida: nada aqui é correção depois de ver
resultado. Scripts em `analise/ciclo-28/`.

## Pergunta

A H-N1' pede, uma vez por turno longo, que o modelo confira o trabalho rodando-o antes da resposta final. Ela é a
hipótese de maior ganho esperado e a mais cara. Dá para tirar custo dela sem tirar a verificação?

## O que mudou na conta desde o ciclo 25

- A H-N6 foi reprovada e saiu da base. A H-N11 deve baratear tudo em 3% a 5%.
- `gate-budget-2.py` refaz a tabela do ciclo 25 com a base de hoje: H-N9 e H-N10 nas previsões delas, k 12, 1.000
  simulações (erro até ±0,016). Cada célula é a chance de a parte do TB do critério (a) passar, com o lembrete
  consertando 0,15 ou 0,30 das falhas que alcança. "Custo do resto" é o que as outras hipóteses somam: 0,96 só com a
  H-N11; 0,99 com a H-N8 junto (se ela custar 3%); 1,02 e 1,05 sem a folga da H-N11.

  | Lembrete | Custo no TB | resto 0,96 | resto 0,99 | resto 1,02 | resto 1,05 |
  |---|---|---|---|---|---|
  | nenhum | 1,061 | 0,27 | 0,27 | 0,27 | 0,25 |
  | hoje (6 chamadas ou mais) | 1,174 | 0,51 / 0,77 | 0,39 / 0,64 | 0,22 / 0,38 | 0,09 / 0,16 |
  | **o mesmo, aceitando "OK"** | 1,148 | 0,55 / 0,81 | 0,49 / 0,75 | 0,35 / 0,59 | 0,18 / 0,33 |
  | 8 chamadas ou mais | 1,138 | 0,45 / 0,67 | 0,41 / 0,62 | 0,31 / 0,50 | 0,18 / 0,29 |
  | 8 ou mais, aceitando "OK" | 1,120 | 0,46 / 0,68 | 0,44 / 0,65 | 0,38 / 0,57 | 0,24 / 0,41 |
  | 6 ou mais e última chamada até 15% | 1,144 | 0,50 / 0,75 | 0,45 / 0,69 | 0,33 / 0,55 | 0,17 / 0,31 |

- **Sem o lembrete a parte do TB passa em ~1 de 4 rodadas.** Com ele, entre metade e três quartos. É a peça que falta.
- Aceitar "OK" ganha de 0,04 a 0,21 em toda célula: mesmo alcance, menos custo. Nenhum outro gatilho faz isso.

## A ideia

Depois do lembrete, a D2 mostra (`after-reminder.py`, 44 execuções): 44 de 44 chamam uma ferramenta na primeira
resposta, com mediana de 1 chamada, e depois reescrevem a resposta final inteira (366 tokens na mediana, o mesmo tamanho
da primeira). Essa segunda resposta é 23,5% do custo extra do lembrete (`cycle22/reminder-split.out`).

- **Texto:** a última frase, "Then give your final answer.", vira: "Then finish: if your previous answer still holds as
  written, reply with only `OK` and it is delivered unchanged; otherwise give your final answer in full."
- **Harness:** se a resposta depois do lembrete for só "OK", quem lê a saída recebe a resposta anterior, inteira. O
  gancho `message_end` das extensões já deixa trocar a mensagem final.
- O resto do pedido, o gatilho e a chave não mudam.

## O risco, e a sonda que o mede

O "OK" pode virar atalho: o modelo responde "OK" sem conferir nada, e o ganho some. Os dados guardados não respondem
isso, porque a D2 só tem o texto antigo.

**Sonda (`ok-probe-req.py`, `ok-probe-send.py`), escrita antes de qualquer resposta da API:**

- Estados: todas as execuções da D2, dos dois braços, que chegaram a uma resposta final com 6 ou mais mensagens do
  modelo: 48 de 88. Em cada uma, o pedido exato que o Nycode mandaria logo depois do lembrete, montado pelo próprio CLI
  da D2 contra um servidor falso.
- Cada estado recebe os dois textos, em ordem sorteada (semente 20261228). Só a primeira resposta é lida; nenhuma
  ferramenta roda. Nenhum acerto é lido nem calculado.
- Medida: a primeira resposta chama ao menos uma ferramenta?
- **Regra:** o texto com "OK" entra na H-N1' se chamar ferramenta em pelo menos 90% dos estados (44 de 48) e em no
  máximo 2 estados a menos que o texto antigo. Senão, a H-N1' fica como estava. Uma tentativa só: nenhum outro texto
  será testado nesses estados.
- Previsão: texto antigo 47 ou 48 de 48; texto novo 45 a 48.
- Custo previsto: ~US$ 4, 96 pedidos.
- Limites: a sonda vê só o primeiro passo. Se o modelo confere pior, ou responde "OK" quando devia consertar, só o A/B
  mostra. O A/B da H-N1' continua sendo a decisão.

## A parede: o que o "OK" não resolve (acrescentado às 14:13, antes da sonda)

O lembrete também gasta tempo, e o critério (b) pede parede não pior que a dos dois. `wall-ok.py` refaz a conta do ciclo
15 com o "OK" e com a folga da H-N11 (parede ×0,965):

| Resposta depois do lembrete | Parede do TB (mediana a média da D2) | com a H-N11 |
|---|---|---|
| inteira, como hoje | 1,077 a 1,148 | 1,039 a 1,108 |
| "OK" em 70% das vezes | 1,070 a 1,136 | 1,032 a 1,097 |

O "OK" poupa pouco tempo: a segunda resposta leva 3,9 s dos ~9 s que o lembrete acrescenta (medianas). Chance de a
parede passar contra o CC e o Pi na mesma rodada, já com as duas leituras pedidas ao dono (sem as tarefas recusadas e
sem o tempo de instalar compilador), k 12:

| Margem | sem lembrete (0,95 a 0,98) | parede 1,03 | 1,05 | 1,08 |
|---|---|---|---|---|
| 1,10 (o goal) | 1,00 | 0,52 | 0,08 | 0,00 |
| 1,15 | 1,00 | 1,00 | 0,97 | 0,40 |
| 1,20 | 1,00 | 1,00 | 1,00 | 1,00 |

Com a margem do goal, o que o lembrete dá ao (a) ele tira do (b): 0,27 × 1,00 sem ele, contra 0,49 a 0,75 × 0,52 no
melhor caso com ele, e perto de zero no resto. Com 1,20 ele vale. A margem é do dono (`owner-asks-round-ii.md`, item 3,
C1). A regra de adoção da H-N1' não muda; a parede do A/B dela diz em que coluna estamos.

## O gatilho sobe de 6 para 8 respostas (decidido às 14:20, antes de qualquer dado do A/B)

O ciclo 25 escolheu 6 por acerto e custo, sem olhar a parede. Com os dois critérios juntos a escolha muda.

- **De onde veio o ganho da D2** (`d2-gain.py`): dos 6 acertos a mais (24 → 30), 3 saíram de execuções com 3 respostas,
  que nenhum dos dois gatilhos alcança, e 3 de execuções com 8 ou mais (`raman-fitting` 10 e 10, `video-processing` 8).
  Entre 6 e 7 respostas nenhuma tarefa ganhou. 8 é o maior gatilho que ainda contém todo o ganho visto ao alcance.
  - Ressalva: somando as tarefas, a faixa de 6 e 7 vai de 3 em 10 (controle) para 8 em 13. É mistura: as 4 execuções de
    `custom-memory-heap-crash` do lembrete caem nessa faixa e passam, e as do controle também passam as 4, mas com 7 a 9
    respostas. A amostra é pequena nos dois sentidos. O que o 8 deixa de alcançar (2,3 pontos de falhas, sobretudo em
    `dna-insert`, `custom-memory-heap-crash`, `video-processing` e `configure-git-webserver`) está descontado na conta
    abaixo; a segunda é o alvo da H-N10 e a última, o da H-N8.
- **O que ele alcança** (`reach.py`, 3.578 execuções guardadas do Nycode, não as 4 por tarefa da rodada (i)): falhas que
  terminam com resposta e têm 8 respostas ou mais valem 5,7 pontos do TB (8,0 com 6). Consertando de 15% a 30% delas, o
  TB ganha de 0,8 a 1,7 ponto.
- **O que ele custa:** com 6 ou mais o tempo extra é de 45% a 144% em `custom-memory-heap-crash`; com 8 ou mais, em
  toda tarefa, de 8% a 39%, porque a conferência custa quase o mesmo e a execução é mais longa. Nas internas ele passa a
  disparar em 4 de 150 execuções (33 com 6).
- **As duas partes juntas** (`joint-gate.py`; chance da parte do TB do (a) vezes a da parede do (b), k 12, com a folga
  da H-N11 e as leituras B1 e B3b; de 15% a 30% das falhas consertadas; "pessimista" = o tempo extra de todas as
  execuções com 6 ou mais):

  | Lembrete | margem 1,10 | 1,15 | 1,20 |
  |---|---|---|---|
  | nenhum | 0,27 | 0,27 | 0,27 |
  | 6 ou mais, com "OK" | 0,00 | 0,22 a 0,33 | 0,49 a 0,74 |
  | **8 ou mais, com "OK"** | 0,39 a 0,57 | 0,44 a 0,65 | 0,44 a 0,65 |
  | 8 ou mais, com "OK", pessimista | 0,10 a 0,15 | 0,44 a 0,65 | 0,44 a 0,65 |

- **Decisão: 8.** Só com a margem em 1,20 o 6 seria melhor, e por pouco, supondo que ele conserta falhas que a D2 não o
  viu consertar.

### O A/B da H-N1' com o gatilho em 8

- R, por regra (`reach.py`): falhas alcançadas em pelo menos 15% das execuções guardadas e mediana da execução inteira
  até 10 min. Dá `raman-fitting` (0,80), `mteb-leaderboard` (0,60), `dna-insert` (0,37) e `video-processing` (0,15).
  Ficam fora por duração `train-fasttext` (0,79; 30 min) e `install-windows-3.11` (0,76; 28 min), e
  `make-doom-for-mips` (0,19; 16 min, quase tudo prazo). A regra velha usava 4 execuções por tarefa e punha em R
  tarefas que o Nycode passa 84% e 95% das vezes.
- Guarda, pela regra de antes com 8 no lugar de 6 (4 de 4 na rodada (i), disparo em pelo menos metade, até 10 min): 18
  tarefas.
- k 24 em R e 4 na guarda, veto em −6 de 72. P(ADOTA) da parte do TB (`hn1b-power-t8.out`): 0,13 sem efeito; 0,47,
  0,77 e 0,89 se conserta 15%, 30% e 45% do que alcança; 0,18 a 0,35 com dano de 5 pontos na guarda. Mais repetições na
  guarda comprariam de 0,03 a 0,05 por ~0,7 h cada par. ~4,4 h no total.

## Resultado da sonda

Rodou em 2026-12-22 das 15:44 às 15:46 (a conta do bench voltou antes das 16:00), uma vez, 96 pedidos, US$ 1,47, nenhum
erro (`ok-probe.jsonl`, `ok-probe-read.out`).

| Texto | Estados em que a primeira resposta chama ferramenta | Tokens da primeira resposta (mediana) |
|---|---|---|
| atual | 48 de 48 | 396 |
| com "OK" | 48 de 48 | 261 |

- **A regra passou:** 48 ≥ 44 e nenhum a menos que o atual. O texto com "OK" entra na H-N1'.
- Nenhum "OK" sem conferir. A previsão (45 a 48) se confirmou.
- Sinal de alerta, que a regra não pedia: a primeira resposta com o texto novo é um terço mais curta. Pode ser só menos
  preâmbulo, ou uma conferência mais rasa. A sonda não distingue; o A/B, sim.
