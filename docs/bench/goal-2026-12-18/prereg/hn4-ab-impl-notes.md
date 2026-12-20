# H-N4 A/B: notas de implementação (decisões tomadas antes de qualquer dado do A/B)

Emendado em 2026-12-19 18:00 depois da revisão `lanes/review-hn4-ab.md` (decisões D1 a D8 do orquestrador): checkout só
confere o que o PR traz, k = 10, análise que recusa antes de qualquer número, run com `bench-busy.sh`, R com trial ilegível
com custo. O texto de decisão de cada seção abaixo é o novo; o antigo está nos `.pre` de `/tmp/goal18/lane-hn4/`.
Emendado em 2026-12-19 19:00 depois da segunda revisão `lanes/review-hn4-ab-2.md` (decisões D-B1 a D-B12 do orquestrador,
`lanes/brief-fix-hn4-B.md`): R amarrado à rodada (i) completa e recalculado pela análise, identidade do A/B, classes de
NAO MEDIDO, `--check-base`, uma pasta por lançamento. Versão anterior: `history/hn4-ab-impl-notes@1811.md`; código
anterior nos `.pre` de `/tmp/goal18/lane-hn4b/`.
Emendado em 2026-12-19 19:50 depois da terceira revisão `lanes/review-hn4-ab-3.md` (decisões D-C1 a D-C11,
`lanes/brief-fix-hn4-C.md`): checkout sem merge com o `main` e guarda da base no checkout e no run, mensagens e linha
malformada da ferramenta de R, linhas reaproveitadas recusadas, testes de fronteira. Versão anterior:
`history/hn4-ab-impl-notes@1900.md`; código anterior nos `.pre` de `/tmp/goal18/lane-hn4c/`.
Emendado em 2026-12-19 20:40 depois da revisão combinada `lanes/review-hn4-4-pre6.md` (APPROVE; F1 a F3): cabeça
do PR e código da rodada (i) como constantes nos dois scripts, guarda do delta no run, `ROUND_I_WT` amarrado ao
código da rodada (i), testes das guardas em `test_hn4_guard.py`. Versão anterior: `history/hn4-ab-impl-notes@1950.md`;
código anterior nos `.pre` de `/tmp/goal18/lane-hn4d/`.
Emendado em 2026-12-19 21:00 depois da revisão focada `lanes/review-hn4-5.md` (APPROVE; minors 1 a 3): dois testes
novos em `test_hn4_guard.py` e dois resíduos registrados, sem mudar os scripts. Versão anterior:
`history/hn4-ab-impl-notes@2040.md`.

Spec: `hn4-ab-prereg.md` (final). Ferramentas: `hn4-refusal-tasks.py`, `hn4-ab-analyze.py`, `ab-hn4-checkout.sh`,
`ab-hn4-run.sh`, `test_hn4_tools.py` (fixtures sintéticas em `fixtures/hn4/`), `test_hn4_base.py`, `test_hn4_guard.py`.
Nada disto foi executado sobre a rodada (i).
Teste: `cd ~/.local/state/bench/goal18-tools && PYTHONDONTWRITEBYTECODE=1 python3 -m pytest -q -p no:cacheprovider test_hn4_tools.py test_hn4_base.py test_hn4_guard.py`
(149 passam desde a emenda de 21:00: 65 em `test_hn4_tools.py`; 60 em `test_hn4_base.py`, que importa o primeiro e usa
o fixture `world`; 24 em `test_hn4_guard.py`, que usa helpers do segundo. Usam o checkout da rodada (i),
`~/source/nycode-bench-g18`, só para os imports de bench, `git archive` de `ec4d3de8e4` e `7423f7fe2f` do repositório
principal e, para as guardas, repositórios git temporários);
`ruff check/format --line-length 120`, `bash -n`, `shellcheck -x` e `shfmt -i 2 -d` limpos.

## Conjunto R (`hn4-refusal-tasks.py`)

- Onde estão os campos: a sessão bruta do Nycode, `<trial>/agent/pi/sessions/*.jsonl` (mensagens `role: assistant` com
  `model`, `stopReason`, `rawStopReason`, `stopDetails.type == "refusal"`, `errorMessage` "Cyber safeguards flagged"),
  lida por `goal11-tools/transcript.py`. O `trajectory.json` (ATIF) NÃO serve: rotula todos os passos com
  `anthropic/claude-sonnet-5-5`, inclusive os depois da troca (a sessão diz `claude-sonnet-5`).
- Recusa = `stopDetails.type == "refusal"` ou `rawStopReason`/`stopReason == "refusal"` ou `errorMessage` com o texto;
  troca = mensagem do assistente POSTERIOR cujo `model` (sem prefixo `anthropic/`) existe e difere de `claude-sonnet-5-5`.
- Troca sem recusa anterior (outro motivo) NÃO põe a tarefa em R; recusa sem troca depois (a execução acabou nela) também não;
  basta uma execução do braço para a tarefa entrar; mensagem sem campo `model` não é evidência.
- Trial sem mensagem legível e sem custo (`cost_usd` ausente ou 0: morreu antes do modelo) é contado em `trials_unreadable`
  e não decide nada. Trial sem mensagem legível com `cost_usd` > 0 põe a tarefa em R (`evidence_unreadable`): o modelo
  rodou, uma troca não vista é possível, a tarefa é medida, nunca descartada. Se esses trials passarem de 5% dos trials
  lidos (ou nenhum trial foi lido, ou `runs.jsonl` falta), a ferramenta sai com 2 e não escreve a suíte: é quebra de
  formato, conserta-se a ferramenta (que não lê acerto). `--manifest` é obrigatório (sem padrão).
- Rodada completa (emenda de 19:00): antes de ler qualquer trial, `meta_problem` recusa (exit 2, nada no stdout, sem
  suíte) um `<rodada>/meta.json` ausente, ilegível, sem k = 4 (`ROUND_I_K`), sem 81 tarefas distintas (`ROUND_I_N`) ou
  sem o braço em `arms`. As duas constantes moram só aqui; a análise as importa. As duas recusas da leitura ficam em
  `scan_problem`. A saída (stdout) ganha `runs_sha256` e `meta_sha256`; o arquivo da suíte não muda.
- De `runs.jsonl` só `task_id`, `trial_dir`, `suite`, `cost_usd` (`load_rows` descarta o resto na leitura: `passed` nunca
  é acessado; custo não é acerto).
- Verificado em dados antigos: `goal11-final-tb21-98d8b53cc188` (162 trials, 0 ilegíveis) dá exatamente as 5 tarefas fixas,
  nenhuma nova; `g18-diag-d3f-eb9d0a8fa35a` detecta as 4 tarefas que contém (16 trials).
- `--write-suite`: parte do rascunho (dataset, semente 20261113, validated_at, heldout), `tasks` = R ordenado, `strata` e
  `image_digests` de `bench/tasks/tb21.json` (o manifesto da `sota_tb21`; a definição em `sota_cli.py` não traz digests);
  recusa (SystemExit) dataset diferente ou tarefa sem digest. `n_official` = nº de tarefas de R (precedente `diag_refusal`:
  n_official = n), em vez do 6 do rascunho.
- Emenda de 19:50. Uma linha do `runs.jsonl` que não é objeto JSON recusa com exit 2 e `arquivo:linha` (linhas em
  branco contam). As recusas de `scan_problem` dão até 2 `trial_dir` de exemplo, na ordem de `evidence_unreadable`, e os
  remédios: restaurar a pasta da rodada (i) de `~/bench-archive` e rodar de novo; se as sessões estão lá e ilegíveis,
  emenda revisada da ferramenta.

## Análise (`hn4-ab-analyze.py`)

- Pontuação reaproveitada por import de `round-i-analyze.py` (importlib: o nome tem hífen): `mark_terminal`, `symmetric`,
  `rows_of`; mais `bench.sota.stats_paired.normalize_runs`/`bca_ci` (o checkout vem de `--wt`, obrigatório e sem padrão:
  o da rodada (i), no SHA dela). Recusa e erro não infra = reprovação com custo; infra excluída; timeout do agente = reprovação.
- k difere (4 na rodada (i), 10 no A/B): média por tarefa, cada tarefa pesa igual; as execuções NÃO são reamostradas dentro da
  tarefa (como o `paired_comparison`, que reamostra só tarefas).
- Acerto do TB = média das taxas por tarefa; custo do TB = média do custo médio por tarefa; US$/acerto = Σ custos médios /
  Σ taxas (definição do `paired_comparison`).
- Bootstrap conjunto (mesmas tarefas de R nos dois braços), só sobre R, semente 20261219, 20.000 reamostras; P(razão < 1)
  com a tolerância -1e-12 no log do `stats_paired`; IC90 de Δ acerto do TB = IC BCa 90% (`bca_ci`, o método do acerto da
  rodada (i)) das diferenças por tarefa em R × n_R/N (exato: a parte fora de R é constante).
- Guarda = média das diferenças de taxa em R. Condições: P >= 0,80; limite inferior do IC90 > -0,03 (estrito); guarda >= -0,10;
  comparações arredondadas a 9 casas, como o `stats_paired`.
- Tarefa de R sem as suas 10 execuções válidas em algum braço NÃO é descartada: a análise recusa (NAO MEDIDO) e o A/B é
  retomado (`dropped_r` não existe mais); tarefa de R sem recusa no A/B fica. Tarefa fora de R sem execução válida na
  rodada (i) some dos dois TB (1 a 4, listadas em `non_r_no_valid`; 5 ou mais recusam).
- Custo: execuções com `cost_usd` não nulo; tarefa sem nenhuma custa 0 e aparece em `no_cost`.
- Recusa antes de qualquer número: `main()` sai com 2, "NAO MEDIDO: motivo" no stderr, stdout vazio e nada em `--out` se
  qualquer conferência falhar; as conferências rodam antes de qualquer taxa, custo ou bootstrap. `--round-i`, `--ab`,
  `--suite` e `--wt` são obrigatórios. Conferências: `--wt` HEAD = `git_sha` do `meta.json` da rodada (i) e árvore sem
  alteração; `meta.json` com k 4 e 81 tarefas distintas, R dentro delas, `arms/nycode/runs.jsonl` não vazio, no máximo
  16 (tarefa, rep < 4) sem nenhuma linha (5% de 324; listadas em `round_i_lost_cells`, emenda das 18:11), nenhuma
  tarefa ou rep fora disso;
  A/B: `preregistration.json` (o `sota run` o escreve com `suite`, `k`, `arms`, `tasks`) com suíte `ab_hn4`, k 10, braços
  exatamente {nycode, nycode-fallback-low}, tarefas = as de `--suite`; `suite-ab_hn4.json` igual a `--suite` byte a byte;
  `audit.txt` com a linha exata `SCORE_INTEGRITY: PASS`; os dois `runs.jsonl`; por braço, os pares (tarefa, rep) das
  linhas válidas (`mark_terminal`, `symmetric`, `normalize_runs`, e não `runners.is_infra`, a regra do `complete()` do
  run) são exatamente R × range(10), cada um uma vez, e no máximo 5% das linhas válidas sem `cost_usd`. `p_ratio` nulo
  (menos de 5.000 reamostras com custo e taxa positivos) também é NAO MEDIDO, não NAO ADOTA. Arquivo ausente nunca vale
  como vazio (`read_rows` envolve `ria.rows_of`, que devolve `[]`); linha malformada = NAO MEDIDO.
- A saída JSON ganha `inputs` (sha256 da ferramenta, dos três `runs.jsonl`, da suíte, do `preregistration.json`, do
  `audit.txt` e do `meta.json` da rodada (i)), `wt_head` e `non_r_no_valid`. Veredito: `ADOTA` / `NAO ADOTA`.
- `--wt` não tem mais padrão (o padrão antigo caía no repositório principal, que não é o código de pontuação da rodada (i)).
- Emenda de 19:00. Base: uma só função, chamada primeiro pelo `measure()` e sozinha por `--check-base --round-i D
  --suite S --wt W` (`--ab` ou `--out` junto sai com 2), confere o `--wt`, a rodada (i) (`check_round_i` com o
  `meta_problem` da ferramenta de R), recalcula R com o `scan` da ferramenta de R (importada por importlib) e conta as
  tarefas fora de R sem execução válida pelas chaves das linhas pontuadas, sem taxa. Sucesso imprime `BASE OK: ...`.
  Identidade: `preregistration.json` do A/B = `meta.json` da rodada (i) em `model`, `effort`, `dataset`, `seed`,
  `network_policy`, `timeout_policy`, `pricing_snapshot`, `protocol_version`, e `image_digests` restritos a R. Classes:
  `NaoMedidoBase` ("NAO MEDIDO (base)"), `NaoMedidoSetup` ("NAO MEDIDO (setup)") e `NaoMedido` ("NAO MEDIDO"); qualquer
  outra exceção vira "NAO MEDIDO: error (Tipo: msg)", exit 2. `inputs` ganha o sha256 da ferramenta de R (`r_tool`).
  Qual recusa cai em qual classe: tabela de "Desfechos" do prereg.
- Emenda de 19:50. Uma linha do A/B com `reused_from_cache` ou `reused_from_store` verdadeiro (o `_flush_arm` grava os
  dois; o `--resume` não marca as linhas que mantém) é NAO MEDIDO (setup): `check_not_reused`, logo depois de ler
  os dois `runs.jsonl`. Um erro ao carregar `round-i-analyze.py` ou a ferramenta de R vira, como script, "NAO MEDIDO:
  error (Tipo: msg)" e exit 2; importado (os testes), a exceção propaga.

## Execução (`ab-hn4-run.sh`, escrito e nunca executado)

- Parâmetros por ambiente: `CHECKOUT`, `SUITE_JSON` (`BUDGET_USD` padrão 600, ver Orçamento; `MAX_ATTEMPTS` 6). Recusa (exit 2) se
  `bench-busy.sh --except ab-hn4.service` sair com qualquer código diferente de 0 (qualquer unidade de bench ocupada:
  `g18-*`, `bench-*`, os timers e serviços do `bench-pr` e do `bench-nightly`, `ab-hn4*` que não seja esta; o
  `launch-unit.sh ab-hn4` cria `ab-hn4.service`), se o lock do bench (`~/.local/state/bench/lock`) estiver preso (testa
  com `flock -n` e solta: o `bench/run.py` toma o lock sozinho), se o checkout estiver sujo, sem o braço
  `nycode-fallback-low` ou sem a suíte `ab_hn4`.
- A conta do bench sai do pool: `ma-disable.py` falhando recusa (exit 2), e o id tem de ser membro exato da lista que ele
  imprime em `disabled now: [...]` (sem busca por substring: `anthropic` é prefixo de outros ids). O passo é
  idempotente (as duas contas estão fora desde a rodada (i)); nenhuma saída do run as devolve, e reabilitar é manual
  depois do A/B (`ma-disable.py <id> --remove`).
- Valida a suíte (as 5 fixas, digests, semente) e a copia para o arquivo que a entrada `ab_hn4` do checkout nomeia; recusa
  arquivo diferente já existente.
- Prep: estágio sob `build.slice` (`--version` falhando sai com 5), overlay congelado 4e2b061ce284eb72 (como a rodada (i)), bundle
  (grava em `nycode-bundle.tgz.part` e só então `mv`: um parcial nunca é reaproveitado), `sota recommend --goal sota`,
  `--dry-run`. Antes da primeira tentativa (desde a emenda de 19:00, na pasta do lançamento, `$OUT/launches/<carimbo>/`):
  `tools/` (cópias do run, do checkout, da análise, da ferramenta de R, do
  prereg, de `round-i-analyze.py`, `round-i-resume.py`, `ratelimit.py`, `fresh-token.sh`, `archive-round.sh`,
  `bench-busy.sh` e de `transcript.py`, `wait-quiet.sh`, `ma-disable.py` do goal11) com `SHA256SUMS`, e
  `config-snapshot.txt` (SHA do checkout, `git log -3`, `origin/main` de agora, OVERLAY, K, JOBS, BUDGET_USD,
  MAX_ATTEMPTS, ARMS, modo do verificador; nenhum segredo). `remaining_h` conta as tarefas da suíte enquanto
  `preregistration.json` não existe.
- Flags (conferidas em `bench/harbor/sota_cli.py`): `--suite ab_hn4 --arms nycode,nycode-fallback-low --k 10 --jobs 4
  --batch-size 100 --no-early-stop --no-nycode-cache --resume`, sem `--force-rerun-ref`/`--ref-store` (sem referência).
- Token e máquina quieta como `round-i-tb-wave.sh` (`wait-quiet.sh`, `fresh-token.sh`, `last-refresh`, regra de 8 h - 45 min, ritmo
  0,033 h/trial a `--jobs 4`); infra refeita por `round-i-resume.py strip|wait` + `--resume`; completude própria (o `complete`
  daquele script fixa 81 tarefas e 3 braços). `systemd-inhibit --what=sleep:idle:handle-suspend-key:handle-hibernate-key:handle-lid-switch`.
- Depois: `sota audit` só passa com a linha `SCORE_INTEGRITY: PASS` (exit 5 senão), e arquivo durável (`archive-round.sh`).
- Emenda de 19:00. Guarda da base: depois de validar a suíte e antes do `cd "$CHECKOUT"` (antes do estágio, do pool e de
  qualquer custo), o run chama `hn4-ab-analyze.py --check-base` com `ROUND_I` (padrão: a pasta TB da rodada (i)) e
  `ROUND_I_WT` (padrão: `~/source/nycode-bench-g18`); qualquer recusa sai com 2. Uma pasta por lançamento:
  `$OUT/launches/<carimbo>/` (criada sem `-p`), com `pre-recommend.txt`, `pre-dry-run.txt`, `tools/` + `SHA256SUMS`,
  `config-snapshot.txt` (com `ROUND_I`, `ROUND_I_WT` e o carimbo) e `attempts/attempt-N`; `$OUT/suite-ab_hn4.json`
  copiado só da primeira vez e depois conferido com `cmp`; rótulo do arquivo `g18-ab-hn4-<sha12>-<carimbo>`. A pasta do
  lançamento é criada antes da conferência da suíte: um lançamento recusado por suíte diferente deixa uma pasta vazia
  (inofensiva). Essa recusa vem depois do estágio e do `ma-disable` (minutos de build, nenhum custo).
- Formato conferido em dados guardados (19:1x): o `meta.json` da rodada (i), o `tb21.json`, o rascunho da suíte, o
  `preregistration.json` e o `runs.jsonl` do D3f usam todos `terminal-bench/<tarefa>`, como `FIXED`; os oito campos de
  identidade e os `image_digests` do D3f são iguais aos da rodada (i) restritos às tarefas dele; os `trial_dir` ficam
  dentro da pasta da rodada (`<rodada>/arms/<braço>/harbor/...`), então o `archive-round.sh` leva as sessões que o
  recalculo de R lê.
- Emenda de 19:50. Guarda da base do checkout: depois do `cd "$CHECKOUT"` e da recusa de checkout sujo, antes do pool,
  do estágio e de qualquer custo, o run confere que o merge-base de `HEAD` com o `origin/main` é igual, fora de
  `docs/`, ao código da rodada (i) (`git -C $ROUND_I_WT rev-parse HEAD`, que o `--check-base` já conferiu contra o
  `meta.json`); senão, exit 2. A recusa do `--check-base` imprime `ROUND_I` e `ROUND_I_WT`.

## Checkout de medida (`ab-hn4-checkout.sh`, reescrito em 2026-12-19 18:00 depois da revisão, antes de qualquer dado do A/B)

- Achado da revisão (B1): o PR #655 (cabeça `ec4d3de8e4`, commit `7a69e6f08c`) já traz o braço `nycode-fallback-low` em
  `bench/arms.toml`, a variável no `_ARM_ENV` de `bench/harbor/nycode_agent.py` e o braço em `STAGED_ARMS` de
  `bench/stage/__init__.py`. A versão de 14:00 aplicava esses arquivos de novo e falharia nos seus próprios `assert`.
  Agora o script só ASSERTA o que veio com a cabeça do PR: `arms.toml` (tomllib) tem o braço, com `bin`, `runner`,
  `version`, `effort` e `stage_prefix` iguais aos do `nycode`; o `nycode` não tem `env`; o `env` do braço é exatamente
  `{"NYCODE_REFUSAL_FALLBACK_THINKING": "low"}` e não há outra chave além dessas e de `profile`; a variável está no
  `_ARM_ENV` (ast) e o braço em `STAGED_ARMS` (ast). A única peça nova é a suíte `ab_hn4` (entrada em
  `DEFAULT_SOTA_SUITES` no formato da `diag_refusal`: padrões da `sota_tb21` + `tasks_file: tasks/ab-hn4.json`; o arquivo
  de tarefas é o `SUITE_JSON` byte a byte, e o `n_official` dele, = |R|, vence o padrão). O commit local leva só
  `bench/harbor/sota_cli.py` e `bench/tasks/ab-hn4.json`. O `recovery.ts` do commit de diagnóstico nunca foi levado: o
  código sob teste é o do PR #655.
- Base: cabeça do #655 fixada (`PR_HEAD` = ec4d3de8e497b47b31de9d53980412c99b496e00, constante desde a emenda de
  20:40; recusa se a origem mudou),
  sem merge com o `main` desde a emenda de 19:50: antes do `worktree add`, o merge-base de `PR_HEAD` com o
  `origin/main` tem de ser igual a `RI_SHA` (7423f7fe2fa2c0d92ef01979ed31ff4d5e1955ab, o `git_sha` da rodada (i)) fora
  de `docs/`, senão exit 2. Só `docs/` de topo fica de fora: recursos do produto podem ser markdown. Um commit local
  em `diag/ab-hn4` (`~/source/nycode-ab-hn4`), nunca publicado. Worktree novo não tem hooks do husky (`.husky/_` é
  gerado).
- O `ab-hn4-run.sh` também recusa checkout sem o código do #655 (`git grep` em `packages/coding-agent/src`) ou sem a
  chave no `_ARM_ENV`; caminho absoluto no `launch-unit.sh` (a unidade roda com cwd `/tmp`).
- Guardas do run (emenda de 20:40), depois da checagem de sujeira e antes do pool, do estágio e de qualquer custo.
  Delta: o `CHECKOUT` é a raiz do seu worktree (`git rev-parse --show-toplevel` = `pwd -P`; um link simbólico para a
  raiz passa), `HEAD^` = `PR_HEAD` e o commit do `HEAD` muda só `bench/harbor/sota_cli.py` e `bench/tasks/ab-hn4.json`.
  Base: `ROUND_I_WT` está em `RI_SHA` (constante; o `--check-base` já conferiu que ele está limpo no `git_sha` de
  `ROUND_I`), e o merge-base do `HEAD` com o `origin/main` é igual a `RI_SHA` fora de `docs/`. Exit 2 e uma linha.
- Verificado (testes, D8): o trecho Python do script, extraído do texto e rodado com cwd = a árvore extraída por `git archive`,
  passa sobre `ec4d3de8e4` (arquivos do PR intactos, só a suíte nova, segunda aplicação recusada) e recusa o `7423f7fe2f`
  (`main`, sem o braço) com a mensagem "bench/arms.toml has no arm nycode-fallback-low ... not the PR #655 head" e sem
  alterar nada; seis mutações da árvore do PR (valor do `env`, `env` no controle, `effort` diferente, chave extra, falta
  no `_ARM_ENV`, falta em `STAGED_ARMS`) são cada uma recusada. A base do PR é `7423f7fe2f`, a da rodada (i), e o
  checkout não faz merge, então a árvore de bench do checkout é a do PR mais a suíte. A proteção real contra suspensão
  são os alvos de sono
  mascarados pelo dono (status.md, 09:55), porque o logind ignora inibidor de bloqueio do próprio uid.
- Orçamento: regra do goal "--budget-usd >= 3x o máximo do sota plan". `BUDGET_USD` padrão 600 (era 150, que violaria a
  regra com R maior que ~6 tarefas). Depois do dry run o script lê o máximo estimado da linha "Custo estimado: US$ min /
  esp / máx" e sai com exit 5, antes de gastar, se o teto ficar abaixo de 3x ou se a estimativa faltar. Testado na linha
  sintética: 600 e 66,75 passam com máximo 22,25; 60 é recusado; sem estimativa é recusado. Gasto esperado: o controle
  do D3f custou US$ 0,27 por execução nessas tarefas, então R = 5 com k = 10 em dois braços dá cerca de US$ 27 (conta
  de ordem de grandeza, não medida). `BUDGET_USD` vale por tentativa: o contador `spent` do `sota run` recomeça em `--resume`;
  o que se confere é a regra do goal (>= 3x o máximo do plano).

## Não verificado

- Nenhuma execução real dos dois `.sh` (rodam só depois da rodada (i)); o commit do checkout e os caminhos
  de `bench-busy.sh`, `ma-disable.py`, estágio, bundle, `tools/` e `config-snapshot.txt` do run não foram exercitados
  (`bash -n`, `shellcheck -x` e `shfmt -i 2 -d` limpos; só os trechos Python e os blocos marcados foram rodados, nos
  testes; as guardas da base e do delta, em repositórios git temporários).
- O `audit.txt` não é amarrado ao `runs.jsonl` (resíduo aceito na emenda de 19:50): uma edição manual do
  `runs.jsonl` depois do audit passaria; o remédio fixado é relançar, nunca editar. A identidade do A/B só é
  conferida depois do gasto (o `--dry-run` não grava o `preregistration.json`); com o checkout fixo na base da rodada
  (i), uma diferença ali seria defeito de ferramenta.
- `complete()` do run não confere duplicatas nem reps extras, só a presença de cada (tarefa, rep < K); a análise confere
  (NAO MEDIDO), e o `sota audit` marca a repetição (sem PASS). Relançar o run no mesmo OUT remove a repetição: o
  `--resume` do `interleave.py` mantém a primeira linha não infra de cada (tarefa, rep) do alvo e o `_flush_arm`
  reescreve o `runs.jsonl` antes de rodar (`bench/sota/interleave.py:510-525` e `:649-675` no checkout da rodada (i)).
- `wt_state` usa `git diff --quiet HEAD`, que ignora arquivos não rastreados: aceito, como o `-uno` do
  `power-round-ii.py`. A checagem de sujeira do run usa o mesmo comando, e o estágio é construído a partir da árvore
  de trabalho: um arquivo não rastreado passaria (resíduo aceito na emenda de 21:00; o worktree vem novo do script do
  checkout, e o run é lançado logo depois).
- A guarda do delta confere os nomes dos dois arquivos do commit da suíte, não o conteúdo do trecho de
  `sota_cli.py` (resíduo aceito na emenda de 21:00): só um commit feito à mão mudaria outra coisa ali.
- Limpeza manual depois de um `ab-hn4-checkout.sh` que falhou depois do `worktree add` (o próximo sai com 2, "exists"):
  `git -C ~/source/nycode worktree remove --force ~/source/nycode-ab-hn4` e `git -C ~/source/nycode branch -D
  diag/ab-hn4`. A branch nunca foi publicada.
- Os testes de veredito e de `main()` usam tabelas e árvores sintéticas; `wt_state` usa um repositório git temporário.
