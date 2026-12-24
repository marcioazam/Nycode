# Ciclo 12 (2026-12-21): o lembrete de verificação (H-N1) pela regra emendada, custo projetado

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-12/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Leitura só de dados guardados (triagem D2 de 2026-12-18 e rodada (i)); nenhuma execução, nenhum gasto. Scripts
nesta pasta: `d2-extra-cost.py`, `reminder-cost-proj.py`, `reminder-cost-int.py` e `tool-calls-dist.py`, com as
saídas em `*.out`.

## Por que voltar à H-N1

- A H-N1 (`harness.verifyReminder`: no `-p` de topo, uma mensagem antes da resposta final pede conferir cada
  requisito rodando o que foi feito) caiu só pelo custo: na triagem D2 (11 tarefas difíceis do TB, k = 4) o acerto
  subiu de 0,545 para 0,682 (+13,6 pp, IC90 [+4,5; +22,7], P 0,99) com custo por execução 1,42× e US$/acerto 1,13×.
- A ADR-0060 trocou a regra de adoção: acerto sobe com P ≥ 0,80 e razão pontual de US$/acerto ≤ 1,25. A emenda diz
  que a H-N1 só volta com um A/B novo, pré-registrado depois dela; os dados da D2 já vistos servem só de priori.
- O acerto do TB contra o CC é o que mais segura o (a) (ciclo 9: falta cerca de +3 pp). A D2 é o maior efeito de
  acerto medido no goal.

## Custo projetado fora das 11 tarefas

- O 1,42× da D2 não vale para o TB inteiro: as 11 tarefas são baratas (média de US$ 0,042 por execução no controle,
  contra US$ 0,086 no TB da rodada (i)). O extra por execução da D2 é US$ 0,016 em média (mediana 0,0105).
- Medida do extra nas próprias trajetórias da D2 (`reminder-cost-proj.py`): o custo dos passos do agente depois do
  lembrete dividido pelo custo do último passo antes dele dá r = 2,38 em média (mediana 1,80; 44 de 44 execuções com o
  lembrete). O lembrete custa cerca de duas chamadas no contexto final.
- Aplicado a cada execução do Nycode no TB da rodada (i) (r × custo do último passo): razão de custo do TB inteiro
  1,222 com a média de r e 1,167 com a mediana. Por quartil de custo: 1,71, 1,52, 1,31 e 1,13; as execuções caras pesam
  mais e têm extra relativo menor.
- Internas da rodada (i), braço `nycode` (`reminder-cost-int.py`, 126 execuções com `*.agent.out`; a `s1` não guarda
  a saída e fica de fora): razão pela soma dos custos 1,320 (média de r) e 1,242 (mediana). Por grupo: `s4` 1,67 e
  1,51, `s9` 1,64 e 1,48, `s5` 1,31 e 1,24, `s8` 1,23 e 1,18, `s11` 1,25 e 1,19. As tarefas internas são curtas, e o
  lembrete pesa mais nelas.
- Um limite por número de chamadas de ferramenta não separa o ganho do custo (`tool-calls-dist.py`): na D2 as tarefas
  que ganharam têm execuções de 2 chamadas (`large-scale-text-editing`, `query-optimize`) e de 7 a 19
  (`raman-fitting`).

## O que isso diz para a regra e para o (a)

- TB: com +1,9 pp de acerto (os +6 de 44 da D2 espalhados nas 81 tarefas, sem ganho fora delas), a razão de
  US$/acerto fica perto de 1,14 a 1,20: passa a regra de adoção.
- Internas: razão de custo de 1,24 a 1,32; sem ganho de acerto, a razão de US$/acerto fica no limite de 1,25 ou acima
  dele. A adoção depende do acerto interno, que a D2 não mediu.
- No (a), contra o Pi: US$/acerto da rodada (i) 0,966 no TB e 0,916 nas internas; com o lembrete, perto de 1,10 a 1,16
  e de 1,14 a 1,21, dentro da margem de 1,25 mas com pouca folga para o P ≥ 0,80. Contra o CC a folga é grande (0,63 e
  0,534).

## Decisão do ciclo

- A H-N1 volta como candidata com o mesmo texto da D2 (v3), ligada por padrão e com braço de controle desligado, e vai
  a um A/B depois do da H-N8. As duas mexem na verificação, e a H-N8 roda nas mesmas 11 tarefas: o resultado dela muda
  o controle e a previsão desta.
- O pré-registro precisa medir o custo nas internas e numa amostra do TB fora das 11 tarefas, além do acerto nas 11.
  A previsão fica escrita no pré-registro, antes dos dados, com o controle do `main` da hora.
- Limites: a projeção supõe que o número de passos depois do lembrete não depende do tamanho da execução; a D2 só tem
  tarefas baratas. A `s1` ficou de fora.

## Adendo das 15:55: o `bench-pr` barra o lembrete sem limite de turnos

- O `bench-pr` (ADR-0060) reprova razão de turnos ou de custo acima de 1,25, tomada por tarefa (cand / base) e
  depois pela mediana das tarefas, no nível `pr` (`s1` pr, `s4`, `s5` e 4 tarefas do `s2`). O merge exige `bench-pr`
  sem waiver.
- Na D2 o lembrete acrescentou 2 passos do agente em 29 de 44 execuções e de 3 a 7 nas outras (mediana 2; uma
  checagem e a resposta de novo). Nas internas da rodada (i) os `turns` (= mensagens do assistente no `*.agent.out`,
  126 de 126 iguais) têm mediana por tarefa 4 em 16 de 30 tarefas de `s1-sec`, `s4` e `s5`, e 2 ou 3 em outras 10
  (`int-turns-hist.py`). Projeção no formato do `bench-pr` (`reminder-benchpr-proj.py`, `reminder-gate-scan.py`):
  turnos 1,50 e custo 1,44 sem limite. Reprova; o A/B da H-N1 como na D2 não levaria a merge.
- Limite por tamanho do turno, T = mínimo de chamadas ao modelo já feitas no turno (`reminder-gate-scan.py`):

  | T | internas que disparam | `bench-pr` (turnos; custo) | D2 com o limite (ctl 24/44) | TB (i): execuções; falhas |
  |---|---|---|---|---|
  | sem | 1,00 | 1,500; 1,443 | 30/44 (medido) | 1,00; 44/44 |
  | 4 | 0,77 | 1,500; 1,227 | 28,5/44 | 0,75; 38/44 |
  | 5 | 0,31 | 1,000; 1,000 | 28,5/44 | 0,58; 30/44 |
  | 6 | 0,22 | 1,000; 1,000 | 27,0/44 | 0,50; 28/44 |
  | 8 | 0,03 | 1,000; 1,000 | 26,8/44 | 0,34; 21/44 |

  A estimativa com o limite mantém o resultado da execução com lembrete quando ela já tinha T passos e usa a taxa
  do controle abaixo de T, por tarefa; amostras pequenas, só orientação.
- Escolha: T = 6. Com T = 5 a margem nas internas é de 1 turno (tarefas em 4); se a H-N8 for adotada e puser mais
  uma asserção por execução, essas tarefas passam a disparar e a mediana vai a 1,4. Com T = 6 a folga é de 2
  turnos, e o lembrete ainda alcança metade das execuções do TB e 28 das 44 falhas. Custo: metade do ganho da D2
  (+3 de 44 em vez de +6). O worker do código recebeu a emenda (constante `VERIFY_REMINDER_MIN_CALLS = 6`, sem
  chave nova).
- O desenho do A/B (próximo passo) precisa de poder para um efeito menor: perto de +7 pp nas 11 tarefas, ou R só
  com as tarefas da D2 que passam de 6 passos. Os `turns` das internas no A/B da H-N8 (as duas pontas) entram como
  dado de entrada do T, antes de qualquer dado da H-N1'.

## Adendo das 16:50: revisão do bench do pré-registro

- A revisão (`bg-763eb4c0`, bench-reviewer) não achou bloqueio e deu dois achados graves. (1) O poder citava o efeito
  da D2 sem limite (e = 0,30); com T = 6 a D2 inteira dá e ≈ 0,15. Leitura: nas execuções da D2 em que o limite
  dispara o efeito é 16/25 contra 11/23 (e ≈ 0,31, erro-padrão ~14 pp), e em R o limite dispara em quase toda
  execução; então 0,3 fica como leitura central e 0,15 como pessimista, com as duas no poder e na previsão.
  (2) ADOTA podia sair com perda líquida no TB (ganho em R anulado por até −4 de 52 na guarda, abaixo do veto).
  Resposta: condição 5 (soma pontual das diferenças por tarefa nas 34 tarefas do TB ≥ 0), guarda em k = 4 com
  margem 7 de 104, e o relato cita guarda, internas e custos ao lado de R.
- `hn1b-power-joint.py` (20.000 simulações): com R em k = 16 e a guarda em k = 4, P(ADOTA) sem dano 0,53 / 0,65 /
  0,84 para e = 0,15 / 0,20 / 0,30; adoção falsa sem efeito 0,16; no caso de saldo −0,22 (e = 0,30, dano de 5 pp na
  guarda) 0,41, contra 0,71 no desenho anterior. Custo do A/B: +US$ 10 e +45 min (total ~US$ 65, ~3 h 40).
