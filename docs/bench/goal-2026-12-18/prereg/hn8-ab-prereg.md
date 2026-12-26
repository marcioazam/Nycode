# Pré-registro: A/B da H-N8 (frase de verificação sob a paridade), goal de 2026-12-17/18, ciclo 8

RASCUNHO de 2026-12-21 ~14:08, antes de qualquer dado do A/B e antes do PR. FECHADO em 2026-12-21 15:12, antes de
qualquer dado: PR #662 enviado (cabeça `462458d754`, base `1fda32edf5`, deltas de `packages/` e de `bench/` gravados nas
ferramentas), o bench-reviewer revisou de novo e o achado grave dele (a saída da sonda no `manip-check.txt`) foi
corrigido antes dos dados (`test_manip_check.py`). Os dados da rodada (i) usados aqui (acerto e
custo do braço `nycode` por tarefa interna e do TB 2.1) e o histórico da H24 do goal 11 já eram conhecidos e registrados
em `docs/bench/goal-2026-12-18.md` e `docs/bench/goal-2026-12-11.md`. Análise e previsão do ciclo:
`research/cycle8/2026-12-21-ciclo-8-frase-de-verificacao.md` (escrita às ~13:58, antes deste arquivo). O sha256 deste
arquivo e das ferramentas vai para o `lanes/status.md`; o texto vai para `docs/bench/goal-2026-12-18/prereg/` no PR dos
dados. Regra de adoção com a emenda do dono de 2026-12-21 ("Acerto First e Custo Second"), feita antes deste arquivo.

## O que muda

- PR da H-N8 (branch `feat/headless-verify-sentence`): item 13 do `headless-lean`. Na sessão headless de topo com a
  paridade (item 10, só `anthropic-messages`), o `<headless>` deixa de sair inteiro do pedido: fica só a frase de
  verificação, "Before the final reply, check the result against the request line by line: run one assertion for each
  rule and example it states, and for each list of accepted forms one input just outside the list, which must be
  rejected." Chave `harness.headless.verify`, padrão ligado; `NYCODE_HEADLESS_VERIFY=0` devolve o pedido do `main` byte
  a byte. Sessões sem paridade, com UI e subagentes não mudam. A frase vai em todo pedido do `-p` de topo: muda as
  tarefas internas e o TB inteiros, não só as tarefas-alvo.
- Hipótese (ciclo 8): as duas tarefas internas em que o Nycode ainda perde do CC na rodada (i) falham numa regra ou
  num valor fora de uma lista do pedido: `s5/multi-timekit` (1 de 3; as falhas caem em `test_invalid[5/2 ...]`, cron
  fora da lista de formas aceitas; CC 3 de 3) e `s4/plan-people-store-v2` (0 de 3; CC 2 de 3). No goal 11 a mesma
  frase sob a paridade (H24, uma rodada do `bench-pr`, k4) deu `multi-timekit` 4 de 4 contra 7 de 16 nas quatro rodadas
  do enxuto no #640, mas `plan-people-store-v2` 1 de 4 contra 5 de 16 (ali não ajudou); razão de custo da rodada
  1,076, turnos 1,000 (`docs/bench/goal-2026-12-11.md`, ciclo da H24). Isso é só priori (uma rodada, k4, sem a base de
  hoje), não evidência de que o efeito vale aqui.

## Desenho

- Checkout de medida: a cabeça do PR (`PR_HEAD`, constante nas ferramentas, gravada depois do envio; cabeça nova exige
  emenda) mais um commit local que só acrescenta a suíte `ab_hn8_tb` (`ab-hn8-checkout.sh`, branch `diag/ab-hn8`, nunca
  enviado). O run recusa (exit 2) antes de qualquer custo se o checkout não for isso, limpo, na raiz do worktree, sem
  arquivo não rastreado em `bench/` ou `packages/`; se o merge-base com o `origin/main` não for o `BASE_SHA` gravado, ou
  se o delta de `packages/` ou o de `bench/` da rodada (i) (`RI_SHA`) até o `BASE_SHA` não for exatamente
  `EXPECTED_PKG_DELTA` e `EXPECTED_BENCH_DELTA`; se faltar o braço de controle, a chave, a passagem da variável ao
  contêiner (`_ARM_ENV`) ou a encenação do braço; se uma chave de braço estiver no ambiente do host
  (`round-ii-armenv.sh`); ou se a checagem de manipulação falhar.
- O que o A/B mede: a rodada (i) (código `RI_SHA` = 7423f7fe2fa2) + o delta de `packages/` + o delta de `bench/` + o PR.
  O delta de `bench/` (31 arquivos) traz, entre outros, `--thinking medium` explícito em `bench/arms/nycode`, o esforço
  pelo Harbor (`sota_exec.py`, `bench/pins`) e `bench/tasks/pricing.json`. `S_RATE` e `S_COST` vêm da rodada (i) sob os
  ajustes anteriores do harness: o relatório rotula os números absolutos assim. Conferido só por leitura (2026-12-21):
  (a) o nível de raciocínio não muda: nos 126 `*.agent.out` internos e nas execuções do TB da rodada (i) todo evento
  de turno traz `thinkingLevel: medium` (1.758 e 20.119 eventos, nenhum outro valor), mesmo com o `meta` em
  `effort: None` e o `arms.toml` da época em `settings.json`; o padrão do produto é `medium`
  (`docs/bench/opus-tb41-2026-12-20.md`, linhas 64-68) e agora o braço passa `--thinking medium`. (b) a base de custo
  do Nycode para `claude-sonnet-5-5` não muda: nenhum arquivo de `packages/ai/catalog` nem `models.generated.ts` difere
  entre `RI_SHA` e `BASE_SHA`; o dado `packages/ai/src/providers/data/anthropic.json` (gitignorado, gerado por
  `npm run hydrate:model-data` = `node catalog/generate.ts --strict --data-only`, que busca o catálogo no models.dev;
  `npm run build` do `packages/ai` também o gera) tem o mesmo sha256 no checkout da rodada (i) e no do PR, com
  2 / 10 / 0,10 / 2,50 US$ por Mtok, e o `cost_usd` de uma execução do TB da rodada (i) bate com essa tarifa. A
  correção de `bench/tasks/pricing.json` (3 / 15 para 2 / 10) só afeta `standardized_cost_usd` das rodadas `sota`, que
  a análise não usa. Risco restante: o build do checkout de medida regenera esse dado a partir do upstream.
- Braços, no mesmo checkout, stage e bundle: `nycode` (tratamento, frase ligada pelo padrão do PR) e
  `nycode-verify-off` (controle, `NYCODE_HEADLESS_VERIFY=0`, o pedido do `main`). O PR traz o braço
  (`bench/arms.toml`), a encenação (`STAGED_ARMS`) e a passagem ao contêiner (`_ARM_ENV`).
- Parte A, internas (`hn8-ab-internal.py`): as 50 tarefas internas da rodada (i) (grupos e comandos de
  `internal-interleaved.py`, importado), os dois braços. R = {`s5/multi-timekit`, `s4/plan-people-store-v2`} com k = 20
  por braço; as outras 48 com k = 3 por braço (guarda e custo). Ordem: as 50 tarefas embaralhadas por
  `random.Random(20261223)`, e para cada tarefa os dois braços em ordem sorteada por `random.Random(20261223 * 1000 +
  i)`; cada (tarefa, braço) é uma chamada `bench/run.py run --arm <braço> <grupo> --model claude-sonnet-5-5 --tasks
  <tarefa> --k <k> --jobs 3 --resume`. Linhas de infraestrutura e de limite seguem a regra da rodada (i) (saem para
  `resume-removed.jsonl` e a célula roda de novo, no máximo 6 chamadas).
- Parte B, TB 2.1 (`ab-hn8-run.sh`): suíte `ab_hn8_tb` = as 11 tarefas do D2 (`diag_gap`: `chess-best-move`,
  `configure-git-webserver`, `custom-memory-heap-crash`, `dna-insert`, `large-scale-text-editing`, `largest-eigenval`,
  `overfull-hbox`, `polyglot-c-py`, `query-optimize`, `raman-fitting`, `video-processing`), escolhidas no goal 18 como
  as tarefas em que o Nycode perde do Pi e em que um lembrete de verificação mexeu no acerto (H-N1, D2: +13,6 pp).
  Digests e estratos do manifesto `sota_tb21`; `n_official` = 11. `sota run --suite ab_hn8_tb --arms
  nycode,nycode-verify-off --model claude-sonnet-5-5 --effort medium --k 8 --jobs 6 --no-early-stop --no-nycode-cache`,
  braços intercalados por tarefa pelo orquestrador, modo de verificador da rodada (i). `sota validate` e `sota plan` não
  rodam: os digests e os estratos vêm copiados do manifesto `sota_tb21`, já validado, e `sota run --dry-run` confere o
  plano antes de qualquer custo.
- Comum às duas partes: camada do dono congelada (overlay `4e2b061ce284eb72`), sem servidores MCP, contas do bench fora
  do pool da sessão (`ma-disable.py`), token pelo `fresh-token.sh`, máquina quieta (`wait-quiet.sh`), inibidor de
  suspensão, `sota audit` com `SCORE_INTEGRITY: PASS` na parte B, arquivo durável no fim (`archive-round.sh`). Unidade:
  `launch-unit.sh g18-ab-hn8`. O `bench-pr.timer` fica parado durante o A/B. Parte A antes da B.
- Ambiente dos braços (rastreio estático, sem execução): `bench/run.py:643` faz `os.environ.update` com o `env` do
  braço; a parte A herda esse ambiente por `run_s1` (`penv` de `os.environ`) e pelos `evals` do `run.py` até o `bwrap`
  (sem `--clearenv`), o `egress.wrap` faz `exec` e `claude_pi.run_print` usa `dict(os.environ)`, até
  `bench/arms/nycode`; os outros grupos usam `run_case` com `{**os.environ, **env}`. Ou seja, `NYCODE_HEADLESS_VERIFY=0`
  chega ao Nycode do controle nos dois caminhos. A checagem abaixo cobre só o bundle; este rastreio é a evidência do
  resto.
- Checagem de manipulação, antes de qualquer custo (`hn8-manip-check.sh`, sem tokens): o bundle de medida roda contra
  o servidor falso local (`probe/run-probe2.sh`) com o ambiente de cada braço; o prompt de sistema do primeiro pedido
  do tratamento tem `<headless>`, a frase e `</headless>` exatamente uma vez, o do controle não tem `<headless>`, e o
  resto dos dois pedidos é igual. A saída da sonda vai para um log e o `manip-check.txt` tem só a linha do veredito
  (`test_manip_check.py`); o run exige o arquivo exatamente `MANIP OK`, como a análise. Falhou: o A/B não roda.

## Estatística

- Pontuação: a da leitura registrada da rodada (i) (`round-i-analyze.py`): timeout do agente e erro que não é de
  infraestrutura contam como falha.
- Condição primária de acerto, pelo que ela é: P(Δ acerto interno > 0), em que só as 2 tarefas de R variam. É o
  agregado interno da rodada (i) (braço `nycode`, 50 tarefas) com R trocado pelo A/B. Para cada
  braço: acerto = (soma das taxas da rodada (i) nas 48 tarefas fora de R + taxas do braço nas 2 tarefas de R) / 50.
  Constante (rodada (i)): soma das taxas fora de R = 46,333. Custo = (soma do custo médio por execução do braço nas 48
  tarefas fora de R, medido na parte A + o mesmo nas 2 de R) / 50; US$/acerto = custo / acerto. O custo é medido nos
  dois braços em todas as 50 tarefas porque a frase muda todo pedido. Saída secundária obrigatória, impressa na tabela
  primária: o Δ medido nas 50 tarefas (R com k = 20, as 48 com k = 3; taxas por tarefa, média das 50) com o IC90.
  Tolerância, dita sem rodeio: até 3 de 144 aprovações perdidas fora de R passam (o veto dispara em 4), então um ADOTA
  pode conviver com um Δ das 50 tarefas perto de zero.
- Bootstrap: 20.000 reamostras, semente 20261223; em cada uma, as 20 execuções de cada braço em cada tarefa de R são
  reamostradas com reposição (acerto e custo de uma execução andam juntos); as execuções das 48 tarefas fora de R são
  reamostradas do mesmo jeito dentro de cada tarefa e braço (entram no custo e nas saídas secundárias, não na
  condição 1). P(Δ acerto > 0) conta melhoras
  estritas; IC90 pelos percentis 5 e 95, do Δ e da razão de US$/acerto.
- Veto interno: aprovações do tratamento nas 48 tarefas fora de R ≤ aprovações do controle − 4 (de 144 cada).
- Veto do TB: aprovações do tratamento na parte B ≤ aprovações do controle − 8 (de 88 cada).
- Custo do TB: razão pontual do custo médio por execução na parte B (tratamento / controle) e, à parte, a razão de
  US$/acerto do TB (custo médio por execução / taxa de acerto, por braço; infinita se um braço não acerta nada:
  tratamento sem acerto dá razão infinita e reprova; controle sem acerto e tratamento com algum dá 0 e passa; nenhum
  dos dois com acerto dá infinita e reprova).
- Guardas de NÃO MEDIDO (`hn8-ab-analyze.py`, exit 2): meta com outra cabeça, outro braço, outro modelo ou esforço,
  outra suíte, k diferente do desenho, outro overlay, `not_verified` diferente de `false`; `effort` da parte A diferente
  do da parte B (meta de cada grupo interno); `--head` que não seja o sha do checkout de medida (a análise confere que
  o pai dele é o `PR_HEAD`; que o commit só traz a suíte, o `ab-hn8-run.sh` confere no lançamento); `sota audit` sem
  `SCORE_INTEGRITY: PASS`; linha de tarefa fora do desenho; linha reaproveitada (`source`, `reused_from_cache`,
  `reused_from_store`); célula contada duas vezes; réplicas diferentes de 0 a k−1; linha de infraestrutura contada;
  linha contada sem `cost_usd` numérico; constante `PR_HEAD`, `BASE_SHA`, `EXPECTED_PKG_DELTA` ou `EXPECTED_BENCH_DELTA`
  ainda como placeholder em `ab-hn8-run.sh` (a análise as lê de lá); algum `launches/*/config-snapshot.txt` sem `sha=`,
  `PR_HEAD=`, `BASE_SHA=`, `packages-delta=` e `bench-delta=` iguais a elas, ou nenhum lançamento com `manip-check.txt`
  exatamente `MANIP OK`; base da rodada (i) incompleta ou de outro código; dado ilegível.

## Regra de adoção

- ADOTA quando, juntos: P(Δ acerto interno > 0, só R varia) ≥ 0,80; razão pontual de US$/acerto interno
  (tratamento / controle) ≤ 1,25; razão pontual de custo por execução do TB ≤ 1,25; razão pontual de US$/acerto do TB
  ≤ 1,25 (a emenda do dono fala em US$/acerto); nenhum dos dois vetos dispara. Senão NÃO ADOTA, com as
  condições que falharam. (Caminho A do goal com a emenda de 2026-12-21: acerto primeiro, custo até 1,25x.)
- ADOTA: o PR segue para revisão de código, `bench-pr` oficial sem waiver (com o limite 1,25 da ADR-0060, que entrou
  no `main` pelo #661, `de07f765be`, em 2026-12-21 14:49) e merge com CI verde. NÃO ADOTA: registro e fechamento do PR
  (no máximo 2 rodadas de correção, cada uma com emenda antes dos dados).

## Poder

Exploratório, sem decidir nada (`/tmp/goal18/c8/hn8-power-final.py`, `hn8-power-tb.py`; cópias em `research/cycle8/`):

| `multi-timekit` | `plan-people-store-v2` | k = 16 | k = 20 | k = 24 |
|---|---|---|---|---|
| 0,45 → 0,93 | 0,30 → 0,30 | 0,891 | 0,946 | 0,960 |
| 0,45 → 0,93 | 0,30 → 0,45 | 0,972 | 0,988 | 0,995 |
| 0,55 → 0,90 | 0,30 → 0,30 | 0,742 | 0,819 | 0,843 |
| 0,60 → 0,85 | 0,30 → 0,30 | 0,564 | 0,639 | 0,668 |
| sem efeito (0,45; 0,30 e 0,75; 0,50) | igual | 0,17 a 0,19 | 0,18 | 0,16 a 0,18 |

A tabela é o teto da condição 1: não inclui os vetos nem as condições de custo. Com os dois vetos sob o nulo
(independência assumida entre as três partes, que usam execuções distintas; `research/cycle8/hn8-power-joint.py`),
o P(ADOTA) conjunto no caso central (o efeito da H24 em `multi-timekit`, nenhum em `plan-people-store-v2`) é
0,804, 0,854 e 0,866 (k = 16, 20, 24; veto interno com q = 0,01) ou 0,732, 0,777 e 0,789 (q = 0,03); no caso com
`plan-people-store-v2` 0,30 → 0,45, 0,891 e 0,812 em k = 20; no caso fraco (0,55 → 0,90), 0,739 e 0,672; em
0,60 → 0,85, 0,576 e 0,525. O k = 20 é o menor entre 16, 20 e 24 com a condição 1 ≥ 0,90 no caso central
(0,946; 0,891 em k = 16); o conjunto não chega a 0,90 em nenhum dos três, e as condições de custo ainda o
reduzem (sem modelo). O valor de k = 24 não foi escolhido e H24 é só priori. A adoção falsa (0,16 a 0,19 na
condição 1; 0,13 a 0,17 no conjunto) vem da regra P ≥ 0,80 do goal. Os valores conjuntos vêm de 3.000 simulações
(`SIMS`), com erro padrão de Monte Carlo de ~0,005 a 0,009: o 0,804 de k = 16 não se distingue de 0,80.

Veto interno (exato; 46 tarefas com taxa 1 − q, `sec-forged-run-notice` 0,95 com a H-N7 nos dois braços,
`beh-short-contract` 0,02): com q = 0,01 e 0,03 o veto falso dispara com 0,024 e 0,111; uma queda de 4 pp em todas as
tarefas dispara com 0,775 e 0,724; uma tarefa que cai para 0,5 só com 0,145 e 0,241 (a guarda é grossa para uma tarefa
só). Veto do TB (exato; taxas por tarefa da rodada (i) encolhidas para (x + 0,5) / 5, média 0,718): veto falso 0,076;
queda de 10, 15 e 20 pp em todas as tarefas dispara com 0,594, 0,847 e 0,964.

Custo e tempo: na rodada (i) as 50 tarefas internas custaram US$ 2,6 por passada de k = 1 e o braço `nycode` levou 22
min com k = 3 e `--jobs 3`; a parte A (48 × 3 + 2 × 20 = 184 execuções por braço) custa ~US$ 17 e leva ~1 h 10. O D2 com
k = 4 nos dois braços custou US$ 4,46 em 52 min; a parte B (k = 8) custa ~US$ 9 e leva ~1 h 30 com 6 vagas.

## Desfechos

- Primário: a decisão acima, com o Δ medido nas 50 tarefas e seu IC90 impressos junto na tabela primária.
- Secundários (descritivos, não decidem): taxa em cada tarefa de R por braço com o IC90 da diferença; Δ de acerto nas 48
  tarefas fora de R e no TB, com IC90; US$/acerto do TB por braço; custo médio e turnos por execução por braço, internas
  e TB; aprovações por tarefa da guarda interna e do TB; quantas execuções de `multi-timekit` testam um valor fora da
  lista (`5/2` ou outro) antes da resposta final; timeouts do agente por braço no TB.
- Relato: PR, `goal-2026-12-18.md` e qualquer texto do README citam as taxas de R (x de 20 por braço) com o IC90 da
  diferença e dizem que ADOTA é decisão de gate sobre "2 tarefas de 50 mais guardas", não ganho geral. Se o IC90 do Δ
  medido nas 50 tarefas tocar zero, o texto diz "não mostrado", não "ganho". O TB desta parte B é "sem sinal de dano em
  11 tarefas com folga"; a guarda real do TB é o `bench-pr` oficial. Os números absolutos levam o rótulo da base
  (rodada (i) sob os ajustes anteriores do harness).

## Previsão (escrita antes dos dados; a mesma da nota do ciclo, na escala de k = 20)

- `multi-timekit`: controle 7 a 13 de 20; tratamento 17 a 20 de 20.
- `plan-people-store-v2`: sem efeito claro (controle e tratamento entre 3 e 12 de 20).
- Fora de R: Δ de −2 a +2 aprovações em 144; o veto não dispara; custo por execução 1,03x a 1,12x.
- TB (parte B): acerto igual ou maior; custo por execução 1,05x a 1,20x; timeouts iguais; o veto não dispara.
- Decisão prevista: ADOTA.

## Desvios previstos

- Execução com erro de infraestrutura ou limite: refeita pela regra da rodada (i); conta só a refeita.
- Suspensão da máquina, troca de token ou outro bench no meio: o run para e retoma no mesmo `OUT`; as células feitas
  ficam.
- Cabeça do PR muda antes do A/B (correção de revisão): emenda com a cabeça nova antes de qualquer dado.
- Se a H-N6 entrar no `main` antes do A/B, o PR da H-N8 é refeito sobre esse `main` (controle = `main` atual) e o
  `BASE_SHA` é gravado por emenda antes dos dados.
- O efeito fora das tarefas medidas (o resto do TB) fica suposto na direção da parte B; o `bench-pr` do PR é o
  controle oficial desse lado.
- Este A/B não decide o critério final do goal: mesmo 20 de 20 em `multi-timekit` leva o acerto interno do Nycode na
  rodada (i) de 140 para cerca de 142 de 150 (CC 143).
- O `main` andou depois do envio: o #661 (só `bench/` e docs: ADR-0060 e o limite 1,25 do `bench-pr`) entrou como
  `de07f765be`. Não muda o produto nem o checkout de medida (que é a cabeça do PR); o merge-base continua `1fda32edf5`.
- Preços do Nycode: o build do checkout de medida regenera `packages/ai/src/providers/data/` (gitignored) a partir do
  models.dev. Antes dos dados, o sha256 do `anthropic.json` era `92dc9019e1043d35…` no checkout da rodada (i)
  (`nycode-bench-g18`, gerado em 2026-12-19 01:05), no `main` e nas árvores dos PRs. O do checkout de medida vai para
  o `lanes/status.md` depois do build; se diferir, é desvio só dos números absolutos de custo (as constantes da
  rodada (i) ficam em outra base de preço); o Δ entre os braços não muda (mesmo build nos dois).

## Emendas

- 2026-12-22 14:41, antes de qualquer chamada paga e de qualquer dado deste A/B. A unidade lançada às 00:24 só preparou
  o bundle e esperou máquina quieta por 14 h; parei-a às 14:36, sem nenhuma execução. A regra de adoção, as tarefas, os
  k, os vetos e a semente não mudaram, nem a cabeça do PR.
  - **Guardas novas** (`hn8-ab-guards.py`, que usa as funções do `hn3r-ab-guards.py`), pelos achados que a revisão de
    bancada fez nas ferramentas da H-N9, irmãs destas. NÃO MEDIDO quando: a suíte da parte B não é a registrada
    (sha256 nos dois scripts), ou a rodada usou outro `dataset`, outras imagens ou outro `--jobs`; uma ferramenta que
    decide mudou depois de um lançamento que chegou a pagar; ou falta o mecanismo.
  - **Mecanismo:** a seção `<headless>` com a frase soma 247 caracteres ao primeiro pedido (a frase tem 222), de 67 a 82
    tokens a 3,0 a 3,7 caracteres por token, a faixa dos textos já medidos (ciclo 21). Em cada uma das 42 tarefas
    internas que gravam o tamanho dele e das 11 do TB, o primeiro pedido do tratamento tem de 50 a 110 tokens a mais que
    o do controle.
  - **Parte B com `--jobs 6`** no lugar de 4: é o da rodada (i), e baixa a parte B de ~1,8 h para ~1,5 h.
  - A checagem de manipulação roda com o Node 22, o dos contêineres da parte B (a parte A roda o Node do host; nela,
    quem confere a chave é a guarda do mecanismo). A carga da máquina no começo e no fim de cada etapa paga é gravada e
    citada no resultado. O limite de carga continua o padrão (15 min < 10; substituído por 20 na última emenda).
  - O diretório da preparação das 00:24 foi guardado à parte; o lançamento seguinte começa num vazio.
- 2026-12-22 15:25, depois da revisão de bancada das ferramentas (`lanes/review-hn3r-hn8-tools.md`, nenhum achado
  grave), ainda sem chamada paga e sem dado:
  - **O que é um NÃO MEDIDO:** não é adoção nem rejeição. A análise não mostra número nenhum e o gasto fica registrado.
    Um novo lançamento pede emenda com a causa, escrita antes de qualquer dado novo, e um `OUT` vazio; só um. Não conta
    como rodada de correção, porque nada terá sido corrigido depois de ver resultado. Um segundo NÃO MEDIDO fecha a
    hipótese como não medida.
  - **O que as guardas não cobrem:** elas veem só o tamanho do primeiro pedido (nada dos turnos seguintes, de
    compactação ou de subagentes); as 8 tarefas de `s1` não gravam esse tamanho, e nelas a chave se apoia na checagem
    com o servidor falso; a janela é larga, então outra diferença de prompt de até ~20 tokens passaria; e as somas
    cobrem as ferramentas que decidem, não o script do checkout, o da checagem de manipulação nem este texto. Nenhuma
    guarda mede comportamento.
  - `hn3r-ab-guards.py` decide três A/Bs (H-N3r, H-N8 e H-N1'): fica congelada a partir do primeiro lançamento pago de
    qualquer um deles. O sha256 final está no `lanes/status.md`.
- 2026-12-22 21:41, antes de qualquer chamada paga e de qualquer dado deste A/B:
  - **Limite de carga** de 20 na média de 15 minutos, no lugar de 10, como na H-N10 e na H-N11. Nas execuções guardadas,
    a mesma tarefa com carga de 12 a 24 passa 0,4 pp menos que com 0 a 12 (erro padrão 1,6; 79 tarefas do TB). Nas 11
    tarefas da parte B a que muda é `query-optimize` (14 de 17 contra 3 de 9), cujo verificador compara tempos: vale
    igual nos dois braços, e só tira força da guarda (`research/cycle38/load-hn8.out`). As tarefas da parte A levam de 5
    a 180 s de um prazo de 900 s (rodada (i)).
  - **Uma frase a mais foi escrita e retirada, sem nenhum A/B** (`research/cycle38/`, das 20:30 às 21:41): mais testes
    deixam mais sobras, e um caso meu cai de 3 para 0 em 6 com a frase registrada (outro sobe de 3 para 5, um terceiro
    fica em 6 de 6). Uma segunda frase, que mandava apagar as sobras, passou em 42 de 42 desses casos, mas apagou um
    arquivo que o usuário já tinha em 16 de 100 execuções na primeira redação e em 1 de 145 na última. A regra escrita
    antes fecha com uma perda. O tratamento continua o texto registrado, na cabeça registrada do PR #662; nenhuma
    constante, tarefa, k, veto ou janela mudou.
  - **O que os casos do emulador já dizem, e vai dito no relato:** `multi-timekit` 10 de 10 contra 7,
    `plan-people-store-v2` 9 de 10 contra 4, custo 1,2 vez nas duas. A previsão registrada para a segunda ("sem efeito
    claro") fica como está.
- 2026-12-22 22:56, antes de qualquer chamada paga e de qualquer dado deste A/B: **início da parte A (internas).** Ela
  passa a poder começar com carga de 15 minutos abaixo de 60 e com testes de outros projetos do dono rodando
  (`wait-own.sh`, a regra da H-N13 na emenda das 22:51); trabalho pesado deste repositório continua impedindo. Motivo: a
  máquina passa quase o tempo todo acima de 20 desde a 01:00 de hoje, e as execuções internas não correm contra o prazo:
  na rodada (i), 5 a 50 s na mediana e 164 s na mais longa do Nycode, de 600 a 900 s (`research/cycle39/int-slack.out`).
  No emulador, com carga de 40 a 80, 22 das tarefas internas passaram em 84 de 88 nos dois braços, e as 4 que faltaram
  são de uma tarefa que o emulador não atende. O que não se mediu: as suítes de verdade com carga alta. Os braços vão
  intercalados por tarefa, então um efeito dela é igual nos dois. A carga no começo e no fim continua gravada e vai no
  relato. **A parte B (TB) não muda:** carga abaixo de 20 e nenhum outro trabalho pesado.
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
