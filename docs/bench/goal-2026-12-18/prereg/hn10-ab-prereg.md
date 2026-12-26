# Pré-registro: A/B da H-N10 (a queda escondida por um pipe), goal de 2026-12-17/18, ciclo 26

Fechado em 2026-12-22 às 11:06, com o PR #665 aberto e a CI dele verde, antes de qualquer chamada paga e de qualquer
dado do A/B; rascunho desde ~02:10 do mesmo dia. O desenho (R, k, guarda, veto, semente) é de 01:40 a 02:01, com o
código do PR ainda em curso; o que mudou depois está em "Emendas", no fim. Os dados da rodada (i) usados aqui (acerto,
custo e parede do braço `nycode` por tarefa do TB 2.1) e o histórico da tarefa-alvo já eram conhecidos. Análise, fontes
e previsão do ciclo: `research/cycle26/2026-12-22-ciclo-26-falha-escondida-por-pipe.md`. O sha256 deste arquivo e das
ferramentas vai para o `lanes/status.md`; o texto vai para `docs/bench/goal-2026-12-18/prereg/` no PR dos dados.

## O que muda

- PR da H-N10 (#665, branch `feat/bash-pipe-crash`, cabeça `4506c4539353032ee1fe078469c5ec03dfbed13b`, base
  `fc9b1febe4`): num comando do `bash` com um `|`, se um programa que não é o último do pipeline morre por um sinal de
  falha, o Nycode acrescenta uma linha ao stderr, uma vez por chamada:
  `[pipeline: command 1 of 2 was killed by SIGSEGV (status 139); reported once per call]`. O status da chamada, o `$?` e
  o `PIPESTATUS` não mudam. `NYCODE_BASH_PIPE_CRASH=0` desliga. Nada muda no pedido ao modelo: nem prompt, nem
  ferramenta, nem turno.
- Hipótese: o Bash não diz nada quando `./app | tail -5` cai antes do `tail`: a saída tem as últimas linhas e o status é
  0. O modelo conclui que o programa funciona e termina sem consertar. Com a linha, ele vê a queda no primeiro teste.
- Motivação, não evidência (a tarefa foi escolhida depois de ver os dados): nas 46 execuções guardadas do Nycode em
  `custom-memory-heap-crash` o primeiro teste foi `./release | tail -5` ou `-3`. Quando um comando seguinte mostrou a
  queda, 20 de 20 passaram; quando nenhum mostrou, 1 de 26. É 1 das 44 falhas do Nycode no TB da rodada (i).

## Desenho

- Checkout de medida: a cabeça do PR (`PR_HEAD`, constante nas ferramentas, gravada depois do envio; cabeça nova exige
  emenda) mais um commit local que só acrescenta a suíte `ab_hn10` (`ab-hn10-checkout.sh`, branch `diag/ab-hn10`, nunca
  enviado). As recusas são as da H-N6 (`hn6-ab-prereg.md`): checkout sujo, de outra cabeça ou com arquivo não
  rastreado; merge-base com o `origin/main` diferente do `BASE_SHA`; deltas de `packages/` e de `bench/` desde a rodada
  (i) diferentes das listas gravadas; braço de controle, chave, passagem da variável ao contêiner ou encenação do braço
  ausentes; chave de braço no ambiente do host (`round-ii-armenv.sh`); checagem de manipulação que falha.
- O que o A/B mede: a rodada (i) (código `7423f7fe2f`) mais os deltas gravados mais o PR. As constantes fora de R vêm da
  rodada (i), medidas sob os ajustes anteriores do harness: os números absolutos levam esse rótulo.
- Braços, no mesmo checkout, stage e bundle: `nycode` (tratamento, ligado pelo padrão do PR) e `nycode-pipe-crash-off`
  (controle, `NYCODE_BASH_PIPE_CRASH=0`, o comportamento do `main`).
- Suíte `ab_hn10` (`hn10-suite.py`, determinística): R = {`custom-memory-heap-crash`} mais 5 tarefas de guarda. Três são
  as outras tarefas em que a varredura das execuções guardadas achou uma queda escondida, isto é, onde a linha pode
  aparecer: `write-compressor`, `vulnerable-secret` e `gpt2-codegolf`. Duas saem de `random.Random(20261225).sample` de
  um conjunto de 33: as tarefas em que toda execução do `nycode` na rodada (i) tem um comando que recebe o código novo,
  com 4 de 4, mediana de `wall_s` ≤ 600 s e taxa agregada ≥ 0,9 nas linhas guardadas, fora R e as três. "Recebe o código
  novo" é o teste do `hn10-suite.py`: o texto tem um `|` que não é `||` e não tem `set -x`, `xtrace` nem armadilha
  `DEBUG`. O código entregue também dispensa `set -v`; nenhuma das 2.200 chamadas de `bash` da rodada (i) usa isso num
  comando com pipe, e o conjunto é o mesmo. O conjunto: `adaptive-rejection-sampler`, `build-pmars`, `circuit-fibsqrt`,
  `cobol-modernization`, `count-dataset-tokens`, `extract-elf`, `financial-document-processor`,
  `fix-code-vulnerability`, `fix-git`, `fix-ocaml-gc`, `gcode-to-text`, `git-leak-recovery`, `headless-terminal`,
  `hf-model-inference`, `kv-store-grpc`, `largest-eigenval`, `log-summary-date-ranges`, `mailman`,
  `make-mips-interpreter`, `merge-diff-arc-agi-task`, `overfull-hbox`, `password-recovery`, `path-tracing`,
  `path-tracing-reverse`, `polyglot-rust-c`, `pypi-server`, `pytorch-model-cli`, `regex-log`, `sanitize-git-repo`,
  `sparql-university`, `sqlite-db-truncate`, `sqlite-with-gcov`, `winning-avg-corewars`. Sorteio (semente fixada antes
  de ver o resultado, sem segundo sorteio): `extract-elf` e `pypi-server`. Os critérios e a semente foram escritos pela
  primeira vez no próprio script, salvo às 02:00:04, seis segundos antes do único sorteio (02:00:10); o hash dele só
  entrou no `status.md` às 02:19. O script não lê dado nenhum do A/B. O arquivo do sorteio é `ab-hn10-suite.json`,
  sha256 `e8253efc117d91e6…`, feito por `hn10-suite.py` `1c0df27c7ae3d2a5…`; as ferramentas recusam outro. Digests e
  estratos copiados do manifesto `sota_tb21`; `n_official` = 6.
- Execução: `sota run --suite ab_hn10 --arms nycode,nycode-pipe-crash-off --model claude-sonnet-5-5 --effort medium
  --k 20 --jobs 6 --no-early-stop --no-nycode-cache`, braços intercalados por tarefa pelo orquestrador, modo de
  verificador da rodada (i), camada do dono congelada (overlay `4e2b061ce284eb72`), contas do bench fora do pool da
  sessão, token pelo `fresh-token.sh`, espera pelo `wait-quiet.sh` com limite de carga 20 (emendas de 22/12),
  inibidor de suspensão, `sota audit` com `SCORE_INTEGRITY: PASS`, arquivo durável no fim (`archive-round.sh`). Unidade:
  `g18-ab-hn10`. `--jobs 6` é o das rodadas (i) e (ii).
- Linhas de infraestrutura e de limite seguem a regra da rodada (i) (`round-i-resume.py`): saem e a célula roda de novo,
  no máximo 6 tentativas.
- Checagem de manipulação, antes de qualquer custo (`hn10-manip-check.sh`, sem tokens): o bundle de medida roda contra o
  servidor falso local (`probe/run-probe2.sh`), com o Node 22.24.0 (os contêineres instalam o Node 22; o host tem o 24)
  e um passo de `bash`: `sh -c 'ulimit -c 0; echo out; kill -SEGV $$' | tail -1`. O primeiro pedido dos dois braços tem
  de ser igual; o resultado da ferramenta tem de trazer a linha `out` nos dois e a linha da nota (texto acima) só no
  tratamento. Falhou: o A/B não roda.

## Estatística

- Leitura primária: o agregado do TB 2.1 da rodada (i) (braço `nycode`, 81 tarefas, leitura registrada com todas as
  execuções) com a tarefa de R trocada pelo A/B. Para cada braço: acerto = (soma das taxas da rodada (i) nas 80 tarefas
  fora de R + a taxa do braço em R) / 81; custo = (soma do custo médio por execução nas mesmas 80 + o custo médio do
  braço em R) / 81; US$/acerto = custo / acerto. Constantes, na pontuação da leitura registrada (timeout do agente conta
  como falha): soma das taxas 69,000; soma dos custos médios US$ 6,961.
- As tarefas de guarda não entram no agregado; entram só na regra de veto.
- Bootstrap: 20.000 reamostras, semente 20261225: em cada uma, as 20 execuções de cada braço em R são reamostradas com
  reposição (acerto e custo de uma execução andam juntos). P(Δ > 0) conta melhoras estritas; IC90 pelos percentis 5 e
  95.
- Veto de guarda: aprovações do tratamento nas 5 tarefas de guarda ≤ aprovações do controle − 4 (de 100 cada).
- Fonte única do código medido: o `ab-hn10-run.sh` (`PR_HEAD`, `BASE_SHA`, `EXPECTED_PKG_DELTA`,
  `EXPECTED_BENCH_DELTA`), lida pela análise como na H-N6.
- Guardas de NÃO MEDIDO (`hn10-ab-analyze.py`, exit 2): as da H-N6 (cabeça, braços, modelo, esforço, suíte, k, overlay,
  rede, verificador, prazo, `not_verified`, auditoria, linha fora da suíte, reaproveitada, repetida, de infraestrutura
  ou sem custo, base da rodada (i), `--wt`), mais uma do mecanismo, nas saídas de `bash` das 40 execuções de R: a linha
  da nota em qualquer execução do controle, ou em menos de 10 das 20 do tratamento, quer dizer que o A/B não comparou o
  que diz comparar. A falta da nota no controle só é prova onde a saída pôde ser lida: cada braço precisa de ao menos 18
  das 20 execuções de R com um `pi.txt` legível que tenha uma chamada de `bash` com saída; com menos, NÃO MEDIDO. Se a
  nota faltar porque o modelo passou a rodar o programa que cai sem pipe em mais de 10 das 20 execuções do tratamento, o
  resultado também é NÃO MEDIDO: não é adoção e gasta uma das 2 rodadas de correção.
- Também recusam: suíte com outro sha256; `jobs` diferente de 6; `dataset` ou digest de imagem diferente do da rodada
  (i); ferramenta que decide (`ab-hn10-run.sh`, `hn10-ab-analyze.py`, `round-i-analyze.py`, `round-i-resume.py`,
  `ratelimit.py`, `transcript.py`) alterada depois de um lançamento que chegou a pagar (um que parou antes da primeira
  tentativa não decide nada).

## Regra de adoção

- ADOTA quando P(Δ acerto > 0) ≥ 0,80, a razão pontual de US$/acerto (tratamento / controle) ≤ 1,25 e o veto de guarda
  não dispara (caminho A do goal com a emenda do dono de 2026-12-21, "Acerto First e Custo Second", ADR-0060). Senão
  NÃO ADOTA.
- ADOTA: o PR segue para `bench-pr` oficial sem waiver, a regra do custo somado do ciclo 22 (linha própria da H-N10 em
  `CASES`), a do prefixo do ciclo 21 (adição prevista: 0) e merge com CI verde. NÃO ADOTA: registro e fechamento do PR
  (no máximo 2 rodadas de correção, cada uma com emenda antes dos dados).

## Poder

`hn10-power.py <repo>` (exato: binomial na tarefa de R e a distribuição exata do bootstrap; só a condição de acerto),
P(ADOTA) por k:

| Caso | Controle | Tratamento | k = 12 | k = 16 | k = 20 | k = 24 |
|---|---|---|---|---|---|---|
| previsto (46 execuções guardadas) | 0,46 | 0,95 | 0,978 | 0,993 | 0,998 | 1,000 |
| controle melhor | 0,60 | 0,95 | 0,904 | 0,934 | 0,972 | 0,988 |
| controle como na rodada (i) | 0,75 | 0,95 | 0,679 | 0,694 | 0,778 | 0,844 |
| idem, tratamento sem falha | 0,75 | 1,00 | 0,842 | 0,937 | 0,976 | 0,991 |
| conservador | 0,46 | 0,70 | 0,580 | 0,700 | 0,699 | 0,762 |
| sem efeito | 0,46 | 0,46 | 0,153 | 0,188 | 0,141 | 0,155 |
| dano | 0,46 | 0,30 | 0,033 | 0,033 | 0,021 | 0,015 |

O k = 20 é o menor da tabela com P(ADOTA) ≥ 0,75 quando o controle repete a rodada (i). As 16 execuções dessa tarefa no
A/B da H-N8, que estava na fila quando este texto foi escrito, só atualizam a taxa de base e esta seção, em linha
datada: não mudam R, k nem a regra.

Leitura honesta da tabela: um A/B deste tamanho adota 14% das vezes uma mudança sem efeito (17% com o controle em 0,75),
porque a regra pede P ≥ 0,80 e não 0,95. O `bench-pr` e a rodada (ii) são as barreiras seguintes.

Veto (`hn10-veto.py <repo>`, exato), em duas leituras das taxas de falha guardadas do Nycode:

| Leitura | Execuções por tarefa | Veto falso | Uma tarefa cai a 0,5 | Uma cai a 0,7 | P(ADOTA) previsto / rodada (i) |
|---|---|---|---|---|---|
| principal: goals de 2026-12-11 e 2026-12-17 | 42 a 70 | 0,077 | 0,907 a 0,973 | 0,492 a 0,770 | ~0,92 / ~0,72 |
| as linhas que o sorteio agrega, com a versão 2.1.0 | 16 | 0,182 | 0,722 a 0,911 | 0,342 a 0,671 | ~0,82 / ~0,64 |

Na primeira, `gpt2-codegolf` passa 37 de 42 e as outras quatro passam todas; na segunda, `gpt2-codegolf` passa 13 de 16
e `vulnerable-secret` 14 de 16. A primeira é a principal porque tem mais execuções e porque as duas falhas de
`vulnerable-secret` na segunda são recusas da API na versão 2.1.0 (panorama de 2026-12-08), que o `main` de hoje trata.

Condição de custo: com custo igual por execução a razão de US$/acerto do agregado é 0,993 no caso previsto; ela só
passaria de 1,25 se o custo de R no tratamento fosse ~44x o do controle (US$ 0,042 por execução, rodada (i)) ou ~37x
(US$ 0,050). A análise calcula esse fator com os dados do próprio A/B e o escreve no resultado. O custo não é testado em
R nem na guarda, então o resultado traz as mesmas saídas descritivas da H-N6 (US$/acerto só de R com IC90; custo médio
por execução na guarda).

Tempo e custo: na rodada (i) uma execução destas tarefas, do começo ao fim do verificador, levou 48 a 270 s (média 88 s)
e custou US$ 0,014 a 0,226. As 240 execuções somam ~US$ 16 e ~1 h com `--jobs 6`.

## Desfechos

- Primário: a decisão acima.
- Secundários (descritivos, não decidem): taxa em R por braço com o IC90 da diferença; execuções de cada braço em que o
  modelo viu a queda por outro caminho (`Segmentation fault`, `SIGSEGV` ou o status 139 numa saída de `bash`, fora a
  nota) e o acerto com e sem isso; custo médio, parede mediana e timeouts por braço em R; execuções com a nota por
  tarefa de guarda, com o acerto delas; aprovações e custo por tarefa de guarda; carga da máquina (1, 5 e 15 min) no
  começo e no fim de cada tentativa.
- Relato: PR, `goal-2026-12-18.md` e qualquer texto do README citam a taxa da tarefa (x de 20 por braço) com o IC90 da
  diferença e dizem que ADOTA é decisão de gate sobre 1 tarefa de 81, não ganho geral. Se o IC90 do Δ agregado tocar
  zero, o texto diz "não mostrado", não "ganho". O agregado híbrido (80 tarefas constantes + R medido) nunca é citado
  como resultado do TB.

## Previsão (escrita antes dos dados)

- R: controle 9 a 17 de 20; tratamento 17 a 20 de 20.
- Nota: em 18 a 20 das 20 execuções do tratamento, na primeira ou na segunda chamada que roda `./release`; nenhuma no
  controle.
- Custo por execução em R: 1,0x a 1,4x o do controle, porque uma execução que conserta gasta mais (em 18 guardadas,
  US$ 0,054 nas 11 que passam e US$ 0,044 nas 7 que falham). Agregado: 1,000x a 1,002x por execução.
- Guarda: diferença de −3 a +3 aprovações em 100; o veto não dispara; a nota aparece em 0 a 10 das 60 execuções das três
  tarefas em que ela é possível e em nenhuma das duas sorteadas.
- Decisão prevista: ADOTA.
- O que mostraria que a ideia está errada: o modelo lê a nota e termina sem consertar; ou o `main` de hoje já vê a queda
  sozinho em 9 de 10 execuções, e então não há o que ganhar.

## Desvios previstos

- Os da H-N6 valem aqui: execução refeita por infraestrutura ou limite; suspensão, troca de token ou outro bench no meio
  (retoma no mesmo `OUT`); cabeça do PR que muda antes do A/B (emenda); preços regenerados pelo build.
- O efeito fora de R e da guarda fica suposto nulo. O código novo roda em todo comando com pipe (54% das chamadas de
  `bash` guardadas): as outras tarefas só são vistas pelo `bench-pr` do PR e pela rodada (ii).
- Este A/B não decide o critério final do goal.

## Comandos

```bash
# constantes gravadas por helpers/fill-ab-consts.py em 2026-12-22 às 10:58, depois do envio do PR #665
T18=~/.local/state/bench/goal18-tools
python3 $T18/hn10-suite.py --repo <checkout> --round-i ~/.local/state/bench/g18-round-i-tb21-7423f7fe2fa2 \
  --out $T18/ab-hn10-suite.json
SUITE_JSON=$T18/ab-hn10-suite.json bash $T18/ab-hn10-checkout.sh
bash ~/.local/state/bench/goal11-tools/launch-unit.sh g18-ab-hn10 CHECKOUT=/home/marcio/source/nycode-ab-hn10 \
  SUITE_JSON=$T18/ab-hn10-suite.json -- bash $T18/ab-hn10-run.sh
python3 $T18/hn10-ab-analyze.py --round-i ~/.local/state/bench/g18-round-i-tb21-7423f7fe2fa2 \
  --wt ~/source/nycode-bench-g18 --ab ~/.local/state/bench/g18-ab-hn10-<sha12> --head <PR_HEAD> --out <dir>
```

## Emendas

- 2026-12-22 02:36, depois da revisão do código (`lanes/review-hn10-code.md`) e da revisão do pré-registro irmão
  (`lanes/review-hn9-prereg.md`, cujas ferramentas são o molde destas), antes do PR, de qualquer chamada paga e de
  qualquer dado do A/B. R, k, guarda, semente, veto e regra de adoção não mudaram. Mudou: a guarda do mecanismo passou a
  exigir 18 de 20 execuções legíveis por braço; a suíte, o `jobs`, o `dataset`, os digests e as ferramentas que decidem
  passaram a ser conferidos; a checagem de manipulação roda no Node 22 e o comando dela não deixa arquivo de núcleo
  (`ulimit -c 0`); o texto lista o conjunto de 33 e os sha256 do sorteio, diz o que a regra aceita por acaso, troca o
  "~45x" pelos valores calculados e corrige a frase que dizia que o A/B da H-N8 já corria (ele esperava máquina quieta).
- 2026-12-22 06:18, antes do PR, de qualquer chamada paga e de qualquer dado do A/B. Mudou só a regra de carga para
  começar uma tentativa: o `ab-hn10-run.sh` exporta `MAX_LOAD15=30` para o `wait-quiet.sh`, no lugar do padrão 10. As
  outras condições dele ficam: 9 GiB de memória livre, swap até 81% e nenhum outro bench, gate, teste ou build correndo.
  O motivo é prático: a máquina é a de trabalho do dono, a carga de 15 minutos ficou entre 17 e 29 da 01:00 às 06:00
  deste dia (`sar`), e o A/B da H-N8, lançado às 00:24, ainda não tinha começado. Por que a comparação continua
  válida: os braços são intercalados por tarefa, então a carga pesa nos dois; e nenhuma das seis tarefas depende do
  relógio. Nas três rodadas guardadas que correram sem controle de carga, nenhuma das 216 execuções destas tarefas
  foi cortada pelo tempo, contra 139 das 2.916 do TB inteiro (`research/cycle27/load-effect.out`). O que pode mudar é
  a parede, aqui só descritiva, e a taxa absoluta de R: 13 de 36 nessas rodadas e 8 de 10 nas quietas, com versões
  diferentes do Nycode, o que não permite atribuir a diferença à carga. O log grava a carga no começo de cada
  tentativa e o resultado a cita. R, k, guarda, semente, veto, regra de adoção e previsões não mudaram.
- 2026-12-22 11:06, depois da revisão das ferramentas e deste texto (`lanes/review-hn9-hn10-tools.md`: nenhum bloqueador
  nem grave, 4 menores), com o PR #665 aberto e a CI verde, antes de qualquer chamada paga e de qualquer dado do A/B. R,
  k, guarda, semente, veto, regra de adoção e previsões não mudaram.
  - **Limite de carga: 20, no lugar de 30.** A emenda das 06:18 não media a carga: as 216 execuções que ela cita foram
    escolhidas por não ter havido controle, não pela carga que houve. Medi com o `sysstat`
    (`research/cycle27/load-measured.out`): 2.066 das 3.578 execuções guardadas do Nycode têm a carga registrada.
    Comparando a mesma tarefa na mesma rodada, carga de 12 a 24 contra abaixo de 12 muda o acerto em −0,7 ponto (erro
    padrão 2,0; 267 pares); carga de 24 ou mais contra abaixo de 24, em −7,5 pontos (erro padrão 2,7; 168 pares). A
    máquina tem 24 threads: abaixo disso não vi perda; dali para cima, sim.
  - **Correção da frase "nenhuma das seis tarefas depende do relógio".** Todas têm prazo; o que os dados mostram é
    folga. Com carga abaixo de 24, nenhuma execução das seis foi cortada; o agente levou no máximo 283 s
    (`gpt2-codegolf`; prazo de 900 s, e de 1.800 s em R) e o verificador, 21 s em R (que tem limites internos de 10 e
    30 s) e 57 s em `gpt2-codegolf` (limite interno de 90 s). Entre 24 e 36, o agente de `gpt2-codegolf` chegou a 614 s.
  - **Contra a emenda:** a tarefa de R passou 11 de 16 com carga abaixo de 12 e 4 de 10 entre 12 e 24. As versões do
    Nycode são outras e a diferença cabe no acaso (Fisher, p = 0,23), mas ela pode existir. Como os braços são
    intercalados, ela não favorece nenhum deles; tira poder, porque baixa a taxa dos dois.
  - O limite vale para o começo de cada tentativa, e a carga pode subir depois. O driver grava a carga no começo e no
    fim de cada tentativa (`attempts/attempt-N/load.txt`) e a análise a cita; a emenda das 06:18 prometia isso sem que
    a análise o fizesse.
  - **Ferramentas que decidem:** a conferência dos hashes passou a olhar só os lançamentos que chegaram a pagar, e
    inclui o `ratelimit.py`. Antes, um lançamento que parasse cedo, sem gastar nada, bastava para recusar o A/B
    inteiro.
  - **Texto:** a abertura diz a hora em que o desenho foi fixado (o rascunho dizia 01:40; `hn10-power.py` é de 01:44,
    `hn10-suite.py` de 02:00:04 e `hn10-veto.py` de 02:00:55); o item da suíte diz quando a semente foi escrita; o do
    mecanismo diz o que acontece se o modelo largar o pipe; o veto ganhou a segunda leitura.
- 2026-12-22 23:46, antes de qualquer chamada paga e de qualquer dado deste A/B: **ele ganha duas formas de começar**
  (`wait-bench.sh`, 7 casos no `test_wait_bench.py`). A cada 5 minutos a espera olha uma de duas condições. Sem reserva,
  a regra registrada, com uma diferença: um gate, teste ou build só impede o começo se for deste repositório
  (`wait-own.sh`). Os das outras sessões do dono estão de pé quase o tempo todo (120 de 120 leituras em 12 min,
  `research/cycle31/other-vitest.out`) e já contam na carga, cujo limite não muda; com a regra antiga, este A/B não
  começaria nem com carga baixa. Se o dono reservar um dos dois blocos de 6 núcleos para o bench (`AllowedCPUs` em
  `user-1000.slice`), a carga média conta trabalho que não chega aos contêineres, e vale o que eles recebem: memória e
  swap como antes, nenhum outro bench, e duas sondas seguidas de seis contêineres de 1 CPU com a conta fixa em até 2,65
  s de CPU (2,38 a 2,50 s com a máquina folgada; 2,9 a 4,3 s carregada) e parede até 1,05 vez a CPU. Nada mais muda.
