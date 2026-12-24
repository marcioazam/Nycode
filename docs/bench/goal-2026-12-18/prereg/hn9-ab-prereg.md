# Pré-registro: A/B da H-N9 (o shell diz a cota de CPU), goal de 2026-12-17/18, ciclo 24

Fechado em 2026-12-22 às 11:06, com o PR #664 aberto e a CI dele verde, antes de qualquer chamada paga e de qualquer
dado do A/B. O rascunho é de 2026-12-21 ~23:35, antes do código, do PR e do experimento de CPU. Esse experimento rodou
em 2026-12-22 00:21, sem chamada ao modelo, e escolheu o desenho D1 pela regra já escrita na nota do ciclo: um quadro no
Tesseract leva 0,34 s com o par abaixo e 1,04 s com a D2 (limite da regra: 0,40 s). Revisto duas vezes em 2026-12-22
(`lanes/review-hn9-prereg.md`, `lanes/review-hn9-hn10-tools.md`); o que mudou está em "Emendas", no fim. Os dados da
rodada (i) usados aqui (acerto, custo e parede do braço `nycode` por tarefa do TB 2.1) e o histórico das duas
tarefas-alvo já eram conhecidos. Análise, fontes e previsão do ciclo:
`research/cycle24/2026-12-21-ciclo-24-cota-de-cpu.md`. O sha256 deste arquivo e das ferramentas vai para o
`lanes/status.md`; o texto vai para `docs/bench/goal-2026-12-18/prereg/` no PR dos dados.

## O que muda

- PR da H-N9 (#664, branch `feat/shell-cpu-limit`, cabeça `c8155b8819d0decca17f6d11d4fa149f57ff0af8`, base
  `fc9b1febe4`): quando `os.availableParallelism()` é menor que `os.cpus().length` (cota de CPU do cgroup ou afinidade),
  os comandos que o Nycode roda recebem `OMP_NUM_THREADS=<cota>` e
  `OMP_THREAD_LIMIT=<cota>`, as duas ou nenhuma: só entram se a pessoa não definiu nenhuma delas.
  `NYCODE_SHELL_CPU_LIMIT=0` desliga. Nada muda no pedido ao modelo: nem texto, nem ferramenta, nem turno.
- Hipótese: um contêiner com cota recebe tempo de CPU, não núcleos, e o `nproc` do coreutils anterior ao 9.8 e o OpenMP
  contam a máquina inteira. (1) O modelo lê `nproc` = 24 e planeja força bruta para 24 núcleos com 1 CPU; (2) as
  threads a mais do OpenMP gastam a cota do próprio trabalho (Tesseract, que pede 4: 1,15 s por quadro sem as variáveis
  e 0,34 s com as duas, no experimento de 2026-12-22). O `nproc` do coreutils imprime `OMP_NUM_THREADS` quando ela
  existe.
- Motivação, não evidência (as tarefas foram escolhidas depois de ver os dados): nas execuções guardadas do Nycode,
  `feal-linear-cryptanalysis` passa 6 de 31 quando o modelo leu a contagem e 30 de 31 quando não leu;
  `extract-moves-from-video` passa 9 de 44, com 35 cortadas pelo prazo. São 5 das 44 falhas do Nycode no TB da
  rodada (i).

## Desenho

- Checkout de medida: a cabeça do PR (`PR_HEAD`, constante nas ferramentas, gravada depois do envio; cabeça nova exige
  emenda) mais um commit local que só acrescenta a suíte `ab_hn9` (`ab-hn9-checkout.sh`, branch `diag/ab-hn9`, nunca
  enviado). As recusas são as da H-N6 (`hn6-ab-prereg.md`): checkout sujo, de outra cabeça ou com arquivo não
  rastreado; merge-base com o `origin/main` diferente do `BASE_SHA`; deltas de `packages/` e de `bench/` desde a rodada
  (i) diferentes das listas gravadas; braço de controle, chave, passagem da variável ao contêiner ou encenação do braço
  ausentes; chave de braço no ambiente do host (`round-ii-armenv.sh`); checagem de manipulação que falha.
- O que o A/B mede: a rodada (i) (código `7423f7fe2f`) mais os deltas gravados mais o PR. As constantes fora de R vêm da
  rodada (i), medidas sob os ajustes anteriores do harness: os números absolutos levam esse rótulo.
- Braços, no mesmo checkout, stage e bundle: `nycode` (tratamento, ligado pelo padrão do PR) e `nycode-cpu-limit-off`
  (controle, `NYCODE_SHELL_CPU_LIMIT=0`, o comportamento do `main`).
- Suíte `ab_hn9` (`hn9-suite.py`, determinística): R = {`extract-moves-from-video`, `feal-linear-cryptanalysis`} mais 6
  tarefas de guarda sorteadas por `random.Random(20261224).sample` de um conjunto de 15: as tarefas do TB 2.1 que a
  mudança pode alcançar, com 4 de 4 do `nycode` na rodada (i), mediana de `wall_s` ≤ 600 s e taxa agregada ≥ 0,9 nas
  linhas guardadas, fora R. "Alcançar" quer dizer só isto: o texto de algum comando de `bash` de uma execução da rodada
  (i) casa com a expressão `KINDS` do `hn9-suite.py`, que é larga de propósito (`nproc`, `cpu_count`, `make -j`, `xargs
  -P`, pools, `-fopenmp`, `tesseract` e bibliotecas que usam BLAS ou OpenMP, como `numpy`, `scipy`, `torch`, `cv2` e
  `Rscript`, também em `pip install`). O conjunto: `adaptive-rejection-sampler`, `bn-fit-modify`,
  `count-dataset-tokens`, `distribution-search`, `feal-differential-cryptanalysis`, `financial-document-processor`,
  `fix-ocaml-gc`, `gcode-to-text`, `hf-model-inference`, `largest-eigenval`, `modernize-scientific-stack`,
  `path-tracing`, `pytorch-model-cli`, `pytorch-model-recovery`, `sqlite-with-gcov`. Sorteio (semente fixada antes de
  ver o resultado, sem segundo sorteio): `bn-fit-modify`, `fix-ocaml-gc`, `gcode-to-text`, `hf-model-inference`,
  `largest-eigenval`, `pytorch-model-cli`. O arquivo do sorteio é `ab-hn9-suite.json`, sha256 `827d9c85db387d96…`, feito
  por `hn9-suite.py` `fec193198c148d0e…` em 2026-12-21 23:28; as ferramentas recusam outro. Uma delas,
  `largest-eigenval`, mede a velocidade da solução no verificador, que não passa pelo shell do Nycode: é onde uma medida
  feita pelo modelo com 1 thread poderia enganar. Digests e estratos copiados do manifesto `sota_tb21`; `n_official` =
  8.
- Execução: `sota run --suite ab_hn9 --arms nycode,nycode-cpu-limit-off --model claude-sonnet-5-5 --effort medium --k 10
  --jobs 6 --no-early-stop --no-nycode-cache`, braços intercalados por tarefa pelo orquestrador, modo de verificador da
  rodada (i), camada do dono congelada (overlay `4e2b061ce284eb72`), contas do bench fora do pool da sessão, token pelo
  `fresh-token.sh`, máquina quieta (`wait-quiet.sh`), inibidor de suspensão, `sota audit` com `SCORE_INTEGRITY: PASS`,
  arquivo durável no fim (`archive-round.sh`). Unidade: `g18-ab-hn9`. `--jobs 6` é o das rodadas (i) e (ii): as falhas
  aqui são de prazo, então a concorrência é parte do que se mede; cada contêiner tem 1 CPU e a máquina tem 24.
- Linhas de infraestrutura e de limite seguem a regra da rodada (i) (`round-i-resume.py`): saem e a célula roda de novo,
  no máximo 6 tentativas.
- Checagem de manipulação, antes de qualquer custo (`hn9-manip-check.sh`, sem tokens): o bundle de medida roda contra o
  servidor falso local (`probe/run-probe2.sh`) dentro de um escopo do systemd com `CPUQuota=100%` (conferido em
  2026-12-21 23:31 neste host: `os.availableParallelism()` 1, `os.cpus().length` 24), com um passo de `bash` que imprime
  as variáveis, com o Node 22.24.0 (os contêineres instalam o Node 22; o host tem o 24). O primeiro pedido dos dois
  braços tem de ser igual; o resultado da ferramenta tem de trazer `omp=1 limit=1` no tratamento e `omp= limit=` no
  controle. Falhou: o A/B não roda.

## Estatística

- Leitura primária: o agregado do TB 2.1 da rodada (i) (braço `nycode`, 81 tarefas, leitura registrada com todas as
  execuções) com as duas tarefas de R trocadas pelo A/B. Para cada braço: acerto = (soma das taxas da rodada (i) nas 79
  tarefas fora de R + as duas taxas do braço em R) / 81; custo = (soma do custo médio por execução nas mesmas 79 + os
  dois custos médios do braço em R) / 81; US$/acerto = custo / acerto. Constantes, na pontuação da leitura registrada
  (timeout do agente conta como falha): soma das taxas 69,000; soma dos custos médios US$ 6,457.
- As tarefas de guarda não entram no agregado; entram só na regra de veto.
- Bootstrap: 20.000 reamostras, semente 20261224, estratificado: em cada uma, as 10 execuções de cada braço são
  reamostradas com reposição dentro de cada tarefa de R (acerto e custo de uma execução andam juntos). P(Δ > 0) conta
  melhoras estritas; IC90 pelos percentis 5 e 95.
- Veto de guarda: aprovações do tratamento nas 6 tarefas de guarda ≤ aprovações do controle − 4 (de 60 cada).
- Fonte única do código medido: o `ab-hn9-run.sh` (`PR_HEAD`, `BASE_SHA`, `EXPECTED_PKG_DELTA`, `EXPECTED_BENCH_DELTA`),
  lida pela análise como na H-N6.
- Guardas de NÃO MEDIDO (`hn9-ab-analyze.py`, exit 2): as da H-N6 (cabeça, braços, modelo, esforço, suíte, k, overlay,
  rede, verificador, prazo, `not_verified`, auditoria, linha fora da suíte, reaproveitada, repetida, de infraestrutura
  ou sem custo, base da rodada (i), `--wt`), mais uma do mecanismo, nas execuções de R: num comando com `nproc` solto
  (fora de `$(...)`) que não cita `OMP_`, a saída tem uma linha só com a contagem. Se num comando do tratamento há a
  linha `24` e não há a linha `1`, ou num do controle há a `1` e não há a `24`, o A/B não comparou o que diz comparar.
  Saída sem nenhuma das duas (comando bloqueado ou cortado) não conta. Cada braço precisa de ao menos 3 execuções de R
  com a leitura certa (`1` no tratamento, `24` no controle); com menos, falta a prova de que a chave chegou ao
  contêiner: NÃO MEDIDO. Nas execuções guardadas das duas tarefas, 54 de 60 comandos desse tipo trazem a linha `24`,
  nenhum a linha `1`, e 54 das 88 execuções têm ao menos um (`nproc-forms.py`): com 20 execuções por braço, a chance de
  ficar abaixo de 3 é menor que 1 em 100 mil. Execução sem `pi.txt` é contada e relatada, não recusa sozinha.
- Também recusam: suíte com outro sha256; `jobs` diferente de 6; `dataset` ou digest de imagem diferente do da rodada
  (i); host com outra contagem de CPU que não 24; ferramenta que decide (`ab-hn9-run.sh`, `hn9-ab-analyze.py`,
  `round-i-analyze.py`, `round-i-resume.py`, `ratelimit.py`, `transcript.py`) alterada depois de um lançamento que
  chegou a pagar (um que parou antes da primeira tentativa não decide nada).

## Regra de adoção

- ADOTA quando P(Δ acerto > 0) ≥ 0,80, a razão pontual de US$/acerto (tratamento / controle) ≤ 1,25 e o veto de guarda
  não dispara (caminho A do goal com a emenda do dono de 2026-12-21, "Acerto First e Custo Second", ADR-0060). Senão
  NÃO ADOTA.
- ADOTA: o PR segue para `bench-pr` oficial sem waiver, a regra do custo somado do ciclo 22 (linha própria da H-N9 em
  `CASES`), a do prefixo do ciclo 21 (adição prevista: 0) e merge com CI verde. NÃO ADOTA: registro e fechamento do PR
  (no máximo 2 rodadas de correção, cada uma com emenda antes dos dados).

## Poder

`hn9-power.py <repo>` (exato: binomial nas duas tarefas e a distribuição exata do bootstrap estratificado; só a condição
de acerto), P(ADOTA) por k:

| Caso | Controle (extract; feal) | Tratamento | k = 8 | k = 10 | k = 12 |
|---|---|---|---|---|---|
| previsto | 0,19; 0,58 | 0,70; 0,78 | 0,897 | 0,936 | 0,953 |
| conservador | 0,19; 0,58 | 0,45; 0,65 | 0,524 | 0,572 | 0,580 |
| só `extract-moves` | 0,19; 0,58 | 0,70; 0,58 | 0,731 | 0,783 | 0,807 |
| só `feal-linear` | 0,19; 0,58 | 0,19; 0,78 | 0,362 | 0,426 | 0,451 |
| sem efeito | 0,19; 0,58 | igual | 0,161 | 0,182 | 0,170 |
| dano | 0,19; 0,58 | 0,19; 0,45 | 0,081 | 0,085 | 0,071 |

Leitura honesta da tabela: um A/B deste tamanho adota ~18% das vezes uma mudança sem efeito, porque a regra pede P ≥
0,80 e não 0,95. As duas tarefas somam: +3 em 10 numa e −3 em 10 na outra ainda adota 18% das vezes. O `bench-pr` e a
rodada (ii) são as barreiras seguintes.

O k = 10 é o menor da tabela com P(ADOTA) ≥ 0,90 no caso previsto. Veto falso (exato; taxa de falha q igual nos dois
braços): 0,002, 0,030 e 0,087 com q = 0,01, 0,03 e 0,06; se uma das 6 tarefas cair para 0,5 no tratamento, o veto
dispara com 0,772, 0,695 e 0,622.

Condição de custo: no caso previsto a razão de US$/acerto do agregado é 1,059; ela só passaria de 1,25 se o custo de R
no tratamento fosse ~4,4x a ~4,8x o do controle (US$ 0,549 na rodada (i); US$ 0,490 nas taxas previstas); a análise
calcula o fator com os dados do A/B. O custo não é testado em R nem na guarda, então o resultado traz as mesmas
saídas descritivas da H-N6 (US$/acerto só de R com IC90; custo médio por execução na guarda).

Tempo e custo: na rodada (i), em média de 4 execuções, `extract-moves-from-video` levou 1.796 s e US$ 0,449 e
`feal-linear-cryptanalysis` 932 s e US$ 0,10; na guarda, uma execução levou 18 a 302 s e US$ 0,02 a 0,10. As 160
execuções somam ~US$ 20 e ~3 h com `--jobs 6`.

## Desfechos

- Primário: a decisão acima.
- Secundários (descritivos, não decidem): taxa em cada tarefa de R por braço com o IC90 da diferença; timeouts do agente
  por tarefa e braço; custo médio e parede mediana por execução em cada tarefa de R; valores impressos pelo `nproc` por
  braço; execuções em que o próprio modelo usa uma variável `OMP_`; aprovações e custo por tarefa de guarda; carga da
  máquina (1, 5 e 15 min) no começo e no fim de cada tentativa.
- Relato: PR, `goal-2026-12-18.md` e qualquer texto do README citam as taxas das duas tarefas (x de 10 por braço) com o
  IC90 da diferença e dizem que ADOTA é decisão de gate sobre 2 tarefas de 81, não ganho geral, que uma mudança sem
  efeito seria adotada ~18% das vezes e que a condição de custo só pega um custo de R acima de ~4,4x. Se o IC90 do Δ
  agregado tocar zero, o texto diz "não mostrado", não "ganho". O agregado híbrido (79 tarefas constantes + R medido)
  nunca é citado como resultado do TB.

## Previsão (escrita antes dos dados; a da nota do ciclo, na escala de k = 10)

- `extract-moves-from-video`: controle 0 a 4 de 10; tratamento 5 a 9 de 10.
- `feal-linear-cryptanalysis`: controle 4 a 8 de 10; tratamento 6 a 10 de 10.
- Custo por execução em R (soma das duas tarefas): tratamento ~2x o controle, porque uma execução cortada de
  `extract-moves-from-video` custa US$ 0,21 e uma que termina custa US$ 1,16. Agregado: 1,03x a 1,12x por execução.
- Guarda: diferença de −2 a +2 aprovações em 60; o veto não dispara; `largest-eigenval` passa igual nos dois braços.
- `nproc`: 1 no tratamento e 24 no controle, em toda leitura.
- Decisão prevista: ADOTA.
- O que mostraria que a ideia está errada: o modelo lê 1 e mesmo assim faz a força bruta; o Tesseract continua lento;
  ou o OCR rápido não basta e a execução esgota o prazo depois.

## Desvios previstos

- Os da H-N6 valem aqui: execução refeita por infraestrutura ou limite; suspensão, troca de token ou outro bench no meio
  (retoma no mesmo `OUT`); cabeça do PR que muda antes do A/B (emenda); preços regenerados pelo build.
- O efeito fora de R e da guarda fica suposto nulo. As tarefas que a mudança alcança e que não estão aqui (por exemplo
  `train-fasttext`, `compile-compcert`, `rstan-to-pystan`) só são vistas pelo `bench-pr` do PR e pela rodada (ii).
- Este A/B não decide o critério final do goal.

## Comandos

```bash
# constantes gravadas por helpers/fill-ab-consts.py em 2026-12-22 às 10:58, depois do envio do PR #664
T18=~/.local/state/bench/goal18-tools
python3 $T18/hn9-suite.py --repo <checkout> --round-i ~/.local/state/bench/g18-round-i-tb21-7423f7fe2fa2 \
  --out $T18/ab-hn9-suite.json
SUITE_JSON=$T18/ab-hn9-suite.json bash $T18/ab-hn9-checkout.sh
bash ~/.local/state/bench/goal11-tools/launch-unit.sh g18-ab-hn9 CHECKOUT=/home/marcio/source/nycode-ab-hn9 \
  SUITE_JSON=$T18/ab-hn9-suite.json -- bash $T18/ab-hn9-run.sh
python3 $T18/hn9-ab-analyze.py --round-i ~/.local/state/bench/g18-round-i-tb21-7423f7fe2fa2 \
  --wt ~/source/nycode-bench-g18 --ab ~/.local/state/bench/g18-ab-hn9-<sha12> --head <PR_HEAD> --out <dir>
```

## Emendas

- 2026-12-22 02:24, depois da revisão (`lanes/review-hn9-prereg.md`: nenhum bloqueador, 2 achados graves, 6 menores) e
  antes do PR, de qualquer chamada paga e de qualquer dado do A/B. R, k, guarda, semente, veto e regra de adoção não
  mudaram. Mudou: a guarda do mecanismo passou a exigir 3 execuções com leitura certa por braço (antes, zero leituras
  passava); a suíte, o `jobs`, o `dataset`, os digests, a contagem de CPU do host e as ferramentas que decidem passaram
  a ser conferidos; a checagem de manipulação roda no Node 22; o texto lista o conjunto de 15, diz o que "alcançar" quer
  dizer, corrige os tempos do Tesseract (os antigos, 1,32 s e 0,22 s, vinham das execuções guardadas) e diz o que a
  regra aceita por acaso.
- 2026-12-22 11:06, depois da segunda revisão (`lanes/review-hn9-hn10-tools.md`: nenhum bloqueador nem grave), com o PR
  #664 aberto e a CI verde, antes de qualquer chamada paga e de qualquer dado do A/B. R, k, guarda, semente, veto, regra
  de adoção e previsões não mudaram. A conferência dos hashes das ferramentas passou a olhar só os lançamentos que
  chegaram a pagar, e inclui o `ratelimit.py`: antes, um lançamento que parasse cedo, sem gastar nada, bastava para
  recusar o A/B inteiro. O driver grava a carga da máquina no começo e no fim de cada tentativa
  (`attempts/attempt-N/load.txt`) e a análise a cita. O limite de carga continua 10: aqui o tempo de CPU é o que decide,
  e não há motivo para afrouxá-lo como na H-N10.
- 2026-12-22 23:46, antes de qualquer chamada paga e de qualquer dado deste A/B: **ele ganha duas formas de começar**
  (`wait-bench.sh`, 7 casos no `test_wait_bench.py`). A cada 5 minutos a espera olha uma de duas condições. Sem reserva,
  a regra registrada, com uma diferença: um gate, teste ou build só impede o começo se for deste repositório
  (`wait-own.sh`). Os das outras sessões do dono estão de pé quase o tempo todo (120 de 120 leituras em 12 min,
  `research/cycle31/other-vitest.out`) e já contam na carga, cujo limite não muda; com a regra antiga, este A/B não
  começaria nem com carga baixa. Se o dono reservar um dos dois blocos de 6 núcleos para o bench (`AllowedCPUs` em
  `user-1000.slice`), a carga média conta trabalho que não chega aos contêineres, e vale o que eles recebem: memória e
  swap como antes, nenhum outro bench, e duas sondas seguidas de seis contêineres de 1 CPU com a conta fixa em até 2,65
  s de CPU (2,38 a 2,50 s com a máquina folgada; 2,9 a 4,3 s carregada) e parede até 1,05 vez a CPU. Nada mais muda.
- 2026-12-23 00:50, antes de qualquer chamada paga e de qualquer dado deste A/B: **um lote só** (`BENCH_ONE_BATCH`, o
  mesmo ajuste do agendador da H-N13, com o sha256 das linhas fixado nas ferramentas). Sem ele o agendador espera, a
  cada repetição, a tarefa mais longa (30 min) com as outras vagas paradas: ~6,4 h de máquina, contra ~4,2 h num lote só
  (`research/cycle39/one-batch-hours.py`, 300 simulações com as durações guardadas). São as mesmas execuções, na mesma
  ordem e com o mesmo intercalamento dos braços; o que muda é que há sempre até 6 contêineres ao mesmo tempo, o limite
  de sempre. A parada por taxa de erro de infraestrutura passa a olhar uma vez, no fim; o teto de gasto e a sequência de
  erros continuam por execução. O checkout de medida foi refeito com a mesma cabeça do PR (`c8155b8819`) e a mesma
  suíte. O tempo que o lançamento reserva na vida do token passa de 5,0 para 4,4 h (3,9 h pela média das durações
  guardadas). Regra de adoção, k, vetos, semente e previsões não mudam.
- 2026-12-23 03:44, antes de qualquer chamada paga e de qualquer dado deste A/B: **defeito de lançamento corrigido.** O
  script exporta um ajuste do agendador do bench (o lote único) e depois chama a checagem de chaves de braço, que recusa
  todo nome `BENCH_` que não conhece: o lançamento sairia com 2 antes de qualquer custo. A checagem agora roda sem os
  nomes que o próprio script exportou, iguais nos dois braços, e continua recusando os outros (`test_ab_drivers.py`).
  Achado num ensaio do lançamento (`helpers/rehearse-copy.sh`). Nada do desenho muda.

- **2026-12-23 14:10, antes de qualquer chamada paga e de qualquer dado deste A/B: ele também pode começar com o
  processador dividido** (`SHARED_LIMIT_S=4.6` em `wait-bench.sh`, a regra que a H-N19 e a H-N11 já tinham). Revisão de
  bancada pendente; se ela recusar, esta emenda cai antes do lançamento.
  - O que mudou: a máquina reiniciou às 12:39 e a reserva de CPU acabou, como o dono queria. A regra registrada (carga
    de 15 minutos abaixo de 10) não se cumpre com as sessões dele: a carga ficou entre 26 e 77 nas 276 medidas de 22/12
    e entre 45 e 76 desde o reinício. Mantê-la é não medir.
  - **A rodada (ii) vai rodar nas mesmas condições** (emenda da regra de começo dela,
    `round-ii-prereg-amend-start.draft.md`). Medir este A/B num processador reservado diria quanto a mudança vale numa
    máquina que a rodada não terá.
  - O custo, dito antes: `extract-moves-from-video` roda contra o prazo. Com todo o tempo de ferramenta 2,14 vezes maior
    (o pior que a sonda aceita), as 2 aprovações guardadas dela se perderiam, e 1 das 12 da outra tarefa-alvo
    (`research/cycle43/slow-host.out`). O tratamento deixa o OCR umas 3 vezes mais rápido; num processador dividido ele
    continua mais rápido que o controle, mas pode não caber no prazo. O efeito medido tende a sair menor que o
    verdadeiro.
  - Os braços vão intercalados por tarefa e recebem o mesmo processador, então a adoção falsa não aumenta; o que pode
    aumentar é a rejeição de um efeito verdadeiro. A carga no começo e no fim de cada etapa paga vai no relato. Regra de
    adoção, k, semente, vetos e previsões não mudam: as previsões foram feitas para um processador inteiro, e um erro
    delas para menos conta como erro.
  - A regra é olhada a cada 60 s, e não a cada 300 (`POLL_S=60` na linha de lançamento): com as sessões do dono, a
    memória e as sondas mudam em segundos, e as condições são as mesmas.
- 2026-12-23 18:34, antes de qualquer chamada paga e de qualquer dado deste A/B: `JOBS` sobe de 6 para 10 contêineres ao
  mesmo tempo (`--jobs 10`, ritmo de token `HOURS_R=0,053` e `HOURS_GUARD=0,007`), a pedido do dono de 2026-12-23 18:13
  ("paralelize ao máximo"). Na rodada (i), os contêineres usaram menos de 1 GB de RAM e ~4 CPUs no total quando 6
  rodaram juntos. Os dois braços continuam intercalados, então a carga é a mesma para ambos. Tempo esperado
  (`research/cycle49/pack-ab.out`, 23,5 h de execuções): ~2,4 h com 10 (contra 3,9 h com 6 e 2,0 h com 12). Nada mais
  muda (k, semente, suíte, orçamento, regra de adoção, `BENCH_ONE_BATCH`, `SHARED_LIMIT_S`, `POLL_S`).
