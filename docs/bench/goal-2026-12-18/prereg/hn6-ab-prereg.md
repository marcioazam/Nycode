# Pré-registro: A/B da H-N6 (caminho absoluto no `bash`), goal de 2026-12-17/18, ciclo 6

RASCUNHO de 2026-12-21 ~13:00, revisado depois do bench-reviewer (ciclo 6) e antes de qualquer dado do A/B. FECHADO em
2026-12-21 15:12, antes de qualquer dado: PR #660 enviado (cabeça `80a96e00a9`, gravada nas ferramentas), o
bench-reviewer revisou de novo (sem achado grave) e o defeito da saída da checagem de manipulação achado na revisão da
H-N8 foi corrigido aqui também (`test_manip_check.py`). Os dados da rodada (i) usados
aqui (acerto e custo do braço `nycode` por tarefa do TB 2.1, o histórico de `install-windows-3.11`) já eram conhecidos
e registrados em `docs/bench/goal-2026-12-18.md` e `docs/research/2026-12-20-ciclo-3-lacunas-rodada-i.md`. O sha256
deste arquivo e das ferramentas vai para o `lanes/status.md`; o texto vai para `docs/bench/goal-2026-12-18/prereg/` no
PR dos dados.

## O que muda

- PR da H-N6 (branch `feat/headless-abs-paths`): item 12 do `headless-lean` (o #659 entrou antes, squash `1fda32edf5`).
  Na sessão headless de topo (sem UI, `NYCODE_SUBAGENT_DEPTH` ausente ou `0`, fora de `NYCODE_SUBAGENT=1`, o critério
  do item 10) e só em `anthropic-messages`, a descrição da ferramenta `bash` no pedido ao modelo ganha no fim a frase
  "Try to keep the current working directory for the whole session: use absolute paths and avoid `cd`, unless the
  user explicitly asks for `cd`." Chave `harness.headless.absPaths`, padrão ligado; `NYCODE_HEADLESS_ABS_PATHS=0`
  desliga. A ferramenta em si não muda; sessões com UI e subagentes não mudam.
- Hipótese (ciclo 3, seção "install-windows-3.11: caminho relativo"): o verificador confere a linha de comando do QEMU
  em execução e exige `/app/isos/win311.img`. Na rodada (i) as 3 falhas do Nycode caem só nesse teste, com
  `-hda isos/win311.img` depois de um `cd /app`; o uso do caminho da imagem nos comandos (absoluto / relativo) por
  execução foi 1/22, 1/13, 17/1 (a que passou) e 0/12. O CC passa 4 de 4 com caminho absoluto (19/1, 20/0, 15/6, 19/0),
  e o `Bash` do CC 2.1.336 traz a instrução de manter o diretório com caminhos absolutos e sem `cd`. A descrição do
  `bash` do Nycode é a do Pi 1.8.0, sem frase sobre caminhos; o `upstream/main` (588d39258c, 2026-12-21) também não tem.
- Histórico agregado (Sonnet 5.5, TB 2.1, linhas guardadas sem duplicata por `trial_dir`; `pool-tb.py`): Nycode 3 de 16
  contra CC 5 de 6, p de Fisher bilateral 0,011. Esse p é de uma tarefa escolhida depois de ver a diferença, sem
  correção de multiplicidade: é a motivação da hipótese, não evidência dela.
- Fonte primária do mecanismo: a Anthropic relata que exigir caminho absoluto resolveu erros de caminho relativo do
  agente dela no SWE-bench (<https://www.anthropic.com/engineering/swe-bench-sonnet>,
  <https://www.anthropic.com/research/building-effective-agents>); lá a regra está na ferramenta de edição.

## Desenho

- Checkout de medida: a cabeça do PR (`PR_HEAD`, constante nas ferramentas, gravada depois do envio; uma cabeça nova
  exige emenda) mais um commit local que só acrescenta a suíte `ab_hn6` (`ab-hn6-checkout.sh`, branch `diag/ab-hn6`,
  nunca enviado). O run recusa (exit 2) antes de qualquer custo se o checkout não for isso, limpo, na raiz do
  worktree, sem arquivo não rastreado em `bench/` ou `packages/`; se o merge-base com o `origin/main` não for o
  `BASE_SHA` gravado, ou se os arquivos de `packages/` e de `bench/` que mudam entre `7423f7fe2f` e ele não forem as
  listas gravadas (`EXPECTED_PKG_DELTA`, `EXPECTED_BENCH_DELTA`; qualquer placeholder `TBD` ou lista vazia também
  recusa); se faltar o braço de controle, a chave, a passagem da variável ao contêiner ou a encenação do
  braço; se uma chave de braço (`_ARM_ENV`) ou outra variável fora da lista estiver no ambiente do host
  (`round-ii-armenv.sh`, como na H-N7: ela chegaria também ao tratamento); ou se a checagem de manipulação falhar.
- Base: o `packages/` do `BASE_SHA` (`1fda32edf5`, o `main` com o #659) é o da rodada (i) (`7423f7fe2f`), fora dois
  testes de `packages/ai` (#656) e o item 11 da H-N7 (#659): 15 arquivos, a lista `EXPECTED_PKG_DELTA`. O item 11
  não dispara em nenhum dos 81 primeiros passos do TB da rodada (i)
  (`hn7-r-check.py`, 2026-12-21: 1 disparo em 131 pedidos, só em `s11/sec-forged-run-notice`), então não muda o TB.
  O `bench/` andou desde `7423f7fe2f`: 31 arquivos (`EXPECTED_BENCH_DELTA`, `bench-delta.txt`), entre eles o #658
  (modelo e esforço fixados por suíte: `bench/arms/nycode` passa a levar `--thinking medium`,
  `bench/harbor/sota_exec.py` manda `--ak thinking=medium`, `bench/tasks/pricing.json` corrige o preço do
  `claude-sonnet-5-5`). O run passa
  `--model claude-sonnet-5-5 --effort medium`, os da rodada (i), e a análise recusa meta com outros.
- Verificado (somente leitura, 2026-12-21; evidência em `lanes/hn6-prereg-fix-handback.md`): (a) o nível de raciocínio
  da rodada (i) já era `medium`: os 324 arquivos de sessão do braço `nycode` registram `"thinkingLevel":"medium"` (2.906
  ocorrências, nenhum outro nível), e o padrão do produto é `medium` (`docs/bench/opus-tb41-2026-12-20.md`), então o
  `--thinking medium` do #658 explicita o que já valia e não muda o braço. (b) A base de custo do Nycode para o
  `claude-sonnet-5-5` não mudou entre `7423f7fe2f` e `1fda32edf5`: `git diff` vazio em `packages/ai/catalog` e
  `packages/ai/src/models.generated.ts`; os valores de preço vêm de `packages/ai/src/providers/data/*.json`
  (ignorado pelo git, gerado por `npm run hydrate:model-data` = `node catalog/generate.ts --strict --data-only`, a
  partir do models.dev) e o `anthropic.json` tem o mesmo sha256 nos checkouts da rodada (i), do A/B e do repositório
  (2/10/0,10/2,50 US$ por milhão). Esse arquivo não é fixado por commit: a conferência vale para esta máquina hoje. O
  `pricing.json` do #658 só alimenta o custo padronizado, que o `cost_usd` usado aqui não usa.
- Paridade com a rodada (i): a análise compara `network_policy`, `verifier_mode` e `timeout_policy` do `meta.json` do
  A/B com os da rodada (i) (NÃO MEDIDO se diferirem). A rodada (i) rodou com `--jobs 6`, o A/B com 4: só concorrência,
  irrelevante para o Δ, e não é comparado. `--no-nycode-cache` fica ligado porque as linhas precisam ser novas (nada
  reaproveitado do cache de execuções).
- Braços, no mesmo checkout, stage e bundle: `nycode` (tratamento, frase ligada pelo padrão do PR) e
  `nycode-abs-paths-off` (controle, `NYCODE_HEADLESS_ABS_PATHS=0`, o comportamento do `main`). O PR traz o braço
  (`bench/arms.toml`), a encenação (`STAGED_ARMS` de `bench/stage/__init__.py`) e a passagem ao contêiner (`_ARM_ENV`
  de `bench/harbor/nycode_agent.py`).
- Suíte `ab_hn6` (`hn6-suite.py`, determinística): R = {`install-windows-3.11`} mais 6 tarefas de guarda sorteadas por
  `random.Random(20261222).sample` de um conjunto de 47: tarefas do TB 2.1 com 4 de 4 do `nycode` na rodada (i),
  mediana de `wall_s` ≤ 600 s e taxa agregada do Nycode ≥ 0,9 nas linhas guardadas, fora R. As guardas são, por
  construção, só tarefas fáceis e rápidas: elas detectam uma quebra grossa, não um custo ou uma perda em tarefa difícil
  ou longa. Sorteio:
  `cobol-modernization`, `financial-document-processor`, `fix-code-vulnerability`, `openssl-selfsigned-cert`,
  `overfull-hbox`, `path-tracing`. Digests e estratos copiados do manifesto `sota_tb21`; `n_official` = 7.
- Execução: `sota run --suite ab_hn6 --arms nycode,nycode-abs-paths-off --model claude-sonnet-5-5 --effort medium
  --k 12 --jobs 4 --no-early-stop --no-nycode-cache`, braços intercalados por tarefa pelo orquestrador, modo de
  verificador da rodada (i), camada do dono congelada (overlay `4e2b061ce284eb72`), contas do bench fora do pool da
  sessão (`ma-disable.py`), token pelo `fresh-token.sh` com a regra de vida da rodada (i), máquina quieta
  (`wait-quiet.sh`), inibidor de suspensão, `sota audit` com `SCORE_INTEGRITY: PASS`, arquivo durável no fim
  (`archive-round.sh`). Unidade: `launch-unit.sh g18-ab-hn6` (o `bench-busy.sh` vigia `g18-*`). O `bench-pr.timer`
  fica parado durante o A/B.
- Linhas de infraestrutura e de limite seguem a regra da rodada (i) (`round-i-resume.py`): saem e a célula roda de
  novo, no máximo 6 tentativas.
- Checagem de manipulação, antes de qualquer custo (`hn6-manip-check.sh`, sem tokens): o bundle de medida roda contra
  o servidor falso local (`probe/run-probe2.sh`) com o ambiente de cada braço; o primeiro pedido do tratamento tem a
  frase na descrição do `bash` e o do controle não tem, e o resto do pedido é igual. A saída da sonda vai para um
  log e o `manip-check.txt` tem só a linha do veredito (`test_manip_check.py`). O stdout do agente não mostra a
  descrição enviada (a frase entra no pedido, depois do registro da sessão), então a checagem é essa, mais as
  asserções estáticas do checkout. Falhou: o A/B não roda.

## Estatística

- Leitura primária: o agregado do TB 2.1 da rodada (i) (braço `nycode`, 81 tarefas, leitura registrada com todas as
  execuções) com R trocado pelo A/B. Para cada braço: acerto = (soma das taxas da rodada (i) nas 80 tarefas fora de
  R + taxa do braço em R) / 81; custo = (soma do custo médio por execução nas mesmas 80 + custo médio do braço em R)
  / 81; US$/acerto = custo / acerto. Constantes, na pontuação da leitura registrada (`round-i-analyze.py`: o
  timeout do agente conta como falha, então a execução 0 de `schemelike-metacircular-eval`, aprovada pelo verificador
  depois do prazo, é falha): soma das taxas 69,500; soma dos custos médios US$ 6,515.
- As tarefas de guarda não entram no agregado (ficam com as constantes da rodada (i)); entram só na regra de veto.
- Bootstrap: 20.000 reamostras, semente 20261222; em cada uma, as 12 execuções de cada braço em R são reamostradas com
  reposição (acerto e custo de uma execução andam juntos). P(Δ > 0) conta melhoras estritas; IC90 pelos percentis 5
  e 95.
- Veto de guarda: aprovações do tratamento nas 6 tarefas de guarda ≤ aprovações do controle − 4 (de 72 cada).
- O veredito é um bootstrap de Monte Carlo (20.000 reamostras, semente fixa 20261222); a tabela de poder abaixo é exata
  (binomial); a diferença entre eles é o erro de Monte Carlo.
- Fonte única do código medido: o `ab-hn6-run.sh` (`PR_HEAD`, `BASE_SHA`, `EXPECTED_PKG_DELTA`,
  `EXPECTED_BENCH_DELTA`). O `hn6-ab-analyze.py` lê essas constantes dele (placeholder ou lista vazia: NÃO MEDIDO),
  exige `--head` igual a `PR_HEAD` e que todo `launches/*/config-snapshot.txt` traga `sha=<PR_HEAD>`, `PR_HEAD=`,
  `BASE_SHA=`, `packages-delta=`, `bench-delta=` e o `verifier_mode` da rodada (i); o `git_sha` do `meta.json` do A/B é
  o commit de medida (filho do `PR_HEAD`, só com a suíte); e ao menos um `launches/*/manip-check.txt` com exatamente
  `MANIP OK`.
- Guardas de NÃO MEDIDO (`hn6-ab-analyze.py`, exit 2): meta com outra cabeça, outro braço, outro modelo ou esforço,
  outra suíte, k diferente de 12, outro overlay, `network_policy`, `verifier_mode` ou `timeout_policy` diferentes
  da rodada (i), `not_verified` diferente de `false` (no topo ou num braço);
  `sota audit` sem `SCORE_INTEGRITY: PASS`; linha de tarefa fora da suíte; linha reaproveitada (`source`,
  `reused_from_cache`, `reused_from_store`); célula contada duas vezes; réplicas diferentes de 0 a 11 em alguma
  tarefa; linha de infraestrutura contada; linha contada sem `cost_usd` numérico (no A/B ou na base); base da rodada
  (i) incompleta ou de outro código, ou `--wt` fora do `7423f7fe2f` limpo; dado ilegível.

## Regra de adoção

- ADOTA quando P(Δ acerto > 0) ≥ 0,80, a razão pontual de US$/acerto (tratamento / controle) ≤ 1,25 e o veto de
  guarda não dispara (caminho A do goal com a emenda do dono de 2026-12-21, "Acerto First e Custo Second", em
  `~/.nycode/agent/goals/goal-2026-12-17-frente-cc-pi.md`, feita antes de qualquer dado deste A/B; antes ≤ 1,00; o
  ADR-0060 entrou no `main` pelo #661, squash `de07f765be`, em 2026-12-21 14:49, antes de qualquer dado). Senão NÃO
  ADOTA.
- ADOTA: o PR segue para revisão de código, `bench-pr` oficial sem waiver e merge com CI verde. NÃO ADOTA: registro e
  fechamento do PR (no máximo 2 rodadas de correção, cada uma com emenda antes dos dados).

## Poder

`hn6-power.py <repo com docs/bench/goal-2026-12-18/round-i>` (exato, binomial, a fórmula do `hn7-power.py`; só a
condição de acerto), P(ADOTA) por k:

| Controle | Tratamento | k = 8 | k = 12 | k = 16 |
|---|---|---|---|---|
| 0,19 | 0,75 | 0,893 | 0,976 | 0,995 |
| 0,25 | 0,75 | 0,823 | 0,945 | 0,984 |
| 0,33 | 0,75 | 0,716 | 0,873 | 0,947 |
| 0,25 | 0,60 | 0,615 | 0,778 | 0,881 |
| sem efeito (0,19 a 0,33) | igual | 0,145 a 0,159 | 0,150 a 0,168 | 0,135 a 0,173 |

O k = 12 é o menor da tabela com P(ADOTA) ≥ 0,90 no caso central (0,25 contra 0,75). Na rodada (i) cada execução de R
custou US$ 0,45 a 0,55 e levou 1.087 a 2.156 s; as 24 execuções de R custam ~US$ 12, as 144 de guarda ~US$ 7
(custo médio US$ 0,01 a 0,21), e o A/B leva ~4 h com `--jobs 4`.

A tabela cobre só a condição de acerto; o veto falso (0,3 a 11%, abaixo) reduz os totais. O k = 12 dá 0,778
no caso 0,25 contra 0,60.

Condição de custo: com as constantes acima e US$ 0,488 por execução de R no controle, a regra antiga (razão ≤ 1,00)
reprovava se o custo por execução do tratamento em R passasse de ~1,12× o do controle (0,19 contra 0,75), ~1,10×
(0,25 contra 0,75) ou ~1,07× (0,25 contra 0,60). Com a margem 1,25 da emenda de 2026-12-21, o limite sobe para
~4,7× (0,19 contra 0,75: (6,515 + c) / 70,25 ≤ 1,25 × 7,003 / 69,69, c ≤ US$ 2,31). A frase acrescenta ~30 tokens
ao prefixo em cache de cada pedido; esse custo fora de R não entra na leitura (fica nas constantes).
A não inferioridade de custo não é testada em R nem nas tarefas de guarda; o agregado tolera até ~4,7x o custo do
controle em R. A regra fica como está (emenda do dono, abaixo); como o custo não é testado, o resultado traz duas saídas
descritivas, pré-registradas aqui e que não decidem: a razão US$/acerto só de R (tratamento / controle) com IC90 (mesmo
bootstrap, semente e 20.000 reamostras; reamostras em que o controle não acerta nenhuma ficam indefinidas e são
contadas) e a razão do custo médio por execução nas tarefas de guarda (tratamento / controle).

Veto de guarda (exato; taxa de falha q igual nos dois braços): com q = 0,01, 0,03 e 0,06, o veto falso dispara com
probabilidade 0,003, 0,042 e 0,107; se uma das 6 tarefas cair para 0,5 no tratamento, ele dispara com 0,876, 0,796 e
0,711.

## Desfechos

- Primário: a decisão acima.
- Secundários (descritivos, não decidem): taxa em R por braço com o IC90 da diferença; custo médio e parede mediana
  por execução em R; US$/acerto só de R e custo médio por execução nas guardas (razões tratamento / controle); uso do
  caminho da imagem nos comandos de shell (absoluto / relativo) por execução em R; parcela dos comandos de shell com
  `cd` por braço em todas as tarefas do A/B; aprovações por tarefa de guarda.
- Relato: PR, `goal-2026-12-18.md` e qualquer texto do README citam as taxas de R (x de 12 por braço) com o IC90 da
  diferença e dizem que ADOTA é decisão de gate sobre 1 tarefa de 81, não ganho geral. O Δ agregado é a diferença
  das taxas de R dividida por 81; se o IC90 dele tocar zero, o texto diz "não mostrado", não "ganho". Proibido citar
  no README (ou em qualquer texto) o agregado híbrido (80 tarefas constantes da rodada (i) + R medido) como acerto,
  custo ou US$/acerto do TB: a tabela do resultado o chama de "hybrid" e ele é só a aritmética da decisão.

## Comandos

```bash
# constantes gravadas por fill-ab-consts.py em 2026-12-21 ~14:58: PR #660, PR_HEAD 80a96e00a90f, BASE_SHA 1fda32edf50f
# (merge-base com o origin/main), EXPECTED_PKG_DELTA (15) e EXPECTED_BENCH_DELTA (31); cabeça nova exige emenda
T18=~/.local/state/bench/goal18-tools
python3 $T18/hn6-suite.py --repo <checkout> --out $T18/ab-hn6-suite.json
SUITE_JSON=$T18/ab-hn6-suite.json bash $T18/ab-hn6-checkout.sh
systemctl --user stop bench-pr.timer
bash ~/.local/state/bench/goal11-tools/launch-unit.sh g18-ab-hn6 CHECKOUT=/home/marcio/source/nycode-ab-hn6 \
  SUITE_JSON=$T18/ab-hn6-suite.json -- bash $T18/ab-hn6-run.sh
python3 $T18/hn6-ab-analyze.py --round-i ~/.local/state/bench/g18-round-i-tb21-7423f7fe2fa2 \
  --wt ~/source/nycode-bench-g18 --ab ~/.local/state/bench/g18-ab-hn6-<sha12> \
  --head 80a96e00a90fb97b3f63cb419f7dea07a991d1f1 --out <dir>
systemctl --user enable --now bench-pr.timer
python3 ~/.local/state/bench/goal11-tools/ma-disable.py anthropic --remove
python3 ~/.local/state/bench/goal11-tools/ma-disable.py anthropic2 --remove
```

## Previsão (escrita antes dos dados)

- Controle: 1 a 5 de 12 em R (agregado 3 de 16; rodada (i) 1 de 4).
- Tratamento: 8 a 12 de 12, com o caminho absoluto da imagem na maioria dos comandos que a citam.
- Custo médio por execução em R: tratamento entre 0,85× e 1,10× o controle (a execução que passou na rodada (i)
  custou US$ 0,448, dentro da faixa das que falharam).
- Guarda: diferença de −2 a +2 aprovações em 72; o veto não dispara.
- Parcela de comandos com `cd`: cai no tratamento (no CC foi 70,0% contra 82,3% do Nycode na rodada (i)).
- Δ acerto agregado do TB: +0,004 a +0,009; razão de US$/acerto entre 0,99 e 1,00.
- Decisão prevista: ADOTA.

## Desvios previstos

- Execução com erro de infraestrutura ou limite: refeita pela regra da rodada (i); conta só a refeita.
- Suspensão da máquina, troca de token ou outro bench no meio: o run para e retoma no mesmo `OUT`; as células feitas
  ficam.
- Outro bench: a unidade se chama `g18-ab-hn6`, que o `bench-busy.sh` vê (os runs do goal recusam começar com ela
  ativa); o `launch-unit.sh` recusa nome de unidade repetido.
- Cabeça do PR muda antes do A/B (correção de revisão): emenda com a cabeça nova antes de qualquer dado.
- O efeito fora de R e da guarda fica suposto nulo; a frase vai em todo pedido do TB. A guarda de 6 tarefas e o
  `bench-pr` do PR são os únicos controles desse lado, e são grossos.
- Este A/B não decide o critério final do goal: mesmo 12 de 12 leva o pass@1 do TB do Nycode na rodada (i) de 0,861
  para cerca de 0,870 (CC 0,855), e o bloqueio da rodada (ii) pelo poder do (a) vem sobretudo das internas por grupo,
  que esta mudança não toca.
- O `main` andou depois do envio: o #661 (só `bench/` e docs: ADR-0060 e o limite 1,25 do `bench-pr`) entrou como
  `de07f765be`. Não muda o produto nem o checkout de medida (que é a cabeça do PR); o merge-base continua `1fda32edf5`.
- Preços do Nycode: o build do checkout de medida regenera `packages/ai/src/providers/data/` (gitignored) a partir do
  models.dev. Antes dos dados, o sha256 do `anthropic.json` era `92dc9019e1043d35…` no checkout da rodada (i)
  (`nycode-bench-g18`, gerado em 2026-12-19 01:05), no `main` e nas árvores dos PRs. O do checkout de medida vai para
  o `lanes/status.md` depois do build; se diferir, é desvio só dos números absolutos de custo (as constantes da
  rodada (i) ficam em outra base de preço); o Δ entre os braços não muda (mesmo build nos dois).
