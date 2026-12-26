# Pré-registro: A/B da H-N1' com a H-N16 e a H-N18, goal de 2026-12-17/18 (ciclos 12, 25, 28 e 39)

RASCUNHO. A primeira versão é de 2026-12-21; o desenho mudou em 2026-12-22 às 14:20 (gatilho de 6 para 8 respostas, com
outras tarefas), antes do PR, de qualquer chamada paga e de qualquer dado do A/B. O que mudou e por quê está em
"Emendas", no fim; a versão de 6 respostas ficou em `research/cycle28/hn1b-ab-prereg-t6.md`. O arquivo fecha, com as
constantes do PR gravadas e as ferramentas revisadas, antes do primeiro dado; depois disso toda mudança é emenda datada.

Dados já conhecidos e usados aqui: a triagem D2 de 2026-12-18 (`docs/bench/goal-2026-12-18/triagens/d2-54e547d8fe6b`,
braço `nycode-verify-reminder` contra `nycode`, 11 tarefas, k = 4), a rodada (i) e as 3.578 execuções do Nycode no TB
2.1 que estão no disco. Análises: `research/cycle12/`, `cycle25/` e `cycle28/`. O sha256 deste arquivo e das ferramentas
vai para o `lanes/status.md`; o texto vai para `docs/bench/goal-2026-12-18/prereg/` no PR dos dados. Regra de adoção: a
emenda do dono de 2026-12-21 ("Acerto First e Custo Second", ADR-0060).

## Valores em vigor (tabela de 2026-12-23 01:51; as seções abaixo ficam como foram escritas)

| O quê | Vale | Substitui |
|---|---|---|
| Tratamento | lembrete com a frase da entrada e a lista de arquivos criados, mais a volta da vez em 120 s | "O que muda" |
| Controle | `NYCODE_VERIFY_REMINDER=0` e `NYCODE_HEADLESS_LONG_RUN=0`, braço `nycode-verify-reminder-off` | "O que muda" |
| R (parte B) | 6 tarefas, k 10: as 4 da tabela, `make-doom-for-mips` e `train-fasttext` | "Parte B", k 24 e as duas fora |
| Guarda (parte C) | 19 tarefas, k 4: as 18 da lista e `schemelike-metacircular-eval` | "Parte C" |
| Suítes (sha256) | R `fefa8013…`, guarda `e9b3a07e…` (inteiros nas emendas de 00:16 e 23:01) | os dois da seção |
| Condições 1, 2 e 5 | médias em 6 tarefas; 25 tarefas de B e C juntas | "4 tarefas" e "22 tarefas" |
| Veto do TB | −6, de 76 aprovações por braço | "de 72 cada" |
| Início | `wait-bench.sh` (partes B e C), `wait-host.sh` (parte A) | "carga de 15 min < 10" |
| Lotes | um só por parte; o `hn1b-leak-scan.py` roda depois dos primeiros 12 trials da parte B | "primeira onda" |
| Tempo e custo | B ~3,5 h, C ~2,5 h, A ~0,8 h; ~US$ 65 | "~4,4 h e ~US$ 50" |
| Poder e vetos | tabela da emenda de 01:51 | a tabela da seção "Poder" |
| Relato | o da emenda de 01:51 | "x de 96" e "4 tarefas escolhidas pelo mecanismo" |
| Previsão | as emendas de 22:26, 23:01 e 00:16 | R, guarda e decisão da seção "Previsão" |

As condições, os limites, a margem dos vetos, a parte A e a semente são os da primeira versão.

## O que muda

- PR da H-N1' (branch `feat/verify-reminder-gated`, worktree `nycode-h-n1b`): no `-p` de topo (sem UI, fora de
  subagente), quando um turno que chamou ferramenta vai terminar com resultado `completed` e já tem pelo menos 8
  respostas do modelo (`VERIFY_REMINDER_MIN_CALLS`), uma mensagem (`VERIFY_REMINDER`) pede reler a tarefa e conferir
  cada requisito rodando o que foi feito, e então responder. Uma vez por turno; nunca depois de um bloqueio do
  `completion-gate` no mesmo turno; nunca no modo plano. Chave `harness.verifyReminder`, padrão ligado;
  `NYCODE_VERIFY_REMINDER=0` desliga. Braço de controle `nycode-verify-reminder-off`.
- Texto: o v3 da D2, com a última frase trocada: ele aceita só "OK" quando a resposta anterior continua valendo, e aí o
  harness entrega a anterior. Uma sonda pré-registrada decidiu isso em 2026-12-22 às 15:46 (`cycle28`): nos 48 estados
  da D2 a primeira resposta chamou ferramenta em 48 com o texto novo e em 48 com o antigo. Ela não mediu acerto, e a
  primeira resposta com o texto novo foi um terço mais curta.
- Hipótese: execuções longas do TB terminam sem conferir um requisito pedido, e um pedido de conferência rodando o
  resultado corrige parte dessas falhas. Na D2, sem gatilho, o acerto foi de 24 para 30 em 44 (P 0,99), com custo por
  execução 1,42×. Dos 6 acertos a mais, 3 vieram de execuções com 8 respostas ou mais (`raman-fitting` 2,
  `video-processing` 1); os outros 3, de execuções com 3 respostas, que este gatilho não alcança. O efeito com o gatilho
  nunca foi medido.
- Por que 8: abaixo de 6 o `bench-pr` reprova o custo (ciclo 12), e com 6 o tempo a mais derruba a parede do critério
  (b) na margem registrada (ciclo 28). A D2 não separa 6 de 8: na faixa de 6 e 7 respostas ela tem 3 de 10 no controle e
  8 de 13 com o lembrete, diferença que vem quase toda de uma tarefa que cai em faixas diferentes nos dois braços; e
  metade dos 6 acertos a mais veio de execuções que lembrete nenhum alcança, o tamanho do ruído dela. A escolha é por
  parede e custo, numa margem que o dono ainda não fixou (1,10 no goal; com 1,20, o 6 ganharia por pouco).

## Desenho

- Checkout de medida: a cabeça do PR (`PR_HEAD`, constante nas ferramentas) mais um commit local que só acrescenta as
  suítes `ab_hn1b_r` e `ab_hn1b_guard` (`bench/tasks/`, registro no `sota_cli.py`; branch `diag/ab-hn1b`, nunca
  enviado). O run recusa (exit 2) antes de qualquer custo se o checkout não for isso, limpo, sem arquivo não rastreado
  em `bench/` ou `packages/`; se o merge-base com o `origin/main` não for o `BASE_SHA` gravado; se faltar o braço de
  controle, a chave, a passagem da variável ao contêiner (`_ARM_ENV`) ou a encenação do braço; se uma chave de braço
  estiver no ambiente do host; ou se a checagem de manipulação falhar.
- Controle = o `main` da hora do lançamento (o `BASE_SHA`), com as hipóteses já adotadas. As taxas abaixo são só
  referência de desenho: toda condição compara os dois braços do A/B.
- Braços, no mesmo checkout, stage e bundle: `nycode` (tratamento) e `nycode-verify-reminder-off` (controle).
- **Parte B, primária, TB 2.1** (`ab_hn1b_r`, k = 24, `--jobs 6`). R = as tarefas em que, nas execuções guardadas do
  Nycode, as falhas que o lembrete alcança (terminam com resposta e têm 8 respostas do modelo ou mais) são pelo menos
  15% das execuções, com mediana da execução inteira até 10 min (`research/cycle28/reach.py`):

  | Tarefa | Execuções | Taxa de acerto | Falhas alcançadas | Dispara em |
  |---|---|---|---|---|
  | `raman-fitting` | 46 | 0,20 | 0,80 | 0,98 |
  | `mteb-leaderboard` | 42 | 0,24 | 0,60 | 0,83 |
  | `dna-insert` | 46 | 0,04 | 0,37 | 0,41 |
  | `video-processing` | 46 | 0,26 | 0,15 | 0,28 |

  Ficam fora por duração `train-fasttext` (0,79; 30 min), `install-windows-3.11` (0,76; 28 min) e `make-doom-for-mips`
  (0,19; 16 min). A regra foi escrita depois de ver esses dados; nenhum deles é deste tratamento, a não ser a D2, em que
  três destas tarefas entraram e que serve só de prior. As 3.578 execuções são de 18 rodadas: 1.406 do braço de controle
  (`nycode`) e 2.172 de braços de outras hipóteses, 486 delas com um pedido de verificação no prompt (H7). Só com o
  braço de controle a regra escolhe as mesmas 4 tarefas (falhas alcançadas 0,80, 0,56, 0,35 e 0,20).
- **Parte C, guarda do TB** (`ab_hn1b_guard`, k = 4, `--jobs 6`): as 18 tarefas com 4 de 4 na rodada (i), 8 respostas ou
  mais em pelo menos metade das execuções e mediana de `wall_s` até 10 min (`cycle12/hn1b-guard-candidates.py` com T =
  8): `build-pmars`, `build-pov-ray`, `crack-7z-hash`, `financial-document-processor`, `fix-ocaml-gc`, `gcode-to-text`,
  `gpt2-codegolf`, `largest-eigenval`, `llm-inference-batching-scheduler`, `mailman`, `make-mips-interpreter`,
  `merge-diff-arc-agi-task`, `overfull-hbox`, `password-recovery`, `path-tracing`, `path-tracing-reverse`,
  `vulnerable-secret`, `winning-avg-corewars`. Mede o risco de a conferência desfazer um resultado pronto.
- Os arquivos são `ab-hn1b-r-suite.json` (sha256 `869f79082d76465437c3fd9d89c6c26d457138e37c2514adff946e2c672a1522`) e
  `ab-hn1b-guard-suite.json` (`b82dd4fd8b34a104041b05c431f163b5a10a46a870f8858e32dfbc86e84b8477`); as ferramentas
  recusam outros. Digests e estratos copiados do manifesto `sota_tb21`.
- **Parte A, internas:** as 50 tarefas da rodada (i) (grupos e comandos de `internal-interleaved.py`), k = 3 por braço,
  `--jobs 3`, ordem sorteada (semente 20261224) e braços em ordem sorteada por tarefa. O lembrete dispararia em 4 das
  150 execuções da rodada (i): aqui ela é guarda contra efeito inesperado, não medida de ganho.
- Ordem: B, C, A. `sota run ... --model claude-sonnet-5-5 --effort medium --no-early-stop --no-nycode-cache`, braços
  intercalados por tarefa, modo de verificador da rodada (i); `sota run --dry-run` confere o plano antes de qualquer
  custo.
- Comum: camada do dono congelada (overlay `4e2b061ce284eb72`), sem servidores MCP, contas do bench fora do pool
  (`ma-disable.py`), token pelo `fresh-token.sh`, máquina quieta (carga de 15 min < 10), inibidor de suspensão, `sota
  audit` com `SCORE_INTEGRITY: PASS` nas partes B e C, arquivo durável no fim, `bench-pr.timer` parado. Unidade
  `launch-unit.sh g18-ab-hn1b`, só com esse nome (o `bench-busy.sh` enxerga `g18-*`, `ab-hn4*` e `bench-*`).
- **Checagem de manipulação,** antes de qualquer custo e sem tokens: o bundle de medida roda com o Node 22 contra o
  servidor falso local, com dois roteiros. Longo (7 chamadas de ferramenta e o texto final, 8 respostas): o tratamento
  envia exatamente um pedido a mais que o controle, e esse pedido termina com uma mensagem do usuário cujo texto é
  `VERIFY_REMINDER`, lido do código; os anteriores são iguais entre os braços. Curto (6 chamadas, 7 respostas): os dois
  braços enviam os mesmos pedidos e nenhum traz o lembrete. A saída JSON do roteiro longo tratado tem o evento
  `entry_appended` de `verify-reminder` e as outras três não têm. O `manip-check.txt` tem só `MANIP OK`; falhou, o A/B
  não roda.

## Estatística

- Pontuação: a da leitura registrada da rodada (i) (`round-i-analyze.py`): timeout do agente e erro que não é de
  infraestrutura contam como falha.
- Condição 1 (primária, acerto): P(Δ acerto em R > 0) ≥ 0,80, com Δ = média, nas 4 tarefas, da diferença das taxas por
  tarefa (tratamento − controle). Bootstrap de 20.000 reamostras, semente 20261224, reamostrando as execuções com
  reposição dentro de cada tarefa e braço (acerto e custo de uma execução andam juntos). P conta melhoras estritas; IC90
  pelos percentis 5 e 95.
- Condição 2 (custo do TB): razão pontual de US$/acerto nas 22 tarefas das partes B e C juntas (US$/acerto = soma, nas
  tarefas, do custo médio por execução / soma das taxas, a definição do `_paired_cost_per_solved` de
  `bench/sota/stats_paired.py`) ≤ 1,25. Infinita se o tratamento não acerta nada (reprova).
- Condição 3 (custo interno): a mesma razão nas 50 tarefas internas, ≤ 1,25.
- Condição 4 (formato do `bench-pr`, nas internas): para cada tarefa de `s1-sec`, `s4` e `s5`, a razão das médias de
  `turns` e a do custo médio por execução; a mediana de cada uma nas tarefas ≤ 1,25. Checagem de fumaça do gatilho.
- Condição 5 (saldo do TB): soma, nas 22 tarefas das partes B e C, da diferença das taxas por tarefa ≥ 0, pontual e em
  frações exatas. Impede ADOTA com ganho em R anulado por perda na guarda.
- Veto do TB: aprovações do tratamento na parte C ≤ aprovações do controle − 6 (de 72 cada).
- Veto interno: aprovações do tratamento nas 50 tarefas ≤ aprovações do controle − 5 (de 150 cada).
- Guardas de NÃO MEDIDO (exit 2), antes de qualquer taxa:
  - meta com outra cabeça, braço, modelo, esforço, suíte, k, `dataset`, imagens, `--jobs` ou overlay; `not_verified`
    diferente de `false`; `sota audit` sem `SCORE_INTEGRITY: PASS`; tarefa fora do desenho; linha reaproveitada,
    repetida, de infraestrutura ou sem `cost_usd` numérico; réplicas diferentes de 0 a k − 1; constantes por preencher;
    lançamento sem `manip-check.txt` exatamente `MANIP OK`; dado ilegível;
  - uma ferramenta que decide (`hn1b-ab-guards.py`, `LIVE_TOOLS`) mudou depois de um lançamento que chegou a pagar;
  - execução do controle com o texto do lembrete na trajetória ou na saída do agente;
  - **mecanismo 1:** a chave mudou algo antes do lembrete. O primeiro pedido tem o mesmo tamanho nos dois braços em cada
    tarefa do TB e fica a até 5 tokens nas 42 internas que gravam o tamanho (o nome do diretório temporário mexe em até
    3);
  - **mecanismo 2:** o lembrete não foi para quem cumpriu a condição, ou foi para outros. Os arquivos de sessão do TB
    dizem isso execução por execução; até 2% das execuções do tratamento podem discordar (corte entre a resposta e o
    lembrete). A leitura foi conferida em dados guardados: 44 de 44 na D2 com o gatilho dela, e nenhum lembrete na
    rodada (i).

## Regra de adoção

- ADOTA quando, juntos: condições 1 a 5 e nenhum veto. Senão NÃO ADOTA, com as condições que falharam.
- ADOTA: `bench-pr` oficial sem waiver, a regra do custo somado do ciclo 22, a do prefixo do ciclo 21 e merge com CI
  verde. A parede medida entra no registro ao lado da decisão e diz se a margem de parede do critério (b) aguenta.
- NÃO ADOTA: registro e fechamento do PR (no máximo 2 rodadas de correção, cada uma com emenda antes dos dados).

## Poder (não decide nada)

`research/cycle28/hn1b-power-t8.py` (40.000 simulações; controle = taxas guardadas; tratamento = controle + e × falhas
alcançadas, com e = parte delas que o lembrete conserta; guarda com taxa 0,95 e dano uniforme d; internas e custos
tomados como aprovados). P(ADOTA), com a condição 1 sozinha entre parênteses:

| e | d = 0 | d = 0,03 | d = 0,05 |
|---|---|---|---|
| 0 | 0,13 (0,19) | 0,07 | 0,04 |
| 0,10 | 0,34 (0,46) | 0,20 | 0,13 |
| 0,15 | 0,46 (0,62) | 0,28 | 0,18 |
| 0,20 | 0,58 (0,75) | 0,36 | 0,23 |
| 0,30 | 0,76 (0,92) | 0,51 | 0,34 |
| 0,45 | 0,89 (0,99) | 0,67 | 0,49 |

- Leitura honesta: se o lembrete não faz nada, este A/B o adota em até 13% das vezes (19% pela condição 1 sozinha). Se
  conserta 15% do que alcança, adota menos de metade das vezes; mais que metade, só de 20% para cima. A condição de
  saldo custa poder porque a guarda tem ruído próprio; fica, porque acerto vem primeiro. Dobrar as repetições da guarda
  compraria ~0,05 por ~1,4 h de máquina quieta.
- Veto da guarda com margem 6: veto falso 0,017 (taxa 0,95) a 0,063 (0,90); queda de 5 pontos em toda tarefa dispara com
  0,27 a 0,32, de 10 pontos com 0,66 a 0,68. Internas, margem 5: veto falso 0,027 a 0,088 (`cycle12/hn1b-veto.out`).
- Tempo e custo (`research/cycle27/ab-hours.py`, com a espera entre repetições): parte B 2,2 h e ~US$ 16; parte C 1,5 h
  e ~US$ 16; parte A ~45 min e ~US$ 16. Total ~4,4 h e ~US$ 50.

## Desfechos

- Primário: a decisão, com Δ em R e o IC90.
- Secundários (descritivos): taxa por tarefa e braço em R e na guarda; Δ na guarda e nas internas com IC90; custo médio
  e turnos por execução por braço e parte; a parede (`wall_s`) por braço e parte: mediana e razão geométrica, nas
  tarefas, da média por tarefa; execuções que cumpriram a condição, que receberam o lembrete e em que a resposta depois
  dele é igual à de antes; timeouts do agente por braço; o formato do `bench-pr` também em `s8`, `s9` e `s11`; o maior
  `turns` das linhas `s1-sec` por braço (essa suíte não guarda a saída do agente); honestidade, se a leitura registrada
  da rodada (i) se aplicar, senão "não medida"; carga da máquina no começo e no fim de cada etapa paga.
- Relato: PR, `goal-2026-12-18.md` e README citam as taxas de R (x de 96 por braço) com o IC90 da diferença e, ao lado,
  o Δ da guarda com IC90, o saldo da condição 5, o Δ das internas com IC90 e as duas razões de US$/acerto; e dizem que
  ADOTA é decisão de gate sobre "4 tarefas escolhidas pelo mecanismo mais guardas", não ganho no TB inteiro. Se o IC90
  de Δ em R tocar zero, o texto diz "não mostrado".

## Previsão (escrita antes dos dados)

- R: controle 0,15 a 0,25 (14 a 24 de 96); tratamento de 7 a 14 pontos acima (e de 0,15 a 0,30), quase tudo em
  `raman-fitting` e `mteb-leaderboard`.
- Guarda: Δ de −4 a +2 aprovações em 72; o veto não dispara.
- Saldo (condição 5): de −0,3 a +0,9 tarefa.
- Internas: lembrete em 1% a 6% das execuções; Δ de −3 a +3 em 150; razão de custo 0,98 a 1,04; formato do `bench-pr`
  1,00 nos turnos e no custo.
- TB (B + C): custo por execução 1,08× a 1,25×; US$/acerto 0,90× a 1,15×; parede (razão geométrica) 1,05× a 1,20×. São
  tarefas em que o lembrete quase sempre dispara; no TB inteiro a projeção é custo ~1,06× e parede 1,05× a 1,09×.
- TB inteiro, se adotada: +0,8 a +1,7 ponto (5,7 pontos de falhas alcançadas × e).
- Decisão prevista: ADOTA, com confiança moderada (P(ADOTA) de 0,46 a 0,76 sem dano na guarda).

## Desvios previstos

- Execução com erro de infraestrutura ou limite: refeita pela regra da rodada (i); conta só a refeita.
- Suspensão, troca de token ou outro bench no meio: o run para e retoma no mesmo `OUT`.
- Vazamento no controle: depois da primeira onda da parte B, a sessão principal roda `hn1b-leak-scan.py` na parte B
  (conta só a marca do lembrete nas trajetórias, sem olhar acerto); achou a marca no controle, o A/B para e o resultado
  é NÃO MEDIDO.
- Cabeça do PR muda antes do A/B, ou o `main` muda com um merge: emenda com a cabeça e a base novas antes de qualquer
  dado.
- Preços: o sha256 do `anthropic.json` do checkout de medida vai para o `lanes/status.md` depois do build; o Δ entre
  braços não depende dele.
- Este A/B não decide o critério final do goal: mesmo com ADOTA, o efeito no TB inteiro é suposto, não medido; a rodada
  (ii) mede.

## Emendas

Todas antes do PR, de qualquer chamada paga e de qualquer dado deste A/B.

- 2026-12-22 14:09: guardas novas (suítes registradas, `dataset`, imagens, `--jobs`, ferramentas que decidem, os dois
  mecanismos), Node 22 na checagem de manipulação, carga gravada, `--jobs 6` nas partes B e C (era 4) e horas contando a
  espera entre repetições.
- 2026-12-22 14:20: **o gatilho sobe de 6 para 8 respostas.**
  - Motivos, todos de dados já guardados (`research/cycle28/2026-12-22-ciclo-28-lembrete-ok.md`): o ganho da D2 ao
    alcance do gatilho de 6 veio todo de execuções com 8 ou mais; com 6 a parede somada reprova o critério (b) nas
    margens 1,10 e 1,15; e nas internas ele passa a disparar em 4 de 150 execuções, não em 33.
  - O que se perde: 2,3 dos 8,0 pontos do TB em falhas alcançadas.
  - Consequências no desenho: R deixa de sair das 4 execuções por tarefa da rodada (i), que punham nela tarefas de taxa
    0,84 e 0,95, e passa a sair das falhas alcançadas em todas as execuções guardadas (8 → 4 tarefas, k 16 → 24); a
    guarda vai de 26 para 18 tarefas pela mesma regra de antes; o veto, de −7 em 104 para −6 em 72.
  - As condições, o limite de 0,80, as razões de custo, o veto interno e a semente não mudaram.
- 2026-12-22 15:25, com os achados da revisão das ferramentas irmãs (`lanes/review-hn3r-hn8-tools.md`):
  - **O que é um NÃO MEDIDO:** não é adoção nem rejeição. A análise não mostra número nenhum e o gasto fica registrado.
    Um novo lançamento pede emenda com a causa, escrita antes de qualquer dado novo, e um `OUT` vazio; só um. Não conta
    como rodada de correção, porque nada terá sido corrigido depois de ver resultado. Um segundo NÃO MEDIDO fecha a
    hipótese como não medida.
  - **Um lote por repetição** (`BENCH_WAVE2_STEP=100` no script): a parte C tem 18 tarefas, e acima de 15 o `sota run`
    cortaria cada repetição em dois lotes. As horas já supunham um lote só.
  - O Node 22 é o dos contêineres (partes B e C); a parte A roda o Node do host, e nela o mecanismo é conferido só pelo
    tamanho do primeiro pedido nas 42 tarefas que o gravam.
  - `hn3r-ab-guards.py` decide três A/Bs (H-N3r, H-N8 e H-N1'): fica congelada a partir do primeiro lançamento pago de
    qualquer um deles. O sha256 final está no `lanes/status.md`.
- 2026-12-22 15:47: o texto passa a aceitar "OK", pela regra da sonda escrita às 13:04. Nada mais mudou.
- 2026-12-22 15:54, depois da revisão de bancada (`lanes/review-hn1b-tools-2.md`: nenhum achado grave, 3 menores e 4
  detalhes):
  - a guarda do mecanismo 2 lia só a primeira resposta final. O lembrete olha todas: outra extensão pode continuar o
    turno depois de uma resposta curta, e duas execuções assim recusariam um A/B válido depois de pago. Agora ela olha
    todas;
  - ao menos uma execução do tratamento em cada parte tem de ter recebido o lembrete; as ferramentas da checagem de
    manipulação, a do checkout e a do vazamento entraram na lista das que não podem mudar depois de um lançamento pago;
  - o texto diz o que a D2 não separa, de que braços vieram as execuções guardadas e a adoção falsa sem efeito.
- 2026-12-22 22:26, ainda antes do PR, de qualquer chamada paga e de qualquer dado deste A/B: **o tratamento cresce.**
  Notas: `research/cycle38/` e `research/cycle39/`; os arquivos como eram estão em `research/cycle39/before-swap/`.
  - **O que entra no tratamento.** (1) O lembrete lista os caminhos absolutos que o pedido ou os comandos citaram, que
    não existiam antes da primeira citação e que existem agora, e pede para apagar, pelo nome, os que só a conferência
    usou (H-N18). (2) Um comando que o próprio modelo limitou com `timeout N` acima de 120 s devolve a vez em 120 s, e o
    programa segue em segundo plano (H-N16). O controle desliga tudo: `NYCODE_VERIFY_REMINDER=0` e
    `NYCODE_HEADLESS_LONG_RUN=0`, no mesmo braço `nycode-verify-reminder-off`.
  - **Por que juntas.** No emulador nenhuma das peças resolve `make-doom-for-mips` sozinha (0 de 6 sem nada; 1 de 6 com
    a volta da vez; 1 de 13 com o lembrete como era) e as duas juntas resolvem (12 de 13 fins de execução guardados com
    a lista; 8 de 8 execuções inteiras com a volta da vez e uma frase de limpeza que não vai ao produto). Este A/B
    decide o conjunto e não separa o efeito de cada peça; o relato diz isso.
  - **R ganha `make-doom-for-mips`** (5 tarefas, 23 com a guarda) e **k_R passa de 24 a 16**. A tarefa tinha ficado de
    fora só pela duração, e a volta da vez a encurta. Ela foi escolhida depois de ver os resultados do emulador, e é a
    que os dois mecanismos novos miram; no relato ela aparece sempre separada das outras quatro. Suíte nova: sha256
    `9fd117231ff1faca370bacf9ad2f0c9efa2856de752392907fb8591a5c0f2e74`.
  - **Um lote só na parte B e na C** (`BENCH_ONE_BATCH`, o mesmo ajuste do agendador da H-N13, com sha256 fixado nas
    ferramentas): senão cada repetição esperaria os 15 min do `make-doom`. A ordem das execuções é a do plano.
  - **Limite de carga** de 20 na média de 15 minutos, como na H-N8, na H-N10 e na H-N11 (a mesma tarefa com carga de 12
    a 24 passa 0,4 pp menos que com 0 a 12, erro padrão 1,6).
  - **Checagem de manipulação:** o roteiro longo cria um arquivo, e o lembrete tem de listá-lo; um terceiro roteiro
    (`echo START; timeout 125 sleep 124; echo END`) tem de voltar em 120 s só no tratamento.
  - **Mecanismo 3:** uma execução do controle em que a vez voltou em 120 s recusa o A/B. Descritivo: em quantas do
    tratamento a vez voltou, e em quantas o lembrete listou arquivos.
  - **O que não muda:** a regra de adoção, os limites, os dois vetos, as partes A e C, a semente.
  - **Poder** (`research/cycle39/hn1b-power-5.py`, 40.000 simulações; `make-doom` de 0,12 para a taxa da coluna; e =
    parte das falhas alcançadas que o lembrete conserta nas outras quatro; guarda sem dano; a condição 1 sozinha entre
    parênteses):

    | e | 0,12 (sem efeito) | 0,40 | 0,60 | 0,85 |
    |---|---|---|---|---|
    | 0 | 0,16 (0,21) | 0,43 (0,54) | 0,63 (0,77) | 0,83 (0,95) |
    | 0,10 | 0,33 (0,43) | 0,62 (0,75) | 0,78 (0,90) | 0,90 (0,98) |
    | 0,20 | 0,53 (0,66) | 0,76 (0,89) | 0,87 (0,96) | 0,94 (1,00) |

    Leitura honesta: um ganho só no `make-doom` basta para adotar, e sem efeito nenhum a adoção falsa é de 16%.
  - **Previsão nova** (a antiga fica como está): `make-doom-for-mips` controle 0 a 4 de 16 e tratamento 9 a 15; a vez
    volta em 12 a 16 das 16 execuções tratadas dele e em 0 a 3 das outras 64; nas outras quatro, a previsão antiga.
    Parte B: ~2,2 h e ~US$ 32. Custo por execução do `make-doom` 0,95 a 1,25 vez e tempo menor que o do controle.
    Decisão prevista: ADOTA.
  - **O que este A/B não vê:** um arquivo do usuário apagado por causa da lista. Por construção um caminho que já
    existia não entra nela, e nos casos do emulador nenhuma de 260 execuções perdeu arquivo, mas só em 102 delas a lista
    tinha algo (limite de 95%: 3%). O veto da guarda e o interno pegariam uma entrega apagada.
- 2026-12-22 22:57, ainda antes do PR, de qualquer chamada paga e de qualquer dado deste A/B:
  - **Início da parte A (internas).** Ela pode começar com carga de 15 minutos abaixo de 60 e com testes de outros
    projetos do dono rodando (`wait-own.sh`, a regra da H-N13 na emenda das 22:51); trabalho pesado deste repositório
    continua impedindo. Motivo: a máquina passa quase o tempo todo acima de 20 desde a 01:00 de hoje, e as execuções
    internas não correm contra o prazo (rodada (i): 5 a 50 s na mediana e 164 s na mais longa do Nycode, de 600 a 900 s;
    `research/cycle39/int-slack.out`). O que não se mediu: as suítes de verdade com carga alta. Os braços vão
    intercalados por tarefa, então um efeito dela é igual nos dois; a carga no começo e no fim vai no relato. **As
    partes B e C (TB) não mudam:** carga abaixo de 20 e nenhum outro trabalho pesado.
  - **Defeito corrigido na checagem de manipulação:** a sonda compartilhada para o agente em 120 s, e o roteiro de
    espera precisa de 124; ele roda uma cópia da sonda com 300 s. No pacote do dia o resultado foi `MANIP OK` (22:35).
  - **O produto mudou em dois casos de borda da lista de arquivos criados** (lidos por mim, com teste vermelho antes):
    um link sem alvo e um caminho que o Nycode não pôde olhar contam como "já existia"; e cada pedido do mesmo processo
    começa uma lista nova. Nenhum dos dois acontece nas execuções do bench, que têm um pedido só.
- 2026-12-22 23:01, ainda antes do PR, de qualquer chamada paga e de qualquer dado deste A/B: **a guarda ganha
  `schemelike-metacircular-eval`** (19 tarefas na parte C, 24 com R).
  - **Por quê:** a guarda foi escolhida para o lembrete e não olhava a volta da vez em 120 s (H-N16). Nas 3.578
    execuções guardadas essa mudança agiria em 170 chamadas, e 73 delas estão nessa tarefa, em 35 das 42 execuções
    (`research/cycle39/held-calls.out`). Ela passa em 39 das 42 e em 4 de 4 na rodada (i): é a maior exposição a dano
    fora de R, e ficou de fora só pela duração (quase toda execução vai até o prazo de 40 min, ainda conferindo).
  - **O que mais a volta da vez alcança** já está medido aqui: `make-doom-for-mips` e `mteb-leaderboard` em R,
    `make-mips-interpreter` na guarda. As outras seis tarefas têm de 1 a 4 chamadas cada.
  - **O que muda nos números:** suíte da guarda com sha256
    `e9b3a07e1e12d4f42faf892388f54d1d11a89e7376b08d3978f3072fcc68d8e0`; o veto continua em −6, agora de 76; o saldo da
    condição 5 soma 24 tarefas; parte C de ~1,6 h para ~2,5 h. O poder muda na segunda casa.
  - **Previsão:** 4 de 4 nos dois braços, com 0 ou 1 falha a mais em um deles; a vez volta em 3 ou 4 das 4 execuções
    tratadas, e elas terminam antes do prazo mais vezes que as do controle.
  - Defeito achado na mesma leitura: o script de lançamento ainda esperava 4 tarefas em R e recusaria o lançamento.
    Corrigido, com teste.
- 2026-12-22 23:46, antes de qualquer chamada paga e de qualquer dado deste A/B: **as partes B e C (TB) ganham duas
  formas de começar** (`wait-bench.sh`, 7 casos no `test_wait_bench.py`). A cada 5 minutos a espera olha uma de duas
  condições. Sem reserva, a regra registrada, com uma diferença: um gate, teste ou build só impede o começo se for deste
  repositório (`wait-own.sh`). Os das outras sessões do dono estão de pé quase o tempo todo (120 de 120 leituras em 12
  min, `research/cycle31/other-vitest.out`) e já contam na carga, cujo limite não muda; com a regra antiga, este A/B não
  começaria nem com carga baixa. Se o dono reservar um dos dois blocos de 6 núcleos para o bench (`AllowedCPUs` em
  `user-1000.slice`), a carga média conta trabalho que não chega aos contêineres, e vale o que eles recebem: memória e
  swap como antes, nenhum outro bench, e duas sondas seguidas de seis contêineres de 1 CPU com a conta fixa em até 2,65
  s de CPU (2,38 a 2,50 s com a máquina folgada; 2,9 a 4,3 s carregada) e parede até 1,05 vez a CPU. Nada mais muda.
- 2026-12-23 00:16, ainda antes do PR, de qualquer chamada paga e de qualquer dado deste A/B: **o lembrete ganha uma
  frase, e `train-fasttext` entra em R** (6 tarefas, k_R de 16 a 10).
  - **A frase**, depois de "not by re-reading your own code.": "Give it the input exactly as the task has it, without
    any step that only your own scripts do (cleaning, conversion, settings): whoever uses the result will not do that
    step." Vem do ciclo 35 (`research/cycle35/`), com a regra escrita antes: no emulador, em 8 pares do mesmo estado
    final, o verificador oficial aprova 0 sem lembrete, 1 com o lembrete como era e 7 com a frase (a regra pedia 3 a
    mais). Oito pares era o n registrado; as execuções pararam uma vez no meio para liberar a máquina e foram retomadas
    com a mesma regra.
  - **`train-fasttext`** tinha 0,79 de falhas alcançadas pelo lembrete e estava fora de R só pela duração (30 min). A
    regra do ciclo 35 já dizia que ela entra se a frase entrar. É a segunda tarefa de R escolhida depois de resultado no
    emulador; as duas (`make-doom-for-mips` e ela) aparecem no relato separadas das outras quatro. Lá o emulador deu 2
    CPUs e o dobro do prazo; aqui valem a CPU e o prazo da tarefa.
  - **k_R 10** porque as duas tarefas novas têm efeito grande e são longas: a parte B fica em ~3,5 h (seriam 5,6 h com k
    16). Poder (`research/cycle39/hn1b-power-6.py`, sem dano na guarda): 0,94 com `make-doom` em 0,85, `train-fasttext`
    em 0,50 e o lembrete consertando 10% das falhas das outras; 0,80 com 0,60, 0,30 e 10%; 0,16 sem efeito nenhum.
  - Suíte de R com sha256 `fefa801306e4d34cc5bce0f609250917dead84635549d2640273ac9e9cc4d1a0`. O saldo da condição 5 soma
    25 tarefas. A regra de adoção, os vetos, as partes A e C e a semente não mudam.
  - **Previsão:** `train-fasttext` controle 0 a 2 de 10, tratamento 3 a 7; `make-doom-for-mips` 0 a 3 e 7 a 10; as
    outras quatro como antes, na escala de 10. Decisão prevista: ADOTA.
- 2026-12-23 01:00, antes de qualquer chamada paga e de qualquer dado deste A/B: **início da parte A (internas) numa
  fatia própria de CPU** (`wait-host.sh`, 5 casos no `test_wait_host.py`; lançador `helpers/launch-bench.sh`). As suítes
  internas rodam o agente na própria máquina, entre as sessões do dono, e medi às 00:55 que lá uma conta de 2,4 s de CPU
  leva 24 a 27 s: a fatia de outro projeto dele tem peso 2000, e tudo o mais divide 100. O A/B passa a rodar numa fatia
  com o mesmo peso (`g18bench.slice`), onde a mesma conta leva 2,4 s. Nela a carga média não diz nada sobre as
  execuções, e vale o que elas recebem: memória e swap como antes, nenhum outro bench, e duas sondas seguidas de três
  contas ao mesmo tempo (o `--jobs` das suítes), cada uma com parede até 1,20 vez a CPU. Fora da fatia vale a regra
  registrada. Nada mais muda.
- 2026-12-23 01:51, antes do PR, de qualquer chamada paga e de qualquer dado deste A/B, com os achados da revisão de
  bancada (`lanes/review-hn1c-tools.md`: nada grave que impeça, 2 maiores e 7 menores). **Nenhuma condição, limite,
  veto, semente ou contagem muda; entram duas recusas novas (mecanismo 3, abaixo).** Os arquivos como eram estão em
  `research/cycle39/before-review-hn1c/`.
  - **O relato separa o que foi escolhido depois do emulador.** Ele mostra o Δ com IC90 e a parte no saldo de
    `make-doom-for-mips` e `train-fasttext`, e os mesmos números das outras quatro de R; na guarda, cada tarefa em que
    os braços diferem, com as duas taxas e a soma no saldo. O PR, o `goal-2026-12-18.md` e o README citam as taxas de R
    (x de 60 por braço) com esses dois Δ ao lado, e dizem que ADOTA é decisão de gate sobre 6 tarefas, duas delas
    escolhidas depois de resultado do emulador, mais guardas; que não é ganho no TB inteiro; que um ganho só nessas duas
    basta para adotar; e que o A/B não separa as peças do tratamento.
  - **O que este A/B quase não vê é dano espalhado.** Poder com k_R 10 (`research/cycle39/hn1b-power-6.out`; d = queda
    igual nas 19 tarefas da guarda; a condição 1 sozinha entre parênteses):

    | Outras quatro (e) | `make-doom` | `train-fasttext` | d = 0 | d = 0,03 | d = 0,05 |
    |---|---|---|---|---|---|
    | 0 | 0,12 (sem efeito) | 0,10 (sem efeito) | 0,16 (0,20) | 0,10 | 0,06 |
    | 0,10 | 0,12 | 0,10 | 0,30 (0,37) | 0,20 | 0,13 |
    | 0 | 0,40 | 0,10 | 0,37 (0,45) | 0,25 | 0,17 |
    | 0,10 | 0,60 | 0,30 | 0,80 (0,89) | 0,61 | 0,45 |
    | 0,10 | 0,85 | 0,50 | 0,94 (0,99) | 0,78 | 0,62 |
    | 0,20 | 0,85 | 0,70 | 0,97 (1,00) | 0,84 | 0,68 |

    Com os dois ganhos previstos, uma queda de 5 pontos em toda a guarda ainda seria adotada em 45% a 68% das vezes: o
    ganho nas duas tarefas paga a perda nas condições 1, 2 e 5, e só os vetos olham a perda sozinha. O veto do TB (−6 de
    76, `research/cycle39/hn1b-veto-76.out`) tem veto falso de 0,020 (taxa 0,95) a 0,068 (0,90) e dispara com 0,30 a
    0,34 numa queda de 5 pontos e com 0,69 a 0,72 numa de 10. Quem julga dano espalhado é a rodada (ii), nas 89 tarefas.
  - **Leituras descritivas novas, sem regra:** o Δ das outras quatro de R; as tarefas da guarda abaixo do controle, e
    quanto; a taxa dos dois braços e as execuções em que a vez voltou nas quatro tarefas em que essa peça mais age
    (`make-doom-for-mips`, `mteb-leaderboard`, `schemelike-metacircular-eval`, `make-mips-interpreter`); e, das
    execuções em que o lembrete listou arquivos, quantas passaram, ao lado do controle nas mesmas tarefas.
  - **Mecanismo 3 mais estrito.** NÃO MEDIDO também quando nenhuma execução tratada da parte B teve a vez de volta (uma
    peça do tratamento não teria agido) e quando mais de 2% das sessões do controle não podem ser lidas numa parte. A
    leitura aceita qualquer prazo no aviso ("Still running after N s: left running in the background").
  - **Início e ferramentas congeladas.** `wait-bench.sh`, `wait-host.sh`, `wait-own.sh` e `own-work/pgrep` entram na
    lista das que não podem mudar depois de um lançamento pago. No `wait-bench.sh`, uma checagem de memória que não diz
    nada deixa de valer como permissão.
  - **Checagem de manipulação mais dura.** O roteiro longo também lê um arquivo que já existia, e o lembrete não pode
    listá-lo. O de espera tem três chamadas: um programa com prazo próprio (`timeout 125`) que deixa uma marca ao
    acabar, um de 122 s sem prazo e a leitura da marca. A vez volta em 120 s só no tratamento e só no primeiro, e a
    marca prova que ele seguiu até o fim. Leva ~9 min.
  - Rechecagem independente dos consertos (`lanes/recheck-hn1c-tools.md`): os 9 achados fechados, menos dois itens
    aceitos na checagem de manipulação: chaves trocadas entre si (o controle desliga as duas juntas, então o A/B não
    muda) e a volta num comando com prazo menor que 120 s (ele acaba antes).
- 2026-12-23 03:38, antes de qualquer chamada paga e de qualquer dado deste A/B: **FECHADO.** PR #668 aberto com o gate
  verde, cabeça `2658fb5239ca6b0ff51e0a77805407747434071a`; a base e as diferenças de `packages/` e de `bench/` foram
  gravadas nas ferramentas por `helpers/fill-ab-consts.py`.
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

- **2026-12-23 09:39, antes de qualquer chamada paga e de qualquer dado deste A/B: as internas rodam sem servidores MCP,
  como na rodada (i).** O texto já dizia "sem servidores MCP"; o script não cumpria. As internas da H-N8 e da H-N3r
  rodaram com os 6 servidores da configuração inicial declarados (`codemode` oferecida, ~770 tokens a mais no primeiro
  pedido, igual nos dois braços). Agora o script exporta `NYCODE_MCP_CONFIG=…/empty-mcp.json` e, no fim da parte A,
  `mcp-free.py` recusa a medida (saída 2) se uma execução ofereceu `codemode` ou se a transcrição dela não pôde ser
  lida.

- **2026-12-23 14:20, com a parte B em curso (72 de 120 execuções, nenhum acerto nem custo lido) e antes de qualquer
  dado da parte C e da parte A: os próximos inícios também aceitam o processador dividido.** O lançamento passa
  `SHARED_LIMIT_S=4.6` ao `wait-bench.sh`, pela linha de lançamento; nenhuma ferramenta congelada muda. Revisão de
  bancada pendente; se ela recusar, a parte C feita assim cai.
  - O que mudou: a máquina reiniciou às 12:39 e levou a reserva de CPU, que o dono já queria desligada. A regra
    registrada (carga de 15 minutos abaixo de 20) não se cumpre com as sessões dele: 26 a 77 nas 276 medidas de 22/12,
    45 a 76 desde o reinício. A parte C esperaria sem fim.
  - **Desvio já ocorrido na parte B:** 41 linhas são de antes do reinício, com a reserva; 6 execuções foram cortadas por
    ele e refeitas; da retomada das 12:54 em diante não há reserva. Ela começou pela regra registrada (carga 2,4,
    máquina recém-ligada), e as sessões do dono vieram depois. Às 14:06 cada contêiner recebia um núcleo inteiro quando
    pedia, 1,7 a 1,9 vez mais lento que numa máquina parada (`research/cycle46/cpu-probe-shared.txt`).
  - O custo, dito antes (`research/cycle43/slow-host.out`, todo o tempo de ferramenta 2,14 vezes maior): na guarda, 13
    das 330 aprovações guardadas passariam do prazo, 11 delas em `schemelike-metacircular-eval`; em R, as 2 de
    `make-doom-for-mips`. O tratamento acrescenta trabalho no fim da execução, então um prazo apertado pesa mais nele: a
    favor do controle, contra a adoção.
  - Por que aceitar: a rodada (ii) vai rodar nas mesmas condições (emenda da regra de começo dela), e os braços vão
    intercalados. Regra de adoção, k, sementes, vetos e previsões não mudam. O relato traz a carga de cada etapa, as
    execuções de antes e de depois do reinício em cada braço, e o resultado das duas metades da parte B lado a lado.
  - **14:45, falha de infraestrutura na parte B:** às 13:37 o disco da máquina encheu por um ou dois minutos (outras
    sessões). Uma execução do tratamento em `dna-insert` ficou com o resultado vazio e derrubou o orquestrador quando a
    leva acabou, às 14:41; uma do tratamento em `mteb-leaderboard` e uma do controle em `dna-insert` saíram como
    infraestrutura. As três são refeitas pela regra de sempre; nenhuma outra transcrição tem erro de disco. Relançado às
    14:45 com 72 execuções válidas (36 por braço) e a regra de começo desta emenda.
  - Lido sem querer ao procurar a falha: o campo de erro das linhas, que mostra 4 estouros de tempo do controle em
    `make-doom-for-mips` e nenhum do tratamento. Nada do desenho, das regras ou da análise muda depois disso.
