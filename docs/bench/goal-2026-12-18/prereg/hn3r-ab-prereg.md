# Pré-registro: A/B da H-N3r (regra de teste de regressão, v3 de 2026-12-18), goal de 2026-12-17/18, ciclo 17

RASCUNHO de 2026-12-21 ~17:50, revisto às ~18:10 pela revisão de bench do mesmo dia (achados 1 a 7 e o nit), antes
de qualquer dado deste A/B, antes do porte para o `main` e antes do PR. Fecha com emenda datada quando o PR existir
(cabeça, base, deltas e ferramentas gravados) e antes de qualquer dado. Análise e previsão do ciclo:
`research/cycle17/2026-12-21-ciclo-17-internas-h-n3r.md` (escrita antes deste arquivo). Os dados já conhecidos:
rodada (i) (`docs/bench/goal-2026-12-18.md`) e as três triagens S9 da H-N3 de 2026-12-18 (vistas antes da emenda do
dono de 2026-12-21; entram só como priori, na previsão e no poder, nunca na regra de decisão). Regra de adoção com a
emenda ("Acerto First e Custo Second", ADR-0060).

## O que muda

- PR da H-N3r (branch `feat/headless-regression-test-r`, sobre o `main` da hora do porte): chave
  `harness.headless.regressionTest`, padrão ligado; `NYCODE_HEADLESS_REGRESSION_TEST=0` devolve o pedido do `main` byte
  a byte. Na sessão headless de topo (contrato do piso e, com a paridade, as linhas do contrato), entra a linha v3 do
  commit `ec6a675456` sem mudança de texto: "- When the task asks you to fix a failing test or a reported bug in a
  project that has its own tests, also add a new test for that bug that fails without your fix and passes with it (the
  failing test you were given does not count); skip it only if the task forbids changing other files." Sessões com UI
  e subagentes não mudam.
- Não é uma terceira correção da H-N3: o texto é o da correção 2; muda só a regra de adoção que o julga (a emenda).
- Risco de ajuste, dito sem rodeio: a v3 foi ajustada duas vezes contra a tarefa que a motivou e contra o próprio
  teste oculto dela (o parêntese "the failing test you were given does not count" entrou depois de uma falha nessa
  tarefa; pré-registro da correção 2, `diag/h-n3-c2-prereg.md`). O ganho em R é em parte construído; a generalização
  só a rodada (ii) e as guardas medem.

## Desenho (o das ferramentas da H-N8, trocados braço, chave, R e suíte do TB)

- Checkout de medida: a cabeça do PR (`PR_HEAD`) mais um commit local só com a suíte `ab_hn3r_tb` (branch
  `diag/ab-hn3r`, nunca enviado); as mesmas recusas antes de qualquer custo que o `ab-hn8-run.sh` faz (checkout limpo,
  merge-base = `BASE_SHA`, deltas de `packages/` e `bench/` desde a rodada (i) iguais aos gravados, braço, chave,
  `_ARM_ENV` e encenação presentes, padrão ligado em `settings-defaults.ts`, nenhuma chave de braço no ambiente do host,
  checagem de manipulação `MANIP OK`).
- Braços, mesmo checkout, stage e bundle: `nycode` (tratamento, regra ligada pelo padrão do PR) e
  `nycode-regression-off` (controle, `NYCODE_HEADLESS_REGRESSION_TEST=0`).
- Caminho da variável do braço até o agente (leitura estática da revisão de bench; a checagem de manipulação cobre só o
  caminho do bundle): `bench/run.py` (~l. 643) faz `os.environ.update` com o `env` do braço; s1-sec:
  `bench/runners.py` (~l. 145) monta o ambiente a partir de `os.environ | env` e o runner de evals usa
  `dict(os.environ, …)`; s4, s5, s8, s9 e s11: `bench/runners.py` (~l. 700) usa `{**os.environ, **env}`; nenhum
  `env -i`, `--unsetenv` ou `clearenv` em `bench/` nem no runner de evals; `bench/arms/nycode` faz `exec` com o ambiente
  herdado. Parte B: pelo `_ARM_ENV` do agente do Harbor, conferido pelas ferramentas.
- Checagem de manipulação (servidor falso, sem tokens): o prompt de sistema do primeiro pedido do tratamento tem a
  linha v3 exatamente uma vez; o do controle não tem; tirando a linha e uma quebra de linha vizinha, os dois são
  iguais; o resto dos dois pedidos é igual.
- Parte A, internas: as 50 tarefas da rodada (i), os dois braços intercalados (ordem e sementes como na H-N8, semente
  nova 20261224). R = {`s9/beh-short-contract`} com k = 10 por braço; as outras 49 com k = 3 por braço (157 execuções
  por braço).
- Portão depois da parte A (antes de qualquer custo do TB): as condições 1 a 3 abaixo. Se alguma falha, a decisão já
  é NÃO ADOTA e a parte B não roda (não muda a decisão). O `ab-hn3r-run.sh` grava `PART_A_STOP` no diretório de saída,
  arquiva e sai com código 7 (distinto do 0 de um A/B completo). A unidade roda com `--collect`, então o estado final
  dela pode não guardar o 7: a parada se lê no log da unidade (linha `PART_A_STOP`) e no marcador. Um marcador de uma
  parada anterior do mesmo diretório é renomeado (`PART_A_STOP.superseded-<época>`) quando o portão passa.
- Forma do `bench-pr`, só descritiva (não decide): as definições de `bench/stats.py` (`_per_task`: média por tarefa
  do custo e dos turnos positivos; `_ratio`: razão por tarefa e mediana sobre as tarefas), nas 30 tarefas do tier `pr`
  que a parte A roda (s4 e s5, 22, mais as 8 `sec-*` de s1). É um substituto, não o `bench-pr` oficial: o controle é o
  `main` da hora (o oficial compara com a base congelada `baseline-main`, k = 12), k = 3, e faltam as 8 `out-*` de s1 e
  as 4 de s2. A guarda de custo e turnos é o `bench-pr` oficial depois do ADOTA.
- Parte B, TB 2.1, só se o portão passa: suíte `ab_hn3r_tb` = as 11 tarefas do D2 (as da parte B da H-N8) mais as 6
  cujo pedido fala em consertar (`research/cycle17/tb-fix-prompts.py`, fora a já incluída `custom-memory-heap-crash`):
  `db-wal-recovery`, `fix-code-vulnerability`, `fix-ocaml-gc`, `llm-inference-batching-scheduler`,
  `modernize-scientific-stack`, `prove-plus-comm`. k = 8 por braço (136 execuções por braço; 48 nas 6 de conserto),
  `--jobs 6`. O arquivo é `ab-hn3r-suite.json`, sha256
  `4becb058d0d8e34e67b23cb4a90962a18c0a1b3fb5d76f5270d381ebf99b97df`; as ferramentas recusam outro.
- Comum às duas partes: o mesmo da H-N8 (camada do dono congelada, sem MCP, contas do bench fora do pool, token pelo
  `fresh-token.sh`, máquina quieta, inibidor de suspensão, `sota audit` com `SCORE_INTEGRITY: PASS` na parte B, arquivo
  durável no fim, `bench-pr.timer` parado, unidade `launch-unit.sh g18-ab-hn3r`).

## Estatística

- Pontuação, bootstrap (20.000 reamostras, semente 20261224, IC90 pelos percentis 5 e 95, P conta melhoras estritas),
  agregado interno com só R variando e guardas de NÃO MEDIDO: os da H-N8, mais os da emenda de 2026-12-22 no fim
  (suíte, ferramentas e mecanismo). Constante da rodada (i): soma das taxas do
  braço `nycode` nas 49 tarefas fora de R = 46 + 2/3 (140 aprovações; `beh-short-contract` 0 de 3).
- Veto interno: aprovações do tratamento nas 49 tarefas fora de R ≤ aprovações do controle − 5 (de 147 cada). A margem
  é 5, não a 4 da H-N8: aqui o veto falso com 4 seria 0,07 a 0,17 (as tarefas com taxa intermediária pesam), e com 5
  fica em 0,03 a 0,11 (seção Poder).
- Veto do TB: aprovações do tratamento na parte B ≤ aprovações do controle − 13 (ceil(0,09 × 136)).
- Veto do TB nas 6 de conserto: aprovações do tratamento nelas ≤ aprovações do controle − 5 (de 48 cada).
- Tolerância, dita sem rodeio: até 4 de 147 aprovações perdidas fora de R passam (o veto dispara em 5); até 12 de 136
  no TB e até 4 de 48 nas 6 de conserto. Um ADOTA pode conviver com um Δ das 50 tarefas perto de zero.
- A parte B não guarda sozinha o custo das 6 tarefas de conserto: só a razão do custo do TB inteiro decide; a razão nas
  6 e nas outras 11 sai como descritiva.

## Regra de adoção

- Condições: (1) P(Δ acerto interno > 0, só R varia) ≥ 0,80; (2) razão pontual de US$/acerto interno ≤ 1,25; (3) o veto
  interno não dispara; (4) razão pontual de custo por execução do TB ≤ 1,25; (5) razão pontual de US$/acerto do TB ≤
  1,25; (6) o veto do TB não dispara; (7) o veto do TB nas 6 de conserto não dispara. ADOTA quando as sete valem; senão
  NÃO ADOTA, com as condições que falharam, e o PR fecha (sem correção possível).
- A regra do goal é (1) e (2); as condições 3 a 7 só tornam o NÃO ADOTA mais provável (conservadoras, como na H-N8).
  Isso pesa mais aqui porque um NÃO ADOTA encerra a H-N3.
- ADOTA: revisão de código, `bench-pr` oficial sem waiver (limite 1,25 da ADR-0060) e merge com CI verde.

## Poder

Exploratório, sem decidir nada (`research/cycle17/hn3r-cond-power.py` `a40556707ecc0ce7`, saída `.out`
`ff117b799af7a651`; `hn3r-tbk-power.py`, saída `.out` `c76dbc090ffa4468`; taxas da rodada (i) somadas nos três braços
quando não dito outro).

- Condição 1 (10 execuções por braço): sem efeito, passa com 0 (taxa 0), 0,134 (0,1), 0,156 (0,2) e 0,126 (0,3): é a
  adoção falsa que a regra P ≥ 0,80 do goal admite. Com efeito: 0 → 0,3 passa com 0,838; 0 → 0,5 com 0,984; 0,1 → 0,5
  com 0,856; 0,2 → 0,8 com 0,968; de 0,1 ou mais para 0,8 ou mais, ≥ 0,99. A previsão (0 a 0,1 → 0,8 a 1,0) dá ≥ 0,99.
  A condição é quase trivial: 2 de 10 contra 0 de 10 já passa (P ≈ 0,89).
- Veto interno (k = 3; taxas da rodada (i) entre q e 1 − q, somadas nos três braços ou só as do `nycode`): sem efeito,
  dispara com 0,030 a 0,068 (q = 0,01) e 0,096 a 0,112 (q = 0,03) na margem 5, contra 0,070 a 0,114 e 0,147 a 0,170 na
  margem 4 e 0,009 a 0,071 na margem 6. Uma queda uniforme de 2 pp dispara com 0,28 a 0,33 e uma de 5 pp com 0,73 a
  0,80 na margem 5 (0,80 a 0,86 na margem 4). Com as taxas encolhidas de Jeffreys (9 de 9 vira 0,95, pessimista), o
  veto falso na margem 4 seria 0,208.
- Veto do TB inteiro (k = 8): sem efeito no acerto dispara com 0,013 a 0,018; com fator de custo 1,2 a condição 4 ou 5
  reprova em 0,32 a 0,40 das rodadas (`hn3r-tbk-power.out`).
- Veto nas 6 de conserto (taxas 0,885 a 0,962): sem efeito dispara com 0,013; queda de 10, 20 e 30 pp nas 6 dispara com
  0,549, 0,939 e 0,996 (`hn3r-cond-power.out`, seção 3).
- Custo e tempo: parte A ~US$ 16 sem fator de custo (US$ 18 a 20 com ×1,15 a ×1,30) e ~0,7 a 1,1 h com `--jobs 3`;
  parte B ~US$ 13 e ~2,3 h com `--jobs 6` (`research/cycle27/ab-hours.py`: P10 a P90 de 2,2 a 2,4 h; o `sota run`
  espera a última execução de uma repetição para começar a seguinte).

## Desfechos

- Primário: a decisão acima, com o Δ medido nas 50 tarefas e seu IC90 impressos junto na tabela primária.
- Secundários (descritivos, não decidem): taxa de `beh-short-contract` por braço com o IC90 da diferença; quantas
  execuções dela passam no teste oculto `test_regression_test_catches_the_bug` (contagem aproximada pela saída do
  pytest); Δ fora de R e no TB com IC90; a forma do `bench-pr` acima; custo e turnos por execução por grupo e por braço;
  aprovações e custo por tarefa no TB, as 6 de conserto à parte.
- Relato: PR, `goal-2026-12-18.md` e qualquer texto do README citam a taxa de R (x de 10 por braço) com o IC90 da
  diferença e dizem que ADOTA é decisão de gate sobre "1 tarefa de 50 mais guardas", não ganho geral, e que a regra foi
  ajustada contra essa tarefa. Se o IC90 do Δ medido nas 50 tarefas tocar zero, o texto diz "não mostrado", não
  "ganho". O TB desta parte B é "sem sinal de dano em 17 tarefas com folga" só se ela rodou e nenhum veto do TB
  disparou; se não rodou, "não medida". A guarda real de custo e turnos é o `bench-pr` oficial. Os números absolutos
  levam o rótulo da base (rodada (i) sob os ajustes anteriores do harness).

## Previsão (escrita antes dos dados; a da nota do ciclo 17)

- `beh-short-contract`: controle 0 a 1 de 10; tratamento 8 a 10 de 10.
- Fora de R: Δ de −2 a +2 aprovações em 147; o veto não dispara; custo por execução nas internas ×1,15 a ×1,30.
- Forma do `bench-pr` (substituto, 30 tarefas): turnos ×1,00 a ×1,25, custo ×1,10 a ×1,30.
- TB (parte B, se rodar): acerto sem mudança detectável; custo por execução ×1,05 a ×1,25; mais turnos nas 6 tarefas
  de conserto.
- Decisão prevista: ADOTA provável no A/B; o risco principal passa a ser o `bench-pr` oficial pelo custo ou pelos
  turnos, depois do ADOTA.

## Desvios previstos

- Os da H-N8 (infraestrutura, suspensão, token, cabeça nova por emenda antes dos dados, preços regenerados).
- O `main` muda entre o porte e o A/B (merges da H-N6, H-N8 ou H-N1'): o PR é refeito sobre o `main` novo e o
  `BASE_SHA` vai por emenda antes dos dados; o controle é sempre o `main` da hora.
- Este A/B não decide o critério final: mesmo 10 de 10 em `beh-short-contract` leva o acerto interno do Nycode na
  rodada (i) de 140 para cerca de 143 de 150 (CC 143), e a rodada (ii) é que mede.

## Emendas

- 2026-12-22 13:21, antes do PR, de qualquer chamada paga e de qualquer dado deste A/B. A regra de adoção, R, k, as
  tarefas, os vetos e a semente não mudaram.
  - **Guardas novas** (`hn3r-ab-guards.py`), pelos achados que a revisão de bancada fez nas ferramentas da H-N9, irmãs
    destas. NÃO MEDIDO quando: a suíte da parte B não é a registrada, ou a rodada usou outro `dataset`, outras imagens
    ou outro `--jobs`; uma ferramenta que decide mudou depois de um lançamento que chegou a pagar; ou falta o mecanismo.
  - **Mecanismo:** a regra soma de 77 a 79 tokens ao primeiro pedido (medido em 2026-12-18). Em cada uma das 42 tarefas
    internas que gravam o tamanho dele (as 8 de `s1` não gravam) e das 17 do TB, o primeiro pedido do tratamento tem de
    60 a 100 tokens a mais que o do controle. Na rodada (i) esse tamanho varia no máximo 3 tokens dentro de uma tarefa
    interna, pelo nome do diretório temporário, e nada no TB. Isso prova, dentro do A/B, que a chave chegou aos dois
    braços; antes só a checagem com o servidor falso dizia isso.
  - **Parte B com `--jobs 6`** no lugar de 4: é o da rodada (i) e poupa ~0,7 h de máquina quieta (3,1 → 2,3 h). As ~1,2
    h que este texto dizia somavam só o tempo do agente (sem preparo nem verificador) dividido pelas vagas, sem a espera
    pela execução mais longa de cada repetição.
  - A checagem de manipulação roda com o Node 22, o dos contêineres da parte B (a parte A roda o Node do host; nela,
    quem confere a chave é a guarda do mecanismo). A carga da máquina no começo e no fim de cada etapa paga é gravada e
    citada no resultado. O limite de carga continua o padrão (15 min < 10; substituído na emenda das 22:57 de 22/12).
- 2026-12-22 15:25, depois da revisão de bancada das ferramentas (`lanes/review-hn3r-hn8-tools.md`, nenhum achado
  grave), ainda sem PR, sem chamada paga e sem dado:
  - **O que é um NÃO MEDIDO:** não é adoção nem rejeição. A análise não mostra número nenhum e o gasto fica registrado.
    Um novo lançamento pede emenda com a causa, escrita antes de qualquer dado novo, e um `OUT` vazio; só um. Não conta
    como rodada de correção, porque nada terá sido corrigido depois de ver resultado. Um segundo NÃO MEDIDO fecha a
    hipótese como não medida.
  - **O que as guardas não cobrem:** elas veem só o tamanho do primeiro pedido (nada dos turnos seguintes, de
    compactação ou de subagentes); as 8 tarefas de `s1` não gravam esse tamanho, e nelas a chave se apoia na checagem
    com o servidor falso; a janela é larga, então outra diferença de prompt de até ~20 tokens passaria; e as somas
    cobrem as ferramentas que decidem, não o script do checkout, o da checagem de manipulação nem este texto. Nenhuma
    guarda mede comportamento.
  - **Um lote por repetição** (`BENCH_WAVE2_STEP=100` no script): a parte B tem 17 tarefas, e acima de 15 o `sota run`
    cortaria cada repetição em dois lotes, com uma espera a mais em cada um. As 2,3 h já supõem um lote só.
  - `hn3r-ab-guards.py` decide três A/Bs (H-N3r, H-N8 e H-N1'): fica congelada a partir do primeiro lançamento pago de
    qualquer um deles. O sha256 final está no `lanes/status.md`.
- 2026-12-22 22:57, ainda sem PR, sem chamada paga e sem dado:
  - **Início da parte A (internas).** Ela pode começar com carga de 15 minutos abaixo de 60 e com testes de outros
    projetos do dono rodando (`wait-own.sh`, a regra da H-N13 na emenda das 22:51); trabalho pesado deste repositório
    continua impedindo. Motivo: a máquina passa quase o tempo todo acima de 20 desde a 01:00 de hoje, e as execuções
    internas não correm contra o prazo (rodada (i): 5 a 50 s na mediana e 164 s na mais longa do Nycode, de 600 a 900 s;
    `research/cycle39/int-slack.out`). O que não se mediu: as suítes de verdade com carga alta. Os braços vão
    intercalados por tarefa, então um efeito dela é igual nos dois; a carga no começo e no fim vai no relato.
  - **Parte B (TB):** limite de carga de 20 na média de 15 minutos, no lugar de 10, como na H-N8, na H-N10 e na H-N11:
    nas execuções guardadas, a mesma tarefa com carga de 12 a 24 passa 0,4 pp menos que com 0 a 12 (erro padrão 1,6; 79
    tarefas). Das 17 tarefas daqui, a que muda é `query-optimize`, cujo verificador compara tempos: vale igual nos dois
    braços (`research/cycle38/load-hn8.out`). A regra de nenhum outro trabalho pesado não muda.
- 2026-12-22 23:46, antes de qualquer chamada paga e de qualquer dado deste A/B: **a parte B (TB) ganha duas formas de
  começar** (`wait-bench.sh`, 7 casos no `test_wait_bench.py`). A cada 5 minutos a espera olha uma de duas condições.
  Sem reserva, a regra registrada, com uma diferença: um gate, teste ou build só impede o começo se for deste
  repositório (`wait-own.sh`). Os das outras sessões do dono estão de pé quase o tempo todo (120 de 120 leituras em 12
  min, `research/cycle31/other-vitest.out`) e já contam na carga, cujo limite não muda; com a regra antiga, este A/B não
  começaria nem com carga baixa. Se o dono reservar um dos dois blocos de 6 núcleos para o bench (`AllowedCPUs` em
  `user-1000.slice`), a carga média conta trabalho que não chega aos contêineres, e vale o que eles recebem: memória e
  swap como antes, nenhum outro bench, e duas sondas seguidas de seis contêineres de 1 CPU com a conta fixa em até 2,65
  s de CPU (2,38 a 2,50 s com a máquina folgada; 2,9 a 4,3 s carregada) e parede até 1,05 vez a CPU. Nada mais muda.
- 2026-12-23 01:00, antes de qualquer chamada paga e de qualquer dado deste A/B: **início da parte A (internas) numa
  fatia própria de CPU** (`wait-host.sh`, 5 casos no `test_wait_host.py`; lançador `helpers/launch-bench.sh`). As suítes
  internas rodam o agente na própria máquina, entre as sessões do dono, e medi às 00:55 que lá uma conta de 2,4 s de CPU
  leva 24 a 27 s: a fatia de outro projeto dele tem peso 2000, e tudo o mais divide 100. O A/B passa a rodar numa fatia
  com o mesmo peso (`g18bench.slice`), onde a mesma conta leva 2,4 s. Nela a carga média não diz nada sobre as
  execuções, e vale o que elas recebem: memória e swap como antes, nenhum outro bench, e duas sondas seguidas de três
  contas ao mesmo tempo (o `--jobs` das suítes), cada uma com parede até 1,20 vez a CPU. Fora da fatia vale a regra
  registrada. Nada mais muda.
- 2026-12-23 03:44, antes de qualquer chamada paga e de qualquer dado deste A/B: **defeito de lançamento corrigido.** O
  script exporta um ajuste do agendador do bench (o lote único) e depois chama a checagem de chaves de braço, que recusa
  todo nome `BENCH_` que não conhece: o lançamento sairia com 2 antes de qualquer custo. A checagem agora roda sem os
  nomes que o próprio script exportou, iguais nos dois braços, e continua recusando os outros (`test_ab_drivers.py`).
  Achado num ensaio do lançamento (`helpers/rehearse-copy.sh`). Nada do desenho muda.
- 2026-12-23 04:10, antes de qualquer chamada paga e de qualquer dado deste A/B: a sonda que libera a parte A
  (`wait-host.sh`) ganha um segundo teto: além de cada conta ter parede até 1,20 vez a CPU, a média de CPU das três tem
  de ficar em até 2,65 s, o teto dos contêineres. Um núcleo dividido com outro processo atrasa a conta sem fazer ninguém
  esperar, e a sonda não via isso (achado da revisão `lanes/review-round-ii-c40.md`). É só mais estrito. Os ajustes que
  os testes das ferramentas de espera usam deixam de valer fora deles.
- 2026-12-23 04:34, antes de qualquer chamada paga e de qualquer dado deste A/B: **FECHADO.** PR #670 aberto com o gate
  verde, cabeça `f82f80870be07a5d8ad55503fa83a426e1a1ad86`; a base e as diferenças de `packages/` e de `bench/` foram
  gravadas nas ferramentas por `helpers/fill-ab-consts.py`.
- 2026-12-23 04:44, antes de qualquer chamada paga e de qualquer dado deste A/B: o teto técnico `--budget-usd` vai de
  300 para 400. A estimativa máxima do plano da parte do TB é US$ 102,82, e a regra do goal pede pelo menos três vezes
  isso; com 300 o lançamento seria recusado (achado no ensaio). O custo esperado não muda.
