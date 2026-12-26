# Pré-registro: A/B da H-N13 (nota para o argumento obrigatório ausente), goal de 2026-12-17/18, ciclo 31

RASCUNHO de 2026-12-22 às 17:47, escrito antes de qualquer chamada paga do A/B e antes de o PR existir. Fecha quando a
cabeça do PR entrar nas ferramentas. Análise, triagens, fontes e previsões do ciclo:
`research/cycle31/2026-12-22-ciclo-31-argumento-obrigatorio.md`. O sha256 deste arquivo e das ferramentas vai para o
`lanes/status.md`; o texto vai para `docs/bench/goal-2026-12-18/prereg/` no PR dos dados.

## O que muda

- PR da H-N13 (branch `feat/bash-arg-note`, cabeça `300fc2298d879d460bf4f53db35b686ea70f8996`, base `fc9b1febe4`):
  quando o resultado de um `bash` pedido pelo modelo traz o erro do Python `TypeError: … missing N required
  positional|keyword-only argument(s): …`, o Nycode põe no fim dele um bloco que manda ler o que o argumento e os
  vizinhos fazem, preencher os que descrevem a entrada e usar o ajuste que a biblioteca tem para aquele tipo de entrada.
  `NYCODE_BASH_ARG_NOTE=0` desliga. Nada muda no pedido ao modelo enquanto o erro não aparece.
- Hipótese: diante do erro o modelo põe um valor de enfeite, a chamada passa e o resultado sai errado sem erro. Com a
  nota ele lê a função e escolhe o valor.
- Motivação, não evidência (a tarefa foi escolhida depois de ver os dados): em `mteb-retrieve` o erro aparece nas 42
  execuções guardadas do Nycode, com 0 acertos; o Claude Code e o Pi também são 0 de 6.
- O que já foi visto do efeito: no emulador do goal (API real, imagem e verificador da tarefa), 0 de 10 sem a nota e 10
  de 10 com esta redação, que foi a terceira. As duas anteriores passaram 3 e 1 de 10. Uma regra no prompt com as mesmas
  duas ideias, medida depois (ciclo 38), dá 9 de 10; ela somaria ~70 tokens a todo pedido, e a nota não soma nenhum.
- Fora do TB, 11 casos meus (n = 8 por braço, regra escrita antes) deram **não informativo, sem dano**: o ganho foi
  mostrado num caso só (`bleu-zh`, de 4 para 8 de 8). Os outros cinco em que ela poderia ajudar já estavam em 8 de 8 sem
  a nota, e em dois deles o erro quase não apareceu (1 e 0 de 8 execuções). Os cinco em que ela poderia atrapalhar
  ficaram em 8 de 8 nos dois braços: isso só exclui um dano grande, e são bibliotecas pequenas escritas por mim.

## Desenho

- Checkout de medida: a cabeça do PR (`PR_HEAD`, constante nas ferramentas; cabeça nova exige emenda) mais um commit
  local (`ab-hn13-checkout.sh`, branch `diag/ab-hn13`, nunca enviado) com a suíte `ab_hn13` e um ajuste do agendador:
  com `BENCH_ONE_BATCH=1`, as mesmas execuções, na mesma ordem, vão num lote só, sem esperar o fim de cada repetição.
  Sem isso uma suíte de uma tarefa usa 2 contêineres por vez. Nada muda em tarefa, imagem, prazo, verificador, rede,
  preço ou métrica. As recusas são as da H-N10 (`hn10-ab-prereg.md`): checkout sujo ou de outra cabeça, merge-base
  diferente do `BASE_SHA`, deltas de `packages/` e de `bench/` desde a rodada (i) diferentes das listas gravadas, braço
  de controle ausente ou diferente, variável de braço no ambiente do host, checagem de manipulação que falha.
- Braços, no mesmo checkout, stage e bundle: `nycode` (tratamento, ligado pelo padrão do PR) e `nycode-arg-note-off`
  (controle, `NYCODE_BASH_ARG_NOTE=0`, o comportamento do `main`).
- Suíte `ab_hn13` (`hn13-suite.py`): só `mteb-retrieve`, k = 20 por braço, 40 execuções. Sem tarefas de guarda: pela
  regra do código entregue (`reach.py`), a nota apareceria em 42 das 3.578 execuções guardadas do TB 2.1, todas dessa
  tarefa. Nas outras 80 os dois braços mandam os mesmos bytes, e uma guarda só mediria ruído. O dano possível fora do
  TB só foi visto nos cinco casos de guarda acima, no teto.
- Execução: `sota run --suite ab_hn13 --arms nycode,nycode-arg-note-off --model claude-sonnet-5-5 --effort medium --k 20
  --jobs 4 --no-early-stop --no-nycode-cache`, braços intercalados pelo orquestrador, modo de verificador da rodada (i),
  camada do dono congelada (overlay `4e2b061ce284eb72`), contas do bench fora do pool da sessão, `sota audit` com
  `SCORE_INTEGRITY: PASS`, arquivo durável no fim. Unidade: `g18-ab-hn13`.
- `--jobs 4`, e não os 6 da rodada (i): o verificador oficial baixa ~3,2 GB e grava ~7 GB em cada contêiner; quatro ao
  mesmo tempo cabem no disco livre. Os dois braços têm o mesmo `jobs`. Tempo: ~1 h.
- Limite de carga do `wait-quiet.sh`: 60, e não 20. As 42 execuções guardadas dessa tarefa levaram 46 s (mediana; 106 s
  a mais longa) dos 1.800 s que têm, e nenhuma esgotou o tempo. A queda de acerto com carga de 24 para cima, vista no TB
  inteiro (ciclo 27), vem de tarefas que correm contra o prazo. O tempo do verificador (40 a 96 s na rodada (i), com
  ~3,2 GB baixados) não foi medido com carga alta; os dois braços vão intercalados no mesmo lote, então um efeito dele é
  igual nos dois e só pode esconder um ganho. A regra de memória e a de nenhum outro trabalho pesado do usuário
  continuam, e o run espera ter 45 GB livres no disco do Docker.
- Checagem de manipulação, antes de qualquer custo (`hn13-manip-check.sh`, sem tokens): o bundle contra o servidor
  falso, com um passo de `bash` que imprime o erro. O primeiro pedido dos dois braços tem de ser igual, e a nota tem de
  aparecer uma vez, com o texto exato, só no tratamento.

## Estatística

- Leitura primária: o agregado do TB 2.1 da rodada (i) (braço `nycode`, 81 tarefas, leitura registrada) com a tarefa
  trocada pelo A/B: acerto = (69,750 + taxa do braço) / 81; custo = (US$ 6,989 + custo médio do braço) / 81; US$/acerto
  = custo / acerto. As constantes saem de `hn13-ab-analyze.py --check-base`.
- Bootstrap: 20.000 reamostras, semente 20261225 (a análise é a da H-N10, com as constantes trocadas): as 20 execuções
  de cada braço reamostradas com reposição, acerto e custo juntos. P(Δ > 0) conta melhoras estritas; IC90 pelos
  percentis 5 e 95.
- NÃO MEDIDO (`hn13-ab-analyze.py`, exit 2): as recusas da H-N10, mais o mecanismo: a nota em qualquer execução do
  controle (na redação registrada ou só com as palavras dela), em menos de 10 das 20 do tratamento, ou menos de 18 das
  20 execuções de um braço com saída de `bash` legível. O piso de 10 é uma escolha: a leitura é por intenção de tratar,
  e uma nota que aparece em metade das execuções ainda é o produto. Constantes da rodada (i) diferentes das de cima
  também recusam.
- O que é um NÃO MEDIDO: não é adoção nem rejeição, e gasta uma das 2 rodadas de correção (regra da H-N10). A análise
  não mostra número nenhum, e um novo lançamento pede emenda com a causa, escrita antes de qualquer dado novo, e um
  `OUT` vazio.

## Regra de adoção

- ADOTA quando P(Δ acerto > 0) ≥ 0,80 e a razão pontual de US$/acerto do agregado ≤ 1,25 (caminho A do goal, ADR-0060).
  Senão, NÃO ADOTA.
- ADOTA: o PR segue para o `bench-pr` oficial sem waiver, a regra do custo somado do ciclo 22, a do prefixo do ciclo 21
  (adição prevista: 0) e o merge com CI verde. NÃO ADOTA: registro e fechamento do PR. Não há rodada de correção: a
  redação já gastou as que a triagem permitia.

## Poder

Com o controle em 0 de 20, P(Δ > 0) do bootstrap passa de 0,80 com 2 acertos ou mais do tratamento
(1 − (18/20)^20 = 0,88; com 1 acerto, 0,64). Com taxa verdadeira de 0,20 no tratamento, P(ADOTA) = 0,93; com 0,30, 0,99;
com 0,05, 0,26 (`hn13-power.py`). Sem efeito, a adoção falsa depende da taxa do controle, que 0 de 42 não prova ser
zero (limite de 95%: ~8%): 0 com 0 nos dois braços, 0,04 com 0,02, 0,10 com 0,05 e 0,12 com 0,08.

A condição de custo não segura nada aqui: uma execução custa ~US$ 0,014 e o agregado tolera mais de 120 vezes isso.

## Desfechos

- Primário: a decisão acima.
- Descritivos, não decidem: acertos por braço com o IC90 da diferença; custo médio, parede mediana e tempo esgotado;
  execuções com a nota; execuções em que a assinatura ou a ajuda da função aparece numa saída, com os acertos delas;
  carga da máquina em cada tentativa.
- Relato: PR, `goal-2026-12-18.md` e qualquer texto do README citam a taxa da tarefa (x de 20 por braço) com o IC90 e
  dizem quatro coisas: ADOTA é decisão de gate sobre 1 tarefa de 81, não ganho geral; a redação da nota foi escolhida
  nessa mesma tarefa; fora do TB o ganho foi mostrado num caso só; e, se o IC90 da diferença tocar zero (2 acertos
  contra 0 já dão ADOTA e tocam), que a regra é a da ADR-0060 e o ganho não foi mostrado. O agregado híbrido nunca é
  citado como resultado do TB.

## Previsão (escrita antes dos dados)

- Controle 0 de 20 (0 ou 1); tratamento 15 a 20 de 20; nota em 20 das 20 do tratamento e em nenhuma do controle.
- Custo por execução no tratamento 1,3 a 1,8 vez o do controle (uma chamada a mais para ler a função); no agregado,
  menos de 1,002 por execução.
- Decisão prevista: ADOTA. O que mostraria que a ideia está errada: a nota aparece e o modelo segue com o enfeite no
  produto, ao contrário do emulador.

## Desvios previstos

- Execução refeita por infraestrutura ou limite; suspensão ou troca de token no meio; carga alta. Tudo entra no
  registro.
- As execuções da triagem no emulador não entram no A/B.

## Emendas

- 2026-12-22 20:52, antes do PR, de qualquer chamada paga e de qualquer dado deste A/B, com os achados da revisão de
  bancada (`lanes/review-hn13-tools.md`: nenhum grave, 3 médios, 8 menores) e da revisão do código
  (`lanes/review-hn13-code.md`: 3 menores, 2 detalhes):
  - o texto dos casos fora do TB, o da carga e o do poder dizem o que os dados mostram, sem mais;
  - o controle também é recusado se uma saída dele tiver só as palavras da nota; o teste da redação lê o código da
    cabeça do PR, nunca pula; as constantes diferentes recusam; o ajuste do agendador no checkout tem o sha256 fixado; o
    run espera espaço em disco;
  - no código, a nota só aparece quando o erro está no começo de uma linha (como o Python e o pytest o imprimem), lê o
    último erro antes de aplicar as exclusões e aceita nomes fora do ASCII. Nas execuções guardadas ela aparece nas
    mesmas 42 (`reach.py`).
- 2026-12-22 22:51, antes do PR, de qualquer chamada paga e de qualquer dado deste A/B: **regra de início.** "Nenhum
  outro trabalho pesado do usuário" passa a ser "nenhum trabalho pesado deste repositório nem do bench dele"
  (`wait-own.sh`, que é o `wait-quiet.sh` sem mudança com um `pgrep` que só vê processos deste repositório;
  `test_wait_own.sh`). Motivo: as outras sessões do dono rodam testes quase o tempo todo (120 de 120 leituras em 12 min,
  `research/cycle31/other-vitest.out`), e a regra antiga nunca deixaria começar. O trabalho delas continua contado na
  carga, com o mesmo limite de 60, pelo motivo já escrito: esta tarefa não corre contra o prazo. A regra de memória e a
  do disco não mudam. Outro A/B só usa esta regra se o pré-registro dele disser.
- 2026-12-23 00:53, antes do PR, de qualquer chamada paga e de qualquer dado deste A/B: **início também com o
  processador reservado** (`wait-bench.sh`, a regra que os outros A/Bs do TB ganharam em 22/12 às 23:46). Com a reserva
  que o dono ligou às 00:23 (`AllowedCPUs` em `user-1000.slice`), a carga média conta trabalho que não chega aos
  contêineres; vale o que eles recebem: memória e swap como antes, nenhum outro bench, e duas sondas seguidas de seis
  contêineres de 1 CPU em até 2,65 s de CPU. Sem reserva, a regra das 22:51 com carga até 60. Nada mais muda.
- 2026-12-23 03:02, antes de qualquer chamada paga e de qualquer dado deste A/B: **FECHADO.** PR #667 aberto com o gate
  verde, cabeça `300fc2298d879d460bf4f53db35b686ea70f8996`; a base e as diferenças de `packages/` e de `bench/` foram
  gravadas nas ferramentas por `helpers/fill-ab-consts.py`.
- 2026-12-23 03:44, antes de qualquer chamada paga e de qualquer dado deste A/B: **defeito de lançamento corrigido.** O
  script exporta um ajuste do agendador do bench (o lote único) e depois chama a checagem de chaves de braço, que recusa
  todo nome `BENCH_` que não conhece: o lançamento sairia com 2 antes de qualquer custo. A checagem agora roda sem os
  nomes que o próprio script exportou, iguais nos dois braços, e continua recusando os outros (`test_ab_drivers.py`).
  Achado num ensaio do lançamento (`helpers/rehearse-copy.sh`). Nada do desenho muda.
- 2026-12-23 03:55, antes de qualquer chamada paga e de qualquer dado deste A/B: o teto técnico `--budget-usd` do script
  vai de 30 para 60. A estimativa máxima do plano é US$ 15,12, e a regra do goal pede pelo menos três vezes isso; com 30
  o lançamento seria recusado (achado no ensaio). O custo esperado não muda.
